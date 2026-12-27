/** Languages: set-up, change, and the `lang` and `dir` of the page. */
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { ENGLISH, type Language } from './languages';
import en from './locales/en';

const directions = new Map<string, Language['dir']>([[ENGLISH.code, ENGLISH.dir]]);

function applyToPage(code: string): void {
  document.documentElement.lang = code;
  document.documentElement.dir = directions.get(code) ?? 'ltr';
}

/** The texts are in the bundle, so this is ready as soon as it returns. */
export function initI18n(appName: string): void {
  i18next.on('languageChanged', applyToPage);
  void i18next.use(initReactI18next).init({
    lng: ENGLISH.code,
    fallbackLng: ENGLISH.code,
    ns: Object.keys(en),
    defaultNS: 'common',
    resources: { [ENGLISH.code]: en },
    initAsync: false,
    // React already escapes texts.
    interpolation: { escapeValue: false, defaultVariables: { appName } },
  });
}

/** Adds texts to a language, or a whole language (used by diagnostics for the test language). */
export function addTexts(code: string, dir: Language['dir'], texts: Record<string, object>): void {
  directions.set(code, dir);
  for (const [namespace, tree] of Object.entries(texts)) i18next.addResourceBundle(code, namespace, tree, true, true);
}

/** The languages of this build. */
export function knownLanguages(): string[] {
  return [...directions.keys()];
}

export function onLanguageChange(callback: (code: string) => void): void {
  i18next.on('languageChanged', callback);
}

export async function changeLanguage(code: string): Promise<void> {
  await i18next.changeLanguage(code);
}
