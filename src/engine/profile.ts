import type { GameMode, GameStats } from './game';

export interface Settings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicMuted: boolean;
  sfxMuted: boolean;
  vibration: boolean;
  linePreview: boolean;
  reducedEffects: boolean;
}

export interface LifetimeStats {
  gamesPlayed: number;
  linesCleared: number;
  cellsPlaced: number;
  totalScore: number;
  highestCombo: number;
  maxLinesAtOnce: number;
  perfectClears: number;
  clears: number;
  highestScore: number; // any mode
  playTimeSec: number;
  dailyCompleted: number;
}

export interface HistoryEntry {
  at: number;
  mode: GameMode;
  score: number;
  lines: number;
  maxCombo: number;
  xp: number;
  label?: string;
}

export interface Profile {
  version: number;
  xp: number;
  bestScore: number; // classic best
  stats: LifetimeStats;
  history: HistoryEntry[];
  challenges: Record<string, { stars: number }>;
  daily: Record<string, { completed: boolean; score: number }>;
  achievements: Record<string, number>;
  unlockedThemes: string[];
  unlockedPacks: string[];
  selectedTheme: string;
  selectedPack: string;
  settings: Settings;
  dailyReward: { lastKey: string; streak: number };
  seenTutorial: boolean;
}

export const PROFILE_VERSION = 1;

export function defaultSettings(): Settings {
  return {
    musicVolume: 0.55,
    sfxVolume: 0.8,
    musicMuted: false,
    sfxMuted: false,
    vibration: true,
    linePreview: true,
    reducedEffects: false,
  };
}

export function defaultProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    xp: 0,
    bestScore: 0,
    stats: {
      gamesPlayed: 0, linesCleared: 0, cellsPlaced: 0, totalScore: 0, highestCombo: 0,
      maxLinesAtOnce: 0, perfectClears: 0, clears: 0, highestScore: 0, playTimeSec: 0, dailyCompleted: 0,
    },
    history: [],
    challenges: {},
    daily: {},
    achievements: {},
    unlockedThemes: ['midnight'],
    unlockedPacks: ['classic'],
    selectedTheme: 'midnight',
    selectedPack: 'classic',
    settings: defaultSettings(),
    dailyReward: { lastKey: '', streak: 0 },
    seenTutorial: false,
  };
}

// ---- XP & levels ------------------------------------------------------------
export const MAX_LEVEL = 99;

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return 150 + (level - 1) * 75;
}

export interface LevelInfo {
  level: number;
  into: number; // xp into current level
  needed: number; // xp needed for next level
  progress: number; // 0..1
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (level < MAX_LEVEL && rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  const needed = xpToNext(level);
  return { level, into: rest, needed, progress: level >= MAX_LEVEL ? 1 : rest / needed };
}

export function xpForGame(score: number, stats: GameStats): number {
  return 10 + Math.floor(score / 25) + stats.linesCleared * 4 + stats.maxCombo * 5 + stats.perfectClears * 40;
}

export function challengesCompleted(p: Profile): number {
  return Object.keys(p.challenges).length;
}

export function totalStars(p: Profile): number {
  return Object.values(p.challenges).reduce((a, c) => a + c.stars, 0);
}
