export type AmbientKind = 'dust' | 'neon' | 'aurora' | 'sunset' | 'snow' | 'rain' | 'motes' | 'stars' | 'embers' | 'gold' | 'bubbles' | 'glass';

export interface Theme {
  id: string;
  name: string;
  tagline: string;
  bg: [string, string, string];
  orbs: [string, string, string];
  ambient: AmbientKind;
  ambientColors: string[];
  boardFill: string;
  boardEdge: string;
  boardEdgeGlow: string;
  cellFill: string;
  cellEdge: string;
  accent: string;
  accent2: string;
  text: string;
  textDim: string;
  glass: string;
  glassEdge: string;
  flash: string;
  /** suggested companion pack for the preview */
  previewPack: string;
  music: { root: number; mode: 'minor' | 'major' | 'dorian' | 'lydian'; brightness: number };
}

export const THEMES: readonly Theme[] = [
  {
    id: 'midnight', name: 'Midnight', tagline: 'Charcoal calm, silver light',
    bg: ['#0f1218', '#0a0c11', '#06070a'], orbs: ['#3b4a66', '#2a3346', '#606b80'],
    ambient: 'dust', ambientColors: ['#cbd5e1', '#94a3b8'],
    boardFill: 'rgba(22,27,36,0.82)', boardEdge: 'rgba(203,213,225,0.16)', boardEdgeGlow: '#94a3b8',
    cellFill: 'rgba(148,163,184,0.06)', cellEdge: 'rgba(203,213,225,0.07)',
    accent: '#e2e8f0', accent2: '#94a3b8', text: '#f1f5f9', textDim: '#94a3b8',
    glass: 'rgba(30,36,48,0.55)', glassEdge: 'rgba(226,232,240,0.12)', flash: '#e2e8f0', previewPack: 'classic',
    music: { root: 57, mode: 'minor', brightness: 0.45 },
  },
  {
    id: 'neon', name: 'Neon City', tagline: 'Electric nights, endless glow',
    bg: ['#140a2e', '#0b0720', '#05030f'], orbs: ['#7c3aed', '#db2777', '#2563eb'],
    ambient: 'neon', ambientColors: ['#f472b6', '#818cf8', '#22d3ee'],
    boardFill: 'rgba(16,10,40,0.82)', boardEdge: 'rgba(244,114,182,0.45)', boardEdgeGlow: '#ec4899',
    cellFill: 'rgba(129,140,248,0.07)', cellEdge: 'rgba(129,140,248,0.16)',
    accent: '#f472b6', accent2: '#818cf8', text: '#fdf4ff', textDim: '#c4b5fd',
    glass: 'rgba(40,20,80,0.5)', glassEdge: 'rgba(244,114,182,0.3)', flash: '#f9a8d4', previewPack: 'neon',
    music: { root: 52, mode: 'dorian', brightness: 0.7 },
  },
  {
    id: 'aurora', name: 'Aurora', tagline: 'Northern lights in motion',
    bg: ['#06222a', '#071824', '#050b16'], orbs: ['#10b981', '#3b82f6', '#8b5cf6'],
    ambient: 'aurora', ambientColors: ['#34d399', '#60a5fa', '#a78bfa'],
    boardFill: 'rgba(6,24,34,0.78)', boardEdge: 'rgba(52,211,153,0.32)', boardEdgeGlow: '#34d399',
    cellFill: 'rgba(96,165,250,0.06)', cellEdge: 'rgba(52,211,153,0.12)',
    accent: '#5eead4', accent2: '#a78bfa', text: '#ecfeff', textDim: '#99f6e4',
    glass: 'rgba(8,40,52,0.5)', glassEdge: 'rgba(94,234,212,0.25)', flash: '#a7f3d0', previewPack: 'glass',
    music: { root: 55, mode: 'lydian', brightness: 0.6 },
  },
  {
    id: 'sunset', name: 'Sunset', tagline: 'Golden hour, warm horizons',
    bg: ['#3b1240', '#2a0d2e', '#13061a'], orbs: ['#f97316', '#ec4899', '#facc15'],
    ambient: 'sunset', ambientColors: ['#fdba74', '#f9a8d4', '#fde68a'],
    boardFill: 'rgba(42,12,40,0.78)', boardEdge: 'rgba(253,186,116,0.4)', boardEdgeGlow: '#fb923c',
    cellFill: 'rgba(253,186,116,0.07)', cellEdge: 'rgba(249,168,212,0.13)',
    accent: '#fdba74', accent2: '#f472b6', text: '#fff7ed', textDim: '#fecdd3',
    glass: 'rgba(70,20,50,0.5)', glassEdge: 'rgba(253,186,116,0.28)', flash: '#fed7aa', previewPack: 'liquid',
    music: { root: 53, mode: 'major', brightness: 0.65 },
  },
  {
    id: 'arctic', name: 'Arctic', tagline: 'Frozen silence, crystal air',
    bg: ['#16324a', '#0e2236', '#081422'], orbs: ['#7dd3fc', '#e0f2fe', '#38bdf8'],
    ambient: 'snow', ambientColors: ['#ffffff', '#e0f2fe'],
    boardFill: 'rgba(14,36,56,0.72)', boardEdge: 'rgba(224,242,254,0.4)', boardEdgeGlow: '#bae6fd',
    cellFill: 'rgba(224,242,254,0.07)', cellEdge: 'rgba(224,242,254,0.14)',
    accent: '#bae6fd', accent2: '#ffffff', text: '#f0f9ff', textDim: '#bae6fd',
    glass: 'rgba(30,64,96,0.45)', glassEdge: 'rgba(224,242,254,0.3)', flash: '#ffffff', previewPack: 'ice',
    music: { root: 59, mode: 'lydian', brightness: 0.8 },
  },
  {
    id: 'cyberpunk', name: 'Cyberpunk', tagline: 'Chrome, rain and neon signs',
    bg: ['#1a0f05', '#0d0a14', '#04040a'], orbs: ['#facc15', '#06b6d4', '#e11d48'],
    ambient: 'rain', ambientColors: ['#22d3ee', '#facc15'],
    boardFill: 'rgba(10,10,18,0.86)', boardEdge: 'rgba(250,204,21,0.55)', boardEdgeGlow: '#facc15',
    cellFill: 'rgba(34,211,238,0.05)', cellEdge: 'rgba(34,211,238,0.16)',
    accent: '#facc15', accent2: '#22d3ee', text: '#fefce8', textDim: '#67e8f9',
    glass: 'rgba(20,20,30,0.6)', glassEdge: 'rgba(250,204,21,0.35)', flash: '#fef08a', previewPack: 'holo',
    music: { root: 50, mode: 'minor', brightness: 0.75 },
  },
  {
    id: 'emerald', name: 'Emerald', tagline: 'Deep jade, gilded edges',
    bg: ['#04261c', '#031a14', '#020d0a'], orbs: ['#059669', '#ca8a04', '#065f46'],
    ambient: 'motes', ambientColors: ['#fcd34d', '#6ee7b7'],
    boardFill: 'rgba(3,30,22,0.82)', boardEdge: 'rgba(252,211,77,0.45)', boardEdgeGlow: '#d4a017',
    cellFill: 'rgba(110,231,183,0.06)', cellEdge: 'rgba(252,211,77,0.12)',
    accent: '#fcd34d', accent2: '#34d399', text: '#ecfdf5', textDim: '#a7f3d0',
    glass: 'rgba(6,48,36,0.5)', glassEdge: 'rgba(252,211,77,0.3)', flash: '#fde68a', previewPack: 'marble',
    music: { root: 56, mode: 'dorian', brightness: 0.5 },
  },
  {
    id: 'galaxy', name: 'Galaxy', tagline: 'Nebulae and distant stars',
    bg: ['#120a2a', '#0a0620', '#03020a'], orbs: ['#6d28d9', '#0ea5e9', '#c026d3'],
    ambient: 'stars', ambientColors: ['#ffffff', '#c4b5fd', '#7dd3fc'],
    boardFill: 'rgba(12,8,32,0.76)', boardEdge: 'rgba(196,181,253,0.35)', boardEdgeGlow: '#a78bfa',
    cellFill: 'rgba(196,181,253,0.06)', cellEdge: 'rgba(125,211,252,0.12)',
    accent: '#c4b5fd', accent2: '#7dd3fc', text: '#f5f3ff', textDim: '#c4b5fd',
    glass: 'rgba(30,20,70,0.5)', glassEdge: 'rgba(196,181,253,0.28)', flash: '#e9d5ff', previewPack: 'galaxy',
    music: { root: 54, mode: 'lydian', brightness: 0.55 },
  },
  {
    id: 'crimson', name: 'Crimson', tagline: 'Smouldering red intensity',
    bg: ['#2a0508', '#1a0306', '#0a0103'], orbs: ['#dc2626', '#9f1239', '#f97316'],
    ambient: 'embers', ambientColors: ['#f87171', '#fb923c', '#fecaca'],
    boardFill: 'rgba(30,4,8,0.82)', boardEdge: 'rgba(248,113,113,0.45)', boardEdgeGlow: '#ef4444',
    cellFill: 'rgba(248,113,113,0.06)', cellEdge: 'rgba(248,113,113,0.13)',
    accent: '#f87171', accent2: '#fb923c', text: '#fef2f2', textDim: '#fca5a5',
    glass: 'rgba(60,8,16,0.5)', glassEdge: 'rgba(248,113,113,0.3)', flash: '#fecaca', previewPack: 'fire',
    music: { root: 50, mode: 'minor', brightness: 0.55 },
  },
  {
    id: 'golden', name: 'Golden', tagline: 'Black lacquer and pure gold',
    bg: ['#17130a', '#0d0b07', '#050403'], orbs: ['#b8860b', '#facc15', '#78350f'],
    ambient: 'gold', ambientColors: ['#fde68a', '#f59e0b'],
    boardFill: 'rgba(16,13,8,0.86)', boardEdge: 'rgba(250,204,21,0.55)', boardEdgeGlow: '#eab308',
    cellFill: 'rgba(250,204,21,0.05)', cellEdge: 'rgba(250,204,21,0.12)',
    accent: '#facc15', accent2: '#fde68a', text: '#fefce8', textDim: '#d6b25e',
    glass: 'rgba(30,24,12,0.6)', glassEdge: 'rgba(250,204,21,0.32)', flash: '#fef3c7', previewPack: 'gold',
    music: { root: 57, mode: 'dorian', brightness: 0.6 },
  },
  {
    id: 'candy', name: 'Candy', tagline: 'Sweet pastels, playful pop',
    bg: ['#3a1d4f', '#2b1640', '#1b0d2b'], orbs: ['#f9a8d4', '#a5f3fc', '#fde68a'],
    ambient: 'bubbles', ambientColors: ['#fbcfe8', '#a5f3fc', '#fef08a', '#c4b5fd'],
    boardFill: 'rgba(60,30,80,0.7)', boardEdge: 'rgba(251,207,232,0.5)', boardEdgeGlow: '#f9a8d4',
    cellFill: 'rgba(251,207,232,0.09)', cellEdge: 'rgba(251,207,232,0.16)',
    accent: '#f9a8d4', accent2: '#a5f3fc', text: '#fff1f2', textDim: '#fbcfe8',
    glass: 'rgba(90,40,110,0.45)', glassEdge: 'rgba(251,207,232,0.35)', flash: '#fce7f3', previewPack: 'candy',
    music: { root: 60, mode: 'major', brightness: 0.85 },
  },
  {
    id: 'obsidian', name: 'Obsidian', tagline: 'Black glass, quiet reflections',
    bg: ['#0b0b0e', '#060608', '#020203'], orbs: ['#3f3f46', '#1e1b4b', '#52525b'],
    ambient: 'glass', ambientColors: ['#e4e4e7', '#a1a1aa'],
    boardFill: 'rgba(10,10,12,0.9)', boardEdge: 'rgba(228,228,231,0.22)', boardEdgeGlow: '#a1a1aa',
    cellFill: 'rgba(255,255,255,0.035)', cellEdge: 'rgba(255,255,255,0.07)',
    accent: '#f4f4f5', accent2: '#a5b4fc', text: '#fafafa', textDim: '#a1a1aa',
    glass: 'rgba(24,24,27,0.6)', glassEdge: 'rgba(244,244,245,0.14)', flash: '#ffffff', previewPack: 'obsidian',
    music: { root: 49, mode: 'minor', brightness: 0.35 },
  },
];

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
