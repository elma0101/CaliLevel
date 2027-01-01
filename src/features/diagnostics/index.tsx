/** Loaded only when __DIAGNOSTICS__ is on (see app/start.tsx): never part of a normal build. */
import { addContentTexts, content } from '../../content';
import type { ContentItem } from '../../core/content/approval';
import { addTexts } from '../../i18n';
import { ENGLISH } from '../../i18n/languages';
import en from '../../i18n/locales/en';
import texts from '../../i18n/locales/en/diagnostics.json';
import { DiagnosticsPage } from './DiagnosticsPage';
import { findItem, loadReview } from './review';
import { ReviewBar } from './ReviewBar';
import { ReviewPage } from './ReviewPage';
import { TEST_LANGUAGE, toTestTexts } from './testLanguage';

export { DiagnosticsRow as Row } from './DiagnosticsRow';
export const page = 'diagnostics';

/** For app/pages.ts. */
export const pages = { own: { [page]: DiagnosticsPage, [`${page}/review`]: ReviewPage }, items: `${page}/review` };

export async function install(): Promise<void> {
  addTexts(ENGLISH.code, ENGLISH.dir, { diagnostics: texts });
  addTexts(TEST_LANGUAGE.code, TEST_LANGUAGE.dir, toTestTexts({ ...en, diagnostics: texts }));
  if (content.texts.en) addContentTexts(TEST_LANGUAGE.code, toTestTexts(content.texts.en));
  await loadReview();
}

/** The bar at the bottom of a draft; null when the owner has approved it. */
export function reviewBar(kind: ContentItem['kind'], id: string, language: string) {
  const item = findItem(kind, id, language);
  // The key: a note that was started for one exercise is not for the next one.
  return item && item.state !== 'approved' ? <ReviewBar key={item.key} itemKey={item.key} /> : null;
}
