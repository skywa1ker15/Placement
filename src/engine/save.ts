import { defaultProfile, defaultSettings, PROFILE_VERSION, type Profile } from './profile';
import { THEME_UNLOCKS, PACK_UNLOCKS } from './unlocks';

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'placement.profile';
export const BACKUP_KEY = 'placement.profile.backup';
export const CORRUPT_KEY = 'placement.profile.corrupt';

const num = (v: unknown, d: number, min = -Infinity, max = Infinity) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d;
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Merge arbitrary (possibly old / partial / corrupted) data onto a valid profile. */
export function sanitizeProfile(raw: unknown): Profile {
  const d = defaultProfile();
  const r = obj(raw);
  const st = obj(r.stats);
  const set = obj(r.settings);
  const ds = defaultSettings();
  const themeIds = THEME_UNLOCKS.map((t) => t.id);
  const packIds = PACK_UNLOCKS.map((t) => t.id);
  const idList = (v: unknown, valid: string[], base: string[]) => {
    const arr = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && valid.includes(x)) : [];
    return [...new Set([...base, ...arr])];
  };
  const p: Profile = {
    version: PROFILE_VERSION,
    xp: num(r.xp, 0, 0),
    bestScore: num(r.bestScore, 0, 0),
    stats: Object.fromEntries(
      Object.entries(d.stats).map(([k, v]) => [k, num(st[k], v, 0)]),
    ) as unknown as Profile['stats'],
    history: Array.isArray(r.history)
      ? (r.history as unknown[]).filter((h) => h && typeof h === 'object' && typeof (h as { score?: unknown }).score === 'number').slice(0, 30) as Profile['history']
      : [],
    challenges: {},
    daily: {},
    achievements: {},
    unlockedThemes: idList(r.unlockedThemes, themeIds, d.unlockedThemes),
    unlockedPacks: idList(r.unlockedPacks, packIds, d.unlockedPacks),
    selectedTheme: str(r.selectedTheme, d.selectedTheme),
    selectedPack: str(r.selectedPack, d.selectedPack),
    settings: {
      musicVolume: num(set.musicVolume, ds.musicVolume, 0, 1),
      sfxVolume: num(set.sfxVolume, ds.sfxVolume, 0, 1),
      musicMuted: bool(set.musicMuted, ds.musicMuted),
      sfxMuted: bool(set.sfxMuted, ds.sfxMuted),
      vibration: bool(set.vibration, ds.vibration),
      linePreview: bool(set.linePreview, ds.linePreview),
      reducedEffects: bool(set.reducedEffects, ds.reducedEffects),
    },
    dailyReward: {
      lastKey: str(obj(r.dailyReward).lastKey, ''),
      streak: num(obj(r.dailyReward).streak, 0, 0, 365),
    },
    seenTutorial: bool(r.seenTutorial, false),
  };
  for (const [k, v] of Object.entries(obj(r.challenges))) {
    const stars = num(obj(v).stars, 0, 0, 3);
    if (/^c\d\d$/.test(k) && stars > 0) p.challenges[k] = { stars };
  }
  for (const [k, v] of Object.entries(obj(r.daily))) {
    if (/^\d{4}-\d\d-\d\d$/.test(k)) p.daily[k] = { completed: bool(obj(v).completed, false), score: num(obj(v).score, 0, 0) };
  }
  for (const [k, v] of Object.entries(obj(r.achievements))) {
    if (typeof v === 'number') p.achievements[k] = v;
  }
  if (!p.unlockedThemes.includes(p.selectedTheme)) p.selectedTheme = d.selectedTheme;
  if (!p.unlockedPacks.includes(p.selectedPack)) p.selectedPack = d.selectedPack;
  return p;
}

export function loadProfile(kv: KV): Profile {
  let raw: string | null = null;
  try {
    raw = kv.getItem(SAVE_KEY);
  } catch {
    return defaultProfile();
  }
  if (raw == null) {
    // Fall back to the last good backup if the main slot vanished.
    const backup = safeGet(kv, BACKUP_KEY);
    if (backup) {
      try { return sanitizeProfile(JSON.parse(backup)); } catch { /* ignore */ }
    }
    return defaultProfile();
  }
  try {
    return sanitizeProfile(JSON.parse(raw));
  } catch {
    // Corrupted JSON: keep a copy for diagnostics, try the backup, never silently wipe.
    try { kv.setItem(CORRUPT_KEY, raw); } catch { /* ignore */ }
    const backup = safeGet(kv, BACKUP_KEY);
    if (backup) {
      try { return sanitizeProfile(JSON.parse(backup)); } catch { /* ignore */ }
    }
    return defaultProfile();
  }
}

function safeGet(kv: KV, key: string): string | null {
  try { return kv.getItem(key); } catch { return null; }
}

export function saveProfile(kv: KV, p: Profile): boolean {
  try {
    const json = JSON.stringify(p);
    const prev = kv.getItem(SAVE_KEY);
    if (prev) {
      try { JSON.parse(prev); kv.setItem(BACKUP_KEY, prev); } catch { /* don't back up corrupt data */ }
    }
    kv.setItem(SAVE_KEY, json);
    return true;
  } catch {
    return false;
  }
}

export function memoryKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k)! : null),
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}
