import { useState } from 'react';
import { CHALLENGES, goalText, isChallengeUnlocked, type Challenge } from '../engine/challenges';
import { dailyChallenge, dailyKey } from '../engine/daily';
import { totalStars } from '../engine/profile';
import { useStore } from '../state/store';
import { useBack } from './back';
import { Modal, press, Screen, Stars } from './components';
import { Icon } from './Icon';
import type { Route } from './routes';

const GOAL_ICON: Record<string, string> = { score: 'trophy', lines: 'line', combos: 'flame', multi: 'triple', perfect: 'diamond', clears: 'spark' };

export function ChallengesScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const p = s.profile;
  const [sel, setSel] = useState<Challenge | null>(null);
  useBack(() => (sel ? setSel(null) : go({ name: 'menu' })));
  return (
    <Screen title="Challenges" onBack={() => go({ name: 'menu' })}
      right={<span className="head-stat"><Icon name="star" fill size={15} /> {totalStars(p)}/{CHALLENGES.length * 3}</span>}>
      <div className="challenge-grid">
        {CHALLENGES.map((c) => {
          const unlocked = isChallengeUnlocked(c.index, p.challenges);
          const done = p.challenges[c.id];
          return (
            <button key={c.id} className={`ch-node glass ${unlocked ? '' : 'locked'} ${done ? 'done' : ''}`}
              style={{ animationDelay: `${c.index * 0.02}s` }}
              onClick={press(() => unlocked && setSel(c), unlocked)} disabled={!unlocked}>
              <span className="ch-num">{unlocked ? c.index + 1 : <Icon name="lock" size={18} />}</span>
              <span className="ch-goal-ico"><Icon name={GOAL_ICON[c.goal.type]} size={14} /></span>
              {done ? <Stars n={done.stars} size={12} /> : <span className="ch-name">{unlocked ? c.name : ''}</span>}
            </button>
          );
        })}
      </div>
      {sel && (
        <Modal onClose={() => setSel(null)} className="detail-modal">
          <div className="detail-kicker">CHALLENGE {sel.index + 1}</div>
          <h2 className="modal-title">{sel.name}</h2>
          <div className="detail-goal"><Icon name={GOAL_ICON[sel.goal.type]} size={22} /> {goalText(sel.goal)}</div>
          <div className="detail-meta">
            <span><Icon name="moves" size={14} /> {sel.moveLimit} moves</span>
            <span><Icon name="bolt" size={14} /> {sel.xp} XP</span>
            {sel.board && <span><Icon name="grid" size={14} /> Puzzle board</span>}
          </div>
          {p.challenges[sel.id] && <div className="detail-stars"><Stars n={p.challenges[sel.id].stars} size={22} /></div>}
          <p className="detail-hint">3★ within {Math.floor(sel.moveLimit * 0.6)} moves · 2★ within {Math.floor(sel.moveLimit * 0.8)}</p>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={press(() => go({ name: 'game', session: { mode: 'challenge', id: sel.id } }))}><Icon name="play" fill size={18} /> Play</button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}

export function DailyScreen({ go }: { go: (r: Route) => void }) {
  const s = useStore();
  const key = dailyKey();
  const dc = dailyChallenge(key);
  const rec = s.profile.daily[key];
  useBack(() => go({ name: 'menu' }));
  const now = new Date();
  const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
  const hrs = Math.floor((midnight.getTime() - now.getTime()) / 3600000);
  const mins = Math.floor(((midnight.getTime() - now.getTime()) % 3600000) / 60000);
  const recent = Object.entries(s.profile.daily).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 7);
  return (
    <Screen title="Daily Challenge" onBack={() => go({ name: 'menu' })}>
      <div className="daily-card glass">
        <div className="daily-date">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        <div className="daily-name">{dc.name}</div>
        <div className="detail-goal big"><Icon name={GOAL_ICON[dc.goal.type]} size={26} /> {goalText(dc.goal)}</div>
        <div className="detail-meta">
          <span><Icon name="moves" size={14} /> {dc.moveLimit} moves</span>
          <span><Icon name="bolt" size={14} /> {dc.xp} XP</span>
        </div>
        {rec?.completed ? (
          <div className="daily-status done"><Icon name="check" size={18} /> Completed · best {rec.score.toLocaleString()}</div>
        ) : rec ? (
          <div className="daily-status">Attempted · best {rec.score.toLocaleString()} — keep trying!</div>
        ) : (
          <div className="daily-status">Same puzzle for everyone today</div>
        )}
        <button className="btn btn-primary" onClick={press(() => go({ name: 'game', session: { mode: 'daily', key } }))}>
          <Icon name="play" fill size={18} /> {rec?.completed ? 'Play Again' : 'Start'}
        </button>
        <div className="daily-reset">New challenge in {hrs}h {mins}m</div>
      </div>
      <h3 className="section-title">Recent days</h3>
      <div className="daily-history">
        {recent.length === 0 && <div className="empty">No daily challenges played yet.</div>}
        {recent.map(([k, v]) => (
          <div key={k} className={`daily-day glass ${v.completed ? 'done' : ''}`}>
            <span>{k}</span><span>{v.score.toLocaleString()}</span><Icon name={v.completed ? 'check' : 'close'} size={16} />
          </div>
        ))}
      </div>
    </Screen>
  );
}
