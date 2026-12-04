import { describe, expect, it } from 'vitest';
import { CHALLENGES, challengeBoard, challengeStatus, isChallengeUnlocked, starsFor } from '../src/engine/challenges';
import { dailyChallenge, dailyKey } from '../src/engine/daily';
import { findCompleteLines } from '../src/engine/board';
import { emptyStats, newGame, placePiece, hasAnyMove } from '../src/engine/game';
import { defaultProfile, levelInfo, xpToNext } from '../src/engine/profile';
import { claimDailyReward, recordGame, canClaimDailyReward } from '../src/engine/progression';
import { ACHIEVEMENTS, applyAchievements } from '../src/engine/achievements';
import { applyUnlocks, PACK_UNLOCKS, THEME_UNLOCKS } from '../src/engine/unlocks';
import { loadProfile, memoryKV, saveProfile, SAVE_KEY, BACKUP_KEY, CORRUPT_KEY, sanitizeProfile } from '../src/engine/save';

const stats = (o: Partial<ReturnType<typeof emptyStats>>) => ({ ...emptyStats(), ...o });

describe('challenges', () => {
  it('has at least 30 well-formed challenges', () => {
    expect(CHALLENGES.length).toBeGreaterThanOrEqual(30);
    for (const c of CHALLENGES) {
      expect(c.goal.target).toBeGreaterThan(0);
      expect(c.moveLimit).toBeGreaterThan(0);
      const b = challengeBoard(c);
      const l = findCompleteLines(b);
      expect(l.rows.length + l.cols.length, c.id).toBe(0);
      const g = newGame({ mode: 'challenge', board: b, seed: c.seed });
      expect(g.over, c.id).toBe(false);
    }
  });
  it('evaluates completion and failure', () => {
    const goal = { type: 'lines' as const, target: 2 };
    expect(challengeStatus(goal, 10, 0, stats({ linesCleared: 2, moves: 4 }), false)).toBe('won');
    expect(challengeStatus(goal, 10, 0, stats({ linesCleared: 1, moves: 10 }), false)).toBe('lost');
    expect(challengeStatus(goal, 10, 0, stats({ linesCleared: 1, moves: 3 }), true)).toBe('lost');
    expect(challengeStatus(goal, 10, 0, stats({ linesCleared: 1, moves: 3 }), false)).toBe('playing');
    expect(challengeStatus({ type: 'score', target: 500 }, 10, 600, stats({}), false)).toBe('won');
    expect(challengeStatus({ type: 'multi', target: 3 }, 10, 0, stats({ maxLinesAtOnce: 3 }), false)).toBe('won');
    expect(challengeStatus({ type: 'combos', target: 2 }, 10, 0, stats({ combosHit: 2 }), false)).toBe('won');
    expect(challengeStatus({ type: 'perfect', target: 1 }, 10, 0, stats({ perfectClears: 1 }), false)).toBe('won');
  });
  it('awards stars and unlocks sequentially', () => {
    expect(starsFor(6, 10)).toBe(3);
    expect(starsFor(8, 10)).toBe(2);
    expect(starsFor(10, 10)).toBe(1);
    expect(isChallengeUnlocked(0, {})).toBe(true);
    expect(isChallengeUnlocked(1, {})).toBe(false);
    expect(isChallengeUnlocked(1, { c01: { stars: 1 } })).toBe(true);
  });
  it('clean sweep challenge is solvable with a perfect clear', () => {
    const c = CHALLENGES.find((x) => x.goal.type === 'perfect')!;
    const g = newGame({ mode: 'challenge', board: challengeBoard(c), seed: c.seed });
    g.tray = [{ uid: 1, shapeId: 'v2', color: 0 }, null, null];
    const r = placePiece(g, 0, 6, 7);
    expect(r.result.perfect).toBe(true);
  });
});

