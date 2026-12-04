import { challengesCompleted, levelInfo, type Profile } from './profile';

export type Requirement =
  | { type: 'default' }
  | { type: 'level'; value: number }
  | { type: 'challenges'; value: number }
  | { type: 'daily'; value: number }
  | { type: 'games'; value: number }
  | { type: 'achievement'; id: string; label: string };

export interface Unlockable {
  id: string;
  name: string;
  req: Requirement;
}

export const THEME_UNLOCKS: readonly Unlockable[] = [
  { id: 'midnight', name: 'Midnight', req: { type: 'default' } },
  { id: 'neon', name: 'Neon City', req: { type: 'level', value: 2 } },
  { id: 'aurora', name: 'Aurora', req: { type: 'level', value: 4 } },
  { id: 'sunset', name: 'Sunset', req: { type: 'level', value: 6 } },
  { id: 'arctic', name: 'Arctic', req: { type: 'challenges', value: 5 } },
  { id: 'cyberpunk', name: 'Cyberpunk', req: { type: 'level', value: 9 } },
  { id: 'emerald', name: 'Emerald', req: { type: 'achievement', id: 'century', label: 'Century Club' } },
  { id: 'galaxy', name: 'Galaxy', req: { type: 'level', value: 12 } },
  { id: 'crimson', name: 'Crimson', req: { type: 'achievement', id: 'combo_master', label: 'Combo Master' } },
  { id: 'golden', name: 'Golden', req: { type: 'level', value: 16 } },
  { id: 'candy', name: 'Candy', req: { type: 'daily', value: 3 } },
  { id: 'obsidian', name: 'Obsidian', req: { type: 'level', value: 20 } },
];

export const PACK_UNLOCKS: readonly Unlockable[] = [
  { id: 'classic', name: 'Classic', req: { type: 'default' } },
  { id: 'neon', name: 'Neon', req: { type: 'level', value: 3 } },
  { id: 'glass', name: 'Glass', req: { type: 'level', value: 5 } },
  { id: 'crystal', name: 'Crystal', req: { type: 'challenges', value: 3 } },
  { id: 'metallic', name: 'Metallic', req: { type: 'level', value: 7 } },
  { id: 'liquid', name: 'Liquid', req: { type: 'games', value: 10 } },
  { id: 'holo', name: 'Holographic', req: { type: 'level', value: 10 } },
  { id: 'marble', name: 'Marble', req: { type: 'challenges', value: 10 } },
  { id: 'pixel', name: 'Pixel', req: { type: 'achievement', id: 'first_clear', label: 'First Clear' } },
  { id: 'fire', name: 'Fire', req: { type: 'achievement', id: 'combo_master', label: 'Combo Master' } },
  { id: 'ice', name: 'Ice', req: { type: 'level', value: 13 } },
  { id: 'galaxy', name: 'Galaxy', req: { type: 'level', value: 15 } },
  { id: 'candy', name: 'Candy', req: { type: 'daily', value: 1 } },
  { id: 'obsidian', name: 'Obsidian', req: { type: 'challenges', value: 20 } },
  { id: 'gold', name: 'Gold', req: { type: 'level', value: 18 } },
];

export function meetsRequirement(p: Profile, req: Requirement): boolean {
  switch (req.type) {
    case 'default': return true;
    case 'level': return levelInfo(p.xp).level >= req.value;
    case 'challenges': return challengesCompleted(p) >= req.value;
    case 'daily': return p.stats.dailyCompleted >= req.value;
    case 'games': return p.stats.gamesPlayed >= req.value;
    case 'achievement': return !!p.achievements[req.id];
  }
}

export function requirementText(req: Requirement): string {
  switch (req.type) {
    case 'default': return 'Unlocked';
    case 'level': return `Reach level ${req.value}`;
    case 'challenges': return `Complete ${req.value} challenges`;
    case 'daily': return `Complete ${req.value} daily challenge${req.value > 1 ? 's' : ''}`;
    case 'games': return `Play ${req.value} games`;
    case 'achievement': return `Earn “${req.label}”`;
  }
}

/** Mutates profile: adds newly met unlocks; returns the ones that are new. */
export function applyUnlocks(p: Profile): { themes: Unlockable[]; packs: Unlockable[] } {
  const themes = THEME_UNLOCKS.filter((t) => !p.unlockedThemes.includes(t.id) && meetsRequirement(p, t.req));
  const packs = PACK_UNLOCKS.filter((t) => !p.unlockedPacks.includes(t.id) && meetsRequirement(p, t.req));
  p.unlockedThemes.push(...themes.map((t) => t.id));
  p.unlockedPacks.push(...packs.map((t) => t.id));
  return { themes, packs };
}
