/** What the app needs from the storage of workouts. The stores themselves are in platform/. */
import type { WorkoutSession } from './session';

export interface Cursor {
  startedAt: number;
  id: string;
}

export interface SessionPage {
  sessions: WorkoutSession[];
  /** Pass it as `before` to get the next page; null on the last page. */
  next: Cursor | null;
  /** Damaged records of this page. They stay in the database. */
  unreadable: number;
}

export interface StoreInfo {
  type: 'SQLite' | 'IndexedDB' | 'memory';
  /** Version of the database schema. */
  version: number;
}

export interface MergeResult {
  added: number;
  updated: number;
}

/**
 * Every call can fail, and the caller must show it. A write resolves only when the data is
 * written. Calls run one after the other, in the order in which they were made.
 */
export interface SessionStore {
  /** Opens the store. Calling it again is harmless, and tries again after a failure. */
  init(): Promise<void>;
  /** Inserts or replaces, by id. */
  put(session: WorkoutSession): Promise<void>;
  /** All or nothing. */
  putMany(sessions: WorkoutSession[]): Promise<void>;
  /**
   * Adds sessions from a backup. The same id: the newer `updatedAt` wins, and the one of this
   * store when they are equal. All or nothing, and nothing else can be saved in between.
   */
  merge(sessions: WorkoutSession[]): Promise<MergeResult>;
  /** Null when there is none; an error when the record is damaged. */
  get(id: string): Promise<WorkoutSession | null>;
  /** Newest first. */
  list(options: { before?: Cursor; limit: number }): Promise<SessionPage>;
  exportAll(): Promise<{ sessions: WorkoutSession[]; unreadable: number }>;
  /** All the records, damaged ones too. */
  count(): Promise<number>;
  remove(id: string): Promise<void>;
  removeBySource(sourceId: string): Promise<void>;
  clear(): Promise<void>;
  info(): Promise<StoreInfo>;
}

/** The database was made by a newer version of the app. It was left untouched. */
export class NewerDatabaseError extends Error {
  override name = 'NewerDatabaseError';
}
