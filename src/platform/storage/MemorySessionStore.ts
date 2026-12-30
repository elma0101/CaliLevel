/** For tests only: the app never keeps workouts only in memory (tests/architecture.test.ts). */
import type { WorkoutSession } from '../../core/session';
import type { Cursor, MergeResult, SessionPage, SessionStore, StoreInfo } from '../../core/sessionStore';
import { mergeRecords, readOne, readRows, toPage, toRecord, type SessionRecord } from './records';
import { SerialQueue } from './serialQueue';

export class MemorySessionStore implements SessionStore {
  /** Tests may damage a record here. */
  records = new Map<string, SessionRecord>();
  /** Tests may make the write of some records fail. */
  beforeWrite: (record: SessionRecord) => void = () => undefined;
  private readonly queue = new SerialQueue();

  async init(): Promise<void> {}

  put(session: WorkoutSession): Promise<void> {
    return this.putMany([session]);
  }

  async putMany(sessions: WorkoutSession[]): Promise<void> {
    const records = sessions.map(toRecord);
    await this.queue.run(async () => this.write(records));
  }

  async merge(sessions: WorkoutSession[]): Promise<MergeResult> {
    const records = sessions.map(toRecord);
    return this.queue.run(async () => {
      const { toWrite, result } = mergeRecords([...this.records.values()], records);
      this.write(toWrite);
      return result;
    });
  }

  get(id: string): Promise<WorkoutSession | null> {
    return this.queue.run(async () => readOne(this.records.get(id)));
  }

  list({ before, limit }: { before?: Cursor; limit: number }): Promise<SessionPage> {
    return this.queue.run(async () => {
      const rows = before ? this.sorted().filter((record) => compare(record, before) < 0) : this.sorted();
      return toPage(rows.slice(0, limit + 1), limit);
    });
  }

  exportAll(): Promise<{ sessions: WorkoutSession[]; unreadable: number }> {
    return this.queue.run(async () => readRows(this.sorted()));
  }

  count(): Promise<number> {
    return this.queue.run(async () => this.records.size);
  }

  remove(id: string): Promise<void> {
    return this.queue.run(async () => void this.records.delete(id));
  }

  removeBySource(sourceId: string): Promise<void> {
    return this.queue.run(async () => {
      for (const record of this.records.values()) if (record.sourceId === sourceId) this.records.delete(record.id);
    });
  }

  clear(): Promise<void> {
    return this.queue.run(async () => this.records.clear());
  }

  async info(): Promise<StoreInfo> {
    return { type: 'memory', version: 1 };
  }

  /** All or nothing. */
  private write(records: SessionRecord[]): void {
    const copy = new Map(this.records);
    for (const record of records) {
      this.beforeWrite(record);
      copy.set(record.id, record);
    }
    this.records = copy;
  }

  private sorted(): SessionRecord[] {
    return [...this.records.values()].sort((a, b) => compare(b, a));
  }
}

function compare(a: Cursor, b: Cursor): number {
  if (a.startedAt !== b.startedAt) return a.startedAt - b.startedAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
