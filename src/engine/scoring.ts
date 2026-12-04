export const COMBO_GRACE = 3; // placements without a clear before the combo breaks
export const PERFECT_BONUS = 600;

/** Points for clearing `lines` lines in a single placement (before combo multiplier). */
export function lineClearPoints(lines: number): number {
  if (lines <= 0) return 0;
  return 40 * lines * (lines + 1); // 80, 240, 480, 800, 1200 ...
}

/** Combo multiplier for the n-th consecutive clearing streak (combo >= 1). */
export function comboMultiplier(combo: number): number {
  if (combo <= 1) return 1;
  return Math.min(6, 1 + (combo - 1) * 0.5);
}

export interface ClearScore {
  placement: number;
  clear: number;
  perfect: number;
  total: number;
}

export function scoreMove(cellsPlaced: number, lines: number, combo: number, perfect: boolean): ClearScore {
  const placement = cellsPlaced;
  const clear = Math.round(lineClearPoints(lines) * comboMultiplier(combo));
  const perfectPts = perfect ? PERFECT_BONUS * Math.max(1, Math.ceil(comboMultiplier(combo))) : 0;
  return { placement, clear, perfect: perfectPts, total: placement + clear + perfectPts };
}

export type Praise =
  | 'NICE!'
  | 'GREAT!'
  | 'EXCELLENT!'
  | 'AMAZING!'
  | 'INSANE!'
  | 'UNSTOPPABLE!'
  | 'PERFECT!';

export function praiseFor(lines: number, combo: number, perfect: boolean): Praise | null {
  if (lines <= 0) return null;
  if (perfect) return 'PERFECT!';
  if (combo >= 8) return 'UNSTOPPABLE!';
  if (lines >= 5 || combo >= 6) return 'INSANE!';
  if (lines === 4 || combo >= 5) return 'AMAZING!';
  if (lines === 3 || combo >= 4) return 'EXCELLENT!';
  if (lines === 2 || combo >= 3) return 'GREAT!';
  return 'NICE!';
}

/** 0..6 intensity used to escalate effects and audio. */
export function intensityFor(lines: number, combo: number, perfect: boolean): number {
  if (lines <= 0) return 0;
  return Math.min(6, lines - 1 + Math.floor(combo / 2) + (perfect ? 2 : 0) + 1);
}
