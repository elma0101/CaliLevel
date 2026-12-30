import assert from 'node:assert/strict';
import test from 'node:test';
import type { Answer } from '../../core/content/review';
import { createMemoryAdapter } from '../../platform/settings/storageAdapter';
import { REVIEW_KEY, ReviewAnswers } from './reviewAnswers';

const answer = (item: string, changes: Partial<Answer> = {}): Answer => ({ item, fingerprint: 'f', decision: 'approve', note: null, ...changes });

test('answers are still there after a restart, and a new answer replaces the old one', async () => {
  const adapter = createMemoryAdapter();
  const first = new ReviewAnswers(adapter);
  await first.load();
  await Promise.all([first.save(answer('a')), first.save(answer('b')), first.save(answer('a', { decision: 'change', note: 'Shorter.' }))]);
  const second = new ReviewAnswers(adapter);
  await second.load();
  assert.deepEqual(second.current, { a: answer('a', { decision: 'change', note: 'Shorter.' }), b: answer('b') });
  assert.deepEqual([...adapter.data.keys()], [REVIEW_KEY], 'apart from the settings');
});

test('a save that fails reaches the caller, and does not block the next one', async () => {
  const adapter = createMemoryAdapter();
  const answers = new ReviewAnswers({ ...adapter, set: (key, value) => (value.includes('"b"') ? adapter.set(key, value) : Promise.reject(new Error('full'))) });
  const failing = assert.rejects(answers.save(answer('a')), /full/);
  await answers.save(answer('b'));
  await failing;
  assert.match(adapter.data.get(REVIEW_KEY)!, /"a".*"b"/);
});

test('a broken answer is left out', async () => {
  const answers = new ReviewAnswers(createMemoryAdapter({ [REVIEW_KEY]: JSON.stringify([answer('a'), { item: 'b' }, null]) }));
  await answers.load();
  assert.deepEqual(Object.keys(answers.current), ['a']);
});
