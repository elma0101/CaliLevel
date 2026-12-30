/** "Check storage" of Diagnostics: it passes on good stores, finds each fault, and stays away from the workouts. */
import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { makeSession } from './sessions';
import { NodeSqlDriver } from './nodeSqlDriver';
import type { WorkoutSession } from '../src/core/session';
import type { SessionStore } from '../src/core/sessionStore';
import { CHECKS, checkStorage, type CheckId, type CheckResult } from '../src/features/diagnostics/checkStorage';
import { CapacitorSqlDriver, type PluginDatabase } from '../src/platform/storage/capacitorSqlDriver';
import { CHECK_DATABASE, indexedDbCheckTarget, sqliteCheckTarget, type CheckTarget } from '../src/platform/storage/checkTarget';
import type { SqlStatement } from '../src/platform/storage/sqlDriver';
import { SqliteSessionStore } from '../src/platform/storage/SqliteSessionStore';

console.error = () => undefined; // the faults below are expected

/** The plugin on Node's SQLite, with its rules about connections. */
function fakePlugin() {
  const files = new Map<string, NodeSqlDriver>();
  const connections = new Map<string, { open: boolean; database: PluginDatabase }>();
  const created: string[] = [];
  const makeDatabase = (name: string): PluginDatabase => {
    const file = () => {
      assert.ok(connections.get(name)?.open, `${name} is not open`);
      return files.get(name)!;
    };
    return {
      isDBOpen: async () => ({ result: connections.get(name)!.open }),
      open: async () => {
        if (!files.has(name)) files.set(name, new NodeSqlDriver(new DatabaseSync(':memory:')));
        connections.get(name)!.open = true;
      },
      query: async (sql, values) => ({ values: await file().query({ sql, values: values ?? [] }) }),
      execute: async (script, transaction) => {
        if (transaction) await file().runScript([script]);
        else file().database.exec(script);
        return { changes: { changes: 0 } };
      },
      executeSet: async (set) => {
        await file().write((set as { statement: string; values: SqlStatement['values'] }[]).map(({ statement, values }) => ({ sql: statement, values })));
        return { changes: { changes: set.length } };
      },
    };
  };
  return {
    created,
    openNames: () => [...connections.keys()],
    checkConnectionsConsistency: async () => ({ result: connections.size > 0 }),
    isConnection: async (name: string) => ({ result: connections.has(name) }),
    retrieveConnection: async (name: string) => connections.get(name)!.database,
    createConnection: async (name: string) => {
      created.push(name);
      connections.set(name, { open: false, database: makeDatabase(name) });
      return connections.get(name)!.database;
    },
    closeConnection: async (name: string) => void connections.delete(name),
  };
}

const failed = (results: CheckResult[]) => results.filter((result) => result.reason !== null).map((result) => result.check);

test('SQLite: every check passes, and the open database of the workouts is not touched', async () => {
  const plugin = fakePlugin();
  const workouts = new SqliteSessionStore(new CapacitorSqlDriver(plugin, 'training'));
  await workouts.put(makeSession(1));
  plugin.created.length = 0;

  const results = await checkStorage(sqliteCheckTarget(plugin));
  assert.deepEqual(results.filter((result) => result.reason !== null), []);
  assert.deepEqual(results.map((result) => result.check), [...CHECKS]);
  assert.equal(typeof results.find((result) => result.check === 'manySessions')!.ms, 'number');

  assert.deepEqual([...new Set(plugin.created)], [CHECK_DATABASE]);
  assert.deepEqual(plugin.openNames(), ['training'], 'the check closes its own connection, and only that one');
  assert.deepEqual((await workouts.exportAll()).sessions, [makeSession(1)]);
});

test('IndexedDB: every check passes, and the check database is empty at the end', async () => {
  const results = await checkStorage(indexedDbCheckTarget());
  assert.deepEqual(results.filter((result) => result.reason !== null), []);
  assert.equal(await (await indexedDbCheckTarget().open()).count(), 0);
  assert.deepEqual((await indexedDB.databases()).map((database) => database.name), [CHECK_DATABASE]);
});

/** The good SQLite target with some methods of its stores replaced. */
function broken(change: (store: SessionStore) => Partial<SessionStore>, target: Partial<CheckTarget> = {}): CheckTarget {
  const good = sqliteCheckTarget(fakePlugin());
  return {
    ...good,
    open: async () => {
      const store = await good.open();
      const changed = change(store);
      return new Proxy(store, {
        get: (object, key) => {
          const value: unknown = Reflect.get(changed, key) ?? Reflect.get(object, key);
          return typeof value === 'function' ? (value.bind(object) as unknown) : value;
        },
      });
    },
    ...target,
  };
}

test('each fault is found by its check, with the reason', async () => {
  const lost = (session: WorkoutSession | null) => session && { ...session, startedAt: Math.floor(session.startedAt / 1000) * 1000 };
  let puts = 0;
  const faults: [CheckId, RegExp, CheckTarget][] = [
    ['fields', /startedAt: expected 1789999400123, found 1789999400000/, broken((store) => ({ get: async (id) => lost(await store.get(id)) }))],
    ['replace', /./, broken((store) => ({ put: async (session) => ((await store.get(session.id)) ? undefined : store.put(session)) }))],
    ['quickSaves', /updatedAt/, broken((store) => ({ put: (session) => new Promise((resolve, reject) => setTimeout(() => store.put(session).then(resolve, reject), (puts++ * 7) % 20)) }))],
    ['pages', /twice|missing|order|repeat/, broken((store) => ({ list: async (options) => ({ ...(await store.list(options)), next: null }) }))],
    ['refusedWrite', /accepted/, broken(() => ({}), { writeWithFault: async () => undefined })],
    ['manySessions', /999 sessions instead of 1000/, broken((store) => ({ putMany: (sessions) => store.putMany(sessions.length === 1000 ? sessions.slice(1) : sessions) }))],
  ];
  for (const [check, reason, target] of faults) {
    const results = await checkStorage(target);
    assert.ok(failed(results).includes(check), check);
    assert.match(results.find((result) => result.check === check)!.reason!, reason);
    assert.ok(!failed(results).includes('cleanUp'), 'it is emptied after a failure too');
  }
});

test('a write that is refused but leaves rows behind is found', async () => {
  const good = sqliteCheckTarget(fakePlugin());
  let store: SessionStore;
  const results = await checkStorage({
    ...good,
    open: async () => (store = await good.open()),
    writeWithFault: async ([first]) => {
      await store.put(first!);
      throw new Error('refused');
    },
  });
  assert.deepEqual(failed(results), ['refusedWrite']);
});

test('data that is gone after opening again is found', async () => {
  const results = await checkStorage(sqliteCheckTarget(forgetful()));
  assert.ok(failed(results).includes('secondStore'));
});

/** Closing the connection loses the data. */
function forgetful() {
  let plugin = fakePlugin();
  return {
    checkConnectionsConsistency: () => plugin.checkConnectionsConsistency(),
    isConnection: (name: string) => plugin.isConnection(name),
    retrieveConnection: (name: string) => plugin.retrieveConnection(name),
    createConnection: (name: string) => plugin.createConnection(name),
    closeConnection: async () => {
      plugin = fakePlugin();
    },
  };
}

test('a database that does not open fails every check, with the reason', async () => {
  const target = { ...indexedDbCheckTarget(), open: () => Promise.reject(new Error('no access')) };
  const results = await checkStorage(target);
  assert.deepEqual(failed(results), [...CHECKS]);
  assert.ok(results.every((result) => result.reason === 'no access'));
});
