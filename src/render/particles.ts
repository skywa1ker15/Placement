import type { ParticleKind } from './packs';

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; rot: number; vr: number;
  color: string; kind: ParticleKind | 'ring' | 'dot';
  gravity: number; drag: number;
}

const MAX = 700;

export class ParticleSystem {
  items: Particle[] = [];

  get active() {
    return this.items.length > 0;
  }

  spawn(p: Partial<Particle> & { x: number; y: number; color: string }) {
    if (this.items.length >= MAX) this.items.shift();
    this.items.push({
      vx: 0, vy: 0, life: 0, max: 0.8, size: 6, rot: 0, vr: 0, kind: 'square', gravity: 900, drag: 0.9, ...p,
    });
  }

  burst(x: number, y: number, colors: string[], kind: ParticleKind, count: number, power: number, size: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.35 + Math.random() * 0.75);
      const up = kind === 'ember' || kind === 'bubble' ? -1 : 1;
      this.spawn({
        x: x + (Math.random() - 0.5) * size, y: y + (Math.random() - 0.5) * size,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - power * 0.35,
        max: 0.55 + Math.random() * 0.55,
        size: size * (0.18 + Math.random() * 0.32),
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 12,
        color: colors[Math.floor(Math.random() * colors.length)], kind,
        gravity: kind === 'ember' ? -120 : kind === 'bubble' ? -60 : kind === 'snow' ? 140 : kind === 'star' ? 60 : 1100 * up,
        drag: kind === 'snow' || kind === 'bubble' ? 0.94 : 0.965,
      });
    }
  }

  ring(x: number, y: number, color: string, size: number) {
    this.spawn({ x, y, color, kind: 'ring', size, max: 0.5, gravity: 0, drag: 1 });
  }

  update(dt: number) {
    const items = this.items;
    let w = 0;
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      p.life += dt;
      if (p.life >= p.max) continue;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d; p.vy *= d;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      items[w++] = p;
    }
    items.length = w;
  }

  draw(ctx: CanvasRenderingContext2D, additive: boolean) {
    if (!this.items.length) return;
    ctx.save();
    if (additive) ctx.globalCompositeOperation = 'lighter';
    for (const p of this.items) {
      const t = p.life / p.max;
      const a = 1 - t * t;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      const s = p.size * (p.kind === 'ring' ? 1 : 1 - t * 0.5);
      switch (p.kind) {
        case 'ring': {
          ctx.lineWidth = Math.max(1, p.size * 0.08 * (1 - t));
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.3 + t * 1.2), 0, Math.PI * 2); ctx.stroke();
          break;
        }
        case 'spark': case 'ember': {
          ctx.lineWidth = Math.max(1, s * 0.35);
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
          break;
        }
        case 'bubble': case 'snow': case 'dot': {
          ctx.beginPath(); ctx.arc(p.x, p.y, s * 0.5, 0, Math.PI * 2); ctx.fill();
          if (p.kind === 'bubble') { ctx.globalAlpha *= 0.8; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x - s * 0.15, p.y - s * 0.15, s * 0.14, 0, Math.PI * 2); ctx.fill(); }
          break;
        }
        case 'star': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? s * 0.6 : s * 0.18;
            const ang = (k * Math.PI) / 4;
            ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          }
          ctx.closePath(); ctx.fill(); ctx.restore();
          break;
        }
        case 'shard': case 'glass': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(s * 0.35, s * 0.3); ctx.lineTo(-s * 0.3, s * 0.4); ctx.closePath();
          ctx.fill(); ctx.restore();
          break;
        }
        case 'pixel': {
          const q = Math.max(2, Math.round(s * 0.6));
          ctx.fillRect(Math.round(p.x), Math.round(p.y), q, q);
          break;
        }
        case 'gold': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.cos(p.rot * 2), 1);
          ctx.beginPath(); ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          break;
        }
        default: {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
        }
      }
    }
    ctx.restore();
  }
}
