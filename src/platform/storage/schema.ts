/** The SQLite schema, as numbered steps. The version is SQLite's own `user_version`. */
import { NewerDatabaseError } from '../../core/sessionStore';
import type { SqlDriver } from './sqlDriver';

/**
 * Step n brings the database from version n - 1 to n. NEVER edit a step that has shipped: add
 * a new one. Never name columns `last_modified` and `sql_deleted`: with both, the SQLite plugin
 * turns deletions into updates.
 */
export const SCHEMA_STEPS: readonly (readonly string[])[] = [
  [
    `create table sessions (
      id text primary key not null,
      started_at integer not null,
      local_date text not null,
      path text not null,
      source_id text,
      status text not null,
      updated_at integer not null,
      schema_version integer not null,
      body text not null
    )`,
    'create index sessions_by_start on sessions (started_at desc, id desc)',
  ],
];

export async function readSchemaVersion(driver: SqlDriver): Promise<number> {
  const [row] = await driver.query({ sql: 'PRAGMA user_version', values: [] });
  const version = row?.user_version;
  if (typeof version !== 'number') throw new Error('The database version could not be read');
  return version;
}

export async function updateSchema(driver: SqlDriver, steps = SCHEMA_STEPS): Promise<void> {
  const current = await readSchemaVersion(driver);
  if (current > steps.length) {
    throw new NewerDatabaseError(`Database version ${current}, but this app knows ${steps.length}`);
  }
  for (let version = current + 1; version <= steps.length; version++) {
    // One transaction: a step and its number are written together or not at all.
    await driver.runScript([...steps[version - 1]!, `PRAGMA user_version = ${version}`]);
  }
}
