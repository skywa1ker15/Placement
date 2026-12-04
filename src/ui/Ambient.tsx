import { useEffect, useRef } from 'react';
import { rgba } from '../render/color';
import type { Theme } from '../render/themes';

interface Mote { x: number; y: number; vx: number; vy: number; r: number; a: number; c: string; ph: number }

/** Full-screen animated backdrop: theme gradient, drifting light orbs and theme-specific ambient particles. */
export function Ambient({ theme, intensity = 1, reduced = false }: { theme: Theme; intensity?: number; reduced?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme);
  const prevRef = useRef<{ theme: Theme; t0: number } | null>(null);

  useEffect(() => {
    if (themeRef.current.id !== theme.id) {
      prevRef.current = { theme: themeRef.current, t0: performance.now() };
      themeRef.current = theme;
    }
  }, [theme]);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let W = 0, H = 0, dpr = 1, raf = 0, last = performance.now(), skip = false;
    let motes: Mote[] = [];
    const orbCache = new Map<string, HTMLCanvasElement>();
    const orb = (color: string) => {
      let c = orbCache.get(color);
      if (c) return c;
      c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d')!;
      const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, rgba(color, 0.55));
      gr.addColorStop(0.5, rgba(color, 0.16));
      gr.addColorStop(1, rgba(color, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
      orbCache.set(color, c);
      return c;
    };
    const resize = () => {
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      seed();
    };
    const seed = () => {
      const t = themeRef.current;
      const n = reduced ? 18 : t.ambient === 'stars' ? 110 : t.ambient === 'rain' ? 70 : 46;
      motes = Array.from({ length: Math.round(n * intensity) }, () => spawn(t, true));
    };
    const spawn = (t: Theme, anywhere: boolean): Mote => {
      const c = t.ambientColors[Math.floor(Math.random() * t.ambientColors.length)];
      const m: Mote = { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 10, vx: 0, vy: 0, r: 1, a: 0.5, c, ph: Math.random() * 6.28 };
      switch (t.ambient) {
        case 'stars': m.r = Math.random() * 1.4 + 0.3; m.vy = -2; m.a = Math.random(); break;
        case 'snow': m.r = Math.random() * 2.2 + 0.6; m.vy = 14 + Math.random() * 18; m.vx = 6; if (!anywhere) m.y = -10; break;
        case 'rain': m.r = 1; m.vy = 380 + Math.random() * 200; m.vx = -40; m.a = 0.25; if (!anywhere) m.y = -20; break;
        case 'embers': m.r = Math.random() * 2 + 0.6; m.vy = -(18 + Math.random() * 30); m.vx = (Math.random() - 0.5) * 12; break;
        case 'bubbles': m.r = Math.random() * 7 + 3; m.vy = -(10 + Math.random() * 16); m.a = 0.25; break;
        case 'neon': m.r = Math.random() * 1.6 + 0.6; m.vy = -(8 + Math.random() * 14); m.a = 0.8; break;
        case 'gold': m.r = Math.random() * 1.8 + 0.5; m.vy = -(4 + Math.random() * 10); m.a = 0.7; break;
        case 'glass': m.r = Math.random() * 30 + 14; m.vy = -(3 + Math.random() * 5); m.a = 0.05; break;
        default: m.r = Math.random() * 1.6 + 0.4; m.vy = -(4 + Math.random() * 9); m.vx = (Math.random() - 0.5) * 4; m.a = 0.5;
      }
      return m;
    };

    const paintBg = (t: Theme, time: number, alpha: number) => {
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
      g.addColorStop(0, t.bg[0]); g.addColorStop(0.55, t.bg[1]); g.addColorStop(1, t.bg[2]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      const R = Math.max(W, H) * 0.85;
      t.orbs.forEach((c, i) => {
        const x = W * (0.5 + 0.42 * Math.sin(time * 0.05 + i * 2.1));
        const y = H * (0.45 + 0.42 * Math.cos(time * 0.04 + i * 1.7));
        ctx.drawImage(orb(c), x - R / 2, y - R / 2, R, R);
      });
      if (t.ambient === 'aurora' || t.ambient === 'sunset') {
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          const base = H * (t.ambient === 'aurora' ? 0.18 + k * 0.08 : 0.72 + k * 0.06);
          ctx.moveTo(0, base);
          for (let x = 0; x <= W; x += 24) ctx.lineTo(x, base + Math.sin(x * 0.006 + time * 0.35 + k) * 34 + Math.sin(x * 0.013 - time * 0.2) * 16);
          ctx.lineTo(W, base + 140); ctx.lineTo(0, base + 140); ctx.closePath();
          const lg = ctx.createLinearGradient(0, base - 40, 0, base + 140);
          const col = t.ambientColors[k % t.ambientColors.length];
          lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(0.3, rgba(col, 0.11)); lg.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = lg;
          ctx.fill();
        }
      }
      if (t.ambient === 'neon' || t.ambient === 'rain') {
        // perspective grid floor
        ctx.strokeStyle = rgba(t.accent2, 0.08);
        ctx.lineWidth = 1;
        const hz = H * 0.78;
        for (let i = -10; i <= 10; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 12, hz); ctx.lineTo(W / 2 + i * W * 0.18, H); ctx.stroke(); }
        const off = (time * 18) % 30;
        for (let y = hz + off * 0.2; y < H; y += 10 + (y - hz) * 0.35) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      skip = !skip;
      if (skip) return; // ~30 fps is plenty for ambience
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const time = now / 1000;
      const t = themeRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const prev = prevRef.current;
      if (prev) {
        const k = Math.min(1, (now - prev.t0) / 700);
        paintBg(prev.theme, time, 1);
        paintBg(t, time, k);
        if (k >= 1) { prevRef.current = null; seed(); }
      } else paintBg(t, time, 1);

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += (m.vx + Math.sin(time + m.ph) * (t.ambient === 'snow' ? 10 : 3)) * dt;
        m.y += m.vy * dt;
        if (m.y < -40 || m.y > H + 40 || m.x < -40 || m.x > W + 40) { motes[i] = spawn(t, false); if (t.ambient === 'stars') motes[i].y = Math.random() * H; continue; }
        let a = m.a;
        if (t.ambient === 'stars') a = 0.3 + 0.7 * Math.abs(Math.sin(time * 0.8 + m.ph));
        ctx.globalAlpha = a;
        if (t.ambient === 'rain') {
          ctx.strokeStyle = m.c; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + m.vx * 0.04, m.y + m.vy * 0.04); ctx.stroke();
        } else if (t.ambient === 'bubbles' || t.ambient === 'glass') {
          ctx.strokeStyle = m.c; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.fillStyle = m.c;
          ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      // vignette
      const v = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.8);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    };
    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(tick);
    const vis = () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(tick); } };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', vis); };
  }, [intensity, reduced]);

  return <canvas ref={ref} className="ambient" aria-hidden />;
}
