import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE, boardFromArt, canPlace, clearLines, createBoard, findCompleteLines, fitsAnywhere, idx, placeShape,
} from '../src/engine/board';
import { getShape, SHAPES } from '../src/engine/shapes';
import { comboMultiplier, lineClearPoints, praiseFor, scoreMove, COMBO_GRACE } from '../src/engine/scoring';
import { newGame, placePiece, hasAnyMove, reviveGame, type GameState } from '../src/engine/game';
import { generateSet } from '../src/engine/generator';
import { createRng } from '../src/engine/rng';

const fillRow = (b: number[], r: number, except: number[] = []) => {
  for (let c = 0; c < BOARD_SIZE; c++) if (!except.includes(c)) b[idx(r, c)] = 1;
};
const fillCol = (b: number[], c: number, except: number[] = []) => {
  for (let r = 0; r < BOARD_SIZE; r++) if (!except.includes(r)) b[idx(r, c)] = 2;
};

function withTray(state: GameState, ids: string[]): GameState {
  state.tray = ids.map((id, i) => ({ uid: 100 + i, shapeId: id, color: i }));
  state.over = !hasAnyMove(state);
  return state;
}

describe('shapes', () => {
  it('are normalised and unique', () => {
    const ids = new Set(SHAPES.map((s) => s.id));
    expect(ids.size).toBe(SHAPES.length);
    for (const s of SHAPES) {
      expect(Math.min(...s.cells.map((c) => c[0]))).toBe(0);
      expect(Math.min(...s.cells.map((c) => c[1]))).toBe(0);
      expect(Math.max(...s.cells.map((c) => c[0])) + 1).toBe(s.h);
      expect(Math.max(...s.cells.map((c) => c[1])) + 1).toBe(s.w);
    }
    expect(SHAPES.length).toBeGreaterThanOrEqual(30);
  });
});

describe('placement', () => {
  it('accepts valid placement', () => {
    const b = createBoard();
    expect(canPlace(b, getShape('sq2'), 0, 0)).toBe(true);
    const nb = placeShape(b, getShape('sq2'), 3, 3, 4);
    expect(nb[idx(3, 3)]).toBe(5);
    expect(nb[idx(4, 4)]).toBe(5);
    expect(b[idx(3, 3)]).toBe(0); // immutable
  });
  it('rejects out of bounds', () => {
    const b = createBoard();
    expect(canPlace(b, getShape('h4'), 0, 5)).toBe(false);
    expect(canPlace(b, getShape('v3'), 6, 0)).toBe(false);
    expect(canPlace(b, getShape('dot'), -1, 0)).toBe(false);
    expect(canPlace(b, getShape('h4'), 7, 4)).toBe(true);
  });
  it('rejects overlaps', () => {
    const b = placeShape(createBoard(), getShape('dot'), 2, 2, 0);
    expect(canPlace(b, getShape('sq2'), 1, 1)).toBe(false);
    expect(canPlace(b, getShape('corner_a'), 1, 1)).toBe(true); // XX/X. avoids (2,2)
    expect(() => placeShape(b, getShape('dot'), 2, 2, 0)).toThrow();
  });
});

describe('clearing', () => {
  it('detects horizontal lines', () => {
    const b = createBoard();
    fillRow(b, 3);
    expect(findCompleteLines(b)).toEqual({ rows: [3], cols: [] });
  });
  it('detects vertical lines', () => {
    const b = createBoard();
    fillCol(b, 6);
    expect(findCompleteLines(b)).toEqual({ rows: [], cols: [6] });
  });
  it('clears rows and columns simultaneously, counting intersections once', () => {
    const b = createBoard();
    fillRow(b, 0); fillRow(b, 5); fillCol(b, 2); fillCol(b, 7);
    b[idx(3, 4)] = 3; // unrelated cell survives
    const lines = findCompleteLines(b);
    expect(lines.rows).toEqual([0, 5]);
    expect(lines.cols).toEqual([2, 7]);
    const { board, cleared } = clearLines(b, lines);
    expect(cleared.length).toBe(8 * 4 - 4);
    expect(board.filter((v) => v).length).toBe(1);
    expect(board[idx(3, 4)]).toBe(3);
  });
});

describe('scoring', () => {
  it('escalates with lines and combo', () => {
    expect(lineClearPoints(1)).toBe(80);
    expect(lineClearPoints(2)).toBe(240);
    expect(lineClearPoints(3)).toBeGreaterThan(lineClearPoints(2) * 1.5);
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(3)).toBe(2);
    expect(comboMultiplier(100)).toBe(6);
    expect(scoreMove(4, 0, 0, false).total).toBe(4);
    expect(scoreMove(4, 1, 1, false).total).toBe(84);
    expect(scoreMove(4, 1, 3, false).total).toBe(4 + 160);
  });
  it('picks praise labels', () => {
    expect(praiseFor(0, 0, false)).toBeNull();
    expect(praiseFor(1, 1, false)).toBe('NICE!');
    expect(praiseFor(2, 1, false)).toBe('GREAT!');
    expect(praiseFor(3, 1, false)).toBe('EXCELLENT!');
    expect(praiseFor(4, 1, false)).toBe('AMAZING!');
    expect(praiseFor(5, 1, false)).toBe('INSANE!');
    expect(praiseFor(1, 9, false)).toBe('UNSTOPPABLE!');
    expect(praiseFor(1, 1, true)).toBe('PERFECT!');
  });
});

