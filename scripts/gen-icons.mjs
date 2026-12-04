// Generates the PLACEMENT app icon, adaptive icon layers, splash screens and web icons from SVG.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const cells = [
  [0, 0, '#7c5cff'], [0, 1, '#5b8cff'], [0, 2, '#38c6ff'],
  [1, 0, '#a35cff'], [1, 2, '#2ee6d6'],
  [2, 0, '#ff5ca8'], [2, 1, '#ff7a6b'], [2, 2, '#ffb84d'],
];

/** The brand mark drawn into a box of `size` at (x, y). */
function mark(x, y, size, glow = true) {
  const s = size / 120;
  const blocks = cells.map(([r, c, col]) => {
    const bx = 14 + c * 32, by = 14 + r * 32;
    return `<rect x="${bx}" y="${by}" width="28" height="28" rx="7" fill="${col}"/>
      <rect x="${bx}" y="${by}" width="28" height="28" rx="7" fill="url(#hi)"/>
      <rect x="${bx + 0.6}" y="${by + 0.6}" width="26.8" height="26.8" rx="6.5" fill="none" stroke="#fff" stroke-opacity="0.25" stroke-width="1"/>`;
  }).join('');
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${glow ? '<circle cx="60" cy="60" r="44" fill="url(#halo)"/>' : ''}
    ${blocks}
    <circle cx="60" cy="60" r="27" fill="url(#glow)"/>
    <rect x="46" y="46" width="28" height="28" rx="7" fill="url(#core)"/>
    <rect x="46.6" y="46.6" width="26.8" height="26.8" rx="6.5" fill="none" stroke="#fff" stroke-width="1.4"/>
  </g>`;
}

const defs = `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#231a52"/><stop offset="0.55" stop-color="#110d2a"/><stop offset="1" stop-color="#06060f"/></linearGradient>
  <radialGradient id="bgglow" cx="0.5" cy="0.42" r="0.6"><stop offset="0" stop-color="#6d4dff" stop-opacity="0.55"/><stop offset="1" stop-color="#6d4dff" stop-opacity="0"/></radialGradient>
  <linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.45" stop-color="#c9b8ff" stop-opacity="0.5"/><stop offset="1" stop-color="#7c5cff" stop-opacity="0"/></radialGradient>
  <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8b6dff" stop-opacity="0.45"/><stop offset="1" stop-color="#8b6dff" stop-opacity="0"/></radialGradient>
  <linearGradient id="core" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dcd0ff"/></linearGradient>
</defs>`;

const fullIcon = (n, round = false) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 1024 1024">${defs}
  ${round ? '<circle cx="512" cy="512" r="512" fill="url(#bg)"/><circle cx="512" cy="512" r="512" fill="url(#bgglow)"/>'
    : '<rect width="1024" height="1024" rx="230" fill="url(#bg)"/><rect width="1024" height="1024" rx="230" fill="url(#bgglow)"/>'}
  ${mark(162, 162, 700)}
</svg>`;
const foreground = (n) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 432 432">${defs}${mark(96, 96, 240)}</svg>`;
const splash = (w, h) => {
  const m = Math.min(w, h) * 0.34;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}
  <rect width="${w}" height="${h}" fill="#07080c"/>
  <circle cx="${w / 2}" cy="${h / 2}" r="${Math.max(w, h) * 0.45}" fill="url(#bgglow)" opacity="0.6"/>
  ${mark(w / 2 - m / 2, h / 2 - m / 2, m)}
</svg>`;
};

function png(svg, out) {
  mkdirSync(dirname(out), { recursive: true });
  const r = new Resvg(svg, { fitTo: { mode: 'original' } });
  writeFileSync(out, r.render().asPng());
}

// Web / store icons
png(fullIcon(192), join(root, 'public/icon-192.png'));
png(fullIcon(512), join(root, 'public/icon-512.png'));
png(fullIcon(1024), join(root, 'branding/icon-1024.png'));
writeFileSync(join(root, 'branding/icon.svg'), fullIcon(1024));
png(splash(1080, 1920), join(root, 'branding/splash-1080x1920.png'));

const res = join(root, 'android/app/src/main/res');
if (existsSync(res)) {
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    png(fullIcon(Math.round(48 * k)), join(res, `mipmap-${d}/ic_launcher.png`));
    png(fullIcon(Math.round(48 * k), true), join(res, `mipmap-${d}/ic_launcher_round.png`));
    png(foreground(Math.round(108 * k)), join(res, `mipmap-${d}/ic_launcher_foreground.png`));
    png(splash(Math.round(320 * k), Math.round(480 * k)), join(res, `drawable-port-${d}/splash.png`));
    png(splash(Math.round(480 * k), Math.round(320 * k)), join(res, `drawable-land-${d}/splash.png`));
  }
  png(splash(480, 800), join(res, 'drawable/splash.png'));
  console.log('Android resources updated');
}
console.log('Icons generated');
