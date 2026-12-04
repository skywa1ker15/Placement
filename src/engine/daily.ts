import { type Board, createBoard, findCompleteLines, idx, BOARD_SIZE } from './board';
import type { Goal } from './challenges';
import { createRng, hashString, nextFloat, nextInt } from './rng';

export function dailyKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DailyChallenge {
  key: string;
  seed: number;
  name: string;
  goal: Goal;
  moveLimit: number;
  board: Board;
  xp: number;
}

const NAMES = ['Aurora Run', 'Midnight Grid', 'Prism Shift', 'Quiet Storm', 'Neon Bloom', 'Glass Garden', 'Solar Drift', 'Echo Chamber', 'Velvet Rush', 'Iron Lattice', 'Comet Trail', 'Silent Cascade'];

/** Deterministic for a given local date: same key → identical challenge, board and piece seed. */
export function dailyChallenge(key: string = dailyKey()): DailyChallenge {
  const seed = hashString(`placement-daily-${key}`);
  const rng = createRng(seed);
  const variant = nextInt(rng, 5);
  let goal: Goal;
  let moveLimit: number;
  switch (variant) {
    case 0: goal = { type: 'score', target: 1500 + nextInt(rng, 6) * 250 }; moveLimit = 30 + nextInt(rng, 8); break;
    case 1: goal = { type: 'lines', target: 8 + nextInt(rng, 6) }; moveLimit = 28 + nextInt(rng, 8); break;
    case 2: goal = { type: 'combos', target: 3 + nextInt(rng, 3) }; moveLimit = 30 + nextInt(rng, 8); break;
    case 3: goal = { type: 'multi', target: 3 }; moveLimit = 30 + nextInt(rng, 6); break;
    default: goal = { type: 'clears', target: 8 + nextInt(rng, 5) }; moveLimit = 30 + nextInt(rng, 6); break;
  }
  // Scatter a few blocks, never forming a complete line.
  const board = createBoard();
  const count = 6 + nextInt(rng, 8);
  for (let i = 0; i < count; i++) {
    const r = BOARD_SIZE - 1 - Math.floor(nextFloat(rng) * nextFloat(rng) * BOARD_SIZE);
    const c = nextInt(rng, BOARD_SIZE);
    board[idx(r, c)] = 1 + nextInt(rng, 7);
    const l = findCompleteLines(board);
    if (l.rows.length || l.cols.length) board[idx(r, c)] = 0;
  }
  return { key, seed, name: NAMES[seed % NAMES.length], goal, moveLimit, board, xp: 250 };
}
