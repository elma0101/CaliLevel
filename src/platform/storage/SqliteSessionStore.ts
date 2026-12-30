import type { WorkoutSession } from '../../core/session';
import type { Cursor, MergeResult, SessionPage, SessionStore, StoreInfo } from '../../core/sessionStore';
import { mergeRecords, readOne, readRows, toPage, toRecord, type SessionRecord, type StoredRow } from './records';
import { readSchemaVersion, updateSchema } from './schema';
import { SerialQueue } from './serialQueue';
import type { SqlDriver, SqlStatement } from './sqlDriver';

const EXPORT_PAGE = 500;

// The plugin looks for the word that asks SQL to give rows back: keep it out of these texts.
const SAVE = `insert into sessions (id, started_at, local_date, path, source_id, status, updated_at, schema_version, body)
values (?, ?, ?, ?, ?, ?, ?, ?, ?)
on conflict (id) do update set
  started_at = excluded.started_at, local_date = excluded.local_date, path = excluded.path,
  source_id = excluded.source_id, status = excluded.status, updated_at = excluded.updated_at,
  schema_version = excluded.schema_version, body = excluded.body`;

export function saveStatement(r: SessionRecord): SqlStatement {
  return {
    sql: SAVE,
    values: [r.id, r.startedAt, r.localDate, r.path, r.sourceId, r.status, r.updatedAt, r.schemaVersion, r.body],
  };
}

/** The workouts in the phone's SQLite database. */
export class SqliteSessionStore implements SessionStore {
  private readonly queue = new SerialQueue();
  private opening: Promise<void> | null = null;

  constructor(private readonly driver: SqlDriver) {}

  init(): Promise<void> {
    this.opening ??= this.open().catch((error: unknown) => {
      this.opening = null; // the next call tries again
      throw error;
    });
    return this.opening;
  }

  async put(session: WorkoutSession): Promise<void> {
    await this.putMany([session]);
  }

  async putMany(sessions: WorkoutSession[]): Promise<void> {
    // Read now: a change to the objects while they wait in the queue has no effect.
    await this.write(sessions.map((session) => saveStatement(toRecord(session))));
  }

  async merge(sessions: WorkoutSession[]): Promise<MergeResult> {
    const records = sessions.map(toRecord);
    return this.run(async () => {
      const { toWrite, result } = mergeRecords(await this.allRows(), records);
      if (toWrite.length > 0) await this.driver.write(toWrite.map(saveStatement));
      return result;
    });
  }

  get(id: string): Promise<WorkoutSession | null> {
    return this.run(async () => {
      const rows = await this.rows('select id, started_at, body from sessions where id = ?', [id]);
      return readOne(rows[0]);
    });
  }

  list({ before, limit }: { before?: Cursor; limit: number }): Promise<SessionPage> {
    return this.run(() => this.page(before, limit));
  }

  exportAll(): Promise<{ sessions: WorkoutSession[]; unreadable: number }> {
    return this.run(async () => readRows(await this.allRows()));
  }

  count(): Promise<number> {
    return this.run(async () => {
      const [row] = await this.driver.query({ sql: 'select count(*) as total from sessions', values: [] });
      return Number(row!.total);
    });
  }

  remove(id: string): Promise<void> {
    return this.write([{ sql: 'delete from sessions where id = ?', values: [id] }]);
  }

  removeBySource(sourceId: string): Promise<void> {
    return this.write([{ sql: 'delete from sessions where source_id = ?', values: [sourceId] }]);
  }

  clear(): Promise<void> {
    return this.write([{ sql: 'delete from sessions', values: [] }]);
  }

  info(): Promise<StoreInfo> {
    return this.run(async () => ({ type: 'SQLite', version: await readSchemaVersion(this.driver) }));
  }

  private async open(): Promise<void> {
    await this.driver.open();
    await updateSchema(this.driver);
  }

  private run<T>(task: () => Promise<T>): Promise<T> {
    return this.queue.run(async () => {
      await this.init();
      return task();
    });
  }

  private write(statements: SqlStatement[]): Promise<void> {
    return this.run(async () => {
      if (statements.length > 0) await this.driver.write(statements);
    });
  }

  private async page(before: Cursor | undefined, limit: number): Promise<SessionPage> {
    return toPage(await this.pageRows(before, limit + 1), limit);
  }

  private async allRows(): Promise<StoredRow[]> {
    const rows: StoredRow[] = [];
    let last: StoredRow | undefined;
    let batch: StoredRow[];
    do {
      batch = await this.pageRows(last, EXPORT_PAGE);
      rows.push(...batch);
      last = batch.at(-1);
    } while (batch.length === EXPORT_PAGE);
    return rows;
  }

  private pageRows(before: Cursor | undefined, limit: number): Promise<StoredRow[]> {
    const order = 'order by started_at desc, id desc limit ?';
    return before
      ? this.rows(`select id, started_at, body from sessions where (started_at, id) < (?, ?) ${order}`, [before.startedAt, before.id, limit])
      : this.rows(`select id, started_at, body from sessions ${order}`, [limit]);
  }

  private async rows(sql: string, values: (string | number)[]): Promise<StoredRow[]> {
    const rows = await this.driver.query({ sql, values });
    return rows.map((row) => ({ id: String(row.id), startedAt: Number(row.started_at), body: String(row.body) }));
  }
}
