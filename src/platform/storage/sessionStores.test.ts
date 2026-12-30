/** The same tests on the three stores: SQLite (Node's), IndexedDB (a fake one) and memory. */
import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { makeSession, uuid } from '../../../tests/sessions';
import { NodeSqlDriver } from '../../../tests/nodeSqlDriver';
import type { WorkoutSession } from '../../core/session';
import type { Cursor, SessionStore } from '../../core/sessionStore';
import { IndexedDbSessionStore } from './IndexedDbSessionStore';
import { MemorySessionStore } from './MemorySessionStore';
import { SqliteSessionStore } from './SqliteSessionStore';

interface Harness {
  store: SessionStore;
  /** Makes the text of a stored session unreadable. */
  damage(id: string): Promise<void>;
  /** From now on, writing this session fails inside the database (null: no more). */
  failOn(id: string | null): void;
}

function sqlite(): Harness {
  const driver = new NodeSqlDriver();
  return {
    store: new SqliteSessionStore(driver),
    damage: async (id) => void driver.database.prepare("update sessions set body = '{' where id = ?").run(id),
    failOn: (id) => {
      driver.database.exec('drop trigger if exists fail');
      if (id) driver.database.exec(`create trigger fail before insert on sessions when new.id = '${id}' begin select raise(abort, 'disk full'); end`);
    },
  };
}

let databases = 0;
const originalPut = IDBObjectStore.prototype.put;

function indexedDb(): Harness {
  const name = `test-${++databases}`;
  return {
    store: new IndexedDbSessionStore(name),
    damage: (id) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => {
          const transaction = open.result.transaction('sessions', 'readwrite');
          const sessions = transaction.objectStore('sessions');
          const get = sessions.get(id);
          get.onsuccess = () => sessions.put({ ...get.result, body: '{' });
          transaction.oncomplete = () => resolve(open.result.close());
          transaction.onerror = () => reject(transaction.error);
        };
      }),
    failOn: (id) => {
      IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: { id: string }, key?: IDBValidKey) {
        if (value.id === id) throw new Error('disk full');
        return originalPut.call(this, value, key);
      };
    },
  };
}

function memory(): Harness {
  const store = new MemorySessionStore();
  return {
    store,
    damage: async (id) => void store.records.set(id, { ...store.records.get(id)!, body: '{' }),
    failOn: (id) => {
      store.beforeWrite = (record) => {
        if (record.id === id) throw new Error('disk full');
      };
    },
  };
}

async function readAllPages(store: SessionStore, limit: number) {
  const ids: string[] = [];
  let unreadable = 0;
  let pages = 0;
  let before: Cursor | undefined;
  do {
    const page = await store.list({ limit, before });
    ids.push(...page.sessions.map((session) => session.id));
    unreadable += page.unreadable;
    pages += 1;
    before = page.next ?? undefined;
  } while (before);
  return { ids, unreadable, pages };
}