describe('game flow', () => {
  it('scores a line clear and builds combos', () => {
    const b = createBoard();
    fillRow(b, 7, [6, 7]);
    fillRow(b, 6, [6, 7]);
    let g = withTray(newGame({ seed: 1, board: b }), ['h2', 'h2', 'dot']);
    let r = placePiece(g, 0, 7, 6);
    expect(r.result.ok).toBe(true);
    expect(r.result.rows).toEqual([7]);
    expect(r.result.combo).toBe(1);
    expect(r.state.score).toBe(2 + 80);
    g = r.state;
    r = placePiece(g, 1, 6, 6);
    expect(r.result.rows).toEqual([6]);
    expect(r.result.combo).toBe(2);
    expect(r.result.perfect).toBe(true);
    expect(r.state.stats.combosHit).toBe(1);
    expect(r.state.stats.perfectClears).toBe(1);
  });
  it('breaks combo after grace placements', () => {
    const b = createBoard();
    fillRow(b, 7, [7]);
    let g = withTray(newGame({ seed: 2, board: b }), ['dot', 'dot', 'dot']);
    g = placePiece(g, 0, 7, 7).state;
    expect(g.combo).toBe(1);
    for (let i = 0; i < COMBO_GRACE; i++) {
      g = withTray(g, ['dot', 'dot', 'dot']);
      g = placePiece(g, 0, 0, i).state;
    }
    expect(g.combo).toBe(0);
  });
  it('rejects invalid moves without mutating', () => {
    const g = withTray(newGame({ seed: 3 }), ['h5', 'dot', 'dot']);
    const r = placePiece(g, 0, 0, 5);
    expect(r.result.ok).toBe(false);
    expect(r.state).toBe(g);
    expect(placePiece(g, 1, 0, 0).state.tray[1]).toBeNull();
    expect(g.tray[1]).not.toBeNull();
  });
  it('refills after all three pieces are used', () => {
    let g = withTray(newGame({ seed: 4 }), ['dot', 'dot', 'dot']);
    g = placePiece(g, 0, 0, 0).state;
    g = placePiece(g, 1, 0, 2).state;
    const r = placePiece(g, 2, 0, 4);
    expect(r.result.newSet).toBe(true);
    expect(r.state.tray.every((p) => p !== null)).toBe(true);
  });
  it('detects game over', () => {
    // Checkerboard: nothing bigger than a dot fits and dots are absent.
    const b = createBoard();
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 0) b[idx(r, c)] = 1;
    const g = withTray(newGame({ seed: 5, board: b }), ['h2', 'v2', 'sq2']);
    expect(g.over).toBe(true);
    const g2 = withTray(newGame({ seed: 5, board: b }), ['h2', 'dot', 'sq2']);
    expect(g2.over).toBe(false);
    const r = placePiece(g2, 1, 0, 1);
    expect(r.result.ok).toBe(true);
    expect(r.result.gameOver).toBe(true);
  });
  it('is deterministic for a seed', () => {
    const a = newGame({ seed: 42 });
    const b = newGame({ seed: 42 });
    expect(a.tray).toEqual(b.tray);
  });
  it('revives saved snapshots and rejects garbage', () => {
    const g = newGame({ seed: 9 });
    const back = reviveGame(JSON.parse(JSON.stringify(g)));
    expect(back?.tray).toEqual(g.tray);
    expect(reviveGame({ board: [1, 2] })).toBeNull();
    expect(reviveGame(null)).toBeNull();
    expect(reviveGame({ ...g, tray: [{ uid: 1, shapeId: 'nope', color: 1 }, null, null] })).toBeNull();
  });
});

describe('piece generation', () => {
  it('always yields 3 pieces with at least one fitting when possible', () => {
    const rng = createRng(77);
    for (let trial = 0; trial < 300; trial++) {
      const b = createBoard();
      // random clutter without full lines
      for (let i = 0; i < 40; i++) b[Math.floor(Math.random() * 64)] = 1;
      for (let r = 0; r < 8; r++) b[idx(r, (r * 3) % 8)] = 0;
      const ctx = { rng, nextUid: 1 };
      const set = generateSet(b, trial * 100, ctx);
      expect(set).toHaveLength(3);
      const anyShapeFits = SHAPES.some((s) => fitsAnywhere(b, s));
      if (anyShapeFits) expect(set.some((p) => fitsAnywhere(b, getShape(p.shapeId)))).toBe(true);
      for (const p of set) expect(p.color).toBeGreaterThanOrEqual(0);
    }
  });
  it('new games always start playable', () => {
    for (let s = 0; s < 200; s++) expect(newGame({ seed: s }).over).toBe(false);
  });
  it('fuzz: random play never produces invalid boards', () => {
    for (let s = 0; s < 40; s++) {
      let g = newGame({ seed: 1000 + s });
      let guard = 0;
      while (!g.over && guard++ < 500) {
        let moved = false;
        for (let t = 0; t < 3 && !moved; t++) {
          const p = g.tray[t];
          if (!p) continue;
          for (let r = 0; r < 8 && !moved; r++) for (let c = 0; c < 8 && !moved; c++) {
            const res = placePiece(g, t, r, c);
            if (res.result.ok) { g = res.state; moved = true; }
          }
        }
        expect(moved).toBe(true);
        const lines = findCompleteLines(g.board);
        expect(lines.rows.length + lines.cols.length).toBe(0);
        expect(g.board.every((v) => v >= 0 && v <= 7)).toBe(true);
      }
      expect(g.over || guard >= 500).toBe(true);
    }
  });
});

describe('boardFromArt', () => {
  it('parses art', () => {
    const b = boardFromArt('1......./......../......../......../......../......../......../.......7');
    expect(b[idx(0, 0)]).toBe(1);
    expect(b[idx(7, 7)]).toBe(7);
  });
});
