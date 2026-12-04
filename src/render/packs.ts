import { hexToRgb, mix, rgba, shade } from './color';

export type ParticleKind = 'square' | 'spark' | 'shard' | 'bubble' | 'pixel' | 'ember' | 'snow' | 'star' | 'gold' | 'glass';

export interface Pack {
  id: string;
  name: string;
  desc: string;
  palette: string[];
  particle: ParticleKind;
  glow: number; // 0..1 glow intensity for effects
  draw: (ctx: CanvasRenderingContext2D, s: number, color: string, index: number) => void;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
export { rr as roundRect };

function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function lin(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function gloss(ctx: CanvasRenderingContext2D, s: number, r: number, a: number) {
  ctx.save();
  rr(ctx, s * 0.12, s * 0.08, s * 0.76, s * 0.36, r * 0.8);
  ctx.fillStyle = lin(ctx, 0, s * 0.08, 0, s * 0.44, [[0, `rgba(255,255,255,${a})`], [1, 'rgba(255,255,255,0)']]);
  ctx.fill();
  ctx.restore();
}

// ---- material renderers -----------------------------------------------------
const classic: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.2;
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, 0, s, [[0, shade(c, 0.28)], [0.5, c], [1, shade(c, -0.28)]]);
  ctx.fill();
  // bevel
  rr(ctx, s * 0.1, s * 0.1, s * 0.8, s * 0.8, r * 0.7);
  ctx.fillStyle = lin(ctx, 0, s * 0.1, 0, s * 0.9, [[0, shade(c, 0.12)], [1, shade(c, -0.08)]]);
  ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.25);
  ctx.lineWidth = Math.max(1, s * 0.025);
  rr(ctx, s * 0.03, s * 0.03, s * 0.94, s * 0.94, r);
  ctx.stroke();
  gloss(ctx, s, r, 0.35);
};

const neon: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.18;
  ctx.save();
  ctx.shadowColor = c;
  ctx.shadowBlur = s * 0.35;
  rr(ctx, s * 0.06, s * 0.06, s * 0.88, s * 0.88, r);
  ctx.fillStyle = rgba(shade(c, -0.7), 0.92);
  ctx.fill();
  ctx.lineWidth = s * 0.08;
  ctx.strokeStyle = c;
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = s * 0.025;
  ctx.strokeStyle = shade(c, 0.7);
  rr(ctx, s * 0.06, s * 0.06, s * 0.88, s * 0.88, r);
  ctx.stroke();
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.45);
  g.addColorStop(0, rgba(c, 0.4));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(s * 0.1, s * 0.1, s * 0.8, s * 0.8);
};

const glass: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.2;
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, s, s, [[0, rgba(shade(c, 0.35), 0.7)], [1, rgba(c, 0.35)]]);
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.04);
  ctx.strokeStyle = lin(ctx, 0, 0, s, s, [[0, 'rgba(255,255,255,0.85)'], [0.5, rgba(shade(c, 0.5), 0.4)], [1, 'rgba(255,255,255,0.35)']]);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(s * 0.15, 0); ctx.lineTo(s * 0.45, 0); ctx.lineTo(0, s * 0.45); ctx.lineTo(0, s * 0.15);
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.55, 0); ctx.lineTo(s * 0.62, 0); ctx.lineTo(0, s * 0.62); ctx.lineTo(0, s * 0.55);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.restore();
};