for (const [name, create] of Object.entries({ sqlite, indexedDb, memory })) {
  describe(name, () => {
    test('an empty store', async () => {
      const { store } = create();
      await store.init();
      assert.deepEqual(await store.list({ limit: 30 }), { sessions: [], next: null, unreadable: 0 });
      assert.equal(await store.get(uuid(1)), null);
      assert.equal(await store.count(), 0);
      assert.equal((await store.info()).version, 1);
      await store.putMany([]);
    });

    test('opening twice at the same time is harmless', async () => {
      const { store } = create();
      await Promise.all([store.init(), store.init()]);
      await store.put(makeSession(1));
      await store.init();
      assert.equal(await store.count(), 1);
    });

    test('put saves every field, and replaces by id', async () => {
      const { store } = create();
      await store.put(makeSession(1));
      assert.deepEqual(await store.get(uuid(1)), makeSession(1));
      const changed = makeSession(1, { path: 'weighted', status: 'abandoned', sourceId: "it's; --", startedAt: 5, sets: [] });
      await store.put(changed);
      assert.deepEqual(await store.get(uuid(1)), changed);
      assert.equal(await store.count(), 1);
    });

    test('an invalid session is refused and not written', async () => {
      const { store } = create();
      await assert.rejects(store.put({ ...makeSession(1), localDate: 'today' }), /localDate/);
      await assert.rejects(store.putMany([makeSession(2), { ...makeSession(3), id: 'x' }]), /id/);
      assert.equal(await store.count(), 0);
    });

    test('newest first, in pages, also with equal start times', async () => {
      const { store } = create();
      const sessions = Array.from({ length: 25 }, (_, n) => makeSession(n, { startedAt: 1000 + Math.floor(n / 10) }));
      await store.putMany([...sessions].sort((a, b) => a.id.localeCompare(b.id) * (Number(a.id.at(-1)) % 2 ? 1 : -1)));
      const expected = sessions.map((session) => session.id).reverse();
      for (const limit of [1, 4, 5, 24, 25, 26]) {
        const { ids, pages } = await readAllPages(store, limit);
        assert.deepEqual(ids, expected, `limit ${limit}`);
        assert.equal(pages, Math.ceil(25 / limit), `limit ${limit}: no empty last page`);
      }
      assert.deepEqual((await store.exportAll()).sessions.map((session) => session.id), expected);
    });

    test('putMany that fails halfway changes nothing', async () => {
      const { store, failOn } = create();
      await store.put(makeSession(1));
      failOn(uuid(3));
      await assert.rejects(store.putMany([makeSession(1, { path: 'endurance' }), makeSession(2), makeSession(3), makeSession(4)]), /disk full/);
      failOn(null);
      assert.deepEqual((await store.exportAll()).sessions, [makeSession(1)]);
    });

    test('merge: the newer session wins in both directions, and the one of the store when they are equal', async () => {
      const { store } = create();
      await store.putMany([
        makeSession(1, { updatedAt: 10, path: 'skills' }),
        makeSession(2, { updatedAt: 20, path: 'skills' }),
        makeSession(3, { updatedAt: 30, path: 'skills' }),
        makeSession(4, { path: 'skills' }),
      ]);
      const incoming = [
        makeSession(1, { updatedAt: 11, path: 'weighted' }),
        makeSession(2, { updatedAt: 19, path: 'weighted' }),
        makeSession(3, { updatedAt: 30, path: 'weighted' }),
        makeSession(5, { path: 'weighted' }),
      ];
      assert.deepEqual(await store.merge(incoming), { added: 1, updated: 1 });
      const paths = Object.fromEntries((await store.exportAll()).sessions.map((session) => [session.id, session.path]));
      assert.deepEqual(paths, { [uuid(1)]: 'weighted', [uuid(2)]: 'skills', [uuid(3)]: 'skills', [uuid(4)]: 'skills', [uuid(5)]: 'weighted' });
      assert.deepEqual(await store.merge(incoming), { added: 0, updated: 0 }, 'a second time changes nothing');
      assert.deepEqual(await store.merge([]), { added: 0, updated: 0 });
    });

    test('merge: the same session twice in one file, the newer one wins', async () => {
      const { store } = create();
      assert.deepEqual(await store.merge([makeSession(1, { updatedAt: 9 }), makeSession(1, { updatedAt: 5 })]), { added: 1, updated: 0 });
      assert.equal((await store.get(uuid(1)))?.updatedAt, 9);
    });

    test('merge: a failure halfway or an invalid session changes nothing', async () => {
      const { store, failOn } = create();
      await store.put(makeSession(1, { updatedAt: 1 }));
      failOn(uuid(3));
      await assert.rejects(store.merge([makeSession(1, { updatedAt: 2 }), makeSession(2), makeSession(3)]), /disk full/);
      failOn(null);
      await assert.rejects(store.merge([makeSession(2), { ...makeSession(3), id: 'x' }]), /id/);
      assert.deepEqual((await store.exportAll()).sessions, [makeSession(1, { updatedAt: 1 })]);
    });

    test('merge: a good copy replaces a damaged record', async () => {
      const { store, damage } = create();
      await store.put(makeSession(1));
      await damage(uuid(1));
      assert.deepEqual(await store.merge([makeSession(1, { updatedAt: 1 })]), { added: 1, updated: 0 });
      assert.deepEqual((await store.exportAll()).sessions, [makeSession(1, { updatedAt: 1 })]);
    });

    test('merge: a save made during a merge is never overwritten by an older session', async () => {
      const { store } = create();
      await store.put(makeSession(1, { updatedAt: 1 }));
      const merging = store.merge([makeSession(1, { updatedAt: 5, path: 'weighted' }), makeSession(2)]);
      const saving = store.put(makeSession(1, { updatedAt: 10, path: 'endurance' }));
      assert.deepEqual(await merging, { added: 1, updated: 1 });
      await saving;
      assert.deepEqual(await store.get(uuid(1)), makeSession(1, { updatedAt: 10, path: 'endurance' }));
      assert.equal(await store.count(), 2);
    });

    test('a damaged record is skipped and counted, in the middle and at the end of a page', async () => {
      const { store, damage } = create();
      await store.putMany(Array.from({ length: 9 }, (_, n) => makeSession(n)));
      await damage(uuid(7)); // middle of the first page of 3
      await damage(uuid(3)); // end of the second page
      const first = await store.list({ limit: 3 });
      assert.deepEqual([first.sessions.length, first.unreadable], [2, 1]);
      const { ids, unreadable } = await readAllPages(store, 3);
      assert.deepEqual(ids, [8, 6, 5, 4, 2, 1, 0].map(uuid));
      assert.equal(unreadable, 2);
      assert.equal((await store.exportAll()).unreadable, 2);
      assert.equal(await store.count(), 9, 'it stays in the database');
      await assert.rejects(store.get(uuid(3)), /damaged/);
    });

    test('two quick saves of one session end with the newer one', async () => {
      const { store } = create();
      const session: WorkoutSession = makeSession(1, { updatedAt: 1 });
      const first = store.put(session);
      session.updatedAt = 2;
      const second = store.put(session);
      session.updatedAt = 3; // not saved
      await Promise.all([first, second]);
      assert.equal((await store.get(uuid(1)))?.updatedAt, 2);
    });

    test('a failed write reaches its caller and does not block the next one', async () => {
      const { store, failOn } = create();
      await store.init();
      failOn(uuid(1));
      const bad = assert.rejects(store.put(makeSession(1)), /disk full/);
      const good = store.put(makeSession(2));
      await Promise.all([bad, good]);
      failOn(null);
      await store.put(makeSession(1));
      assert.equal(await store.count(), 2);
    });

    test('remove, removeBySource and clear', async () => {
      const { store } = create();
      await store.putMany([makeSession(1), makeSession(2, { sourceId: 'a' }), makeSession(3, { sourceId: 'a' }), makeSession(4, { sourceId: 'b' })]);
      await store.removeBySource('a');
      assert.deepEqual((await readAllPages(store, 10)).ids, [uuid(4), uuid(1)]);
      await store.remove(uuid(4));
      await store.remove(uuid(99));
      assert.deepEqual((await readAllPages(store, 10)).ids, [uuid(1)]);
      await store.clear();
      assert.equal(await store.count(), 0);
    });

    test('5,000 sessions', async () => {
      const { store } = create();
      await store.putMany(Array.from({ length: 5000 }, (_, n) => makeSession(n, { startedAt: 1000 + Math.floor(n / 7) })));
      assert.equal(await store.count(), 5000);
      const { ids } = await readAllPages(store, 400);
      assert.equal(new Set(ids).size, 5000);
      assert.deepEqual((await store.exportAll()).sessions.map((session) => session.id), ids);
    });
  });
}

test('IndexedDB: a database from a newer app is refused and left untouched', async () => {
  const open = (version?: number) =>
    new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('newer', version);
      request.onsuccess = () => resolve(request.result);
    });
  (await open(99)).close();
  await assert.rejects(new IndexedDbSessionStore('newer').init(), { name: 'NewerDatabaseError' });
  const database = await open();
  assert.equal(database.version, 99);
  database.close();
});
