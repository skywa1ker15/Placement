import { applyAchievements, type Achievement } from './achievements';
import { getChallenge, starsFor } from './challenges';
import { dailyKey } from './daily';
import type { GameMode, GameStats } from './game';
import { levelInfo, xpForGame, type Profile } from './profile';
import { applyUnlocks, type Unlockable } from './unlocks';

export interface GameRecord {
  mode: GameMode;
  score: number;
  stats: GameStats;
  durationSec: number;
  challengeId?: string;
  dailyKey?: string;
  won?: boolean;
}

export interface GameSummary {
  xpEarned: number;
  bonusXp: number;
  newBest: boolean;
  previousBest: number;
  levelBefore: number;
  levelAfter: number;
  achievements: Achievement[];
  themes: Unlockable[];
  packs: Unlockable[];
  stars: number;
  firstClearOfChallenge: boolean;
  dailyRewarded: boolean;
}

/** Mutates `p` with the results of a finished game and returns what changed. */
export function recordGame(p: Profile, g: GameRecord, now = Date.now()): GameSummary {
  const levelBefore = levelInfo(p.xp).level;
  const st = p.stats;
  st.gamesPlayed += 1;
  st.linesCleared += g.stats.linesCleared;
  st.cellsPlaced += g.stats.cellsPlaced;
  st.totalScore += g.score;
  st.highestCombo = Math.max(st.highestCombo, g.stats.maxCombo);
  st.maxLinesAtOnce = Math.max(st.maxLinesAtOnce, g.stats.maxLinesAtOnce);
  st.perfectClears += g.stats.perfectClears;
  st.clears += g.stats.clears;
  st.highestScore = Math.max(st.highestScore, g.score);
  st.playTimeSec += Math.max(0, Math.round(g.durationSec));

  const previousBest = p.bestScore;
  let newBest = false;
  if (g.mode === 'classic' && g.score > p.bestScore) {
    p.bestScore = g.score;
    newBest = previousBest > 0 || g.score > 0;
  }

  let xpEarned = xpForGame(g.score, g.stats);
  let bonusXp = 0;
  let stars = 0;
  let firstClearOfChallenge = false;
  let dailyRewarded = false;

  if (g.mode === 'challenge' && g.challengeId && g.won) {
    const ch = getChallenge(g.challengeId);
    if (ch) {
      stars = starsFor(g.stats.moves, ch.moveLimit);
      const prev = p.challenges[ch.id];
      firstClearOfChallenge = !prev;
      if (!prev) bonusXp += ch.xp;
      else if (stars > prev.stars) bonusXp += Math.round(ch.xp * 0.25 * (stars - prev.stars));
      p.challenges[ch.id] = { stars: Math.max(stars, prev?.stars ?? 0) };
    }
  }
  if (g.mode === 'daily' && g.dailyKey) {
    const prev = p.daily[g.dailyKey];
    const bestScore = Math.max(prev?.score ?? 0, g.score);
    if (g.won && !prev?.completed) {
      dailyRewarded = true;
      bonusXp += 250;
      st.dailyCompleted += 1;
    }
    p.daily[g.dailyKey] = { completed: !!(prev?.completed || g.won), score: bestScore };
    pruneDaily(p);
  }
  xpEarned += bonusXp;
  p.xp += xpEarned;

  p.history.unshift({ at: now, mode: g.mode, score: g.score, lines: g.stats.linesCleared, maxCombo: g.stats.maxCombo, xp: xpEarned, label: g.challengeId ?? g.dailyKey });
  p.history = p.history.slice(0, 30);

  const achievements = applyAchievements(p, now);
  const unlocks = applyUnlocks(p);
  // Unlocks can enable collection achievements (and vice versa).
  const more = applyAchievements(p, now);
  const moreUnlocks = applyUnlocks(p);
  return {
    xpEarned, bonusXp, newBest, previousBest,
    levelBefore, levelAfter: levelInfo(p.xp).level,
    achievements: [...achievements, ...more],
    themes: [...unlocks.themes, ...moreUnlocks.themes],
    packs: [...unlocks.packs, ...moreUnlocks.packs],
    stars, firstClearOfChallenge, dailyRewarded,
  };
}

function pruneDaily(p: Profile) {
  const keys = Object.keys(p.daily).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete p.daily[k];
}

export const DAILY_REWARD_BASE = 50;

/** Daily login reward; streak grows on consecutive days (max 7). Returns XP granted or 0 if already claimed. */
export function claimDailyReward(p: Profile, now = new Date()): number {
  const key = dailyKey(now);
  if (p.dailyReward.lastKey === key) return 0;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  const consecutive = p.dailyReward.lastKey === dailyKey(y);
  p.dailyReward.streak = consecutive ? Math.min(7, p.dailyReward.streak + 1) : 1;
  p.dailyReward.lastKey = key;
  const xp = DAILY_REWARD_BASE + (p.dailyReward.streak - 1) * 15;
  p.xp += xp;
  return xp;
}

export function canClaimDailyReward(p: Profile, now = new Date()): boolean {
  return p.dailyReward.lastKey !== dailyKey(now);
}

/** Apply achievements & unlocks outside of a game (e.g. after claiming XP). */
export function refreshProgress(p: Profile): { achievements: Achievement[]; themes: Unlockable[]; packs: Unlockable[] } {
  const achievements = applyAchievements(p);
  const u = applyUnlocks(p);
  const more = applyAchievements(p);
  const u2 = applyUnlocks(p);
  return { achievements: [...achievements, ...more], themes: [...u.themes, ...u2.themes], packs: [...u.packs, ...u2.packs] };
}
