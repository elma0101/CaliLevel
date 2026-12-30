/** For "Check storage" in Diagnostics: the stores of this device, on a database of their own. */
import type { SQLiteConnection } from '@capacitor-community/sqlite';
import type { WorkoutSession } from '../../core/session';
import type { SessionStore } from '../../core/sessionStore';
import { isNativeApp } from '../platform';
import { CapacitorSqlDriver, type PluginConnections } from './capacitorSqlDriver';
import { IndexedDbSessionStore } from './IndexedDbSessionStore';
import { toRecord, type SessionRecord } from './records';
import { sqliteConnections } from './sqliteConnections';
import { saveStatement, SqliteSessionStore } from './SqliteSessionStore';

/** Never the database of the workouts. */
export const CHECK_DATABASE = 'training_check';

export interface CheckTarget {
  /** Opens a new store on the check database. In the app, the connection before it is closed first. */
  open(): Promise<SessionStore>;
  /** Writes the sessions in one go, the second one with a fault that only the database refuses. */
  writeWithFault(sessions: WorkoutSession[]): Promise<void>;
  close(): Promise<void>;
}

/** The records, the second one without a field that it must have. */
function withFault(sessions: WorkoutSession[], field: keyof SessionRecord): SessionRecord[] {
  return sessions.map((session, n) => (n === 1 ? { ...toRecord(session), [field]: null } : toRecord(session)));
}

export function sqliteCheckTarget(connections: PluginConnections & Pick<SQLiteConnection, 'closeConnection'>): CheckTarget {
  const driver = new CapacitorSqlDriver(connections, CHECK_DATABASE);
  const close = async () => {
    const { result: open } = await connections.isConnection(CHECK_DATABASE, false);
    if (open) await connections.closeConnection(CHECK_DATABASE, false);
  };
  return {
    // After a WebView reload the plugin closes the old connection, and the app makes a new one.
    open: async () => {
      await close();
      const store = new SqliteSessionStore(driver);
      await store.init();
      return store;
    },
    // `body` is `not null` in the schema.
    writeWithFault: (sessions) => driver.write(withFault(sessions, 'body').map(saveStatement)),
    close,
  };
}

export function indexedDbCheckTarget(): CheckTarget {
  const open = async () => {
    const store = new IndexedDbSessionStore(CHECK_DATABASE);
    await store.init();
    return store;
  };
  return {
    open,
    // IndexedDB has no `not null`: it refuses a record whose key is not valid.
    writeWithFault: async (sessions) => (await open()).putRecords(withFault(sessions, 'id')),
    close: async () => undefined,
  };
}

export async function createCheckTarget(): Promise<CheckTarget> {
  return isNativeApp() ? sqliteCheckTarget(await sqliteConnections()) : indexedDbCheckTarget();
}
