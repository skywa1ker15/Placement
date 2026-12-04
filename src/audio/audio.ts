/**
 * PLACEMENT sound engine — every sound is synthesised in real time with the Web Audio API
 * (no sampled or third-party audio). Music is a generative ambient score per theme mood.
 */
type Mode = 'minor' | 'major' | 'dorian' | 'lydian';
const SCALES: Record<Mode, number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export type MusicStyle = 'calm' | 'focus' | 'bright';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private comp!: DynamicsCompressorNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private noiseBuf!: AudioBuffer;
  private sfxVol = 0.8;
  private musicVol = 0.55;
  private sfxMuted = false;
  private musicMuted = false;
  private musicTimer: number | null = null;
  private musicOn = false;
  private musicRoot = 57;
  private musicMode: Mode = 'minor';
  private brightness = 0.5;
  private style: MusicStyle = 'calm';
  private step = 0;
  private nextTime = 0;
  private chordIdx = 0;
  private lastTick = 0;
  private suspendedByApp = false;

  /** Must be called from a user gesture on mobile. Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.build();
    }
    if (this.ctx.state === 'suspended' && !this.suspendedByApp) void this.ctx.resume();
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  private build() {
    const ctx = this.ctx!;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.ratio.value = 4;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.sfxBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.4, 2.8);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.32;
    this.sfxBus.connect(this.comp);
    this.musicBus.connect(this.comp);
    this.reverbSend.connect(this.reverb);
    this.reverb.connect(this.comp);
    this.comp.connect(this.master);
    this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 1.5;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  setVolumes(o: { sfx: number; music: number; sfxMuted: boolean; musicMuted: boolean }) {
    this.sfxVol = o.sfx; this.musicVol = o.music; this.sfxMuted = o.sfxMuted; this.musicMuted = o.musicMuted;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.sfxMuted ? 0 : this.sfxVol * 0.9, t, 0.03);
    this.musicBus.gain.setTargetAtTime(this.musicMuted ? 0 : this.musicVol * 0.5, t, 0.2);
  }

  /** Pause/resume everything when the app goes to background. */
  setAppActive(active: boolean) {
    if (!this.ctx) return;
    this.suspendedByApp = !active;
    if (active) void this.ctx.resume();
    else void this.ctx.suspend();
  }

  // ---- primitives ------------------------------------------------------------
  private tone(o: {
    f: number; t?: number; dur: number; type?: OscillatorType; vol?: number; attack?: number;
    f2?: number; glide?: number; rev?: number; bus?: GainNode; detune?: number; filter?: number; q?: number;
  }) {
    const ctx = this.ctx!;
    const t = o.t ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.detune) osc.detune.value = o.detune;
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide ?? o.dur));
    const g = ctx.createGain();
    const vol = o.vol ?? 0.3;
    const a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    let node: AudioNode = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      f.Q.value = o.q ?? 0.7;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.bus ?? this.sfxBus);
    if (o.rev) {
      const s = ctx.createGain();
      s.gain.value = o.rev;
      g.connect(s);
      s.connect(this.reverbSend);
    }
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  private noise(o: { t?: number; dur: number; vol?: number; type?: BiquadFilterType; f: number; f2?: number; q?: number; rev?: number; attack?: number }) {
    const ctx = this.ctx!;
    const t = o.t ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + (o.attack ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    if (o.rev) { const s = ctx.createGain(); s.gain.value = o.rev; g.connect(s); s.connect(this.reverbSend); }
    src.start(t, Math.random() * 0.5);
    src.stop(t + o.dur + 0.05);
  }

  private can() {
    return !!this.ctx && this.ctx.state === 'running' && !this.sfxMuted && this.sfxVol > 0;
  }

  // ---- SFX ---------------------------------------------------------------------
  button() {
    if (!this.can()) return;
    this.tone({ f: 1250, f2: 900, dur: 0.07, type: 'triangle', vol: 0.16 });
    this.noise({ dur: 0.03, f: 4000, vol: 0.05, q: 2 });
  }

  transition() {
    if (!this.can()) return;
    this.noise({ dur: 0.35, f: 400, f2: 2600, q: 0.8, vol: 0.07, attack: 0.12, type: 'bandpass', rev: 0.4 });
    this.tone({ f: 330, f2: 660, dur: 0.3, type: 'sine', vol: 0.05, attack: 0.1, rev: 0.5 });
  }

  select() {
    if (!this.can()) return;
    this.tone({ f: 520, f2: 780, dur: 0.09, type: 'sine', vol: 0.18, glide: 0.06 });
    this.tone({ f: 1560, dur: 0.05, type: 'triangle', vol: 0.05 });
  }

  tick(valid: boolean) {
    if (!this.can()) return;
    const now = this.ctx!.currentTime;
    if (now - this.lastTick < 0.035) return;
    this.lastTick = now;
    this.tone({ f: valid ? 1900 : 700, dur: 0.025, type: valid ? 'sine' : 'triangle', vol: valid ? 0.05 : 0.035 });
  }

  place(cells: number) {
    if (!this.can()) return;
    const f = 150 - Math.min(5, cells) * 8;
    this.tone({ f: f * 1.6, f2: f, dur: 0.16, type: 'sine', vol: 0.4, glide: 0.05 });
    this.noise({ dur: 0.06, f: 1800, q: 1.2, vol: 0.12 });
    this.tone({ f: 880 + Math.random() * 60, dur: 0.06, type: 'triangle', vol: 0.05 });
  }

  invalid() {
    if (!this.can()) return;
    this.tone({ f: 220, f2: 140, dur: 0.2, type: 'square', vol: 0.06, filter: 900 });
    this.tone({ f: 233, f2: 150, dur: 0.2, type: 'square', vol: 0.05, filter: 900, t: this.ctx!.currentTime + 0.05 });
  }

  /** Layered clear: more lines/intensity → richer chord, higher pitch, longer tail. */
  clear(lines: number, intensity: number) {
    if (!this.can()) return;
    const ctx = this.ctx!;
    const t0 = ctx.currentTime;
    const scale = SCALES[this.musicMode];
    const root = this.musicRoot + 12;
    const notes = Math.min(8, 2 + lines + Math.floor(intensity / 2));
    for (let i = 0; i < notes; i++) {
      const deg = i * 2 + Math.min(4, lines - 1);
      const m = root + scale[deg % 7] + 12 * Math.floor(deg / 7);
      const t = t0 + i * (0.045 - Math.min(0.02, intensity * 0.003));
      this.tone({ f: mtof(m), t, dur: 0.5 + intensity * 0.08, type: 'triangle', vol: 0.11, rev: 0.6 });
      this.tone({ f: mtof(m + 12), t, dur: 0.25, type: 'sine', vol: 0.05, rev: 0.4 });
    }
    // shimmer sweep + body
    this.noise({ dur: 0.45 + lines * 0.08, f: 1500, f2: 9000, q: 0.6, vol: 0.06 + lines * 0.015, attack: 0.03, type: 'highpass', rev: 0.5 });
    this.tone({ f: mtof(this.musicRoot - 12), dur: 0.5, type: 'sine', vol: 0.2 + Math.min(0.15, lines * 0.04), attack: 0.01 });
    if (lines >= 3) this.tone({ f: mtof(this.musicRoot - 24), f2: mtof(this.musicRoot - 19), dur: 0.9, type: 'sawtooth', vol: 0.06, filter: 600, rev: 0.6 });
  }

  combo(level: number) {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime + 0.08;
    const base = this.musicRoot + 24;
    const steps = [0, 4, 7, 12, 16, 19];
    const n = Math.min(steps.length, 2 + level);
    for (let i = 0; i < n; i++)
      this.tone({ f: mtof(base + steps[i] + Math.min(5, level)), t: t0 + i * 0.05, dur: 0.3, type: 'sine', vol: 0.08, rev: 0.7 });
    this.noise({ t: t0, dur: 0.3, f: 6000, q: 3, vol: 0.04, rev: 0.6 });
  }

  perfect() {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime + 0.15;
    [0, 4, 7, 11, 14, 19, 24].forEach((s, i) =>
      this.tone({ f: mtof(this.musicRoot + 12 + s), t: t0 + i * 0.07, dur: 1.1, type: 'triangle', vol: 0.09, rev: 0.9 }));
  }

  highscore() {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime;
    [[0, 0.0], [4, 0.12], [7, 0.24], [12, 0.36], [16, 0.48]].forEach(([s, d]) => {
      this.tone({ f: mtof(72 + s), t: t0 + d, dur: 0.55, type: 'square', vol: 0.05, filter: 3000, rev: 0.6 });
      this.tone({ f: mtof(60 + s), t: t0 + d, dur: 0.55, type: 'triangle', vol: 0.09, rev: 0.6 });
    });
    this.noise({ t: t0 + 0.48, dur: 0.8, f: 7000, q: 0.5, vol: 0.05, type: 'highpass', rev: 0.8 });
  }

  levelUp() {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime;
    [0, 7, 12, 16, 19, 24].forEach((s, i) => this.tone({ f: mtof(64 + s), t: t0 + i * 0.06, dur: 0.6, type: 'triangle', vol: 0.09, rev: 0.7 }));
    this.tone({ f: mtof(40), f2: mtof(52), dur: 0.6, type: 'sawtooth', vol: 0.06, filter: 800 });
  }

  achievement() {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime;
    [[79, 0], [84, 0.1], [88, 0.2]].forEach(([m, d]) => {
      this.tone({ f: mtof(m), t: t0 + d, dur: 0.8, type: 'sine', vol: 0.1, rev: 0.8 });
      this.tone({ f: mtof(m) * 2.01, t: t0 + d, dur: 0.4, type: 'sine', vol: 0.03, rev: 0.6 });
    });
  }

  unlock2() {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime;
    this.noise({ dur: 0.6, f: 300, f2: 5000, q: 1.5, vol: 0.07, attack: 0.2, rev: 0.6 });
    [0, 5, 9, 12, 17].forEach((s, i) => this.tone({ f: mtof(67 + s), t: t0 + 0.25 + i * 0.05, dur: 0.7, type: 'triangle', vol: 0.08, rev: 0.8 }));
  }

  daily() {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime;
    [[0, 0], [7, 0.1], [4, 0.2], [12, 0.3], [11, 0.45], [12, 0.55]].forEach(([s, d]) =>
      this.tone({ f: mtof(67 + s), t: t0 + d, dur: 0.45, type: 'triangle', vol: 0.09, rev: 0.7 }));
    this.tone({ f: mtof(43), dur: 1.0, type: 'sine', vol: 0.2, attack: 0.02 });
  }

  gameOver() {
    if (!this.can()) return;
    const t0 = this.ctx!.currentTime;
    [[12, 0], [7, 0.18], [3, 0.36], [0, 0.6]].forEach(([s, d]) =>
      this.tone({ f: mtof(this.musicRoot + s), t: t0 + d, dur: 0.9, type: 'triangle', vol: 0.1, rev: 0.8, filter: 2400 }));
    this.tone({ f: mtof(this.musicRoot - 12), f2: mtof(this.musicRoot - 17), t: t0 + 0.6, dur: 1.4, type: 'sine', vol: 0.18 });
  }

  // ---- generative music --------------------------------------------------------
  setMusicTheme(root: number, mode: Mode, brightness: number) {
    this.musicRoot = root;
    this.musicMode = mode;
    this.brightness = brightness;
  }

  setMusicStyle(style: MusicStyle) {
    this.style = style;
  }

  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 120);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer != null) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.musicMuted || this.musicVol <= 0) {
      if (ctx) this.nextTime = Math.max(this.nextTime, ctx.currentTime + 0.1);
      return;
    }
    const bpm = this.style === 'bright' ? 96 : this.style === 'focus' ? 84 : 72;
    const stepDur = 60 / bpm / 2; // eighth notes
    const scale = SCALES[this.musicMode];
    const prog = [0, 5, 3, 4];
    while (this.nextTime < ctx.currentTime + 0.4) {
      const t = this.nextTime;
      const bar = Math.floor(this.step / 8);
      const inBar = this.step % 8;
      const degRoot = prog[bar % 4];
      if (inBar === 0) {
        this.chordIdx = degRoot;
        // pad: three detuned voices through a soft low-pass
        [0, 2, 4].forEach((k) => {
          const deg = degRoot + k;
          const m = this.musicRoot + scale[deg % 7] + 12 * Math.floor(deg / 7) - 12;
          for (const det of [-7, 7]) {
            this.tone({ f: mtof(m), t, dur: stepDur * 8 + 0.6, type: 'sawtooth', vol: 0.022, attack: 0.9, detune: det, filter: 500 + this.brightness * 900, bus: this.musicBus, rev: 0.5 });
          }
        });
        this.tone({ f: mtof(this.musicRoot + scale[degRoot % 7] - 24), t, dur: stepDur * 8, type: 'sine', vol: 0.09, attack: 0.3, bus: this.musicBus });
      }
      // sparse plucked melody
      const density = this.style === 'bright' ? 0.55 : this.style === 'focus' ? 0.4 : 0.28;
      if (Math.random() < density && inBar % (this.style === 'calm' ? 2 : 1) === 0) {
        const deg = this.chordIdx + [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)];
        const m = this.musicRoot + 12 + scale[deg % 7] + 12 * Math.floor(deg / 7);
        this.tone({ f: mtof(m), t: t + (Math.random() * 0.02), dur: 0.9, type: 'triangle', vol: 0.035, bus: this.musicBus, rev: 0.9, filter: 2200 + this.brightness * 2000 });
      }
      if (this.style !== 'calm' && inBar % 2 === 0) {
        // soft pulse for energetic modes
        this.tone({ f: mtof(this.musicRoot + scale[degRoot % 7] - 12), t, dur: stepDur * 0.9, type: 'sine', vol: this.style === 'bright' ? 0.05 : 0.035, bus: this.musicBus });
      }
      this.step++;
      this.nextTime += stepDur;
    }
  }
}

export const audio = new AudioEngine();
