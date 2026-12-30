/**
 * Writes the owner's approvals from a review file that was shared from a test build:
 *   npm run content:apply-review -- ~/Downloads/content-review-2026-12-30.json
 * It never changes a text. The tests give a second folder, with made-up content.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { itemStates } from '../src/core/content/approval';
import { applyReview, parseReviewFile } from '../src/core/content/review';
import { CONTENT_DIR, loadContent, sha256 } from './content/load';

const [file, dir = CONTENT_DIR] = process.argv.slice(2);
if (!file) {
  console.error('Give the review file: npm run content:apply-review -- <file>');
  process.exit(1);
}
const review = parseReviewFile(readFileSync(file, 'utf8'));
if (!review) {
  console.error(`${file} is not a review file, or a part of it is broken. Nothing was written.`);
  process.exit(1);
}

const { content, approvals } = loadContent(dir);
const result = applyReview(review, itemStates(content, approvals, sha256), approvals);
const sorted = Object.fromEntries(Object.entries(result.approvals).sort(([a], [b]) => (a < b ? -1 : 1)));
if (result.approved.length > 0) writeFileSync(path.join(dir, 'approvals.json'), `${JSON.stringify(sorted, null, 2)}\n`);

const list = (title: string, lines: string[]) => {
  if (lines.length > 0) console.log(`${title}: ${lines.length}\n${lines.map((line) => `  ${line}`).join('\n')}`);
};
console.log(`Review of ${review.on}: ${review.answers.length} answer(s)`);
list('Approved', result.approved);
list('Not approved, because the item changed after the review', result.outdated);
list('Not in the content', result.unknown);
list('Needs a change', result.changes.map(({ item, note, outdated }) => `${item}${outdated ? ' (about an older version)' : ''}: ${note}`));
