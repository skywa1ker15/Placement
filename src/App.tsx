import { useEffect, useState } from 'react';
import { audio } from './audio/audio';
import { exitApp, initNative, setVibration } from './platform/native';
import { getTheme } from './render/themes';
import { rgba } from './render/color';
import { store, useStore } from './state/store';
import { Ambient } from './ui/Ambient';
import { dispatchBack, useBack } from './ui/back';
import { AchievementsScreen, PacksScreen, SettingsScreen, StatsScreen, ThemesScreen } from './ui/CollectionScreens';
import { Toasts } from './ui/components';
import { GameScreen } from './ui/GameScreen';
import { LogoMark, Wordmark } from './ui/Logo';
import { MenuScreen } from './ui/MenuScreen';
import { ChallengesScreen, DailyScreen } from './ui/ModeScreens';
import type { Route } from './ui/routes';

function Splash({ done }: { done: () => void }) {
  useEffect(() => {
    const id = setTimeout(done, 2100);
    return () => clearTimeout(id);
  }, [done]);
  return (
    <div className="splash" onClick={done}>
      <LogoMark size={132} animated />
      <Wordmark size={40} />
      <div className="splash-bar"><div /></div>
    </div>
  );
}

function MenuWithBack({ go }: { go: (r: Route) => void }) {
  useBack(() => exitApp());
  return <MenuScreen go={go} />;
}

export function App() {
  const s = useStore();
  const [route, setRoute] = useState<Route>({ name: 'splash' });
  const [navKey, setNavKey] = useState(0);
  const p = s.profile;
  const theme = getTheme(p.selectedTheme);

  // Apply theme design tokens to CSS.
  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty('--accent', theme.accent);
    r.setProperty('--accent2', theme.accent2);
    r.setProperty('--accent-soft', rgba(theme.accent, 0.18));
    r.setProperty('--accent-glow', rgba(theme.accent, 0.45));
    r.setProperty('--text', theme.text);
    r.setProperty('--dim', theme.textDim);
    r.setProperty('--glass', theme.glass);
    r.setProperty('--glass-edge', theme.glassEdge);
    r.setProperty('--bg0', theme.bg[0]);
    r.setProperty('--bg2', theme.bg[2]);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.bg[1]);
    audio.setMusicTheme(theme.music.root, theme.music.mode, theme.music.brightness);
  }, [theme]);

  useEffect(() => {
    audio.setVolumes({ sfx: p.settings.sfxVolume, music: p.settings.musicVolume, sfxMuted: p.settings.sfxMuted, musicMuted: p.settings.musicMuted });
    setVibration(p.settings.vibration);
  }, [p.settings]);

  useEffect(() => {
    const unlock = () => { audio.unlock(); audio.startMusic(); };
    window.addEventListener('pointerdown', unlock, { capture: true });
    void initNative(
      () => { if (!dispatchBack()) setRoute({ name: 'menu' }); },
      (active) => audio.setAppActive(active),
    );
    // Block context menu / long-press selection on mobile.
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener('contextmenu', prevent);
    return () => { window.removeEventListener('pointerdown', unlock, { capture: true }); document.removeEventListener('contextmenu', prevent); };
  }, []);

  const go = (r: Route) => {
    if (r.name !== route.name) audio.transition();
    setRoute(r);
    setNavKey((k) => k + 1);
  };

  let screen: React.ReactNode = null;
  switch (route.name) {
    case 'splash': screen = <Splash done={() => setRoute({ name: 'menu' })} />; break;
    case 'menu': screen = <MenuWithBack go={go} />; break;
    case 'game': screen = <GameScreen key={navKey} session={route.session} onExit={() => go({ name: 'menu' })} onSession={(session) => go({ name: 'game', session })} />; break;
    case 'challenges': screen = <ChallengesScreen go={go} />; break;
    case 'daily': screen = <DailyScreen go={go} />; break;
    case 'themes': screen = <ThemesScreen go={go} />; break;
    case 'packs': screen = <PacksScreen go={go} />; break;
    case 'achievements': screen = <AchievementsScreen go={go} />; break;
    case 'stats': screen = <StatsScreen go={go} />; break;
    case 'settings': screen = <SettingsScreen go={go} />; break;
  }

  return (
    <div className={`app theme-${theme.id} ${p.settings.reducedEffects ? 'reduced' : ''}`}>
      <Ambient theme={theme} reduced={p.settings.reducedEffects} intensity={route.name === 'game' ? 0.6 : 1} />
      <div className="route" key={route.name === 'game' ? `game${navKey}` : route.name}>{screen}</div>
      <Toasts />
    </div>
  );
}

store.load();
