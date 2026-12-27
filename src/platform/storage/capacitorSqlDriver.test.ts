/** The plugin driver on a fake plugin that behaves like the native side of version 9.0.0. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeSession } from '../../../tests/sessions';
import { CapacitorSqlDriver, type PluginConnections, type PluginDatabase } from './capacitorSqlDriver';
import { SqliteSessionStore } from './SqliteSessionStore';

/** What stays alive when the WebView reloads. */
class NativeSide {
  connections = new Map<string, { open: boolean }>();
  calls: [string, ...unknown[]][] = [];
  userVersion = 0;
  openFails = false;
}

/** What a reload forgets. */
function fakePlugin(native: NativeSide): PluginConnections {
  const known = new Map<string, PluginDatabase>();
  const makeDatabase = (name: string): PluginDatabase => ({
    isDBOpen: async () => ({ result: native.connections.get(name)!.open }),
    open: async () => {
      native.calls.push(['open']);
      if (native.openFails) throw new Error('cannot open');
      assert.equal(native.connections.get(name)!.open, false, 'opened twice');
      native.connections.get(name)!.open = true;
    },
    query: async (statement, values) => {
      native.calls.push(['query', statement, values]);
      return { values: statement === 'PRAGMA user_version' ? [{ user_version: native.userVersion }] : [] };
    },
    execute: async (script, transaction) => {
      native.calls.push(['execute', script, transaction]);
      native.userVersion = Number(/PRAGMA user_version = (\d+)/.exec(script)?.[1] ?? native.userVersion);
      return { changes: { changes: 0 } };
    },
    executeSet: async (set, transaction, returnMode) => {
      native.calls.push(['executeSet', set, transaction, returnMode]);
      return { changes: { changes: set.length } };
    },
  });
  return {
    checkConnectionsConsistency: async () => {
      const same = known.size > 0 && known.size === native.connections.size;
      if (!same) {
        known.clear();
        native.connections.clear();
      }
      return { result: same };
    },
    isConnection: async (name) => ({ result: known.has(name) }),
    retrieveConnection: async (name) => known.get(name)!,
    createConnection: async (name, ...options) => {
      native.calls.push(['createConnection', name, ...options]);
      if (native.connections.has(name)) throw new Error(`Connection ${name} already exists`);
      native.connections.set(name, { open: false });
      known.set(name, makeDatabase(name));
      return known.get(name)!;
    },
  };
}

const named = (native: NativeSide, name: string) => native.calls.filter((call) => call[0] === name);

test('the first start creates an unencrypted connection with version 1, and the schema', async () => {
  const native = new NativeSide();
  await new SqliteSessionStore(new CapacitorSqlDriver(fakePlugin(native), 'training')).init();
  assert.deepEqual(named(native, 'createConnection'), [['createConnection', 'training', false, 'no-encryption', 1, false]]);
  const [pragma, script] = named(native, 'execute');
  assert.deepEqual(pragma, ['execute', 'PRAGMA synchronous = FULL;', false]);
  assert.equal(script![2], true, 'the step runs in the plugin’s own transaction');
  // The Android code cuts the script at `;` and a new line.
  const parts = String(script![1]).split(';\n');
  assert.equal(parts.length, 4);
  assert.match(parts[0]!, /^create table sessions/);
  assert.match(parts[1]!, /^create index/);
  assert.deepEqual(parts.slice(2), ['PRAGMA user_version = 1', '']);
});

test('after a WebView reload, the store opens again', async () => {
  const native = new NativeSide();
  await new SqliteSessionStore(new CapacitorSqlDriver(fakePlugin(native), 'training')).init();
  assert.equal(native.connections.size, 1);
  const store = new SqliteSessionStore(new CapacitorSqlDriver(fakePlugin(native), 'training'));
  await store.init();
  await store.put(makeSession(1));
  assert.equal(native.connections.size, 1);
});

test('a second open in the same page reuses the connection', async () => {
  const native = new NativeSide();
  const plugin = fakePlugin(native);
  await new CapacitorSqlDriver(plugin, 'training').open();
  await new CapacitorSqlDriver(plugin, 'training').open();
  assert.equal(named(native, 'createConnection').length, 1);
  assert.equal(named(native, 'open').length, 1);
});

test('Try again works after the database could not be opened', async () => {
  const native = new NativeSide();
  const store = new SqliteSessionStore(new CapacitorSqlDriver(fakePlugin(native), 'training'));
  native.openFails = true;
  await assert.rejects(store.init(), /cannot open/);
  native.openFails = false;
  await store.init();
});

test('putMany is one executeSet, in its own transaction, with flat values', async () => {
  const native = new NativeSide();
  const store = new SqliteSessionStore(new CapacitorSqlDriver(fakePlugin(native), 'training'));
  await store.putMany([makeSession(1, { sourceId: null }), makeSession(2)]);
  const calls = named(native, 'executeSet');
  assert.equal(calls.length, 1);
  const [, set, transaction, returnMode] = calls[0] as [string, { statement: string; values: unknown[] }[], boolean, string];
  assert.deepEqual([set.length, transaction, returnMode], [2, true, 'no']);
  for (const { statement, values } of set) {
    assert.equal(values.length, statement.match(/\?/g)!.length);
    assert.ok(values.every((value) => value === null || ['string', 'number'].includes(typeof value)));
    assert.doesNotMatch(statement, /returning/i);
  }
});

test('every statement has values, and an empty list is never sent', async () => {
  const native = new NativeSide();
  const store = new SqliteSessionStore(new CapacitorSqlDriver(fakePlugin(native), 'training'));
  await store.putMany([]);
  assert.equal(named(native, 'executeSet').length, 0);
  await store.clear();
  assert.deepEqual(named(native, 'executeSet')[0]![1], [{ statement: 'delete from sessions', values: [] }]);
});
