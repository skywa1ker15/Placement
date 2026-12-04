import { useSyncExternalStore } from 'react';
import type { Achievement } from '../engine/achievements';
import { reviveGame, type GameState } from '../engine/game';
import { defaultProfile, type Profile, type Settings } from '../engine/profile';
import { canClaimDailyReward, claimDailyReward, refreshProgress } from '../engine/progression';
import { loadProfile, saveProfile, type KV } from '../engine/save';
import type { Unlockable } from '../engine/unlocks';

const CURRENT_GAME_KEY = 'placement.classic.current';

function storage(): KV {
  try {
    const k = '__placement_probe__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}

export type ToastData =
  | { kind: 'achievement'; achievement: Achievement }
  | { kind: 'unlock'; what: 'theme' | 'pack'; item: Unlockable }
  | { kind: 'level'; level: number }
  | { kind: 'info'; title: string; text: string };
export type Toast = ToastData & { id: number };

type Listener = () => void;

class Store {
  private kv = storage();
  profile: Profile = defaultProfile();
  toasts: Toast[] = [];
  private listeners = new Set<Listener>();
  private toastId = 1;
  private version = 0;

  load() {
    this.profile = loadProfile(this.kv);
    // Recompute progress in case content was added in an update.
    const r = refreshProgress(this.profile);
    if (r.achievements.length || r.themes.length || r.packs.length) this.persist();
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getVersion = () => this.version;

  emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  persist() {
    saveProfile(this.kv, this.profile);
    this.emit();
  }

  update(fn: (p: Profile) => void) {
    fn(this.profile);
    this.persist();
  }

  updateSettings(patch: Partial<Settings>) {
    this.update((p) => { p.settings = { ...p.settings, ...patch }; });
  }

  pushToast(t: ToastData) {
    this.toasts = [...this.toasts, { ...t, id: this.toastId++ } as Toast];
    this.emit();
  }

  dismissToast(id: number) {
    this.toasts = this.toasts.filter((t) => t.id !== id);
    this.emit();
  }

  canClaimReward() {
    return canClaimDailyReward(this.profile);
  }

  claimReward(): number {
    const xp = claimDailyReward(this.profile);
    if (xp) {
      const r = refreshProgress(this.profile);
      this.persist();
      this.announce(r);
    }
    return xp;
  }

  announce(r: { achievements: Achievement[]; themes: Unlockable[]; packs: Unlockable[] }) {
    r.achievements.forEach((a) => this.pushToast({ kind: 'achievement', achievement: a }));
    r.themes.forEach((t) => this.pushToast({ kind: 'unlock', what: 'theme', item: t }));
    r.packs.forEach((t) => this.pushToast({ kind: 'unlock', what: 'pack', item: t }));
  }

  // ---- in-progress classic game -------------------------------------------
  saveCurrentGame(g: GameState | null) {
    try {
      if (!g || g.over) this.kv.removeItem(CURRENT_GAME_KEY);
      else this.kv.setItem(CURRENT_GAME_KEY, JSON.stringify(g));
    } catch { /* ignore quota errors */ }
  }

  loadCurrentGame(): GameState | null {
    try {
      const raw = this.kv.getItem(CURRENT_GAME_KEY);
      if (!raw) return null;
      const g = reviveGame(JSON.parse(raw));
      return g && !g.over && g.mode === 'classic' ? g : null;
    } catch {
      return null;
    }
  }

  resetAll() {
    this.profile = defaultProfile();
    this.saveCurrentGame(null);
    this.persist();
  }
}

export const store = new Store();

export function useStore() {
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}
