/**
 * Fails if diagnostics code or the test language is in a normal build.
 *   tsx scripts/check-diagnostics.ts dist              a normal build: nothing may be there
 *   tsx scripts/check-diagnostics.ts dist-test --present  a test build: everything must be there,
 *                                                      which proves that this check can find it
 */
import path from 'node:path';
import texts from '../src/i18n/locales/en/diagnostics.json';
import { TEST_EXERCISE, TEST_SOURCE } from '../src/features/diagnostics/testWorkouts';
import { CHECK_DATABASE } from '../src/platform/storage/checkTarget';
import { TEST_LANGUAGE, toTestText } from '../src/features/diagnostics/testLanguage';
import { REVIEW_KEY } from '../src/features/diagnostics/reviewAnswers';
import { containsText, readBundle } from './bundle';

const dir = process.argv[2] ?? 'dist';
const expectPresent = process.argv.includes('--present');

const markers = [TEST_LANGUAGE.code, toTestText('').charAt(0), 'lorem ipsum', TEST_EXERCISE, texts.open, texts.intro, texts.storage.saveOne, texts.storage.saveMany, texts.storage.remove, CHECK_DATABASE, texts.check.run, texts.check.intro, texts.check.names.refusedWrite, REVIEW_KEY, 'content-review', texts.review.intro, texts.review.share, texts.review.note];

const { files, text: bundle } = readBundle(dir);
// The source of the test workouts is a common word, so only its quoted form counts.
const hasTestSource = new RegExp(`["'\`]${TEST_SOURCE}["'\`]`).test(bundle);

const wrong = markers.filter((marker) => containsText(bundle, marker) !== expectPresent);
if (hasTestSource !== expectPresent) wrong.push(`the source "${TEST_SOURCE}"`);
if (!expectPresent) wrong.push(...files.filter((file) => /diagnostics/i.test(path.basename(file))));

if (wrong.length > 0) {
  console.error(`${expectPresent ? 'Missing from' : 'Diagnostics found in'} ${dir}:\n${wrong.map((item) => `  ${item}`).join('\n')}`);
  process.exit(1);
}
console.log(expectPresent ? `OK: ${dir} has the diagnostics.` : `OK: no diagnostics in ${dir}.`);
