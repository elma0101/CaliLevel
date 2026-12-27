/** Loaded only when __DIAGNOSTICS__ is on (see app/start.tsx): never part of a normal build. */
import { addTexts } from '../../i18n';
import { ENGLISH } from '../../i18n/languages';
import en from '../../i18n/locales/en';
import texts from '../../i18n/locales/en/diagnostics.json';
import { TEST_LANGUAGE, toTestTexts } from './testLanguage';

export { DiagnosticsPage as Page } from './DiagnosticsPage';
export { DiagnosticsRow as Row } from './DiagnosticsRow';
export const page = 'diagnostics';

export function install(): void {
  addTexts(ENGLISH.code, ENGLISH.dir, { diagnostics: texts });
  addTexts(TEST_LANGUAGE.code, TEST_LANGUAGE.dir, toTestTexts({ ...en, diagnostics: texts }) as Record<string, object>);
}
