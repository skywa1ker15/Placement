import {
  type Board,
  canPlace,
  clearLines,
  createBoard,
  findCompleteLines,
  fitsAnywhere,
  isEmpty,
  placeShape,
  type ClearedCell,
} from './board';
import { generateSet, type Piece } from './generator';
import { createRng, randomSeed, type Rng } from './rng';
import { COMBO_GRACE, intensityFor, praiseFor, scoreMove, type Praise } from './scoring';
import { getShape } from './shapes';

export type GameMode = 'classic' | 'challenge' | 'daily';

export interface GameStats {
  moves: number;
  cellsPlaced: number;
  linesCleared: number;
  rowsCleared: number;
  colsCleared: number;
  clears: number; // placements that cleared at least one line
  combosHit: number; // clears made while combo >= 2
  maxCombo: number;
  maxLinesAtOnce: number;
  perfectClears: number;
}

export interface GameState {
  mode: GameMode;
  challengeId?: string;
  board: Board;
  tray: (Piece | null)[];
  score: number;
  combo: number;
  sinceClear: number;
  stats: GameStats;
  rng: Rng;
  nextUid: number;
  over: boolean;
  seed: number;
}

export interface MoveResult {
  ok: boolean;
  placed: { r: number; c: number }[];
  color: number;
  rows: number[];
  cols: number[];
  cleared: ClearedCell[];
  points: number;
  combo: number;
  praise: Praise | null;
  intensity: number;
  perfect: boolean;
  newSet: boolean;
  gameOver: boolean;
}

export function emptyStats(): GameStats {
  return {
    moves: 0,
    cellsPlaced: 0,
    linesCleared: 0,
    rowsCleared: 0,
    colsCleared: 0,
    clears: 0,
    combosHit: 0,
    maxCombo: 0,
    maxLinesAtOnce: 0,
    perfectClears: 0,
  };
}

export interface NewGameOptions {
  mode?: GameMode;
  seed?: number;
  board?: Board;
  challengeId?: string;
}

export function newGame(opts: NewGameOptions = {}): GameState {
  const seed = opts.seed ?? randomSeed();
  const state: GameState = {
    mode: opts.mode ?? 'classic',
    challengeId: opts.challengeId,
    board: opts.board ? opts.board.slice() : createBoard(),
    tray: [],
    score: 0,
    combo: 0,
    sinceClear: 0,
    stats: emptyStats(),
    rng: createRng(seed),
    nextUid: 1,
    over: false,
    seed,
  };
  refill(state);
  state.over = !hasAnyMove(state);
  return state;
}

function refill(state: GameState) {
  const ctx = { rng: state.rng, nextUid: state.nextUid };
  state.tray = generateSet(state.board, state.score, ctx);
  state.nextUid = ctx.nextUid;
}

export function hasAnyMove(state: Pick<GameState, 'board' | 'tray'>): boolean {
  return state.tray.some((p) => p !== null && fitsAnywhere(state.board, getShape(p.shapeId)));
}

export function canPlacePiece(state: GameState, trayIndex: number, row: number, col: number): boolean {
  const piece = state.tray[trayIndex];
  if (!piece || state.over) return false;
  return canPlace(state.board, getShape(piece.shapeId), row, col);
}

/** Pure-ish: mutates and returns the given state clone. Call on a cloned state for immutability. */
export function placePiece(input: GameState, trayIndex: number, row: number, col: number): { state: GameState; result: MoveResult } {
  const state = cloneState(input);
  const piece = state.tray[trayIndex];
  const fail: MoveResult = {
    ok: false, placed: [], color: 0, rows: [], cols: [], cleared: [], points: 0, combo: state.combo,
    praise: null, intensity: 0, perfect: false, newSet: false, gameOver: state.over,
  };
  if (!piece || state.over) return { state: input, result: fail };
  const shape = getShape(piece.shapeId);
  if (!canPlace(state.board, shape, row, col)) return { state: input, result: fail };

  state.board = placeShape(state.board, shape, row, col, piece.color);
  state.tray[trayIndex] = null;
  const placed = shape.cells.map(([dr, dc]) => ({ r: row + dr, c: col + dc }));

  const lines = findCompleteLines(state.board);
  const lineCount = lines.rows.length + lines.cols.length;
  let cleared: ClearedCell[] = [];
  if (lineCount > 0) {
    const res = clearLines(state.board, lines);
    state.board = res.board;
    cleared = res.cleared;
    state.combo += 1;
    state.sinceClear = 0;
  } else {
    state.sinceClear += 1;
    if (state.sinceClear >= COMBO_GRACE) state.combo = 0;
  }
  const perfect = lineCount > 0 && isEmpty(state.board);
  const sc = scoreMove(shape.cells.length, lineCount, state.combo, perfect);
  state.score += sc.total;

  const st = state.stats;
  st.moves += 1;
  st.cellsPlaced += shape.cells.length;
  if (lineCount > 0) {
    st.linesCleared += lineCount;
    st.rowsCleared += lines.rows.length;
    st.colsCleared += lines.cols.length;
    st.clears += 1;
    if (state.combo >= 2) st.combosHit += 1;
    st.maxLinesAtOnce = Math.max(st.maxLinesAtOnce, lineCount);
    if (perfect) st.perfectClears += 1;
  }
  st.maxCombo = Math.max(st.maxCombo, state.combo);

  let newSet = false;
  if (state.tray.every((p) => p === null)) {
    refill(state);
    newSet = true;
  }
  state.over = !hasAnyMove(state);

  return {
    state,
    result: {
      ok: true,
      placed,
      color: piece.color,
      rows: lines.rows,
      cols: lines.cols,
      cleared,
      points: sc.total,
      combo: state.combo,
      praise: praiseFor(lineCount, state.combo, perfect),
      intensity: intensityFor(lineCount, state.combo, perfect),
      perfect,
      newSet,
      gameOver: state.over,
    },
  };
}

export function cloneState(s: GameState): GameState {
  return {
    ...s,
    board: s.board.slice(),
    tray: s.tray.map((p) => (p ? { ...p } : null)),
    stats: { ...s.stats },
    rng: { ...s.rng },
  };
}

/** Validates a deserialised game snapshot; returns null if unusable. */
export function reviveGame(raw: unknown): GameState | null {
  try {
    const s = raw as GameState;
    if (!s || !Array.isArray(s.board) || s.board.length !== 64) return null;
    if (!Array.isArray(s.tray) || s.tray.length !== 3) return null;
    if (s.board.some((v) => typeof v !== 'number' || v < 0 || v > 7)) return null;
    for (const p of s.tray) if (p) getShape(p.shapeId);
    if (typeof s.score !== 'number' || !s.rng || typeof s.rng.state !== 'number') return null;
    const st = { ...emptyStats(), ...(s.stats ?? {}) };
    const game: GameState = { ...cloneState({ ...s, stats: st }) };
    game.over = !hasAnyMove(game);
    return game;
  } catch {
    return null;
  }
}
