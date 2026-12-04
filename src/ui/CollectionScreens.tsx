import { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS } from '../engine/achievements';
import { levelInfo, challengesCompleted, totalStars } from '../engine/profile';
import { PACK_UNLOCKS, requirementText, THEME_UNLOCKS } from '../engine/unlocks';
import { drawPreview } from '../render/gameView';
import { getPack, PACKS } from '../render/packs';
import { getTheme, THEMES, type Theme } from '../render/themes';
import { audio } from '../audio/audio';
import { store, useStore } from '../state/store';
import { useBack } from './back';
import { press, Screen, Slider, Toggle, Modal } from './components';
import { Badge, Icon } from './Icon';
import type { Route } from './routes';

function Preview({ theme, pack, layout, w, h }: { theme: Theme; pack: string; layout: 'board' | 'pieces'; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // Defer so many previews don't block the first paint of the screen.
    const id = requestAnimationFrame(() => ref.current && drawPreview(ref.current, theme, pack, w, h, layout));
    return () => cancelAnimationFrame(id);
  }, [theme, pack, layout, w, h]);
  return <canvas ref={ref} style={{ width: w, height: h }} className="preview-canvas" />;
}

export function ThemesScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const p = s.profile;
  const [peek, setPeek] = useState<string | null>(null);
  useBack(() => (peek ? setPeek(null) : go({ name: 'menu' })));
  const select = (id: string) => {
    store.update((pr) => { pr.selectedTheme = id; });
    const t = getTheme(id);
    audio.setMusicTheme(t.music.root, t.music.mode, t.music.brightness);
    audio.transition();
  };
  return (
    <Screen title="Themes" onBack={() => go({ name: 'menu' })} right={<span className="head-stat">{p.unlockedThemes.length}/{THEMES.length}</span>}>
      <div className="collection-grid">
        {THEMES.map((t, i) => {
          const u = THEME_UNLOCKS.find((x) => x.id === t.id)!;
          const unlocked = p.unlockedThemes.includes(t.id);
          const active = p.selectedTheme === t.id;
          return (
            <button key={t.id} className={`collect-card glass ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}`}
              style={{ animationDelay: `${i * 0.03}s`, ['--card-accent' as string]: t.accent }}
              onClick={press(() => (unlocked ? select(t.id) : setPeek(t.id)))}>
              <div className="collect-preview"><Preview theme={t} pack={t.previewPack} layout="board" w={150} h={110} /></div>
              <div className="collect-info">
                <div className="collect-name">{t.name}</div>
                <div className="collect-sub">{unlocked ? t.tagline : requirementText(u.req)}</div>
              </div>
              {active && <span className="collect-badge"><Icon name="check" size={14} /> In use</span>}
              {!unlocked && <span className="collect-lock"><Icon name="lock" size={16} /></span>}
            </button>
          );
        })}
      </div>
      {peek && (() => {
        const t = getTheme(peek);
        const u = THEME_UNLOCKS.find((x) => x.id === peek)!;
        return (
          <Modal onClose={() => setPeek(null)} className="detail-modal">
            <div className="detail-kicker">LOCKED THEME</div>
            <h2 className="modal-title">{t.name}</h2>
            <div className="peek-preview"><Preview theme={t} pack={t.previewPack} layout="board" w={260} h={180} /></div>
            <p className="detail-hint">{t.tagline}</p>
            <div className="detail-goal"><Icon name="lock" size={18} /> {requirementText(u.req)}</div>
          </Modal>
        );
      })()}
    </Screen>
  );
}

export function PacksScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const p = s.profile;
  const theme = getTheme(p.selectedTheme);
  useBack(() => go({ name: 'menu' }));
  return (
    <Screen title="Block Packs" onBack={() => go({ name: 'menu' })} right={<span className="head-stat">{p.unlockedPacks.length}/{PACKS.length}</span>}>
      <div className="pack-list">
        {PACKS.map((pk, i) => {
          const u = PACK_UNLOCKS.find((x) => x.id === pk.id)!;
          const unlocked = p.unlockedPacks.includes(pk.id);
          const active = p.selectedPack === pk.id;
          return (
            <button key={pk.id} className={`pack-card glass ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}`}
              style={{ animationDelay: `${i * 0.03}s`, ['--card-accent' as string]: pk.palette[4] }}
              onClick={press(() => { if (unlocked) { store.update((pr) => { pr.selectedPack = pk.id; }); audio.place(4); } })}>
              <div className="pack-preview"><Preview theme={theme} pack={pk.id} layout="pieces" w={132} h={64} /></div>
              <div className="pack-info">
                <div className="collect-name">{pk.name}</div>
                <div className="collect-sub">{unlocked ? pk.desc : requirementText(u.req)}</div>
                <div className="pack-swatches">{pk.palette.map((c) => <span key={c} style={{ background: c }} />)}</div>
              </div>
              {active ? <span className="collect-badge"><Icon name="check" size={14} /></span> : !unlocked && <span className="collect-lock"><Icon name="lock" size={16} /></span>}
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

export function AchievementsScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const p = s.profile;
  useBack(() => go({ name: 'menu' }));
  const got = ACHIEVEMENTS.filter((a) => p.achievements[a.id]).length;
  return (
    <Screen title="Achievements" onBack={() => go({ name: 'menu' })} right={<span className="head-stat">{got}/{ACHIEVEMENTS.length}</span>}>
      <div className="ach-progress"><div style={{ width: `${(got / ACHIEVEMENTS.length) * 100}%` }} /></div>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a, i) => {
          const at = p.achievements[a.id];
          return (
            <div key={a.id} className={`ach-card glass ${at ? 'got' : 'locked'}`} style={{ animationDelay: `${i * 0.02}s`, ['--card-accent' as string]: a.color }}>
              <Badge icon={a.icon} color={a.color} size={52} locked={!at} />
              <div className="ach-name">{a.name}</div>
              <div className="ach-desc">{a.desc}</div>
              {at ? <div className="ach-date">{new Date(at).toLocaleDateString()}</div> : a.xp ? <div className="ach-xp">+{a.xp} XP</div> : null}
            </div>
          );
        })}
      </div>
    </Screen>
  );
}

const fmtTime = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};

