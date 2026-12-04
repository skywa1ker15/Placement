import { type Board, boardFromArt, createBoard } from './board';
import type { GameStats } from './game';
import { hashString } from './rng';

export type GoalType = 'score' | 'lines' | 'combos' | 'multi' | 'perfect' | 'clears';

export interface Goal {
  type: GoalType;
  target: number;
}

export interface Challenge {
  id: string;
  index: number;
  name: string;
  goal: Goal;
  moveLimit: number;
  board?: string;
  seed: number;
  xp: number;
}

export function goalText(goal: Goal): string {
  switch (goal.type) {
    case 'score': return `Score ${goal.target.toLocaleString()} points`;
    case 'lines': return `Clear ${goal.target} line${goal.target > 1 ? 's' : ''}`;
    case 'combos': return `Land ${goal.target} combo clear${goal.target > 1 ? 's' : ''}`;
    case 'multi': return `Clear ${goal.target} lines in one move`;
    case 'perfect': return `Clear the entire board`;
    case 'clears': return `Make ${goal.target} clearing moves`;
  }
}

export function goalProgress(goal: Goal, score: number, stats: GameStats): number {
  const v = goalValue(goal, score, stats);
  return Math.max(0, Math.min(1, v / goal.target));
}

export function goalValue(goal: Goal, score: number, stats: GameStats): number {
  switch (goal.type) {
    case 'score': return score;
    case 'lines': return stats.linesCleared;
    case 'combos': return stats.combosHit;
    case 'multi': return stats.maxLinesAtOnce;
    case 'perfect': return stats.perfectClears;
    case 'clears': return stats.clears;
  }
}

export function isGoalMet(goal: Goal, score: number, stats: GameStats): boolean {
  return goalValue(goal, score, stats) >= goal.target;
}

export type ChallengeStatus = 'playing' | 'won' | 'lost';

export function challengeStatus(
  goal: Goal, moveLimit: number, score: number, stats: GameStats, gameOver: boolean,
): ChallengeStatus {
  if (isGoalMet(goal, score, stats)) return 'won';
  if (stats.moves >= moveLimit || gameOver) return 'lost';
  return 'playing';
}

/** 3 stars for finishing within 60% of the move budget, 2 within 80%, otherwise 1. */
export function starsFor(movesUsed: number, moveLimit: number): number {
  const ratio = movesUsed / moveLimit;
  if (ratio <= 0.6) return 3;
  if (ratio <= 0.8) return 2;
  return 1;
}

// ---- Preset boards ----------------------------------------------------------
const B = {
  gapRow: '......../......../......../......../......../......../11111.11/22.22222',
  frame: '3......3/......../3......3/.......3/3......3/3......3/3......3/333..333',
  checker: '1.1.1.1./.2.2.2.2/1.1.1.1./......../......../.2.2.2.2/1.1.1.1./.2.2.2.2',
  cross: '...44.../...44.../...44.../44....44/44....44/...44.../...44.../...44...',
  stairs: '5......./55....../555...../5555..../55555.../555555../5555555./........',
  pillars: '6.6..6.6/6.6..6.6/6.6..6.6/......../......../6.6..6.6/6.6..6.6/6.6..6.6',
  nearPerfect: '......../......../......../......../......../......../7777777./7777777.',
  donut: '......../.111111./.1....1./.1....1./.1....1./.1....1./.111111./........',
  rivers: '22.2222./22.2222./......../33.3333./33.3333./......../44.4444./44.4444.',
  corners: '11....33/11....33/......../......../......../......../55....77/55....77',
  tetris: '......../......../......../......../1......./12...6../123.567./1234567.',
  zigzag: '1......./11....../.11...../..11..../...11.../....11../.....11./......1.',
};

interface Def {
  name: string;
  goal: Goal;
  moves: number;
  board?: keyof typeof B;
}

