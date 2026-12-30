/**
 * Fails if diagnostics code or the test language is in a normal build.
 *   tsx scripts/check-diagnostics.ts dist              a normal build: nothing may be there
 *   tsx scripts/check-diagnostics.ts dist-test --present  a test build: everything must be there,
 *                                                      which proves that this check can find it
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import texts from '../src/i18n/locales/en/diagnostics.json';
import { TEST_EXERCISE, TEST_SOURCE } from '../src/features/diagnostics/testWorkouts';
import { CHECK_DATABASE } from '../src/platform/storage/checkTarget';
import { TEST_LANGUAGE, toTestText } from '../src/features/diagnostics/testLanguage';

const dir = process.argv[2] ?? 'dist';
const expectPresent = process.argv.includes('--present');

const markers = [TEST_LANGUAGE.code, toTestText('').charAt(0), 'lorem ipsum', TEST_EXERCISE, texts.open, texts.intro, texts.storage.saveOne, texts.storage.saveMany, texts.storage.remove, CHECK_DATABASE, texts.check.run, texts.check.intro, texts.check.names.refusedWrite];

const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(js|css|html|json|map)$/.test(entry.name))
  .map((entry) => path.join(entry.parentPath, entry.name));
if (!files.some((file) => file.endsWith('.js'))) {
  console.error(`No JavaScript in ${dir}: build the app first.`);
  process.exit(1);
}
const bundle = files.map((file) => readFileSync(file, 'utf8')).join('\n');
// The source of the test workouts is a common word, so only its quoted form counts.
const hasTestSource = new RegExp(`["'\`]${TEST_SOURCE}["'\`]`).test(bundle);
// Compilers may write ⟦ as an escape.
const contains = (marker: string) =>
  bundle.includes(marker) || bundle.toLowerCase().includes(JSON.stringify(marker).slice(1, -1).replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`).toLowerCase());

const wrong = markers.filter((marker) => contains(marker) !== expectPresent);
if (hasTestSource !== expectPresent) wrong.push(`the source "${TEST_SOURCE}"`);
if (!expectPresent) wrong.push(...files.filter((file) => /diagnostics/i.test(path.basename(file))));

if (wrong.length > 0) {
  console.error(`${expectPresent ? 'Missing from' : 'Diagnostics found in'} ${dir}:\n${wrong.map((item) => `  ${item}`).join('\n')}`);
  process.exit(1);
}
console.log(expectPresent ? `OK: ${dir} has the diagnostics.` : `OK: no diagnostics in ${dir}.`);
