import 'i18next';
import type diagnostics from './locales/en/diagnostics.json';
import type en from './locales/en';

/** Types every key from the English files: a missing key fails `npm run typecheck`. */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: typeof en & { diagnostics: typeof diagnostics };
    defaultVariables: { appName: string };
  }
}
