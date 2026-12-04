import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../audio/audio';
import { CHALLENGES, challengeBoard, challengeStatus, getChallenge, goalProgress, goalText, goalValue, type Goal } from '../engine/challenges';
import { dailyChallenge } from '../engine/daily';
import { newGame, placePiece, type GameState, type MoveResult } from '../engine/game';
import { recordGame, type GameSummary } from '../engine/progression';
import { comboMultiplier } from '../engine/scoring';
import { getShape } from '../engine/shapes';
import { haptic } from '../platform/native';
import { GameView } from '../render/gameView';
import { getTheme } from '../render/themes';
import { store, useStore } from '../state/store';
import { useBack } from './back';
import { Modal, press, Stars, useCountUp } from './components';
import { Badge, Icon } from './Icon';

export type Session =
  | { mode: 'classic'; resume?: boolean }
  | { mode: 'challenge'; id: string }
  | { mode: 'daily'; key: string };

interface Objective { goal: Goal; moveLimit: number; title: string }

function createGame(s: Session): { game: GameState; objective: Objective | null } {
  if (s.mode === 'classic') {
    const saved = s.resume ? store.loadCurrentGame() : null;
    return { game: saved ?? newGame({ mode: 'classic' }), objective: null };
  }
  if (s.mode === 'challenge') {
    const ch = getChallenge(s.id) ?? CHALLENGES[0];
    return {
      game: newGame({ mode: 'challenge', board: challengeBoard(ch), seed: ch.seed, challengeId: ch.id }),
      objective: { goal: ch.goal, moveLimit: ch.moveLimit, title: `#${ch.index + 1} ${ch.name}` },
    };
  }
  const dc = dailyChallenge(s.key);
  return {
    game: newGame({ mode: 'daily', board: dc.board, seed: dc.seed }),
    objective: { goal: dc.goal, moveLimit: dc.moveLimit, title: `Daily · ${dc.name}` },
  };
}

interface Praise { text: string; key: number; intensity: number; combo: number }
interface Result { summary: GameSummary; won: boolean | null; score: number; game: GameState }

