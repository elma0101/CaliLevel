import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { sha256 } from '../../scripts/content/load';
import { itemStates, type ItemState } from '../../src/core/content/approval';
import { applyReview, isLeft, makeReviewFile, parseReviewFile, reviewState, type Answer } from '../../src/core/content/review';
import { ROOT } from '../files';
import { madeUpFiles, toContent, writeFiles } from './madeUp';

const items = itemStates(toContent(madeUpFiles()), {}, sha256);
const now = (key: string) => items.find((item) => item.key === key)!.fingerprint;
const JUMP = 'exercise/jump/en';
const CRAWL = 'exercise/crawl/en';
const approval = (item: string, fingerprint = now(item)): Answer => ({ item, fingerprint, decision: 'approve', note: null });
const change = (item: string, note: string, fingerprint = now(item)): Answer => ({ item, fingerprint, decision: 'change', note });
const on = '2026-12-30';
const OLD = '0'.repeat(64);

test('a match is approved, on the day of the review; the other approvals stay', () => {
  const before = { [CRAWL]: { fingerprint: OLD, on: '2026-01-01' } };
  const result = applyReview({ on, answers: [approval(JUMP)] }, items, before);
  assert.deepEqual(result.approvals, { ...before, [JUMP]: { fingerprint: now(JUMP), on } });
  assert.deepEqual(result.approved, [JUMP]);
  assert.deepEqual(Object.keys(before), [CRAWL], 'the given approvals are not changed');
});

test('an old fingerprint is listed, and not approved', () => {
  const result = applyReview({ on, answers: [approval(JUMP, OLD)] }, items, {});
  assert.deepEqual([result.approvals, result.approved, result.outdated], [{}, [], [JUMP]]);
});

test('a note is kept, also about an older text, and approves nothing', () => {
  const result = applyReview({ on, answers: [change(JUMP, 'Shorter.'), change(CRAWL, 'Longer.', OLD)] }, items, {});
  assert.deepEqual(result.approvals, {});
  assert.deepEqual(result.changes.map(({ item, note, outdated }) => [item, note, outdated]), [[JUMP, 'Shorter.', false], [CRAWL, 'Longer.', true]]);
});

test('an unknown item is listed, and not approved', () => {
  const result = applyReview({ on, answers: [approval('exercise/fly/en', OLD), approval('constructor', OLD)] }, items, {});
  assert.deepEqual([result.approvals, result.unknown], [{}, ['exercise/fly/en', 'constructor']]);
});

test('the file has the agreed name and content, and can be read back', () => {
  const answers = [approval(JUMP), change(CRAWL, 'Say "slowly".')];
  const { name, text } = makeReviewFile({ on, answers });
  assert.equal(name, 'content-review-2026-12-30.json');
  assert.deepEqual(parseReviewFile(text), { on, answers });
  assert.deepEqual(parseReviewFile(`\uFEFF${text}`), { on, answers });
});

test('a broken file is refused as a whole', () => {
  const file = (changes: object) => JSON.stringify({ ...(JSON.parse(makeReviewFile({ on, answers: [approval(JUMP)] }).text) as object), ...changes });
  assert.ok(parseReviewFile(file({})));
  const bad = ['', '{', 'null', '[]', '{}', file({ app: 'other' }), file({ kind: 'backup' }), file({ format: 2 }), file({ on: '2026-02-30' }), file({ answers: {} })];
  const answers = [null, {}, { ...approval(JUMP), decision: 'maybe' }, { ...approval(JUMP), note: 'x' }, { ...change(JUMP, ''), note: null }, { ...approval(JUMP), fingerprint: 5 }];
  for (const text of [...bad, ...answers.map((answer) => file({ answers: [approval(CRAWL), answer] }))]) assert.equal(parseReviewFile(text), null, text);
});

test('the state of an item: the answer counts only for the text that it was given on', () => {
  const item = (state: ItemState['state']): ItemState => ({ key: JUMP, fingerprint: now(JUMP), state });
  assert.equal(reviewState(item('never'), undefined), 'not_reviewed');
  assert.equal(reviewState(item('never'), approval(JUMP)), 'approved');
  assert.equal(reviewState(item('never'), change(JUMP, 'x')), 'needs_change');
  assert.equal(reviewState(item('never'), approval(JUMP, OLD)), 'changed');
  assert.equal(reviewState(item('changed'), undefined), 'changed');
  assert.equal(reviewState(item('approved'), undefined), 'approved');
  assert.equal(reviewState(item('approved'), change(JUMP, 'x', OLD)), 'approved');
  assert.deepEqual(['not_reviewed', 'changed', 'approved', 'needs_change'].map((state) => isLeft(state as 'changed')), [true, true, false, false]);
});

test('npm run content:apply-review, on made-up content', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'review-'));
  try {
    writeFiles(dir, madeUpFiles());
    const run = (text: string) => {
      const file = path.join(dir, 'review.json');
      writeFileSync(file, text);
      return execFileSync(process.execPath, ['--import', 'tsx', 'scripts/apply-review.ts', file, dir], { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' });
    };
    const approvals = () => JSON.parse(readFileSync(path.join(dir, 'approvals.json'), 'utf8')) as unknown;
    const before = readFileSync(path.join(dir, 'texts/en/exercises.json'), 'utf8');

    assert.throws(() => run('{'), /not a review file/);
    assert.deepEqual(approvals(), {});
    const output = run(makeReviewFile({ on, answers: [approval(JUMP), approval('roadmap/one/en', OLD), change(CRAWL, 'Shorter.')] }).text);
    assert.deepEqual(approvals(), { [JUMP]: { fingerprint: now(JUMP), on } });
    assert.match(output, /Approved: 1\n {2}exercise\/jump\/en\n/);
    assert.match(output, /changed after the review: 1\n {2}roadmap\/one\/en\n/);
    assert.match(output, /Needs a change: 1\n {2}exercise\/crawl\/en: Shorter\.\n/);
    assert.equal(readFileSync(path.join(dir, 'texts/en/exercises.json'), 'utf8'), before, 'no text was changed');
  } finally {
    rmSync(dir, { recursive: true });
  }
});
