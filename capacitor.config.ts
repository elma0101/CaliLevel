import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The app id and the visible name, in one place. `npx cap add` copied them into android/ and
 * ios/. The name may change before the first store upload; the id can never change after it.
 */
export const APP_ID = 'com.elma0101.calisthenics';
export const APP_NAME = 'CaliLevel';

const config: CapacitorConfig = {
  appId: APP_ID,
  appName: APP_NAME,
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      // 0: hand over as soon as the WebView draws.
      launchShowDuration: 0,
      showSpinner: false,
    },
    CapacitorSQLite: {
      // The workouts stay on the phone: not in the iCloud backup (Android: data_extraction_rules.xml).
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosExcludeFromBackup: true,
      iosIsEncryption: false,
      androidIsEncryption: false,
    },
    SystemBars: {
      // Sets --safe-area-inset-* on the page (used by --safe-top… in src/ui/tokens.css): env()
      // is wrong in Android WebViews before 140.
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      // Dark icons on a light phone theme, light icons on a dark one.
      style: 'DEFAULT',
    },
  },
};

export default config;
