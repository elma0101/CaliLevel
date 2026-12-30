import assert from 'node:assert/strict';
import test from 'node:test';
import { makeBackup, parseBackup, summarise, type Backup } from '../src/core/backup';
import type { WorkoutSession } from '../src/core/session';
import { MemorySessionStore } from '../src/platform/storage/MemorySessionStore';
import { SqliteSessionStore } from '../src/platform/storage/SqliteSessionStore';
import { NodeSqlDriver } from './nodeSqlDriver';
import { makeSession, uuid } from './sessions';

const settings = { language: 'en', lastBackupDate: '2026-12-01' };
const now = new Date(2026, 11, 27, 23, 30);

async function storeWith(...sessions: WorkoutSession[]): Promise<MemorySessionStore> {
  const store = new MemorySessionStore();
  await store.putMany(sessions);
  return store;
}

function read(text: string): Backup {
  const result = parseBackup(text);
  assert.ok(result.ok);
  return result.backup;
}

const all = async (store: { exportAll(): Promise<{ sessions: WorkoutSession[] }> }) => (await store.exportAll()).sessions;

test('the file has the agreed content, and the local date in its name', async () => {
  const { name, text, missing } = await makeBackup(await storeWith(makeSession(1)), settings, now);
  assert.equal(name, 'training-backup-2026-12-27.json');
  assert.equal(missing, 0);
  assert.deepEqual(JSON.parse(text), {
    app: 'calisthenics-app',
    format: 1,
    exportedAt: now.toISOString(),
    settings,
    sessions: [makeSession(1)],
  });
});

test('export then import gives the same data, from one kind of store to another', async () => {
  const sessions = Array.from({ length: 1200 }, (_, n) => makeSession(n, { sets: n % 3 ? makeSession(n).sets : [], sourceId: n % 2 ? 'é "quoted" 漢字' : null }));
  const from = await storeWith(...sessions);
  const to = new SqliteSessionStore(new NodeSqlDriver());
  const { text } = await makeBackup(from, settings, now);
  assert.deepEqual(await to.merge(read(text).sessions), { added: 1200, updated: 0 });
  assert.deepEqual(await all(to), await all(from));
});

test('importing twice changes nothing', async () => {
  const store = await storeWith();
  const { text } = await makeBackup(await storeWith(makeSession(1), makeSession(2)), settings, now);
  await store.merge(read(text).sessions);
  const before = await all(store);
  assert.deepEqual(await store.merge(read(text).sessions), { added: 0, updated: 0 });
  assert.deepEqual(await all(store), before);
});

test('damaged records are counted, and are not in the file', async () => {
  const store = await storeWith(makeSession(1), makeSession(2));
  store.records.set(uuid(1), { ...store.records.get(uuid(1))!, body: '{' });
  const { text, missing } = await makeBackup(store, settings, now);
  assert.equal(missing, 1);
  assert.deepEqual(read(text).sessions, [makeSession(2)]);
});

test('each kind of bad file gets its own answer', () => {
  const file = (changes: object) => JSON.stringify({ app: 'calisthenics-app', format: 1, exportedAt: '', settings, sessions: [makeSession(1)], ...changes });
  const problem = (text: string) => {
    const result = parseBackup(text);
    return result.ok ? null : result.problem;
  };
  assert.equal(problem(file({})), null);
  assert.equal(problem(`\uFEFF${file({})}`), null);
  for (const text of ['', 'hello', 'null', '5', '[]', '{}', file({ app: 'other' }), file({ format: '1' }), file({ format: 0 }), file({ sessions: null })]) {
    assert.equal(problem(text), 'not_backup', text.slice(0, 60));
  }
  assert.equal(problem(file({ format: 2, sessions: 'something new' })), 'newer');
  assert.equal(problem(file({ sessions: [{ ...makeSession(1), schemaVersion: 2 }] })), 'newer');
  assert.equal(problem(file({ sessions: [makeSession(1), { ...makeSession(2), path: 'x' }] })), 'invalid_session');
  assert.equal(problem(file({ sessions: [null] })), 'invalid_session');
});

test('the summary has the number of workouts, and the first and last date', () => {
  const sessions = ['2026-05-02', '2025-12-31', '2026-05-01'].map((localDate, n) => makeSession(n, { localDate }));
  assert.deepEqual(summarise({ sessions, settings: null }), { count: 3, first: '2025-12-31', last: '2026-05-02' });
  assert.deepEqual(summarise({ sessions: [], settings: null }), { count: 0, first: null, last: null });
});
