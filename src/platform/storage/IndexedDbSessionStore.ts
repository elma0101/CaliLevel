import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb';
import type { WorkoutSession } from '../../core/session';
import { NewerDatabaseError, type Cursor, type MergeResult, type SessionPage, type SessionStore, type StoreInfo } from '../../core/sessionStore';
import { mergeRecords, readOne, readRows, toPage, toRecord, type SessionRecord, type StoredRow } from './records';
import { SerialQueue } from './serialQueue';

interface TrainingDb extends DBSchema {
  sessions: {
    key: string;
    value: SessionRecord;
    indexes: { by_start: [number, string]; by_source: string };
  };
}

type WriteTransaction = IDBPTransaction<TrainingDb, ['sessions'], 'readwrite'>;

/** Raise it with a new `if (oldVersion < n)` block. Never edit a block that has shipped. */
const VERSION = 1;

/** The workouts in the browser. */
export class IndexedDbSessionStore implements SessionStore {
  private readonly queue = new SerialQueue();
  private opening: Promise<IDBPDatabase<TrainingDb>> | null = null;

  constructor(private readonly name: string) {}

  async init(): Promise<void> {
    await this.database();
  }

  async put(session: WorkoutSession): Promise<void> {
    await this.putMany([session]);
  }

  async putMany(sessions: WorkoutSession[]): Promise<void> {
    // Read now: a change to the objects while they wait in the queue has no effect.
    await this.putRecords(sessions.map(toRecord));
  }

  /** Below the checks of `putMany`. Only for it and for "Check storage" in Diagnostics. */
  putRecords(records: SessionRecord[]): Promise<void> {
    return this.write((transaction) => putAll(transaction, records));
  }

  async merge(sessions: WorkoutSession[]): Promise<MergeResult> {
    const records = sessions.map(toRecord);
    return this.write(async (transaction) => {
      const { toWrite, result } = mergeRecords(await transaction.store.getAll(), records);
      await putAll(transaction, toWrite);
      return result;
    });
  }

  get(id: string): Promise<WorkoutSession | null> {
    return this.run(async (db) => readOne(await db.get('sessions', id)));
  }

  list({ before, limit }: { before?: Cursor; limit: number }): Promise<SessionPage> {
    return this.run(async (db) => {
      const range = before ? IDBKeyRange.upperBound([before.startedAt, before.id], true) : null;
      const rows: StoredRow[] = [];
      let cursor = await db.transaction('sessions').store.index('by_start').openCursor(range, 'prev');
      while (cursor && rows.length <= limit) {
        rows.push(cursor.value);
        cursor = await cursor.continue();
      }
      return toPage(rows, limit);
    });
  }

  exportAll(): Promise<{ sessions: WorkoutSession[]; unreadable: number }> {
    return this.run(async (db) => readRows((await db.getAllFromIndex('sessions', 'by_start')).reverse()));
  }

  count(): Promise<number> {
    return this.run((db) => db.count('sessions'));
  }

  remove(id: string): Promise<void> {
    return this.write((transaction) => transaction.store.delete(id));
  }

  removeBySource(sourceId: string): Promise<void> {
    return this.write(async (transaction) => {
      for (const id of await transaction.store.index('by_source').getAllKeys(sourceId)) await transaction.store.delete(id);
    });
  }

  clear(): Promise<void> {
    return this.write((transaction) => transaction.store.clear());
  }

  info(): Promise<StoreInfo> {
    return this.run(async (db) => ({ type: 'IndexedDB', version: db.version }));
  }

  private database(): Promise<IDBPDatabase<TrainingDb>> {
    this.opening ??= this.open().catch((error: unknown) => {
      this.opening = null; // the next call tries again
      throw error;
    });
    return this.opening;
  }

  private async open(): Promise<IDBPDatabase<TrainingDb>> {
    const forget = () => {
      this.opening = null; // the next call opens it again
    };
    try {
      return await openDB<TrainingDb>(this.name, VERSION, {
        upgrade(db, oldVersion) {
          if (oldVersion < 1) {
            const store = db.createObjectStore('sessions', { keyPath: 'id' });
            store.createIndex('by_start', ['startedAt', 'id']);
            store.createIndex('by_source', 'sourceId');
          }
        },
        // Another tab has a newer version of the app: do not stand in its way.
        blocking: (_current, _blocked, event) => {
          (event.target as IDBDatabase).close();
          forget();
        },
        terminated: forget,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'VersionError') throw new NewerDatabaseError(error.message);
      throw error;
    }
  }

  private run<T>(task: (db: IDBPDatabase<TrainingDb>) => Promise<T>): Promise<T> {
    return this.queue.run(async () => task(await this.database()));
  }

  /** One transaction: resolves when it is on the disk; any failure undoes all of it. */
  private write<T>(work: (transaction: WriteTransaction) => Promise<T>): Promise<T> {
    return this.run(async (db) => {
      const transaction = db.transaction('sessions', 'readwrite', { durability: 'strict' });
      const finished = transaction.done.then(
        () => null,
        (error: unknown) => ({ error }),
      );
      let result: T;
      try {
        result = await work(transaction);
      } catch (error) {
        try {
          transaction.abort();
        } catch {
          // The browser has already undone it, because of the same failure.
        }
        await finished;
        throw error;
      }
      const failure = await finished;
      if (failure) throw failure.error;
      return result;
    });
  }
}

async function putAll(transaction: WriteTransaction, records: SessionRecord[]): Promise<void> {
  for (const record of records) await transaction.store.put(record);
}