describe('daily challenge', () => {
  it('is consistent for the same day and differs across days', () => {
    const a = dailyChallenge('2026-12-04');
    const b = dailyChallenge('2026-12-04');
    expect(a).toEqual(b);
    expect(newGame({ seed: a.seed, board: a.board }).tray).toEqual(newGame({ seed: b.seed, board: b.board }).tray);
    const keys = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'];
    expect(keys.some((k) => dailyChallenge(k).seed !== a.seed)).toBe(true);
  });
  it('never starts with complete lines', () => {
    for (let d = 1; d <= 28; d++) {
      const dc = dailyChallenge(`2027-02-${String(d).padStart(2, '0')}`);
      const l = findCompleteLines(dc.board);
      expect(l.rows.length + l.cols.length).toBe(0);
      expect(hasAnyMove(newGame({ seed: dc.seed, board: dc.board }))).toBe(true);
    }
  });
  it('formats local date keys', () => {
    expect(dailyKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('rewards XP once per day', () => {
    const p = defaultProfile();
    const s1 = recordGame(p, { mode: 'daily', score: 2000, stats: stats({}), durationSec: 60, dailyKey: '2026-12-04', won: true });
    expect(s1.dailyRewarded).toBe(true);
    const xpAfter = p.xp;
    const s2 = recordGame(p, { mode: 'daily', score: 2000, stats: stats({}), durationSec: 60, dailyKey: '2026-12-04', won: true });
    expect(s2.dailyRewarded).toBe(false);
    expect(s2.bonusXp).toBe(0);
    expect(p.stats.dailyCompleted).toBe(1);
    expect(p.xp - xpAfter).toBeLessThan(s1.xpEarned);
  });
});

describe('xp & levels', () => {
  it('computes levels from xp', () => {
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(xpToNext(1) - 1).level).toBe(1);
    expect(levelInfo(xpToNext(1)).level).toBe(2);
    expect(levelInfo(xpToNext(1) + xpToNext(2)).level).toBe(3);
    const li = levelInfo(xpToNext(1) + 10);
    expect(li.into).toBe(10);
    expect(li.progress).toBeCloseTo(10 / xpToNext(2));
  });
  it('records classic games, best score and xp', () => {
    const p = defaultProfile();
    const s = recordGame(p, { mode: 'classic', score: 3000, stats: stats({ linesCleared: 10, maxCombo: 3, cellsPlaced: 80 }), durationSec: 120 });
    expect(p.bestScore).toBe(3000);
    expect(s.newBest).toBe(true);
    expect(s.xpEarned).toBe(10 + 120 + 40 + 15);
    expect(p.stats.gamesPlayed).toBe(1);
    expect(p.history[0].score).toBe(3000);
    const s2 = recordGame(p, { mode: 'classic', score: 100, stats: stats({}), durationSec: 10 });
    expect(s2.newBest).toBe(false);
    expect(p.bestScore).toBe(3000);
  });
  it('rewards challenge completion once and upgrades stars', () => {
    const p = defaultProfile();
    const c = CHALLENGES[0];
    const s1 = recordGame(p, { mode: 'challenge', challengeId: c.id, won: true, score: 100, stats: stats({ moves: c.moveLimit }), durationSec: 30 });
    expect(s1.firstClearOfChallenge).toBe(true);
    expect(s1.bonusXp).toBe(c.xp);
    expect(p.challenges[c.id].stars).toBe(1);
    const s2 = recordGame(p, { mode: 'challenge', challengeId: c.id, won: true, score: 100, stats: stats({ moves: 1 }), durationSec: 30 });
    expect(s2.firstClearOfChallenge).toBe(false);
    expect(p.challenges[c.id].stars).toBe(3);
    expect(s2.bonusXp).toBeGreaterThan(0);
    const s3 = recordGame(p, { mode: 'challenge', challengeId: c.id, won: false, score: 0, stats: stats({}), durationSec: 5 });
    expect(s3.bonusXp).toBe(0);
  });
  it('daily login reward with streak', () => {
    const p = defaultProfile();
    const d1 = new Date(2026, 11, 1, 10);
    expect(claimDailyReward(p, d1)).toBe(50);
    expect(canClaimDailyReward(p, d1)).toBe(false);
    expect(claimDailyReward(p, d1)).toBe(0);
    expect(claimDailyReward(p, new Date(2026, 11, 2, 9))).toBe(65);
    expect(claimDailyReward(p, new Date(2026, 11, 5, 9))).toBe(50); // streak reset
  });
});

describe('achievements & unlocks', () => {
  it('has 25+ unique achievements', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(25);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
  it('unlocks achievements once', () => {
    const p = defaultProfile();
    p.stats.cellsPlaced = 5; p.stats.linesCleared = 1;
    const a = applyAchievements(p);
    expect(a.map((x) => x.id)).toEqual(expect.arrayContaining(['first_place', 'first_clear']));
    expect(applyAchievements(p)).toEqual([]);
  });
  it('unlocks themes and packs by level, achievements and challenges', () => {
    expect(THEME_UNLOCKS.length).toBeGreaterThanOrEqual(12);
    expect(PACK_UNLOCKS.length).toBeGreaterThanOrEqual(15);
    const p = defaultProfile();
    expect(applyUnlocks(p)).toEqual({ themes: [], packs: [] });
    p.xp = 100000;
    const u = applyUnlocks(p);
    expect(u.themes.map((t) => t.id)).toEqual(expect.arrayContaining(['neon', 'aurora', 'obsidian']));
    expect(p.unlockedThemes).not.toContain('emerald');
    p.achievements.century = 1;
    p.achievements.combo_master = 1;
    p.achievements.first_clear = 1;
    const u2 = applyUnlocks(p);
    expect(u2.themes.map((t) => t.id)).toEqual(expect.arrayContaining(['emerald', 'crimson']));
    expect(u2.packs.map((t) => t.id)).toEqual(expect.arrayContaining(['pixel', 'fire']));
    for (let i = 0; i < 20; i++) p.challenges[CHALLENGES[i].id] = { stars: 1 };
    expect(applyUnlocks(p).packs.map((x) => x.id)).toEqual(expect.arrayContaining(['crystal', 'marble', 'obsidian']));
  });
  it('recordGame surfaces fresh unlocks', () => {
    const p = defaultProfile();
    const s = recordGame(p, { mode: 'classic', score: 6000, stats: stats({ linesCleared: 40, cellsPlaced: 300, maxCombo: 5, maxLinesAtOnce: 3 }), durationSec: 300 });
    const ids = s.achievements.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['first_place', 'first_clear', 'combo_master', 'high_scorer', 'triple']));
    expect(s.themes.map((t) => t.id)).toContain('crimson');
    expect(s.levelAfter).toBeGreaterThan(s.levelBefore);
  });
});

describe('save system', () => {
  it('round-trips a profile', () => {
    const kv = memoryKV();
    const p = defaultProfile();
    p.xp = 1234; p.bestScore = 999; p.selectedTheme = 'midnight'; p.challenges.c01 = { stars: 2 };
    expect(saveProfile(kv, p)).toBe(true);
    expect(loadProfile(kv)).toEqual(p);
  });
  it('returns defaults when empty', () => {
    expect(loadProfile(memoryKV())).toEqual(defaultProfile());
  });
  it('recovers from corrupted data via backup without wiping it', () => {
    const kv = memoryKV();
    const p = defaultProfile(); p.xp = 500;
    saveProfile(kv, p);
    p.xp = 700;
    saveProfile(kv, p); // backup now holds xp=500
    kv.setItem(SAVE_KEY, '{not json');
    const loaded = loadProfile(kv);
    expect(loaded.xp).toBe(500);
    expect(kv.getItem(CORRUPT_KEY)).toBe('{not json');
    expect(kv.getItem(BACKUP_KEY)).not.toBeNull();
  });
  it('migrates partial / outdated data safely', () => {
    const p = sanitizeProfile({ xp: 50, stats: { gamesPlayed: 'x', linesCleared: 7 }, unlockedThemes: ['neon', 'bogus'], selectedTheme: 'bogus', settings: { sfxVolume: 4 } });
    expect(p.xp).toBe(50);
    expect(p.stats.gamesPlayed).toBe(0);
    expect(p.stats.linesCleared).toBe(7);
    expect(p.unlockedThemes).toEqual(['midnight', 'neon']);
    expect(p.selectedTheme).toBe('midnight');
    expect(p.settings.sfxVolume).toBe(1);
    expect(sanitizeProfile(null)).toEqual(defaultProfile());
    expect(sanitizeProfile([1, 2])).toEqual(defaultProfile());
  });
  it('survives a throwing storage', () => {
    const bad = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); }, removeItem: () => {} };
    expect(loadProfile(bad)).toEqual(defaultProfile());
    expect(saveProfile(bad, defaultProfile())).toBe(false);
  });
});