export function StatsScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const p = s.profile;
  const st = p.stats;
  useBack(() => go({ name: 'menu' }));
  const items: [string, string, string][] = [
    ['crown', 'Best score', p.bestScore.toLocaleString()],
    ['trophy', 'Highest game', st.highestScore.toLocaleString()],
    ['grid', 'Games played', st.gamesPlayed.toLocaleString()],
    ['line', 'Lines cleared', st.linesCleared.toLocaleString()],
    ['flame', 'Highest combo', `x${st.highestCombo}`],
    ['storm', 'Max lines at once', String(st.maxLinesAtOnce)],
    ['diamond', 'Perfect clears', String(st.perfectClears)],
    ['block', 'Blocks placed', st.cellsPlaced.toLocaleString()],
    ['chart', 'Total score', st.totalScore.toLocaleString()],
    ['target', 'Challenges', `${challengesCompleted(p)} · ${totalStars(p)}★`],
    ['calendar', 'Dailies done', String(st.dailyCompleted)],
    ['bolt', 'Play time', fmtTime(st.playTimeSec)],
  ];
  const li = levelInfo(p.xp);
  return (
    <Screen title="Statistics" onBack={() => go({ name: 'menu' })}>
      <div className="stats-hero glass">
        <div className="level-hex big"><span>{li.level}</span></div>
        <div>
          <div className="stats-hero-title">Level {li.level}</div>
          <div className="stats-hero-sub">{p.xp.toLocaleString()} total XP · avg score {st.gamesPlayed ? Math.round(st.totalScore / st.gamesPlayed).toLocaleString() : 0}</div>
        </div>
      </div>
      <div className="stats-grid">
        {items.map(([ic, label, v], i) => (
          <div key={label} className="stat glass" style={{ animationDelay: `${i * 0.025}s` }}>
            <Icon name={ic} size={18} /><b>{v}</b><span>{label}</span>
          </div>
        ))}
      </div>
      <h3 className="section-title">Recent games</h3>
      <div className="history">
        {p.history.length === 0 && <div className="empty">Play a game to start your history.</div>}
        {p.history.map((h, i) => (
          <div key={i} className="history-row glass">
            <span className={`mode-dot ${h.mode}`} />
            <span className="h-mode">{h.mode === 'classic' ? 'Classic' : h.mode === 'daily' ? 'Daily' : `Challenge ${h.label ? Number(h.label.slice(1)) : ''}`}</span>
            <span className="h-score">{h.score.toLocaleString()}</span>
            <span className="h-meta">{h.lines}L · x{h.maxCombo} · +{h.xp}XP</span>
          </div>
        ))}
      </div>
    </Screen>
  );
}

export function SettingsScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const st = s.profile.settings;
  const [confirm, setConfirm] = useState(false);
  useBack(() => (confirm ? setConfirm(false) : go({ name: 'menu' })));
  return (
    <Screen title="Settings" onBack={() => go({ name: 'menu' })}>
      <h3 className="section-title">Audio</h3>
      <div className="settings-group glass">
        <Slider label="Music" icon="music" value={st.musicVolume} disabled={st.musicMuted} onChange={(v) => store.updateSettings({ musicVolume: v })} />
        <Toggle label="Mute music" icon="music" value={st.musicMuted} onChange={(v) => store.updateSettings({ musicMuted: v })} />
        <Slider label="Sound effects" icon="sound" value={st.sfxVolume} disabled={st.sfxMuted} onChange={(v) => store.updateSettings({ sfxVolume: v })} />
        <Toggle label="Mute sound effects" icon="sound" value={st.sfxMuted} onChange={(v) => store.updateSettings({ sfxMuted: v })} />
      </div>
      <h3 className="section-title">Gameplay</h3>
      <div className="settings-group glass">
        <Toggle label="Vibration" icon="vibrate" value={st.vibration} onChange={(v) => store.updateSettings({ vibration: v })} />
        <Toggle label="Line clear preview" icon="line" value={st.linePreview} onChange={(v) => store.updateSettings({ linePreview: v })} />
        <Toggle label="Reduced effects" icon="spark" value={st.reducedEffects} onChange={(v) => store.updateSettings({ reducedEffects: v })} />
      </div>
      <h3 className="section-title">Data</h3>
      <div className="settings-group glass">
        <button className="setting-row danger" onClick={press(() => setConfirm(true))}>
          <span className="setting-icon"><Icon name="trash" size={20} /></span><span className="setting-label">Reset all progress</span>
        </button>
      </div>
      <div className="about">
        <div className="about-name">PLACEMENT</div>
        <div>Version {__APP_VERSION__} · Offline · No ads · No purchases</div>
        <div>All visuals and audio generated originally in-game.</div>
      </div>
      {confirm && (
        <Modal onClose={() => setConfirm(false)} className="detail-modal">
          <h2 className="modal-title">Reset progress?</h2>
          <p className="detail-hint">This permanently erases your level, XP, unlocks, achievements, scores and statistics.</p>
          <div className="modal-actions">
            <button className="btn btn-danger" onClick={press(() => { store.resetAll(); setConfirm(false); go({ name: 'menu' }); })}>Erase everything</button>
            <button className="btn btn-ghost" onClick={press(() => setConfirm(false))}>Cancel</button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}

export { getPack };
