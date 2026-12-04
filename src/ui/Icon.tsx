import type { CSSProperties } from 'react';

/** Original stroke icon set (24px grid). */
const PATHS: Record<string, string> = {
  play: 'M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z',
  pause: 'M8 5v14M16 5v14',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  settings: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7.6 7.6 0 0 1-2 1.2l-.3 2h-4l-.3-2a7.6 7.6 0 0 1-2-1.2l-1.9.7-2-3.4 1.6-1.2a7.7 7.7 0 0 1 0-3l-1.6-1.2 2-3.4 1.9.7a7.6 7.6 0 0 1 2-1.2l.3-2h4l.3 2a7.6 7.6 0 0 1 2 1.2l1.9-.7 2 3.4-1.6 1.2a7.7 7.7 0 0 1 0 3z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20h7M10 17h4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  palette: 'M12 3a9 9 0 1 0 0 18c1.2 0 1.6-1 1.1-2-.6-1.2.1-2.5 1.5-2.5H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01',
  cube: 'M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6zM12 12l8-4.6M12 12v9.2M12 12L4 7.4',
  calendar: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12zM4 10h16M8 3v4M16 3v4',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12h.01',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z',
  lock: 'M6.5 11h11v9h-11v-9zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  sound: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11',
  music: 'M9 18.5V6l11-2v12.5M9 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  vibrate: 'M8 4h8v16H8zM4 8v8M20 8v8M2 10v4M22 10v4',
  home: 'M4 11l8-7 8 7v9h-5v-6h-6v6H4v-9z',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4.5V11h-6.5',
  gift: 'M4 10h16v4H4zM5.5 14h13v6.5h-13zM12 10v10.5M12 10c-1.5-3.5-5.5-4-5.5-1.5S9.5 10 12 10zm0 0c1.5-3.5 5.5-4 5.5-1.5S14.5 10 12 10z',
  flame: 'M12 21c-4 0-7-2.8-7-6.6 0-3.6 3-5.6 3.6-9.4 2.1 1.4 3 3.5 3 5.2C13 8.7 14 7.3 14 5c3 2.2 5 5.6 5 9.4C19 18.2 16 21 12 21z',
  bolt: 'M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6l1-8z',
  crown: 'M3.5 8l4.5 4 4-7 4 7 4.5-4-2 11h-13l-2-11zM5.5 19h13',
  block: 'M5 5h14v14H5z M5 9h14',
  line: 'M3 12h18M3 8h18M3 16h18',
  double: 'M3 9h18M3 15h18M7 4v16',
  triple: 'M3 7h18M3 12h18M3 17h18',
  storm: 'M3 6h18M3 10h18M3 14h18M3 18h18',
  spark: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3',
  diamond: 'M7 4h10l4 5-9 11L3 9l4-5zM3 9h18M9.5 4L12 9l2.5-5M12 9v11',
  hundred: 'M4 8v8M8 10a2 2 0 0 1 4 0v4a2 2 0 0 1-4 0v-4zM14 10a2 2 0 0 1 4 0v4a2 2 0 0 1-4 0v-4z',
  medal: 'M8 3l4 6 4-6M12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM12 13v5M10.5 14.5L12 13',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7.5 4.5 4.5 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  brain: 'M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-1.5 5.5A3 3 0 0 0 7 18a2.5 2.5 0 0 0 5 1V5.5A2.5 2.5 0 0 0 9 4.5zM15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 1.5 5.5A3 3 0 0 1 17 18a2.5 2.5 0 0 1-5 1',
  stars: 'M8 3l1.5 3 3.3.5-2.4 2.3.6 3.2L8 10.5 5 12l.6-3.2-2.4-2.3 3.3-.5L8 3zM17 11l1.2 2.4 2.6.4-1.9 1.8.5 2.6L17 17l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4L17 11z',
  chevron: 'M6 15l6-6 6 6',
  chevrons: 'M6 18l6-6 6 6M6 11l6-6 6 6',
  shield: 'M12 3l7.5 3v6c0 4.5-3.2 8-7.5 9-4.3-1-7.5-4.5-7.5-9V6L12 3zM9 12l2 2 4-4',
  build: 'M3 21h18M5 21V11h4v10M10 21V6h4v15M15 21v-7h4v7',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13',
  moves: 'M5 12h14M13 6l6 6-6 6',
};

export function Icon({ name, size = 22, stroke = 2, fill = false, style, className }: {
  name: string; size?: number; stroke?: number; fill?: boolean; style?: CSSProperties; className?: string;
}) {
  const d = PATHS[name] ?? PATHS.star;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style} className={className} aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Hexagonal badge used for achievement icons. */
export function Badge({ icon, color, size = 56, locked = false }: { icon: string; color: string; size?: number; locked?: boolean }) {
  const id = `b${icon}${color.replace('#', '')}${locked ? 'l' : ''}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="badge">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={locked ? '#3a3f4b' : color} />
          <stop offset="1" stopColor={locked ? '#1b1e25' : '#1a1030'} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M32 3l25 14.5v29L32 61 7 46.5v-29L32 3z" fill={`url(#${id}g)`} stroke={locked ? '#4b5160' : color} strokeWidth="2" />
      <path d="M32 7l21.5 12.5v6C40 22 24 22 10.5 25.5v-6L32 7z" fill={`url(#${id}s)`} opacity="0.5" />
      <g transform="translate(20 20)" color={locked ? '#6b7280' : '#ffffff'}>
        <Icon name={locked ? 'lock' : icon} size={24} stroke={2.2} />
      </g>
    </svg>
  );
}
