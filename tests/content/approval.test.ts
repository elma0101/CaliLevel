import assert from 'node:assert/strict';
import test from 'node:test';
import { sha256 } from '../../scripts/content/load';
import { approvedContent, contentItems, fingerprint, itemStates, sortedJson, type ApprovalState } from '../../src/core/content/approval';
import type { Content } from '../../src/core/content/types';
import { approve, madeUpFiles, ONE, toContent } from './madeUp';

const content = () => toContent(madeUpFiles());
const state = (now: Content, key: string, approvals = approve(content(), /./)): ApprovalState | undefined =>
  itemStates(now, approvals, sha256).find((item) => item.key === key)?.state;
const EMPTY = { exercises: [], roadmaps: [], texts: {} };

test('an item is an exercise or a roadmap, in one language', () => {
  const files = madeUpFiles();
  const two = { ...toContent(files), texts: { ...files.texts, fr: files.texts.en } };
  const keys = contentItems(two).map((item) => item.key);
  assert.equal(keys.length, 14);
  assert.ok(['exercise/jump/en', 'exercise/jump/fr', 'roadmap/one/en', 'roadmap/one/fr'].every((key) => keys.includes(key)));
});

test('the fingerprint is the SHA-256 of the facts and the texts as JSON with sorted keys', () => {
  assert.equal(sortedJson({ b: [2, 1, { d: null, c: 'é' }], a: true }), '{"a":true,"b":[2,1,{"c":"é","d":null}]}');
  // Made with sha256sum from {"facts":{"id":"x"},"texts":{"name":"é"}}. Another rule would cancel every approval.
  assert.equal(fingerprint({ texts: { name: 'é' }, facts: { id: 'x' } }, sha256), 'a7894c2a5abc82d8cb6e325c9f380061096d46e835faaece3e22d7e38b148e5a');
});

test('approved, also when the order of the fields changes; never approved', () => {
  assert.equal(state(content(), 'exercise/jump/en'), 'approved');
  assert.equal(state(content(), 'exercise/jump/en', {}), 'never');
  const now = content();
  now.exercises[0] = Object.fromEntries(Object.entries(now.exercises[0]!).reverse()) as unknown as Content['exercises'][number];
  assert.equal(state(now, 'exercise/jump/en'), 'approved');
});

test('one changed letter cancels the approval of that item only', () => {
  const now = content();
  now.texts.en!.exercises.jump!.cues[0] = 'Cue of the jump!';
  assert.equal(state(now, 'exercise/jump/en'), 'changed');
  assert.equal(state(now, 'exercise/crawl/en'), 'approved');
  assert.equal(state(now, 'roadmap/one/en'), 'approved');
});

test('one changed number or fact cancels the approval', () => {
  const now = content();
  now.roadmaps[0]!.steps[0]!.standard[0]!.reps = 7;
  now.exercises[0]!.perSide = true;
  assert.equal(state(now, 'roadmap/one/en'), 'changed');
  assert.equal(state(now, 'roadmap/two/en'), 'approved');
  assert.equal(state(now, 'exercise/jump/en'), 'changed');
});

test('nothing approved: a normal build has nothing', () => {
  assert.deepEqual(approvedContent(content(), {}, sha256), EMPTY);
});

test('one roadmap fully approved: it is there with its exercises, and nothing of the other', () => {
  const all = content();
  const result = approvedContent(all, approve(all, ONE), sha256);
  assert.deepEqual(result.roadmaps, [all.roadmaps[0]]);
  assert.deepEqual(result.exercises.map((exercise) => exercise.id), ['jump', 'jump-hold', 'shared-warm-up']);
  assert.deepEqual(Object.keys(result.texts.en!.exercises), ['jump', 'jump-hold', 'shared-warm-up']);
  assert.deepEqual(result.texts.en!.exercises.jump, all.texts.en!.exercises.jump);
  assert.deepEqual(Object.keys(result.texts.en!.roadmaps), ['one']);
  assert.equal(result.exercises[0]!.harderId, null, 'its harder exercise is not in this build');
});

test('partly approved: the roadmap is not there, whatever is missing', () => {
  const all = content();
  for (const missing of ['roadmap/one/en', 'exercise/jump/en', 'exercise/jump-hold/en', 'exercise/shared-warm-up/en']) {
    const { [missing]: _, ...approvals } = approve(all, ONE);
    assert.deepEqual(approvedContent(all, approvals, sha256), EMPTY, missing);
  }
});

test('changed after the approval: the roadmap is not there', () => {
  const approvals = approve(content(), ONE);
  const now = content();
  now.texts.en!.exercises['shared-warm-up']!.how += ' More.';
  assert.deepEqual(approvedContent(now, approvals, sha256), EMPTY);
});

test('everything approved: everything is there', () => {
  const all = content();
  assert.deepEqual(approvedContent(all, approve(all, /./), sha256), all);
});

test('each language on its own', () => {
  const files = madeUpFiles();
  const all = { ...toContent(files), texts: { ...files.texts, fr: files.texts.en } };
  const result = approvedContent(all, approve(all, ONE), sha256);
  assert.deepEqual(Object.keys(result.texts), ['en']);
});
