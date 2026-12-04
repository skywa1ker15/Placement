import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export const isNative = Capacitor.isNativePlatform();
let vibrationOn = true;

export function setVibration(on: boolean) {
  vibrationOn = on;
}

export function haptic(kind: 'light' | 'medium' | 'heavy' | 'success' | 'error') {
  if (!vibrationOn) return;
  try {
    if (isNative) {
      if (kind === 'success') void Haptics.notification({ type: NotificationType.Success });
      else if (kind === 'error') void Haptics.notification({ type: NotificationType.Error });
      else void Haptics.impact({ style: kind === 'light' ? ImpactStyle.Light : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Heavy });
    } else if ('vibrate' in navigator) {
      navigator.vibrate(kind === 'light' ? 8 : kind === 'medium' ? 16 : kind === 'error' ? [20, 40, 20] : 28);
    }
  } catch {
    /* haptics are best-effort */
  }
}

export async function initNative(onBack: () => void, onActive: (active: boolean) => void) {
  document.addEventListener('visibilitychange', () => onActive(document.visibilityState === 'visible'));
  if (!isNative) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setBackgroundColor({ color: '#00000000' });
  } catch { /* not critical */ }
  void App.addListener('backButton', () => onBack());
  void App.addListener('appStateChange', ({ isActive }) => onActive(isActive));
  try { await SplashScreen.hide({ fadeOutDuration: 250 }); } catch { /* ignore */ }
}

export function exitApp() {
  if (isNative) void App.exitApp();
}
