import type { Session } from './GameScreen';

export type Route =
  | { name: 'splash' }
  | { name: 'menu' }
  | { name: 'game'; session: Session }
  | { name: 'challenges' }
  | { name: 'daily' }
  | { name: 'themes' }
  | { name: 'packs' }
  | { name: 'achievements' }
  | { name: 'stats' }
  | { name: 'settings' };
