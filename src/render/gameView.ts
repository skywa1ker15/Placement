import { BOARD_SIZE, canPlace, idx, previewLines, fitsAnywhere } from '../engine/board';
import type { GameState, MoveResult } from '../engine/game';
import { getShape, type Shape } from '../engine/shapes';
import { rgba } from './color';
import { blockSprite, getPack, roundRect, type Pack } from './packs';
import { ParticleSystem } from './particles';
import type { Theme } from './themes';

export interface ViewCallbacks {
  onDrop(trayIndex: number, row: number, col: number): MoveResult | null;
  onPickup(trayIndex: number): void;
  onSnap(valid: boolean): void;
  onInvalidDrop(): void;
}

const ease = {
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  outBack: (t: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  inCubic: (t: number) => t * t * t,
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
};
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

interface Drag {
  tray: number;
  shape: Shape;
  color: number;
  px: number; py: number;
  startX: number; startY: number;
  t0: number;
  touch: boolean;
  row: number; col: number;
  valid: boolean;
  onBoard: boolean;
  lines: { rows: number[]; cols: number[] };
}

interface ClearFx {
  cells: { r: number; c: number; value: number; delay: number }[];
  rows: number[]; cols: number[];
  t0: number; intensity: number; origin: { r: number; c: number };
}

interface FloatText { text: string; x: number; y: number; t0: number; color: string; size: number }
interface Returning { tray: number; fromX: number; fromY: number; t0: number }

export class GameView {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private W = 0;
  private H = 0;
  cell = 40;
  boardX = 0;
  boardY = 0;
  boardSize = 0;
  private trayY = 0;
  private trayH = 0;
  private trayCell = 20;
  /** Exposed for automated UI tests. */
  get geometry() { return { boardX: this.boardX, boardY: this.boardY, cell: this.cell }; }

  private game: GameState | null = null;
  private theme: Theme;
  private pack: Pack;
  private linePreview = true;
  private reduced = false;
  private boardCache: HTMLCanvasElement | null = null;

  private drag: Drag | null = null;
  private returning: Returning[] = [];
  private pops = new Map<number, number>(); // cell index -> t0
  private clears: ClearFx[] = [];
  private floats: FloatText[] = [];
  private particles = new ParticleSystem();
  private shake = { amp: 0, t0: 0 };
  private flash = { a: 0, color: '#fff' };
  private trayIn = { t0: -1e9 };
  private overT0 = -1;
  private raf = 0;
  private last = 0;
  private time = 0;
  private running = false;
  private frameSkip = false;
  enabled = true;

  constructor(canvas: HTMLCanvasElement, private cb: ViewCallbacks, theme: Theme, packId: string) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true })!;
    this.theme = theme;
    this.pack = getPack(packId);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('lostpointercapture', this.onCancel);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
    this.canvas.removeEventListener('lostpointercapture', this.onCancel);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.time += dt;
      const busy = this.isBusy();
      // Halve the frame rate while idle to save battery.
      this.frameSkip = !busy && !this.frameSkip;
      if (busy || !this.frameSkip) this.frame(busy ? dt : dt * 2);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private isBusy() {
    return !!this.drag || this.returning.length > 0 || this.clears.length > 0 || this.particles.active ||
      this.pops.size > 0 || this.floats.length > 0 || this.shake.amp > 0.1 || this.flash.a > 0.01 ||
      this.time - this.trayIn.t0 < 1 || (this.overT0 >= 0 && this.time - this.overT0 < 2);
  }

  setTheme(theme: Theme) { this.theme = theme; this.boardCache = null; }
  setPack(id: string) { this.pack = getPack(id); }
  setOptions(o: { linePreview: boolean; reduced: boolean }) { this.linePreview = o.linePreview; this.reduced = o.reduced; }

  resize(w: number, h: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = w; this.H = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const pad = Math.max(12, w * 0.04);
    const trayRatio = 0.42; // minimum tray height relative to board size
    const size = Math.min(w - pad * 2, (h - 8) / (1 + trayRatio + 0.04), 620);
    this.boardSize = Math.floor(size / BOARD_SIZE) * BOARD_SIZE;
    this.cell = this.boardSize / BOARD_SIZE;
    const spare = h - this.boardSize * (1 + trayRatio);
    this.trayH = this.boardSize * trayRatio + Math.max(0, Math.min(spare * 0.3, this.cell * 0.8));
    const total = this.boardSize + this.trayH + this.cell * 0.3;
    this.boardX = Math.round((w - this.boardSize) / 2);
    this.boardY = Math.round(Math.max(this.cell * 0.4, (h - total) * 0.46));
    this.trayY = this.boardY + this.boardSize + this.cell * 0.3;
    this.trayCell = Math.min(this.cell * 0.6, (this.trayH - 12) / 5);
    this.boardCache = null;
  }

  setGame(state: GameState, result?: MoveResult | null) {
    const prev = this.game;
    this.game = state;
    if (!prev) this.trayIn.t0 = this.time;
    if (state.over && this.overT0 < 0 && prev) this.overT0 = this.time + 0.5;
    if (!state.over) this.overT0 = -1;
    if (result?.ok) this.animateMove(result);
  }

  /** Called for a fresh game: replays the tray entry animation. */
  reset(state: GameState) {
    this.game = state;
    this.clears = []; this.pops.clear(); this.floats = []; this.returning = []; this.drag = null;
    this.overT0 = state.over ? this.time : -1;
    this.trayIn.t0 = this.time;
    // reveal pre-filled cells with a cascade
    state.board.forEach((v, i) => { if (v) this.pops.set(i, this.time + (Math.floor(i / 8) + (i % 8)) * 0.025); });
  }

  // ---- geometry ------------------------------------------------------------
  private slotCenter(i: number) {
    const sw = this.W / 3;
    return { x: sw * i + sw / 2, y: this.trayY + this.trayH / 2 };
  }

  private trayPieceRect(i: number, shape: Shape) {
    const c = this.slotCenter(i);
    const s = Math.min(this.trayCell, (this.W / 3 - 12) / shape.w);
    return { x: c.x - (shape.w * s) / 2, y: c.y - (shape.h * s) / 2, s };
  }

  private dragTopLeft(d: Drag) {
    const w = d.shape.w * this.cell;
    const h = d.shape.h * this.cell;
    const lift = d.touch ? this.cell * 1.15 : this.cell * 0.15;
    const target = { x: d.px - w / 2, y: d.py - h - lift + (d.touch ? 0 : h / 2) };
    // Interpolate from the tray position for a smooth pickup.
    const t = ease.outCubic(clamp01((this.time - d.t0) / 0.14));
    const from = this.trayPieceRect(d.tray, d.shape);
    const fx = from.x - (w - d.shape.w * from.s) / 2;
    const fy = from.y - (h - d.shape.h * from.s) / 2;
    return { x: fx + (target.x - fx) * t, y: fy + (target.y - fy) * t, scaleT: t };
  }

  private local(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  // ---- input -----------------------------------------------------------------
  private onDown = (e: PointerEvent) => {
    if (!this.enabled || !this.game || this.game.over || this.drag) return;
    const p = this.local(e);
    if (p.y < this.trayY - this.cell * 0.4) return;
    const i = Math.max(0, Math.min(2, Math.floor(p.x / (this.W / 3))));
    const piece = this.game.tray[i];
    if (!piece || this.returning.some((r) => r.tray === i)) return;
    const shape = getShape(piece.shapeId);
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = {
      tray: i, shape, color: piece.color, px: p.x, py: p.y, startX: p.x, startY: p.y, t0: this.time,
      touch: e.pointerType !== 'mouse', row: -99, col: -99, valid: false, onBoard: false, lines: { rows: [], cols: [] },
    };
    this.cb.onPickup(i);
    this.updateTarget();
    e.preventDefault();
  };

  private onMove = (e: PointerEvent) => {
    if (!this.drag) return;
    const p = this.local(e);
    this.drag.px = p.x;
    this.drag.py = p.y;
    this.updateTarget();
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d) return;
    const p = this.local(e);
    d.px = p.x; d.py = p.y;
    this.updateTarget();
    this.drag = null;
    if (d.valid) {
      const res = this.cb.onDrop(d.tray, d.row, d.col);
      if (res?.ok) return;
    }
    const tl = this.dragTopLeft(d);
    this.returning.push({ tray: d.tray, fromX: tl.x, fromY: tl.y, t0: this.time });
    if (d.onBoard || Math.hypot(d.px - d.startX, d.py - d.startY) > this.cell) this.cb.onInvalidDrop();
  };

  private onCancel = () => {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const tl = this.dragTopLeft(d);
    this.returning.push({ tray: d.tray, fromX: tl.x, fromY: tl.y, t0: this.time });
  };

  private updateTarget() {
    const d = this.drag;
    if (!d || !this.game) return;
    const w = d.shape.w * this.cell;
    const h = d.shape.h * this.cell;
    const lift = d.touch ? this.cell * 1.15 : this.cell * 0.15;
    const x = d.px - w / 2;
    const y = d.py - h - lift + (d.touch ? 0 : h / 2);
    const col = Math.round((x - this.boardX) / this.cell);
    const row = Math.round((y - this.boardY) / this.cell);
    const onBoard = col > -d.shape.w && row > -d.shape.h && col < BOARD_SIZE && row < BOARD_SIZE;
    const valid = canPlace(this.game.board, d.shape, row, col);
    if (row !== d.row || col !== d.col) {
      const changed = d.row !== -99;
      d.row = row; d.col = col;
      d.valid = valid; d.onBoard = onBoard;
      d.lines = valid && this.linePreview ? previewLines(this.game.board, d.shape, row, col) : { rows: [], cols: [] };
      if (changed && onBoard) this.cb.onSnap(valid);
    }
  }

  // ---- effects -------------------------------------------------------------
  private cellCenter(r: number, c: number) {
    return { x: this.boardX + (c + 0.5) * this.cell, y: this.boardY + (r + 0.5) * this.cell };
  }

  private animateMove(res: MoveResult) {
    const pal = this.pack.palette;
    const color = pal[res.color % pal.length];
    const fx = !this.reduced;
    for (const { r, c } of res.placed) {
      this.pops.set(idx(r, c), this.time);
      if (fx) {
        const p = this.cellCenter(r, c);
        this.particles.burst(p.x, p.y, [color, '#ffffff'], this.pack.particle, 3, this.cell * 2.2, this.cell * 0.5);
      }
    }
    if (fx && res.placed.length) {
      const cx = res.placed.reduce((a, p) => a + p.c, 0) / res.placed.length;
      const cy = res.placed.reduce((a, p) => a + p.r, 0) / res.placed.length;
      const p = this.cellCenter(cy, cx);
      this.particles.ring(p.x, p.y, rgba(color, 0.8), this.cell * 1.2);
    }
    if (res.cleared.length) {
      const o = res.placed[Math.floor(res.placed.length / 2)] ?? { r: 3, c: 3 };
      const cells = res.cleared.map((cl) => ({ ...cl, delay: (Math.abs(cl.r - o.r) + Math.abs(cl.c - o.c)) * 0.028 }));
      this.clears.push({ cells, rows: res.rows, cols: res.cols, t0: this.time, intensity: res.intensity, origin: o });
      const lines = res.rows.length + res.cols.length;
      this.shake = { amp: this.reduced ? 0 : Math.min(14, 2.5 + lines * 2 + res.intensity * 1.2), t0: this.time };
      this.flash = { a: Math.min(0.55, 0.12 + lines * 0.08 + (res.perfect ? 0.3 : 0)), color: this.theme.flash };
      for (const cl of cells) {
        const p = this.cellCenter(cl.r, cl.c);
        const col = pal[(cl.value - 1) % pal.length];
        const n = fx ? 3 + Math.min(6, res.intensity) : 1;
        setTimeout(() => this.particles.burst(p.x, p.y, [col, '#ffffff', this.theme.accent], this.pack.particle, n, this.cell * (3 + res.intensity * 0.6), this.cell * 0.55), (0.12 + cl.delay) * 1000);
      }
      const c = this.cellCenter(o.r, o.c);
      this.floats.push({ text: `+${res.points.toLocaleString()}`, x: c.x, y: c.y - this.cell * 0.5, t0: this.time, color: this.theme.accent, size: this.cell * (0.55 + Math.min(0.5, lines * 0.08)) });
      if (fx && lines >= 2) {
        for (let k = 0; k < Math.min(4, lines); k++)
          setTimeout(() => this.particles.ring(c.x, c.y, rgba(this.theme.accent, 0.9), this.cell * (2 + k)), k * 90);
      }
    } else if (res.points) {
      const c = this.cellCenter(res.placed[0].r, res.placed[0].c);
      this.floats.push({ text: `+${res.points}`, x: c.x, y: c.y, t0: this.time, color: 'rgba(255,255,255,0.75)', size: this.cell * 0.38 });
    }
    if (res.newSet) this.trayIn.t0 = this.time + 0.15;
  }

  // ---- drawing -------------------------------------------------------------
  private drawSprite(colorIndex: number, x: number, y: number, size: number, alpha = 1, scale = 1) {
    const ctx = this.ctx;
    const spr = blockSprite(this.pack, colorIndex, size * this.dpr * scale);
    const pad = (spr.width - Math.round(size * this.dpr * scale)) / 2 / this.dpr;
    const s = size * scale;
    const ox = x + (size - s) / 2;
    const oy = y + (size - s) / 2;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    ctx.drawImage(spr, ox - pad, oy - pad, spr.width / this.dpr, spr.height / this.dpr);
    if (alpha !== 1) ctx.globalAlpha = 1;
  }

  private buildBoardCache() {
    const c = document.createElement('canvas');
    const m = this.cell * 0.5;
    c.width = Math.round((this.boardSize + m * 2) * this.dpr);
    c.height = c.width;
    const ctx = c.getContext('2d')!;
    ctx.scale(this.dpr, this.dpr);
    ctx.translate(m, m);
    const t = this.theme;
    const bs = this.boardSize;
    const pad = this.cell * 0.14;
    // outer glow
    ctx.save();
    ctx.shadowColor = rgba(t.boardEdgeGlow, 0.45);
    ctx.shadowBlur = this.cell * 0.7;
    roundRect(ctx, -pad, -pad, bs + pad * 2, bs + pad * 2, this.cell * 0.4);
    ctx.fillStyle = t.boardFill;
    ctx.fill();
    ctx.restore();
    roundRect(ctx, -pad, -pad, bs + pad * 2, bs + pad * 2, this.cell * 0.4);
    const g = ctx.createLinearGradient(0, -pad, 0, bs + pad);
    g.addColorStop(0, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = t.boardEdge;
    ctx.stroke();
    // inner highlight
    roundRect(ctx, -pad + 1.5, -pad + 1.5, bs + pad * 2 - 3, bs + pad * 2 - 3, this.cell * 0.38);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const inset = this.cell * 0.06;
    for (let r = 0; r < BOARD_SIZE; r++)
      for (let col = 0; col < BOARD_SIZE; col++) {
        const x = col * this.cell + inset;
        const y = r * this.cell + inset;
        const s = this.cell - inset * 2;
        roundRect(ctx, x, y, s, s, this.cell * 0.16);
        ctx.fillStyle = t.cellFill;
        ctx.fill();
        ctx.strokeStyle = t.cellEdge;
        ctx.lineWidth = 1;
        ctx.stroke();
        // inner shadow (recessed look)
        ctx.save();
        roundRect(ctx, x, y, s, s, this.cell * 0.16);
        ctx.clip();
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y, s, s * 0.08);
        ctx.restore();
      }
    this.boardCache = c;
  }

  private frame(dt: number) {
    const ctx = this.ctx;
    const g = this.game;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    if (!g || this.W === 0) return;
    this.particles.update(dt);

    // screen shake
    let sx = 0, sy = 0;
    if (this.shake.amp > 0.1) {
      const t = this.time - this.shake.t0;
      const a = this.shake.amp * Math.exp(-t * 7);
      sx = Math.sin(t * 73) * a;
      sy = Math.cos(t * 61) * a * 0.7;
      if (a < 0.1) this.shake.amp = 0;
    }
    ctx.save();
    ctx.translate(sx, sy);

    if (!this.boardCache) this.buildBoardCache();
    const m = this.cell * 0.5;
    ctx.drawImage(this.boardCache!, this.boardX - m, this.boardY - m, this.boardSize + m * 2, this.boardSize + m * 2);

    const d = this.drag;
    const hl = new Set<number>();
    if (d && d.valid) {
      for (const r of d.lines.rows) for (let c = 0; c < BOARD_SIZE; c++) hl.add(idx(r, c));
      for (const c of d.lines.cols) for (let r = 0; r < BOARD_SIZE; r++) hl.add(idx(r, c));
    }
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);

    // board blocks
    for (let r = 0; r < BOARD_SIZE; r++)
      for (let c = 0; c < BOARD_SIZE; c++) {
        const i = idx(r, c);
        const v = g.board[i];
        const x = this.boardX + c * this.cell;
        const y = this.boardY + r * this.cell;
        if (!v) {
          if (hl.has(i)) {
            roundRect(ctx, x + 3, y + 3, this.cell - 6, this.cell - 6, this.cell * 0.16);
            ctx.fillStyle = rgba(this.pack.palette[d!.color], 0.18 + pulse * 0.12);
            ctx.fill();
          }
          continue;
        }
        let scale = 1;
        let white = 0;
        const p0 = this.pops.get(i);
        if (p0 !== undefined) {
          const t = (this.time - p0) / 0.32;
          if (t < 0) continue; // not yet revealed
          if (t >= 1) this.pops.delete(i);
          else { scale = 0.6 + 0.4 * ease.outBack(clamp01(t)); white = (1 - t) * 0.5; }
        }
        const colorIdx = hl.has(i) ? d!.color : v - 1;
        this.drawSprite(colorIdx, x, y, this.cell, 1, scale);
        if (hl.has(i)) white = Math.max(white, 0.12 + pulse * 0.22);
        if (white > 0.01) {
          roundRect(ctx, x + this.cell * 0.04, y + this.cell * 0.04, this.cell * 0.92, this.cell * 0.92, this.cell * 0.2);
          ctx.fillStyle = `rgba(255,255,255,${white})`;
          ctx.fill();
        }
      }

    // game over desaturation sweep
    if (g.over && this.overT0 >= 0) {
      for (let r = 0; r < BOARD_SIZE; r++) {
        const t = clamp01((this.time - this.overT0 - r * 0.06) / 0.4);
        if (t <= 0) continue;
        ctx.fillStyle = `rgba(5,6,10,${0.55 * t})`;
        ctx.fillRect(this.boardX, this.boardY + r * this.cell, this.boardSize, this.cell);
      }
    }

    // ghost preview
    if (d && d.onBoard) {
      for (const [dr, dc] of d.shape.cells) {
        const r = d.row + dr, c = d.col + dc;
        if (r < 0 || c < 0 || r >= BOARD_SIZE || c >= BOARD_SIZE) continue;
        const x = this.boardX + c * this.cell, y = this.boardY + r * this.cell;
        if (d.valid) {
          this.drawSprite(d.color, x, y, this.cell, 0.38);
          roundRect(ctx, x + 2, y + 2, this.cell - 4, this.cell - 4, this.cell * 0.18);
          ctx.strokeStyle = rgba('#ffffff', 0.55);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          roundRect(ctx, x + 3, y + 3, this.cell - 6, this.cell - 6, this.cell * 0.18);
          ctx.fillStyle = 'rgba(239,68,68,0.16)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(248,113,113,0.7)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    this.drawClears();

    // flash
    if (this.flash.a > 0.01) {
      ctx.save();
      roundRect(ctx, this.boardX - 6, this.boardY - 6, this.boardSize + 12, this.boardSize + 12, this.cell * 0.4);
      ctx.fillStyle = rgba(this.flash.color.startsWith('#') ? this.flash.color : '#ffffff', this.flash.a);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fill();
      ctx.restore();
      this.flash.a *= Math.pow(0.0008, dt);
    }

    this.drawTray();
    ctx.restore();

    this.particles.draw(ctx, this.pack.glow >= 0.6);
    this.drawFloats();
  }

  private drawClears() {
    const ctx = this.ctx;
    const pal = this.pack.palette;
    this.clears = this.clears.filter((fx) => this.time - fx.t0 < 1.1);
    for (const fx of this.clears) {
      const T = this.time - fx.t0;
      // light sweep along each line
      const sweepT = clamp01(T / 0.38);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const band = this.cell * 2.2;
      const drawBand = (horizontal: boolean, line: number) => {
        const len = this.boardSize;
        const pos = -band + (len + band * 2) * ease.inOutSine(sweepT);
        const x0 = horizontal ? this.boardX + pos : this.boardX + line * this.cell;
        const y0 = horizontal ? this.boardY + line * this.cell : this.boardY + pos;
        const grad = horizontal
          ? ctx.createLinearGradient(x0 - band, 0, x0 + band, 0)
          : ctx.createLinearGradient(0, y0 - band, 0, y0 + band);
        const a = 0.75 * (1 - clamp01((T - 0.3) / 0.4));
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, `rgba(255,255,255,${a})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        if (horizontal) ctx.fillRect(this.boardX - 4, y0, this.boardSize + 8, this.cell);
        else ctx.fillRect(x0, this.boardY - 4, this.cell, this.boardSize + 8);
        // persistent line glow
        ctx.fillStyle = rgba(this.theme.accent, 0.22 * (1 - clamp01(T / 0.7)));
        if (horizontal) ctx.fillRect(this.boardX, y0, this.boardSize, this.cell);
        else ctx.fillRect(x0, this.boardY, this.cell, this.boardSize);
      };
      for (const r of fx.rows) drawBand(true, r);
      for (const c of fx.cols) drawBand(false, c);
      ctx.restore();
      // blocks: glow then scale out
      for (const cl of fx.cells) {
        const t = (T - 0.1 - cl.delay) / 0.34;
        const x = this.boardX + cl.c * this.cell;
        const y = this.boardY + cl.r * this.cell;
        if (t >= 1) continue;
        const k = clamp01(t);
        const scale = t < 0 ? 1 + Math.min(0.08, (T / 0.1) * 0.08) : (1.08 - ease.inCubic(k) * 1.08);
        if (scale <= 0.02) continue;
        this.drawSprite((cl.value - 1) % pal.length, x, y, this.cell, 1 - k * 0.3, scale);
        const s = this.cell * scale;
        roundRect(ctx, x + (this.cell - s) / 2, y + (this.cell - s) / 2, s, s, s * 0.2);
        ctx.fillStyle = `rgba(255,255,255,${t < 0 ? Math.min(0.7, T * 6) : 0.7 * (1 - k)})`;
        ctx.fill();
      }
    }
  }

  private drawTray() {
    const g = this.game!;
    const ctx = this.ctx;
    const tIn = this.time - this.trayIn.t0;
    for (let i = 0; i < 3; i++) {
      const piece = g.tray[i];
      if (!piece) continue;
      if (this.drag?.tray === i) continue;
      const shape = getShape(piece.shapeId);
      const rect = this.trayPieceRect(i, shape);
      // slide in
      const tt = clamp01((tIn - i * 0.07) / 0.45);
      const slide = (1 - ease.outBack(tt)) * this.W * 0.6;
      if (tt <= 0) continue;
      let x = rect.x + slide;
      let y = rect.y;
      let s = rect.s;
      // returning from a failed drop
      const ret = this.returning.find((r) => r.tray === i);
      if (ret) {
        const k = clamp01((this.time - ret.t0) / 0.22);
        const e = ease.outCubic(k);
        const fs = this.cell;
        x = ret.fromX + (rect.x - ret.fromX) * e;
        y = ret.fromY + (rect.y - ret.fromY) * e;
        s = fs + (rect.s - fs) * e;
        if (k >= 1) this.returning = this.returning.filter((r) => r !== ret);
      } else {
        y += Math.sin(this.time * 2 + i * 1.7) * 2.2; // gentle float
      }
      const fits = fitsAnywhere(g.board, shape);
      const alpha = g.over || !fits ? 0.32 : 1;
      for (const [dr, dc] of shape.cells) this.drawSprite(piece.color, x + dc * s, y + dr * s, s, alpha);
    }
    // dragged piece
    const d = this.drag;
    if (d) {
      const tl = this.dragTopLeft(d);
      const ts = this.trayPieceRect(d.tray, d.shape).s;
      const s = ts + (this.cell - ts) * tl.scaleT;
      const w = d.shape.w * s, h = d.shape.h * s;
      const ox = tl.x + (d.shape.w * this.cell - w) / 2;
      const oy = tl.y + (d.shape.h * this.cell - h) / 2;
      const lift = 1.06;
      ctx.save();
      ctx.shadowColor = rgba(this.pack.palette[d.color], 0.55);
      ctx.shadowBlur = this.cell * 0.6;
      ctx.restore();
      // glow
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cx = ox + w / 2, cy = oy + h / 2;
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
      glow.addColorStop(0, rgba(this.pack.palette[d.color], 0.28));
      glow.addColorStop(1, rgba(this.pack.palette[d.color], 0));
      ctx.fillStyle = glow;
      ctx.fillRect(cx - w, cy - h, w * 2, h * 2);
      ctx.restore();
      for (const [dr, dc] of d.shape.cells) this.drawSprite(d.color, ox + dc * s, oy + dr * s, s, 1, lift);
    }
  }

  private drawFloats() {
    const ctx = this.ctx;
    this.floats = this.floats.filter((f) => this.time - f.t0 < 1.1);
    for (const f of this.floats) {
      const t = (this.time - f.t0) / 1.1;
      const y = f.y - ease.outCubic(t) * this.cell * 1.4;
      const sc = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : 1.1 - Math.min(0.1, (t - 0.15));
      ctx.save();
      ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      ctx.translate(f.x, y);
      ctx.scale(sc, sc);
      ctx.font = `800 ${f.size}px "Space Grotesk Variable", "Sora Variable", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, f.size * 0.14);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }
}

/** Static mini-board preview used by the theme & pack collections. */
export function drawPreview(canvas: HTMLCanvasElement, theme: Theme, packId: string, w: number, h: number, layout: 'board' | 'pieces') {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const pack = getPack(packId);
  const sprite = (ci: number, x: number, y: number, s: number) => {
    const spr = blockSprite(pack, ci, s * dpr);
    const pad = (spr.width - Math.round(s * dpr)) / 2 / dpr;
    ctx.drawImage(spr, x - pad, y - pad, spr.width / dpr, spr.height / dpr);
  };
  if (layout === 'board') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, theme.bg[0]); bg.addColorStop(0.6, theme.bg[1]); bg.addColorStop(1, theme.bg[2]);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    theme.orbs.forEach((o, i) => {
      const gx = [0.2, 0.85, 0.5][i] * w, gy = [0.15, 0.4, 0.95][i] * h;
      const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, w * 0.6);
      gr.addColorStop(0, rgba(o, 0.35)); gr.addColorStop(1, rgba(o, 0));
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    });
    const n = 5;
    const cell = Math.min(w, h) * 0.78 / n;
    const bx = (w - cell * n) / 2, by = (h - cell * n) / 2;
    roundRect(ctx, bx - 6, by - 6, cell * n + 12, cell * n + 12, cell * 0.4);
    ctx.fillStyle = theme.boardFill; ctx.fill();
    ctx.strokeStyle = theme.boardEdge; ctx.lineWidth = 1.2; ctx.stroke();
    const filled: [number, number, number][] = [[4, 0, 0], [4, 1, 0], [4, 2, 3], [3, 0, 5], [4, 3, 3], [3, 3, 3], [2, 4, 1], [3, 4, 1], [4, 4, 1], [1, 1, 6], [2, 1, 6]];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      roundRect(ctx, bx + c * cell + 2, by + r * cell + 2, cell - 4, cell - 4, cell * 0.16);
      ctx.fillStyle = theme.cellFill; ctx.fill();
      ctx.strokeStyle = theme.cellEdge; ctx.stroke();
    }
    for (const [r, c, ci] of filled) sprite(ci, bx + c * cell, by + r * cell, cell);
  } else {
    const cell = Math.min(w / 7.2, h / 3.6);
    const shapes: { cells: [number, number][]; ci: number; ox: number; oy: number }[] = [
      { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], ci: 0, ox: 0.2, oy: 0.4 },
      { cells: [[0, 1], [1, 0], [1, 1], [1, 2]], ci: 3, ox: 2.6, oy: 0.4 },
      { cells: [[0, 0], [1, 0], [2, 0]], ci: 5, ox: 6.0, oy: 0.1 },
    ];
    const totalW = 7.0 * cell;
    const x0 = (w - totalW) / 2, y0 = (h - 3 * cell) / 2;
    for (const sh of shapes) for (const [r, c] of sh.cells) sprite(sh.ci, x0 + (sh.ox + c) * cell, y0 + (sh.oy + r) * cell, cell);
  }
}
