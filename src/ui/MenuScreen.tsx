import { CHALLENGES } from '../engine/challenges';
import { dailyChallenge, dailyKey } from '../engine/daily';
import { goalText } from '../engine/challenges';
import { totalStars } from '../engine/profile';
import { ACHIEVEMENTS } from '../engine/achievements';
import { THEME_UNLOCKS, PACK_UNLOCKS } from '../engine/unlocks';
import { store, useStore } from '../state/store';
import { LevelBadge, press } from './components';
import { Icon } from './Icon';
import { LogoMark, Wordmark } from './Logo';
import type { Route } from './routes';

export function MenuScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const p = s.profile;
  const saved = store.loadCurrentGame();
  const key = dailyKey();
  const daily = dailyChallenge(key);
  const dailyDone = !!p.daily[key]?.completed;
  const completed = Object.keys(p.challenges).length;
  const canClaim = s.canClaimReward();
  const streak = p.dailyReward.streak;

  return (
    <div className="screen menu-screen">
      <header className="menu-top">
        <LevelBadge xp={p.xp} />
        <button className="icon-btn" onClick={press(() => go({ name: 'settings' }))} aria-label="Settings"><Icon name="settings" /></button>
      </header>

      {canClaim && (
        <button className="reward-chip glass" onClick={press(() => store.claimReward(), false)}>
          <span className="reward-ico"><Icon name="gift" size={20} /></span>
          <span className="reward-text"><b>Daily reward ready</b><small>Day {Math.min(7, (streak || 0) + 1)} streak · tap to claim</small></span>
          <span className="reward-cta">CLAIM</span>
        </button>
      )}

      <div className="menu-hero">
        <LogoMark size={92} animated />
        <Wordmark size={34} />
      </div>

      <div className="menu-play">
        <button className="btn-play" onClick={press(() => go({ name: 'game', session: { mode: 'classic', resume: !!saved } }))}>
          <span className="btn-play-shine" />
          <span className="btn-play-icon"><Icon name="play" fill size={26} /></span>
          <span className="btn-play-text">
            <b>{saved ? 'CONTINUE' : 'PLAY'}</b>
            <small>{saved ? `Classic · ${saved.score.toLocaleString()} pts` : `Classic · Best ${p.bestScore.toLocaleString()}`}</small>
          </span>
        </button>
        {saved && (
          <button className="new-game-link" onClick={press(() => { store.saveCurrentGame(null); go({ name: 'game', session: { mode: 'classic' } }); })}>
            Start a new classic game
          </button>
        )}
      </div>

      <div className="mode-cards">
        <button className="mode-card glass challenge" onClick={press(() => go({ name: 'challenges' }))}>
          <span className="mode-ico"><Icon name="target" size={24} /></span>
          <span className="mode-title">Challenges</span>
          <span className="mode-sub">{completed}/{CHALLENGES.length} · <Icon name="star" fill size={11} /> {totalStars(p)}</span>
          <span className="mode-bar"><span style={{ width: `${(completed / CHALLENGES.length) * 100}%` }} /></span>
        </button>
        <button className={`mode-card glass daily ${dailyDone ? 'done' : ''}`} onClick={press(() => go({ name: 'daily' }))}>
          <span className="mode-ico"><Icon name={dailyDone ? 'check' : 'calendar'} size={24} /></span>
          <span className="mode-title">Daily</span>
          <span className="mode-sub">{dailyDone ? 'Completed today' : goalText(daily.goal)}</span>
          <span className="mode-tag">{dailyDone ? 'DONE' : '+250 XP'}</span>
        </button>
      </div>

      <nav className="menu-grid">
        <button className="tile glass" onClick={press(() => go({ name: 'themes' }))}>
          <Icon name="palette" size={24} /><span>Themes</span><small>{p.unlockedThemes.length}/{THEME_UNLOCKS.length}</small>
        </button>
        <button className="tile glass" onClick={press(() => go({ name: 'packs' }))}>
          <Icon name="cube" size={24} /><span>Blocks</span><small>{p.unlockedPacks.length}/{PACK_UNLOCKS.length}</small>
        </button>
        <button className="tile glass" onClick={press(() => go({ name: 'achievements' }))}>
          <Icon name="trophy" size={24} /><span>Awards</span><small>{Object.keys(p.achievements).length}/{ACHIEVEMENTS.length}</small>
        </button>
        <button className="tile glass" onClick={press(() => go({ name: 'stats' }))}>
          <Icon name="chart" size={24} /><span>Stats</span><small>{p.stats.gamesPlayed} games</small>
        </button>
      </nav>
    </div>
  );
}
