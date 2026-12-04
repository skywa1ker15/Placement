import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.placement.game',
  appName: 'PLACEMENT',
  webDir: 'dist',
  backgroundColor: '#07080c',
  android: { allowMixedContent: false, captureInput: true, webContentsDebuggingEnabled: false },
  plugins: {
    SplashScreen: { launchShowDuration: 600, launchAutoHide: false, backgroundColor: '#07080c', showSpinner: false, androidScaleType: 'CENTER_CROP' },
  },
};

export default config;
