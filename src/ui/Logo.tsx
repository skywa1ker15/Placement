/** PLACEMENT brand mark: a 3×3 grid with the final block being placed. */
export function LogoMark({ size = 96, animated = false }: { size?: number; animated?: boolean }) {
  const cells: [number, number, string][] = [
    [0, 0, '#7c5cff'], [0, 1, '#5b8cff'], [0, 2, '#38c6ff'],
    [1, 0, '#a35cff'], [1, 2, '#2ee6d6'],
    [2, 0, '#ff5ca8'], [2, 1, '#ff7a6b'], [2, 2, '#ffb84d'],
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={animated ? 'logo-mark animated' : 'logo-mark'} aria-label="PLACEMENT logo">
      <defs>
        <radialGradient id="lm-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.4" stopColor="#c9b8ff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lm-hi" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lm-core" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9ccff" />
        </linearGradient>
      </defs>
      {cells.map(([r, c, col], i) => (
        <g key={i} className="lm-cell" style={{ animationDelay: `${i * 0.06}s` }}>
          <rect x={14 + c * 32} y={14 + r * 32} width="28" height="28" rx="7" fill={col} />
          <rect x={14 + c * 32} y={14 + r * 32} width="28" height="28" rx="7" fill="url(#lm-hi)" />
        </g>
      ))}
      <circle cx="60" cy="60" r="26" fill="url(#lm-glow)" className="lm-glow" />
      <g className="lm-drop">
        <rect x="46" y="46" width="28" height="28" rx="7" fill="url(#lm-core)" />
        <rect x="46" y="46" width="28" height="28" rx="7" fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

export function Wordmark({ size = 34, tagline = true }: { size?: number; tagline?: boolean }) {
  return (
    <div className="wordmark" style={{ fontSize: size }}>
      <div className="wordmark-text">PLACEMENT</div>
      {tagline && <div className="wordmark-tag">THINK · PLACE · DOMINATE</div>}
    </div>
  );
}