const DEFS: Def[] = [
  { name: 'First Steps', goal: { type: 'lines', target: 1 }, moves: 12 },
  { name: 'Warm Up', goal: { type: 'score', target: 300 }, moves: 15 },
  { name: 'Fill the Gaps', goal: { type: 'lines', target: 2 }, moves: 6, board: 'gapRow' },
  { name: 'Double Trouble', goal: { type: 'multi', target: 2 }, moves: 18 },
  { name: 'Steady Hands', goal: { type: 'clears', target: 4 }, moves: 20 },
  { name: 'Picture Frame', goal: { type: 'lines', target: 4 }, moves: 16, board: 'frame' },
  { name: 'Combo Spark', goal: { type: 'combos', target: 1 }, moves: 18 },
  { name: 'Checkmate', goal: { type: 'lines', target: 3 }, moves: 16, board: 'checker' },
  { name: 'Four Figures', goal: { type: 'score', target: 1000 }, moves: 25 },
  { name: 'Clean Sweep', goal: { type: 'perfect', target: 1 }, moves: 10, board: 'nearPerfect' },
  { name: 'Crossroads', goal: { type: 'lines', target: 5 }, moves: 18, board: 'cross' },
  { name: 'Triple Threat', goal: { type: 'multi', target: 3 }, moves: 24 },
  { name: 'Stairway', goal: { type: 'lines', target: 4 }, moves: 14, board: 'stairs' },
  { name: 'Chain Reaction', goal: { type: 'combos', target: 3 }, moves: 26 },
  { name: 'Colonnade', goal: { type: 'lines', target: 6 }, moves: 22, board: 'pillars' },
  { name: 'Ring Leader', goal: { type: 'lines', target: 6 }, moves: 20, board: 'donut' },
  { name: 'High Roller', goal: { type: 'score', target: 2500 }, moves: 32 },
  { name: 'Riverbeds', goal: { type: 'multi', target: 2 }, moves: 10, board: 'rivers' },
  { name: 'Ten Lines', goal: { type: 'lines', target: 10 }, moves: 30 },
  { name: 'Four Corners', goal: { type: 'lines', target: 6 }, moves: 22, board: 'corners' },
  { name: 'Combo Engine', goal: { type: 'combos', target: 5 }, moves: 32 },
  { name: 'Skyline', goal: { type: 'lines', target: 6 }, moves: 18, board: 'tetris' },
  { name: 'Zig Zag', goal: { type: 'lines', target: 7 }, moves: 24, board: 'zigzag' },
  { name: 'Quad Squad', goal: { type: 'multi', target: 4 }, moves: 36 },
  { name: 'Five Grand', goal: { type: 'score', target: 5000 }, moves: 45 },
  { name: 'Relentless', goal: { type: 'clears', target: 14 }, moves: 40 },
  { name: 'Line Marathon', goal: { type: 'lines', target: 20 }, moves: 50 },
  { name: 'Combo Overload', goal: { type: 'combos', target: 8 }, moves: 45 },
  { name: 'Grand Design', goal: { type: 'score', target: 8000 }, moves: 60 },
  { name: 'The Summit', goal: { type: 'lines', target: 30 }, moves: 70 },
];

export const CHALLENGES: readonly Challenge[] = DEFS.map((d, i) => ({
  id: `c${String(i + 1).padStart(2, '0')}`,
  index: i,
  name: d.name,
  goal: d.goal,
  moveLimit: d.moves,
  board: d.board ? B[d.board] : undefined,
  seed: hashString(`placement-challenge-${i + 1}`),
  xp: 60 + i * 12,
}));

export function challengeBoard(ch: Challenge): Board {
  return ch.board ? boardFromArt(ch.board) : createBoard();
}

export function getChallenge(id: string): Challenge | undefined {
  return CHALLENGES.find((c) => c.id === id);
}

/** A challenge is playable once the previous one has been completed. */
export function isChallengeUnlocked(index: number, completed: Record<string, { stars: number }>): boolean {
  if (index === 0) return true;
  const prev = CHALLENGES[index - 1];
  return !!completed[prev.id];
}
