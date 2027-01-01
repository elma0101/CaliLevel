/**
 * Fails if a text of a draft is in a normal build.
 *   tsx scripts/check-content.ts dist                 a normal build: only approved content
 *   tsx scripts/check-content.ts dist-test --present  a test build: every text must be there,
 *                                                     which proves that this check can find it
 */
import { approvedContent } from '../src/core/content/approval';
import { containsText, readBundle } from './bundle';
import { textsOutside } from './content/bundleTexts';
import { loadContent, sha256 } from './content/load';

const dir = process.argv[2] ?? 'dist';
const expectPresent = process.argv.includes('--present');

const { content, approvals } = loadContent();
const { text: bundle } = readBundle(dir);
const nothing = { exercises: [], roadmaps: [], texts: {} };
const approved = approvedContent(content, approvals, sha256);
const lookFor = textsOutside(content, expectPresent ? nothing : approved);

const wrong = [...lookFor].flatMap(([item, texts]) =>
  texts.filter((text) => containsText(bundle, text) !== expectPresent).map((text) => `  ${item}: ${text}`),
);
// What the owner approved must reach the people who use the app.
const lost = [...textsOutside(approved, nothing)].flatMap(([item, texts]) => texts.filter((text) => !containsText(bundle, text)).map((text) => `  ${item}: ${text}`));
if (lost.length > 0) {
  console.error(`Approved, but missing from ${dir}:\n${lost.join('\n')}`);
  process.exit(1);
}
if (wrong.length > 0) {
  console.error(`${expectPresent ? 'Missing from' : 'Drafts found in'} ${dir}:\n${wrong.join('\n')}`);
  process.exit(1);
}
console.log(expectPresent ? `OK: ${dir} has the texts of all ${lookFor.size} items.` : `OK: no text of the ${lookFor.size} items that are left out is in ${dir}.`);
