import assert from 'node:assert/strict';
import test from 'node:test';
import type { Answer } from '../../core/content/review';
import { createLocalStorageAdapter, createMemoryAdapter } from '../../platform/settings/storageAdapter';
import { COPY_KEY, REVIEW_KEY, ReviewAnswers } from './reviewAnswers';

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
  await answers.load();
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

/** Three saved answers, and reading fails as long as `broken` is true. */
function threeAnswers() {
  const text = JSON.stringify([answer('a'), answer('b'), answer('c', { decision: 'change', note: 'Shorter.' })]);
  const memory = createMemoryAdapter({ [REVIEW_KEY]: text });
  const reading = { broken: true };
  const get = (key: string) => (reading.broken ? Promise.reject(new Error('no access')) : memory.get(key));
  return { text, memory, reading, adapter: { ...memory, get } };
}

test('after a failed read, a save changes nothing and the old answers stay', async () => {
  const { text, memory, adapter } = threeAnswers();
  const answers = new ReviewAnswers(adapter);
  await assert.rejects(answers.load(), /no access/);
  assert.equal(answers.state, 'unread');
  await assert.rejects(answers.save(answer('d')), /not read/);
  assert.deepEqual(answers.current, {});
  assert.deepEqual([...memory.data], [[REVIEW_KEY, text]]);
});

test('trying again brings the old answers back, and a new one is added to them', async () => {
  const { memory, reading, adapter } = threeAnswers();
  const answers = new ReviewAnswers(adapter);
  await assert.rejects(answers.load());
  await assert.rejects(answers.load(), /no access/, 'it can fail more than once');
  let changes = 0;
  answers.subscribe(() => changes++);
  reading.broken = false;
  await Promise.all([answers.load(), answers.load()]);
  assert.deepEqual([answers.state, Object.keys(answers.current), changes], ['ready', ['a', 'b', 'c'], 1]);
  await answers.save(answer('d'));
  const again = new ReviewAnswers(memory);
  await again.load();
  assert.deepEqual(Object.keys(again.current), ['a', 'b', 'c', 'd']);
});

test('on the web, a failed read is not an empty list', async () => {
  const getItem = () => {
    throw new Error('no access');
  };
  const answers = new ReviewAnswers(createLocalStorageAdapter({ getItem, setItem: () => assert.fail('saved'), removeItem: () => undefined }));
  await assert.rejects(answers.load(), /no access/);
  assert.equal(answers.state, 'unread');
});

test('a value that is not a list of answers is copied before the list starts empty', async () => {
  for (const damaged of ['[{"item":"a"', '', '{"a":1}']) {
    const adapter = createMemoryAdapter({ [REVIEW_KEY]: damaged });
    for (let start = 0; start < 2; start++) {
      const answers = new ReviewAnswers(adapter);
      await answers.load();
      assert.deepEqual([answers.state, answers.current], ['copied', {}]);
      assert.deepEqual([...adapter.data], [[REVIEW_KEY, damaged], [`${COPY_KEY}_1`, damaged]], 'one copy, also after a restart');
      if (start === 1) await answers.save(answer('b'));
    }
    assert.equal(adapter.data.get(`${COPY_KEY}_1`), damaged);
    assert.match(adapter.data.get(REVIEW_KEY)!, /"b"/);
  }
});

test('a second damaged value does not replace the first copy', async () => {
  const adapter = createMemoryAdapter({ [REVIEW_KEY]: 'second', [`${COPY_KEY}_1`]: 'first' });
  await new ReviewAnswers(adapter).load();
  assert.deepEqual([adapter.data.get(`${COPY_KEY}_1`), adapter.data.get(`${COPY_KEY}_2`)], ['first', 'second']);
});

test('without a copy, the damaged value is not replaced', async () => {
  const memory = createMemoryAdapter({ [REVIEW_KEY]: '{' });
  const answers = new ReviewAnswers({ ...memory, set: async () => undefined });
  await assert.rejects(answers.load(), /could not be copied/);
  await assert.rejects(answers.save(answer('a')), /not read/);
  assert.deepEqual([...memory.data], [[REVIEW_KEY, '{']]);
});
