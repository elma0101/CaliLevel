import assert from 'node:assert/strict';
import test from 'node:test';
import { importSessions, makeBackup, parseBackup, summarise, type Backup } from '../src/core/backup';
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
  assert.deepEqual(await importSessions(to, read(text)), { added: 1200, updated: 0 });
  assert.deepEqual(await all(to), await all(from));
});

test('importing twice changes nothing', async () => {
  const store = await storeWith();
  const { text } = await makeBackup(await storeWith(makeSession(1), makeSession(2)), settings, now);
  await importSessions(store, read(text));
  const before = await all(store);
  assert.deepEqual(await importSessions(store, read(text)), { added: 0, updated: 0 });
  assert.deepEqual(await all(store), before);
});

test('the newer session wins in both directions, and the phone wins when they are equal', async () => {
  const phone = [
    makeSession(1, { updatedAt: 10, path: 'skills' }),
    makeSession(2, { updatedAt: 20, path: 'skills' }),
    makeSession(3, { updatedAt: 30, path: 'skills' }),
    makeSession(4, { path: 'skills' }),
  ];
  const file = [
    makeSession(1, { updatedAt: 11, path: 'weighted' }),
    makeSession(2, { updatedAt: 19, path: 'weighted' }),
    makeSession(3, { updatedAt: 30, path: 'weighted' }),
    makeSession(5, { path: 'weighted' }),
  ];
  const store = await storeWith(...phone);
  assert.deepEqual(await importSessions(store, { sessions: file, settings: null }), { added: 1, updated: 1 });
  const paths = Object.fromEntries((await all(store)).map((session) => [session.id, session.path]));
  assert.deepEqual(paths, { [uuid(1)]: 'weighted', [uuid(2)]: 'skills', [uuid(3)]: 'skills', [uuid(4)]: 'skills', [uuid(5)]: 'weighted' });
});

test('the same session twice in one file: the newer one wins', async () => {
  const store = await storeWith();
  const twice = [makeSession(1, { updatedAt: 9 }), makeSession(1, { updatedAt: 5 })];
  assert.deepEqual(await importSessions(store, { sessions: twice, settings: null }), { added: 1, updated: 0 });
  assert.equal((await store.get(uuid(1)))?.updatedAt, 9);
});

test('an import that cannot be written changes nothing', async () => {
  const store = await storeWith(makeSession(1));
  store.beforeWrite = (record) => {
    if (record.id === uuid(3)) throw new Error('disk full');
  };
  await assert.rejects(importSessions(store, { sessions: [makeSession(2), makeSession(3)], settings: null }), /disk full/);
  assert.deepEqual(await all(store), [makeSession(1)]);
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
