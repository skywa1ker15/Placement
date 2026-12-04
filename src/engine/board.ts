import type { Shape } from './shapes';

export const BOARD_SIZE = 8;
/** 0 = empty, 1..7 = colour index + 1. */
export type Board = number[];

export function createBoard(): Board {
  return new Array(BOARD_SIZE * BOARD_SIZE).fill(0);
}

export const idx = (r: number, c: number) => r * BOARD_SIZE + c;

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE;
}

export function canPlace(board: Board, shape: Shape, row: number, col: number): boolean {
  for (const [dr, dc] of shape.cells) {
    const r = row + dr;
    const c = col + dc;
    if (!inBounds(r, c) || board[idx(r, c)] !== 0) return false;
  }
  return true;
}

export function placeShape(board: Board, shape: Shape, row: number, col: number, color: number): Board {
  if (!canPlace(board, shape, row, col)) throw new Error('Invalid placement');
  const next = board.slice();
  for (const [dr, dc] of shape.cells) next[idx(row + dr, col + dc)] = color + 1;
  return next;
}

export interface LineSet {
  rows: number[];
  cols: number[];
}

export function findCompleteLines(board: Board): LineSet {
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    let full = true;
    for (let c = 0; c < BOARD_SIZE; c++) if (board[idx(r, c)] === 0) { full = false; break; }
    if (full) rows.push(r);
  }
  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) if (board[idx(r, c)] === 0) { full = false; break; }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

export interface ClearedCell {
  r: number;
  c: number;
  value: number;
}

/** Clears rows and columns simultaneously; cells at intersections are cleared once. */
export function clearLines(board: Board, lines: LineSet): { board: Board; cleared: ClearedCell[] } {
  const next = board.slice();
  const seen = new Set<number>();
  const cleared: ClearedCell[] = [];
  const take = (r: number, c: number) => {
    const i = idx(r, c);
    if (seen.has(i)) return;
    seen.add(i);
    cleared.push({ r, c, value: board[i] });
    next[i] = 0;
  };
  for (const r of lines.rows) for (let c = 0; c < BOARD_SIZE; c++) take(r, c);
  for (const c of lines.cols) for (let r = 0; r < BOARD_SIZE; r++) take(r, c);
  return { board: next, cleared };
}

/** Lines that *would* complete if `shape` were placed at (row, col). */
export function previewLines(board: Board, shape: Shape, row: number, col: number): LineSet {
  if (!canPlace(board, shape, row, col)) return { rows: [], cols: [] };
  return findCompleteLines(placeShape(board, shape, row, col, 0));
}

export function fitsAnywhere(board: Board, shape: Shape): boolean {
  for (let r = 0; r <= BOARD_SIZE - shape.h; r++)
    for (let c = 0; c <= BOARD_SIZE - shape.w; c++) if (canPlace(board, shape, r, c)) return true;
  return false;
}

export function countPlacements(board: Board, shape: Shape): number {
  let n = 0;
  for (let r = 0; r <= BOARD_SIZE - shape.h; r++)
    for (let c = 0; c <= BOARD_SIZE - shape.w; c++) if (canPlace(board, shape, r, c)) n++;
  return n;
}

export function filledCount(board: Board): number {
  let n = 0;
  for (const v of board) if (v) n++;
  return n;
}

export function isEmpty(board: Board): boolean {
  return board.every((v) => v === 0);
}

/** Build a board from an 8-line art string: '.' empty, digits 1-7 colours, '#' = colour 1. */
export function boardFromArt(art: string): Board {
  const rows = art.trim().split(/\s*\n\s*|\//);
  const b = createBoard();
  rows.slice(0, BOARD_SIZE).forEach((row, r) => {
    [...row].slice(0, BOARD_SIZE).forEach((ch, c) => {
      if (ch === '#') b[idx(r, c)] = 1;
      else if (/[1-7]/.test(ch)) b[idx(r, c)] = Number(ch);
    });
  });
  return b;
}