export function GameScreen({ session, onExit, onSession }: {
  session: Session; onExit: () => void; onSession: (s: Session) => void;
}) {
  const s = useStore();
  const settings = s.profile.settings;
  const theme = getTheme(s.profile.selectedTheme);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<GameView | null>(null);
  const init = useMemo(() => createGame(session), [session]);
  const gameRef = useRef<GameState>(init.game);
  const objective = init.objective;
  const [hud, setHud] = useState({ score: init.game.score, combo: init.game.combo, moves: init.game.stats.moves, stats: init.game.stats });
  const [praise, setPraise] = useState<Praise | null>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [bestFlash, setBestFlash] = useState(false);
  const startRef = useRef(performance.now());
  const finishedRef = useRef(false);
  const bestAnnounced = useRef(false);
  const prevBest = useRef(s.profile.bestScore);
  const praiseKey = useRef(0);

  const finish = useCallback((won: boolean | null) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const g = gameRef.current;
    if (g.mode === 'classic') store.saveCurrentGame(null);
    let summary!: GameSummary;
    store.update((p) => {
      summary = recordGame(p, {
        mode: g.mode, score: g.score, stats: g.stats, durationSec: (performance.now() - startRef.current) / 1000,
        challengeId: session.mode === 'challenge' ? session.id : undefined,
        dailyKey: session.mode === 'daily' ? session.key : undefined,
        won: won ?? undefined,
      });
    });
    const delay = won === null ? 1300 : 900;
    setTimeout(() => {
      setResult({ summary, won, score: g.score, game: g });
      if (won === true) { if (session.mode === 'daily') audio.daily(); else audio.highscore(); haptic('success'); }
      else if (summary.newBest) { audio.highscore(); haptic('success'); }
      else { audio.gameOver(); haptic('heavy'); }
      setTimeout(() => {
        if (summary.levelAfter > summary.levelBefore) store.pushToast({ kind: 'level', level: summary.levelAfter });
        store.announce(summary);
      }, 900);
    }, delay);
  }, [session]);

  const onDrop = useCallback((tray: number, row: number, col: number): MoveResult | null => {
    const { state, result } = placePiece(gameRef.current, tray, row, col);
    if (!result.ok) return null;
    gameRef.current = state;
    viewRef.current?.setGame(state, result);
    const shapeSize = getShape(gameRef.current.tray[tray]?.shapeId ?? 'dot').cells.length;
    audio.place(result.placed.length || shapeSize);
    haptic(result.cleared.length ? 'medium' : 'light');
    const lines = result.rows.length + result.cols.length;
    if (lines) {
      setTimeout(() => {
        audio.clear(lines, result.intensity);
        if (result.combo >= 2) audio.combo(result.combo);
        if (result.perfect) audio.perfect();
        haptic(lines >= 3 || result.perfect ? 'heavy' : 'medium');
      }, 90);
      if (result.praise) {
        praiseKey.current++;
        setPraise({ text: result.praise, key: praiseKey.current, intensity: result.intensity, combo: result.combo });
      }
    }
    setHud({ score: state.score, combo: state.combo, moves: state.stats.moves, stats: { ...state.stats } });
    if (state.mode === 'classic') {
      store.saveCurrentGame(state);
      if (!bestAnnounced.current && prevBest.current > 0 && state.score > prevBest.current) {
        bestAnnounced.current = true;
        setBestFlash(true);
        setTimeout(() => audio.highscore(), 350);
        setTimeout(() => setBestFlash(false), 2200);
      }
    }
    if (objective) {
      const st = challengeStatus(objective.goal, objective.moveLimit, state.score, state.stats, state.over);
      if (st !== 'playing') {
        viewRef.current && (viewRef.current.enabled = false);
        finish(st === 'won');
      }
    } else if (state.over) {
      finish(null);
    }
    return result;
  }, [finish, objective]);

  // ---- view lifecycle ----
  useEffect(() => {
    const view = new GameView(canvasRef.current!, {
      onDrop,
      onPickup: () => { audio.unlock(); audio.select(); haptic('light'); },
      onSnap: (valid) => audio.tick(valid),
      onInvalidDrop: () => { audio.invalid(); haptic('error'); },
    }, theme, s.profile.selectedPack);
    viewRef.current = view;
    view.setOptions({ linePreview: settings.linePreview, reduced: settings.reducedEffects });
    const ro = new ResizeObserver(() => {
      const r = wrapRef.current!.getBoundingClientRect();
      view.resize(r.width, r.height);
    });
    ro.observe(wrapRef.current!);
    view.reset(gameRef.current);
    view.start();
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__placement = { game: () => gameRef.current, view };
    if (gameRef.current.over) finish(null);
    return () => { ro.disconnect(); view.destroy(); viewRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { viewRef.current?.setTheme(theme); }, [theme]);
  useEffect(() => { viewRef.current?.setPack(s.profile.selectedPack); }, [s.profile.selectedPack]);
  useEffect(() => { viewRef.current?.setOptions({ linePreview: settings.linePreview, reduced: settings.reducedEffects }); }, [settings.linePreview, settings.reducedEffects]);
  useEffect(() => { if (viewRef.current) viewRef.current.enabled = !paused && !result; }, [paused, result]);
  useEffect(() => {
    audio.setMusicStyle(session.mode === 'classic' ? 'calm' : session.mode === 'challenge' ? 'focus' : 'bright');
    return () => audio.setMusicStyle('calm');
  }, [session.mode]);
  useEffect(() => {
    if (!praise) return;
    const id = setTimeout(() => setPraise(null), 1300);
    return () => clearTimeout(id);
  }, [praise]);

  const restart = () => {
    finishedRef.current = false;
    bestAnnounced.current = false;
    prevBest.current = store.profile.bestScore;
    startRef.current = performance.now();
    const fresh = createGame(session.mode === 'classic' ? { mode: 'classic' } : session).game;
    gameRef.current = fresh;
    if (fresh.mode === 'classic') store.saveCurrentGame(fresh);
    viewRef.current?.reset(fresh);
    setHud({ score: 0, combo: 0, moves: 0, stats: fresh.stats });
    setResult(null);
    setPaused(false);
    audio.transition();
  };

  useBack(() => {
    if (result) onExit();
    else setPaused((p) => !p);
  });

  const score = useCountUp(hud.score, 380);
  const best = Math.max(s.profile.bestScore, session.mode === 'classic' ? hud.score : 0);
  const movesLeft = objective ? Math.max(0, objective.moveLimit - hud.moves) : 0;
  const progress = objective ? goalProgress(objective.goal, hud.score, hud.stats) : 0;

  return (
    <div className="screen game-screen">
      <header className="game-hud">
        <button className="icon-btn" onClick={press(() => setPaused(true))} aria-label="Pause"><Icon name="pause" /></button>
        <div className="hud-score">
          <div className="hud-score-value" key={hud.score > 0 ? 'x' : 'y'}>{score.toLocaleString()}</div>
          {session.mode === 'classic'
            ? <div className={`hud-best ${bestFlash ? 'flash' : ''}`}><Icon name="crown" size={13} /> {bestFlash ? 'NEW BEST!' : `BEST ${best.toLocaleString()}`}</div>
            : <div className="hud-best">{objective?.title}</div>}
        </div>
        <div className={`combo-pill ${hud.combo >= 2 ? 'on' : ''}`} key={hud.combo}>
          <span className="combo-x">x{comboMultiplier(hud.combo).toFixed(1).replace('.0', '')}</span>
          <span className="combo-label">{hud.combo >= 2 ? `COMBO ${hud.combo}` : 'COMBO'}</span>
        </div>
      </header>

      {objective && (
        <div className="objective glass">
          <div className="objective-row">
            <Icon name="target" size={16} />
            <span className="objective-text">{goalText(objective.goal)}</span>
            <span className="objective-count">{Math.min(goalValue(objective.goal, hud.score, hud.stats), objective.goal.target).toLocaleString()}/{objective.goal.target.toLocaleString()}</span>
          </div>
          <div className="objective-bar"><div style={{ width: `${progress * 100}%` }} /></div>
          <div className={`moves-left ${movesLeft <= 3 ? 'low' : ''}`}><Icon name="moves" size={14} /> {movesLeft} moves left</div>
        </div>
      )}

      <div className="board-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} className="game-canvas" />
        {praise && (
          <div className={`praise i${Math.min(6, praise.intensity)} p-${praise.text.replace('!', '').toLowerCase()}`} key={praise.key}>
            <div className="praise-text" data-text={praise.text}>{praise.text}</div>
            {praise.combo >= 2 && <div className="praise-combo">COMBO x{praise.combo}</div>}
          </div>
        )}
      </div>

      {paused && !result && (
        <Modal onClose={() => setPaused(false)} className="pause-modal">
          <h2 className="modal-title">Paused</h2>
          <div className="pause-score">{hud.score.toLocaleString()}</div>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={press(() => setPaused(false))}><Icon name="play" fill size={18} /> Resume</button>
            <button className="btn btn-ghost" onClick={press(restart)}><Icon name="refresh" size={18} /> Restart</button>
            <div className="pause-toggles">
              <button className={`chip ${s.profile.settings.musicMuted ? '' : 'on'}`} onClick={press(() => store.updateSettings({ musicMuted: !settings.musicMuted }))}><Icon name="music" size={16} /> Music</button>
              <button className={`chip ${s.profile.settings.sfxMuted ? '' : 'on'}`} onClick={press(() => store.updateSettings({ sfxMuted: !settings.sfxMuted }))}><Icon name="sound" size={16} /> Sound</button>
              <button className={`chip ${s.profile.settings.vibration ? 'on' : ''}`} onClick={press(() => store.updateSettings({ vibration: !settings.vibration }))}><Icon name="vibrate" size={16} /> Haptics</button>
            </div>
            <button className="btn btn-ghost" onClick={press(onExit)}><Icon name="home" size={18} /> {session.mode === 'classic' ? 'Save & Quit' : 'Quit'}</button>
          </div>
        </Modal>
      )}

      {result && (
        <Results result={result} session={session} onMenu={onExit} onRetry={restart} onSession={onSession} />
      )}
    </div>
  );
}

function Results({ result, session, onMenu, onRetry, onSession }: {
  result: Result; session: Session; onMenu: () => void; onRetry: () => void; onSession: (s: Session) => void;
}) {
  const { summary, won, game } = result;
  const score = useCountUp(result.score, 1100);
  const xp = useCountUp(summary.xpEarned, 1300);
  const st = game.stats;
  let title = 'Game Over';
  let sub = 'No more moves';
  if (won === true) { title = session.mode === 'daily' ? 'Daily Complete!' : 'Challenge Complete!'; sub = 'Objective achieved'; }
  else if (won === false) { title = 'So Close!'; sub = 'Objective not reached'; }
  else if (summary.newBest && summary.previousBest === 0) { title = 'Great Start!'; sub = 'Your first high score is on the board'; }
  else if (summary.newBest) { title = 'New High Score!'; sub = `You beat ${summary.previousBest.toLocaleString()}`; }
  const chIndex = session.mode === 'challenge' ? CHALLENGES.findIndex((c) => c.id === session.id) : -1;
  const next = chIndex >= 0 && won ? CHALLENGES[chIndex + 1] : undefined;
  const unlocks = [...summary.themes.map((t) => ({ ...t, kind: 'Theme' })), ...summary.packs.map((t) => ({ ...t, kind: 'Block Pack' }))];
  return (
    <div className="results-scrim">
      <div className={`results glass ${won === true || summary.newBest ? 'win' : ''}`}>
        <div className="results-title">{title}</div>
        <div className="results-sub">{sub}</div>
        {session.mode === 'challenge' && won && <div className="results-stars"><Stars n={summary.stars} size={34} /></div>}
        <div className="results-score">{score.toLocaleString()}</div>
        {session.mode === 'classic' && (
          <div className="results-best"><Icon name="crown" size={14} /> Personal best {Math.max(summary.previousBest, result.score).toLocaleString()}</div>
        )}
        <div className="results-xp">
          <span className="xp-chip">+{xp} XP</span>
          {summary.bonusXp > 0 && <span className="xp-bonus">incl. {summary.bonusXp} bonus</span>}
          {summary.levelAfter > summary.levelBefore && <span className="xp-level">LEVEL {summary.levelAfter}!</span>}
        </div>
        <div className="results-grid">
          <div><b>{st.linesCleared}</b><span>Lines</span></div>
          <div><b>x{st.maxCombo}</b><span>Best combo</span></div>
          <div><b>{st.maxLinesAtOnce}</b><span>Max clear</span></div>
          <div><b>{st.moves}</b><span>Moves</span></div>
        </div>
        {(summary.achievements.length > 0 || unlocks.length > 0) && (
          <div className="results-unlocks">
            {summary.achievements.map((a, i) => (
              <div key={a.id} className="unlock-item" style={{ animationDelay: `${0.5 + i * 0.08}s` }}><Badge icon={a.icon} color={a.color} size={26} /><span>{a.name}</span></div>
            ))}
            {unlocks.map((u, i) => (
              <div key={u.kind + u.id} className="unlock-item new" style={{ animationDelay: `${0.6 + (summary.achievements.length + i) * 0.08}s` }}><span className="unlock-ico"><Icon name={u.kind === 'Theme' ? 'palette' : 'cube'} size={14} /></span><span>{u.name}</span></div>
            ))}
          </div>
        )}
        <div className="results-actions">
          {next ? (
            <button className="btn btn-primary" onClick={press(() => onSession({ mode: 'challenge', id: next.id }))}><Icon name="play" fill size={18} /> Next Challenge</button>
          ) : (
            <button className="btn btn-primary" onClick={press(onRetry)}><Icon name="refresh" size={18} /> {won === false ? 'Try Again' : 'Play Again'}</button>
          )}
          {next && <button className="btn btn-ghost" onClick={press(onRetry)}><Icon name="refresh" size={18} /> Replay</button>}
          <button className="btn btn-ghost" onClick={press(onMenu)}><Icon name="home" size={18} /> Main Menu</button>
        </div>
      </div>
    </div>
  );
}
