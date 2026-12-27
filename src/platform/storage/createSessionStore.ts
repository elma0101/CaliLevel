import type { SessionStore } from '../../core/sessionStore';
import { isNativeApp } from '../platform';

const DATABASE = 'training';

/** The store of this device: SQLite in the app, IndexedDB on the web. It is not open yet. */
export async function createSessionStore(): Promise<SessionStore> {
  if (!isNativeApp()) {
    const { IndexedDbSessionStore } = await import('./IndexedDbSessionStore');
    return new IndexedDbSessionStore(DATABASE);
  }
  const [{ CapacitorSQLite, SQLiteConnection }, { CapacitorSqlDriver }, { SqliteSessionStore }] = await Promise.all([
    import('@capacitor-community/sqlite'),
    import('./capacitorSqlDriver'),
    import('./SqliteSessionStore'),
  ]);
  return new SqliteSessionStore(new CapacitorSqlDriver(new SQLiteConnection(CapacitorSQLite), DATABASE));
}
