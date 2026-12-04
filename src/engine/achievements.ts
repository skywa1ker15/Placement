import { challengesCompleted, levelInfo, totalStars, type Profile } from './profile';

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  icon: string; // glyph id rendered by the UI icon set
  color: string;
  xp: number;
  test: (p: Profile) => boolean;
}

const s = (p: Profile) => p.stats;

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first_place', name: 'First Placement', desc: 'Place your very first block', icon: 'block', color: '#7dd3fc', xp: 20, test: (p) => s(p).cellsPlaced >= 1 },
  { id: 'first_clear', name: 'First Clear', desc: 'Clear your first line', icon: 'line', color: '#a7f3d0', xp: 30, test: (p) => s(p).linesCleared >= 1 },
  { id: 'double', name: 'Double Down', desc: 'Clear 2 lines in a single move', icon: 'double', color: '#c4b5fd', xp: 40, test: (p) => s(p).maxLinesAtOnce >= 2 },
  { id: 'triple', name: 'Triple Play', desc: 'Clear 3 lines in a single move', icon: 'triple', color: '#f0abfc', xp: 80, test: (p) => s(p).maxLinesAtOnce >= 3 },
  { id: 'storm', name: 'Line Storm', desc: 'Clear 4 lines in a single move', icon: 'storm', color: '#fda4af', xp: 150, test: (p) => s(p).maxLinesAtOnce >= 4 },
  { id: 'combo_3', name: 'Combo Starter', desc: 'Reach a x3 combo', icon: 'spark', color: '#fde68a', xp: 50, test: (p) => s(p).highestCombo >= 3 },
  { id: 'combo_master', name: 'Combo Master', desc: 'Reach a x5 combo', icon: 'flame', color: '#fb923c', xp: 120, test: (p) => s(p).highestCombo >= 5 },
  { id: 'unstoppable', name: 'Unstoppable', desc: 'Reach a x8 combo', icon: 'bolt', color: '#f43f5e', xp: 250, test: (p) => s(p).highestCombo >= 8 },
  { id: 'perfectionist', name: 'Perfectionist', desc: 'Clear the entire board', icon: 'diamond', color: '#67e8f9', xp: 200, test: (p) => s(p).perfectClears >= 1 },
  { id: 'century', name: 'Century Club', desc: 'Clear 100 lines in total', icon: 'hundred', color: '#86efac', xp: 120, test: (p) => s(p).linesCleared >= 100 },
  { id: 'line_legend', name: 'Line Legend', desc: 'Clear 1,000 lines in total', icon: 'crown', color: '#fcd34d', xp: 400, test: (p) => s(p).linesCleared >= 1000 },
  { id: 'rising', name: 'Rising Star', desc: 'Score 2,000 in one game', icon: 'star', color: '#fef08a', xp: 50, test: (p) => s(p).highestScore >= 2000 },
  { id: 'high_scorer', name: 'High Scorer', desc: 'Score 5,000 in one game', icon: 'trophy', color: '#fbbf24', xp: 100, test: (p) => s(p).highestScore >= 5000 },
  { id: 'elite', name: 'Elite', desc: 'Score 10,000 in one game', icon: 'medal', color: '#f59e0b', xp: 200, test: (p) => s(p).highestScore >= 10000 },
  { id: 'grandmaster', name: 'Grandmaster', desc: 'Score 25,000 in one game', icon: 'crown', color: '#eab308', xp: 500, test: (p) => s(p).highestScore >= 25000 },
  { id: 'games_10', name: 'Regular', desc: 'Play 10 games', icon: 'grid', color: '#93c5fd', xp: 60, test: (p) => s(p).gamesPlayed >= 10 },
  { id: 'games_50', name: 'Devoted', desc: 'Play 50 games', icon: 'heart', color: '#f9a8d4', xp: 200, test: (p) => s(p).gamesPlayed >= 50 },
  { id: 'daily_1', name: 'Daily Player', desc: 'Complete a daily challenge', icon: 'sun', color: '#fdba74', xp: 60, test: (p) => s(p).dailyCompleted >= 1 },
  { id: 'daily_7', name: 'Weekly Warrior', desc: 'Complete 7 daily challenges', icon: 'calendar', color: '#fb7185', xp: 250, test: (p) => s(p).dailyCompleted >= 7 },
  { id: 'challenge_1', name: 'Challenger', desc: 'Complete your first challenge', icon: 'flag', color: '#a5b4fc', xp: 40, test: (p) => challengesCompleted(p) >= 1 },
  { id: 'challenge_10', name: 'Tactician', desc: 'Complete 10 challenges', icon: 'target', color: '#818cf8', xp: 150, test: (p) => challengesCompleted(p) >= 10 },
  { id: 'challenge_30', name: 'Master Strategist', desc: 'Complete all 30 challenges', icon: 'brain', color: '#c084fc', xp: 600, test: (p) => challengesCompleted(p) >= 30 },
  { id: 'stars_60', name: 'Star Collector', desc: 'Earn 60 challenge stars', icon: 'stars', color: '#fde047', xp: 300, test: (p) => totalStars(p) >= 60 },
  { id: 'level_5', name: 'Apprentice', desc: 'Reach level 5', icon: 'chevron', color: '#5eead4', xp: 0, test: (p) => levelInfo(p.xp).level >= 5 },
  { id: 'level_10', name: 'Veteran', desc: 'Reach level 10', icon: 'chevrons', color: '#2dd4bf', xp: 0, test: (p) => levelInfo(p.xp).level >= 10 },
  { id: 'level_20', name: 'Legend', desc: 'Reach level 20', icon: 'shield', color: '#14b8a6', xp: 0, test: (p) => levelInfo(p.xp).level >= 20 },
  { id: 'stylist', name: 'Stylist', desc: 'Unlock 5 themes', icon: 'palette', color: '#e879f9', xp: 100, test: (p) => p.unlockedThemes.length >= 5 },
  { id: 'collector', name: 'Collector', desc: 'Unlock 8 block packs', icon: 'cube', color: '#38bdf8', xp: 150, test: (p) => p.unlockedPacks.length >= 8 },
  { id: 'architect', name: 'Architect', desc: 'Place 5,000 blocks', icon: 'build', color: '#a3e635', xp: 200, test: (p) => s(p).cellsPlaced >= 5000 },
];

/** Mutates profile: records newly unlocked achievements (and their XP). */
export function applyAchievements(p: Profile, now = Date.now()): Achievement[] {
  const fresh: Achievement[] = [];
  // Loop because achievement XP can trigger level achievements.
  for (let guard = 0; guard < 5; guard++) {
    const batch = ACHIEVEMENTS.filter((a) => !p.achievements[a.id] && a.test(p));
    if (!batch.length) break;
    for (const a of batch) {
      p.achievements[a.id] = now;
      p.xp += a.xp;
      fresh.push(a);
    }
  }
  return fresh;
}