const crystal: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.12;
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  const m = s / 2;
  const tri = (pts: number[], col: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  };
  tri([0, 0, s, 0, m, m], shade(c, 0.35));
  tri([s, 0, s, s, m, m], shade(c, -0.05));
  tri([s, s, 0, s, m, m], shade(c, -0.35));
  tri([0, s, 0, 0, m, m], shade(c, 0.12));
  const q = s * 0.26;
  tri([q, q, s - q, q, s - q, s - q, q, s - q], rgba(shade(c, 0.45), 0.85));
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(q, q); ctx.moveTo(s, 0); ctx.lineTo(s - q, q);
  ctx.moveTo(s, s); ctx.lineTo(s - q, s - q); ctx.moveTo(0, s); ctx.lineTo(q, s - q);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(s * 0.36, s * 0.36, s * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba(shade(c, 0.6), 0.9);
  ctx.lineWidth = Math.max(1, s * 0.035);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

const metallic: Pack['draw'] = (ctx, s, c, i) => {
  const r = s * 0.14;
  const base = mix(c, '#9ca3af', 0.45);
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, s * 0.3, s, [
    [0, shade(base, 0.55)], [0.35, shade(base, -0.1)], [0.55, shade(base, 0.35)], [0.8, shade(base, -0.25)], [1, shade(base, 0.1)],
  ]);
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  const rand = seeded(i * 31 + 7);
  ctx.lineWidth = Math.max(0.5, s * 0.012);
  for (let k = 0; k < 18; k++) {
    const y = rand() * s;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + rand() * 0.08})`;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y + (rand() - 0.5) * s * 0.05); ctx.stroke();
  }
  ctx.restore();
  rr(ctx, s * 0.16, s * 0.16, s * 0.68, s * 0.68, r * 0.6);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, s * 0.02);
  rr(ctx, s * 0.18, s * 0.18, s * 0.68, s * 0.68, r * 0.6);
  ctx.stroke();
  // screws
  ctx.fillStyle = rgba(shade(base, -0.4), 0.8);
  for (const [x, y] of [[0.09, 0.09], [0.91, 0.09], [0.09, 0.91], [0.91, 0.91]]) {
    ctx.beginPath(); ctx.arc(s * x, s * y, s * 0.025, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = rgba(c, 0.9);
  ctx.lineWidth = Math.max(1, s * 0.04);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

const liquid: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.34;
  rr(ctx, 0, 0, s, s, r);
  const g = ctx.createRadialGradient(s * 0.35, s * 0.3, s * 0.05, s * 0.5, s * 0.55, s * 0.75);
  g.addColorStop(0, shade(c, 0.55));
  g.addColorStop(0.45, c);
  g.addColorStop(1, shade(c, -0.45));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(s * 0.32, s * 0.26, s * 0.14, s * 0.08, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(s * 0.66, s * 0.7, s * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.76, s * 0.56, s * 0.03, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(shade(c, 0.4), 0.6);
  ctx.lineWidth = Math.max(1, s * 0.03);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

function hueShift(hex: string, deg: number): string {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  const l = (max + min) / 2;
  const d = max - min;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = (h * 60 + deg + 360) % 360;
  return `hsl(${h.toFixed(0)},${(sat * 100).toFixed(0)}%,${(l * 100).toFixed(0)}%)`;
}

const holo: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.2;
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, s, s, [[0, hueShift(shade(c, 0.3), -40)], [0.5, c], [1, hueShift(shade(c, -0.1), 50)]]);
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = lin(ctx, 0, s, s, 0, [
    [0, '#ff6ec7'], [0.2, '#ffd36e'], [0.4, '#7cff9e'], [0.6, '#6ee7ff'], [0.8, '#a78bfa'], [1, '#ff6ec7'],
  ]);
  ctx.fillRect(0, 0, s, s);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = Math.max(1, s * 0.02);
  for (let k = -s; k < s * 2; k += s * 0.18) {
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k - s, s); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  for (const [x, y, rad] of [[0.3, 0.28, 0.035], [0.7, 0.62, 0.025], [0.62, 0.3, 0.018]]) {
    ctx.beginPath(); ctx.arc(s * x, s * y, s * rad, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(1, s * 0.035);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

const marble: Pack['draw'] = (ctx, s, c, i) => {
  const r = s * 0.14;
  const base = mix(c, '#f8fafc', 0.62);
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, s, s, [[0, shade(base, 0.3)], [1, shade(base, -0.12)]]);
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  const rand = seeded(i * 97 + 13);
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = rgba(shade(c, -0.25 - rand() * 0.25), 0.35 + rand() * 0.35);
    ctx.lineWidth = Math.max(0.6, s * (0.01 + rand() * 0.025));
    ctx.beginPath();
    const y0 = rand() * s;
    ctx.moveTo(-2, y0);
    ctx.bezierCurveTo(s * 0.3, y0 + (rand() - 0.5) * s, s * 0.6, y0 + (rand() - 0.5) * s, s + 2, rand() * s);
    ctx.stroke();
  }
  ctx.restore();
  gloss(ctx, s, r, 0.4);
  ctx.strokeStyle = rgba(shade(c, -0.1), 0.6);
  ctx.lineWidth = Math.max(1, s * 0.03);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

const pixel: Pack['draw'] = (ctx, s, c) => {
  const n = 6;
  const p = s / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let col = c;
      if (x === 0 || y === 0) col = shade(c, 0.4);
      if (x === n - 1 || y === n - 1) col = shade(c, -0.4);
      if ((x === 1 && y === 1) || (x === 2 && y === 1) || (x === 1 && y === 2)) col = shade(c, 0.65);
      if (x === n - 1 && y === 0) col = shade(c, 0.1);
      if (x === 0 && y === n - 1) col = shade(c, -0.1);
      ctx.fillStyle = col;
      ctx.fillRect(Math.floor(x * p), Math.floor(y * p), Math.ceil(p), Math.ceil(p));
    }
};

const fire: Pack['draw'] = (ctx, s, c, i) => {
  const r = s * 0.2;
  ctx.save();
  ctx.shadowColor = '#ff7a18';
  ctx.shadowBlur = s * 0.25;
  rr(ctx, s * 0.04, s * 0.04, s * 0.92, s * 0.92, r);
  ctx.fillStyle = lin(ctx, 0, s, 0, 0, [[0, '#fff3b0'], [0.35, shade(c, 0.2)], [0.75, c], [1, shade(c, -0.5)]]);
  ctx.fill();
  ctx.restore();
  ctx.save();
  rr(ctx, s * 0.04, s * 0.04, s * 0.92, s * 0.92, r);
  ctx.clip();
  const rand = seeded(i * 17 + 3);
  for (let k = 0; k < 3; k++) {
    const x = s * (0.2 + k * 0.3 + (rand() - 0.5) * 0.1);
    const h = s * (0.45 + rand() * 0.25);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.12, s);
    ctx.quadraticCurveTo(x - s * 0.1, s - h * 0.5, x, s - h);
    ctx.quadraticCurveTo(x + s * 0.1, s - h * 0.5, x + s * 0.12, s);
    ctx.fillStyle = 'rgba(255,240,180,0.35)';
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,220,150,0.6)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  rr(ctx, s * 0.05, s * 0.05, s * 0.9, s * 0.9, r);
  ctx.stroke();
};

const ice: Pack['draw'] = (ctx, s, c, i) => {
  const r = s * 0.16;
  const base = mix(c, '#e0f2fe', 0.55);
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, s, s, [[0, rgba('#ffffff', 0.92)], [0.4, rgba(base, 0.88)], [1, rgba(shade(c, -0.15), 0.85)]]);
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  const rand = seeded(i * 53 + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let k = 0; k < 14; k++) {
    ctx.beginPath(); ctx.arc(rand() * s, rand() * s, s * (0.005 + rand() * 0.015), 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(0.6, s * 0.012);
  ctx.beginPath();
  let x = s * (0.2 + rand() * 0.6), y = 0;
  ctx.moveTo(x, y);
  for (let k = 0; k < 4; k++) { x += (rand() - 0.5) * s * 0.35; y += s * 0.25; ctx.lineTo(x, y); }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1, s * 0.04);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

const galaxy: Pack['draw'] = (ctx, s, c, i) => {
  const r = s * 0.2;
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = shade(c, -0.78);
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  const rand = seeded(i * 71 + 5);
  const g = ctx.createRadialGradient(s * (0.3 + rand() * 0.4), s * (0.3 + rand() * 0.4), 0, s / 2, s / 2, s * 0.7);
  g.addColorStop(0, rgba(shade(c, 0.3), 0.9));
  g.addColorStop(0.5, rgba(c, 0.35));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  for (let k = 0; k < 10; k++) {
    ctx.fillStyle = `rgba(255,255,255,${0.4 + rand() * 0.6})`;
    ctx.beginPath(); ctx.arc(rand() * s, rand() * s, s * (0.008 + rand() * 0.02), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = rgba(shade(c, 0.3), 0.8);
  ctx.lineWidth = Math.max(1, s * 0.035);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

const candy: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.3;
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, 0, s, [[0, shade(c, 0.25)], [1, shade(c, -0.15)]]);
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = s * 0.08;
  for (let k = -s; k < s * 2; k += s * 0.28) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k - s, s); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(s * 0.5, s * 0.26, s * 0.3, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.arc(s * 0.27, s * 0.24, s * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = rgba(shade(c, -0.2), 0.5);
  ctx.lineWidth = Math.max(1, s * 0.03);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
};

const obsidian: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.16;
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, s, s, [[0, '#2a2a31'], [0.5, '#0e0e12'], [1, '#050506']]);
  ctx.fill();
  ctx.save();
  rr(ctx, 0, 0, s, s, r);
  ctx.clip();
  const g = ctx.createRadialGradient(s * 0.5, s * 1.05, 0, s * 0.5, s * 1.05, s * 0.8);
  g.addColorStop(0, rgba(c, 0.65));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.2); ctx.lineTo(s * 0.2, 0); ctx.lineTo(s * 0.42, 0); ctx.lineTo(0, s * 0.42);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba(c, 0.9);
  ctx.lineWidth = Math.max(1, s * 0.035);
  rr(ctx, s * 0.02, s * 0.02, s * 0.96, s * 0.96, r);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(0.5, s * 0.015);
  rr(ctx, s * 0.08, s * 0.08, s * 0.84, s * 0.84, r * 0.7);
  ctx.stroke();
};

const gold: Pack['draw'] = (ctx, s, c) => {
  const r = s * 0.14;
  const tint = (h: string) => mix(h, c, 0.28);
  rr(ctx, 0, 0, s, s, r);
  ctx.fillStyle = lin(ctx, 0, 0, s, s, [[0, tint('#fff6c2')], [0.3, tint('#f2c84b')], [0.6, tint('#b8860b')], [0.85, tint('#f5d26b')], [1, tint('#7a5a0a')]]);
  ctx.fill();
  rr(ctx, s * 0.2, s * 0.2, s * 0.6, s * 0.6, r * 0.5);
  ctx.fillStyle = lin(ctx, 0, s * 0.2, 0, s * 0.8, [[0, tint('#a87908')], [1, tint('#ffe48a')]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,250,220,0.7)';
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.stroke();
  ctx.fillStyle = rgba(c, 0.85);
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.34); ctx.lineTo(s * 0.66, s * 0.5); ctx.lineTo(s * 0.5, s * 0.66); ctx.lineTo(s * 0.34, s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.36); ctx.lineTo(s * 0.58, s * 0.44); ctx.lineTo(s * 0.5, s * 0.5); ctx.lineTo(s * 0.42, s * 0.44); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = tint('#5c4306');
  ctx.lineWidth = Math.max(1, s * 0.03);
  rr(ctx, s * 0.015, s * 0.015, s * 0.97, s * 0.97, r);
  ctx.stroke();
};

const P = (id: string, name: string, desc: string, palette: string[], particle: ParticleKind, glow: number, draw: Pack['draw']): Pack =>
  ({ id, name, desc, palette, particle, glow, draw });

export const PACKS: readonly Pack[] = [
  P('classic', 'Classic', 'Clean, colourful bevelled blocks', ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7'], 'square', 0.3, classic),
  P('neon', 'Neon', 'Glowing tubes of pure light', ['#ff2d95', '#ff8a00', '#faff00', '#39ff14', '#00f0ff', '#4d7cff', '#bf5cff'], 'spark', 1, neon),
  P('glass', 'Glass', 'Translucent panes with reflections', ['#fb7185', '#fbbf24', '#fde047', '#4ade80', '#22d3ee', '#60a5fa', '#c084fc'], 'glass', 0.5, glass),
  P('crystal', 'Crystal', 'Faceted gemstones', ['#e11d48', '#ea580c', '#ca8a04', '#059669', '#0891b2', '#2563eb', '#7c3aed'], 'shard', 0.6, crystal),
  P('metallic', 'Metallic', 'Brushed alloy plates', ['#dc2626', '#d97706', '#a3a3a3', '#16a34a', '#0284c7', '#4f46e5', '#9333ea'], 'spark', 0.35, metallic),
  P('liquid', 'Liquid', 'Glossy fluid droplets', ['#f43f5e', '#fb923c', '#facc15', '#34d399', '#2dd4bf', '#38bdf8', '#e879f9'], 'bubble', 0.4, liquid),
  P('holo', 'Holographic', 'Iridescent prismatic foil', ['#f472b6', '#fb923c', '#fde047', '#86efac', '#67e8f9', '#93c5fd', '#d8b4fe'], 'star', 0.7, holo),
  P('marble', 'Marble', 'Polished veined stone', ['#be123c', '#c2410c', '#a16207', '#15803d', '#0e7490', '#1d4ed8', '#6d28d9'], 'shard', 0.25, marble),
  P('pixel', 'Pixel', 'Retro 8-bit tiles', ['#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8'], 'pixel', 0.2, pixel),
  P('fire', 'Fire', 'Molten, glowing embers', ['#ef4444', '#f97316', '#f59e0b', '#dc2626', '#ea580c', '#b91c1c', '#fb923c'], 'ember', 1, fire),
  P('ice', 'Ice', 'Frosted glacial cubes', ['#38bdf8', '#7dd3fc', '#a5b4fc', '#5eead4', '#93c5fd', '#c4b5fd', '#67e8f9'], 'snow', 0.6, ice),
  P('galaxy', 'Galaxy', 'Tiny universes in every block', ['#ec4899', '#f97316', '#eab308', '#10b981', '#06b6d4', '#6366f1', '#a855f7'], 'star', 0.8, galaxy),
  P('candy', 'Candy', 'Sweet glossy treats', ['#fb7185', '#fdba74', '#fde68a', '#86efac', '#67e8f9', '#a5b4fc', '#f0abfc'], 'bubble', 0.35, candy),
  P('obsidian', 'Obsidian', 'Black glass with coloured rim light', ['#f43f5e', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#6366f1', '#d946ef'], 'glass', 0.7, obsidian),
  P('gold', 'Gold', 'Gilded ingots set with gems', ['#e11d48', '#ea580c', '#facc15', '#16a34a', '#0891b2', '#2563eb', '#9333ea'], 'gold', 0.6, gold),
];

export function getPack(id: string): Pack {
  return PACKS.find((p) => p.id === id) ?? PACKS[0];
}

// ---- Sprite cache -----------------------------------------------------------
const cache = new Map<string, HTMLCanvasElement>();
export const SPRITE_PAD = 0.32;

/** Pre-renders a block at device-pixel size. Returned canvas includes SPRITE_PAD*size padding on each side. */
export function blockSprite(pack: Pack, colorIndex: number, sizePx: number): HTMLCanvasElement {
  const s = Math.max(4, Math.round(sizePx));
  const key = `${pack.id}|${colorIndex}|${s}`;
  let c = cache.get(key);
  if (c) return c;
  const pad = Math.ceil(s * SPRITE_PAD);
  c = document.createElement('canvas');
  c.width = c.height = s + pad * 2;
  const ctx = c.getContext('2d')!;
  ctx.translate(pad, pad);
  if (pack.id !== 'pixel') {
    // soft contact shadow shared by all materials
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = s * 0.16;
    ctx.shadowOffsetY = s * 0.07;
    rr(ctx, s * 0.06, s * 0.06, s * 0.88, s * 0.88, s * 0.2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    ctx.restore();
  } else {
    ctx.imageSmoothingEnabled = false;
  }
  pack.draw(ctx, s, pack.palette[colorIndex % pack.palette.length], colorIndex);
  cache.set(key, c);
  if (cache.size > 600) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  return c;
}
