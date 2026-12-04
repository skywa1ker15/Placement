import { type Board, fitsAnywhere, filledCount, previewLines, BOARD_SIZE } from './board';
import { type Rng, nextFloat, nextInt } from './rng';
import { SHAPES, type Shape } from './shapes';

export const PIECE_COLORS = 7;

export interface Piece {
  uid: number;
  shapeId: string;
  color: number; // 0..6
}

/**
 * Difficulty 0..1 grows with score. Higher difficulty shifts weight toward bigger pieces,
 * but generation always guarantees at least one piece in the set fits the board.
 */
export function difficultyFor(score: number): number {
  return Math.min(1, score / 12000);
}

function weightFor(shape: Shape, difficulty: number, fullness: number): number {
  // Bigger pieces become more common with difficulty; when the board is crowded
  // we soften the curve so the player is not punished unfairly.
  const tierBoost = 1 + (shape.tier - 1.2) * (difficulty * 0.6 - fullness * 0.5);
  return Math.max(0.15, shape.weight * tierBoost);
}

function pickWeighted(rng: Rng, shapes: readonly Shape[], difficulty: number, fullness: number): Shape {
  const weights = shapes.map((s) => weightFor(s, difficulty, fullness));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = nextFloat(rng) * total;
  for (let i = 0; i < shapes.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return shapes[i];
  }
  return shapes[shapes.length - 1];
}

/** Does the shape complete at least one line somewhere? */
function canCompleteLine(board: Board, shape: Shape): boolean {
  for (let r = 0; r <= BOARD_SIZE - shape.h; r++)
    for (let c = 0; c <= BOARD_SIZE - shape.w; c++) {
      const l = previewLines(board, shape, r, c);
      if (l.rows.length || l.cols.length) return true;
    }
  return false;
}

export interface GenContext {
  rng: Rng;
  nextUid: number;
}

export function generateSet(board: Board, score: number, ctx: GenContext): Piece[] {
  const difficulty = difficultyFor(score);
  const fullness = filledCount(board) / (BOARD_SIZE * BOARD_SIZE);
  const fitting = SHAPES.filter((s) => fitsAnywhere(board, s));

  let chosen: Shape[] = [];
  for (let attempt = 0; attempt < 24; attempt++) {
    const set = [0, 1, 2].map(() => pickWeighted(ctx.rng, SHAPES, difficulty, fullness));
    const fitCount = set.filter((s) => fitsAnywhere(board, s)).length;
    if (fitCount === 0) continue;
    // On crowded boards, prefer sets with a line-completing helper ("mercy" rule).
    if (fullness > 0.45 && attempt < 12 && !set.some((s) => canCompleteLine(board, s))) continue;
    chosen = set;
    break;
  }
  if (chosen.length === 0) {
    // Fallback: guarantee one fitting piece if any shape fits at all.
    const set = [0, 1, 2].map(() => pickWeighted(ctx.rng, SHAPES, difficulty, fullness));
    if (fitting.length) set[nextInt(ctx.rng, 3)] = fitting[nextInt(ctx.rng, fitting.length)];
    chosen = set;
  }
  return chosen.map((shape) => ({
    uid: ctx.nextUid++,
    shapeId: shape.id,
    color: nextInt(ctx.rng, PIECE_COLORS),
  }));
}
