import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audio } from '../audio/audio';
import { haptic } from '../platform/native';
import { levelInfo } from '../engine/profile';
import { store, useStore } from '../state/store';
import { Badge, Icon } from './Icon';

export function press(fn?: () => void, sound = true) {
  return () => {
    audio.unlock();
    if (sound) audio.button();
    haptic('light');
    fn?.();
  };
}

export function Screen({ title, onBack, children, right, className = '' }: {
  title: string; onBack: () => void; children: ReactNode; right?: ReactNode; className?: string;
}) {
  return (
    <div className={`screen ${className}`}>
      <header className="screen-head">
        <button className="icon-btn" onClick={press(onBack)} aria-label="Back"><Icon name="back" /></button>
        <h1 className="screen-title">{title}</h1>
        <div className="screen-head-right">{right}</div>
      </header>
      <div className="screen-body">{children}</div>
    </div>
  );
}

export function Toggle({ label, icon, value, onChange }: { label: string; icon: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={`setting-row toggle ${value ? 'on' : ''}`} onClick={press(() => onChange(!value))} role="switch" aria-checked={value}>
      <span className="setting-icon"><Icon name={icon} size={20} /></span>
      <span className="setting-label">{label}</span>
      <span className="switch"><span className="knob" /></span>
    </button>
  );
}

export function Slider({ label, icon, value, onChange, disabled }: { label: string; icon: string; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label className={`setting-row slider ${disabled ? 'disabled' : ''}`}>
      <span className="setting-icon"><Icon name={icon} size={20} /></span>
      <span className="setting-label">{label}</span>
      <input type="range" min={0} max={100} value={Math.round(value * 100)}
        style={{ ['--v' as string]: `${Math.round(value * 100)}%` }}
        onChange={(e) => onChange(Number(e.target.value) / 100)} onPointerUp={() => audio.button()} />
      <span className="setting-value">{Math.round(value * 100)}</span>
    </label>
  );
}

export function Modal({ children, onClose, className = '' }: { children: ReactNode; onClose?: () => void; className?: string }) {
  return (
    <div className="modal-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`modal glass ${className}`}>{children}</div>
    </div>
  );
}

/** Animated number count-up. */
export function useCountUp(target: number, duration = 450) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  const raf = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    cancelAnimationFrame(raf.current);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - t, 3);
      const v = Math.round(a + (target - a) * e);
      setValue(v);
      from.current = v;
      if (t < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);
  return value;
}

export function LevelBadge({ xp, compact = false }: { xp: number; compact?: boolean }) {
  const li = levelInfo(xp);
  return (
    <div className={`level-badge ${compact ? 'compact' : ''}`}>
      <div className="level-hex"><span>{li.level}</span></div>
      <div className="level-info">
        <div className="level-row"><span className="level-label">LEVEL {li.level}</span><span className="level-xp">{li.into} / {li.needed} XP</span></div>
        <div className="xp-bar"><div className="xp-fill" style={{ width: `${li.progress * 100}%` }} /></div>
      </div>
    </div>
  );
}

export function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="stars">
      {[0, 1, 2].map((i) => (
        <Icon key={i} name="star" size={size} fill={i < n} stroke={1.6} className={i < n ? 'star on' : 'star'} />
      ))}
    </span>
  );
}

export function Toasts() {
  const s = useStore();
  const t = s.toasts[0];
  useEffect(() => {
    if (!t) return;
    if (t.kind === 'achievement') { audio.achievement(); haptic('success'); }
    else if (t.kind === 'unlock') { audio.unlock2(); haptic('success'); }
    else if (t.kind === 'level') { audio.levelUp(); haptic('success'); }
    const id = setTimeout(() => store.dismissToast(t.id), 2600);
    return () => clearTimeout(id);
  }, [t?.id]);
  if (!t) return null;
  let icon: ReactNode, title: string, text: string;
  if (t.kind === 'achievement') {
    icon = <Badge icon={t.achievement.icon} color={t.achievement.color} size={48} />;
    title = 'Achievement Unlocked';
    text = t.achievement.name + (t.achievement.xp ? `  ·  +${t.achievement.xp} XP` : '');
  } else if (t.kind === 'unlock') {
    icon = <div className="toast-icon"><Icon name={t.what === 'theme' ? 'palette' : 'cube'} size={26} /></div>;
    title = t.what === 'theme' ? 'New Theme Unlocked' : 'New Block Pack Unlocked';
    text = t.item.name;
  } else if (t.kind === 'level') {
    icon = <div className="toast-icon level"><span>{t.level}</span></div>;
    title = 'Level Up!';
    text = `You reached level ${t.level}`;
  } else {
    icon = <div className="toast-icon"><Icon name="info" size={26} /></div>;
    title = t.title;
    text = t.text;
  }
  return (
    <div className="toast-wrap" key={t.id} onClick={() => store.dismissToast(t.id)}>
      <div className="toast glass">
        {icon}
        <div className="toast-text"><div className="toast-title">{title}</div><div className="toast-sub">{text}</div></div>
      </div>
    </div>
  );
}
