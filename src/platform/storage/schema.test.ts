import assert from 'node:assert/strict';
import test from 'node:test';
import { NodeSqlDriver } from '../../../tests/nodeSqlDriver';
import { makeSession, uuid } from '../../../tests/sessions';
import { readSchemaVersion, SCHEMA_STEPS, updateSchema } from './schema';
import { SqliteSessionStore } from './SqliteSessionStore';

const tables = (driver: NodeSqlDriver) =>
  driver.database.prepare("select name from sqlite_schema where name not like 'sqlite_%' order by name").all().map((row) => row.name);

test('an empty database gets the newest schema', async () => {
  const driver = new NodeSqlDriver();
  await updateSchema(driver);
  assert.equal(await readSchemaVersion(driver), SCHEMA_STEPS.length);
  assert.deepEqual(tables(driver), ['sessions', 'sessions_by_start']);
});

test('from each older version, the update keeps the workouts', async () => {
  for (let version = 1; version <= SCHEMA_STEPS.length; version++) {
    const driver = new NodeSqlDriver();
    await updateSchema(driver, SCHEMA_STEPS.slice(0, version));
    driver.database
      .prepare('insert into sessions (id, started_at, local_date, path, status, updated_at, schema_version, body) values (?, 1, ?, ?, ?, 1, 1, ?)')
      .run(uuid(1), '2026-09-21', 'skills', 'finished', JSON.stringify(makeSession(1)));
    const store = new SqliteSessionStore(driver);
    await store.init();
    assert.equal((await store.info()).version, SCHEMA_STEPS.length);
    assert.deepEqual(await store.get(uuid(1)), makeSession(1));
  }
});

test('steps run once, in order, and only the missing ones', async () => {
  const driver = new NodeSqlDriver();
  const steps = [['create table a (x)'], ['create table b (x)', 'insert into b values (1)']];
  await updateSchema(driver, steps.slice(0, 1));
  await updateSchema(driver, steps);
  await updateSchema(driver, steps);
  assert.deepEqual(tables(driver), ['a', 'b']);
  assert.equal(driver.database.prepare('select count(*) as n from b').get()?.n, 1);
});

test('a step that fails halfway leaves the database at the version before it', async () => {
  const driver = new NodeSqlDriver();
  await assert.rejects(updateSchema(driver, [['create table a (x)'], ['create table b (x)', 'not sql']]));
  assert.equal(await readSchemaVersion(driver), 1);
  assert.deepEqual(tables(driver), ['a']);
});

test('a database from a newer app is refused and left untouched', async () => {
  const driver = new NodeSqlDriver();
  driver.database.exec('create table future (x); pragma user_version = 99');
  const store = new SqliteSessionStore(driver);
  await assert.rejects(store.init(), { name: 'NewerDatabaseError' });
  await assert.rejects(store.put(makeSession(1)), { name: 'NewerDatabaseError' });
  assert.equal(await readSchemaVersion(driver), 99);
  assert.deepEqual(tables(driver), ['future']);
});

test('after a failure to open, the next try can work', async () => {
  const driver = new NodeSqlDriver();
  const open = driver.open.bind(driver);
  driver.open = async () => {
    throw new Error('no access');
  };
  const store = new SqliteSessionStore(driver);
  await assert.rejects(store.init(), /no access/);
  driver.open = open;
  await store.init();
  await store.put(makeSession(1));
  assert.equal(await store.count(), 1);
});

test('no step uses the two column names that change deletions in the plugin', () => {
  assert.doesNotMatch(SCHEMA_STEPS.flat().join(' '), /last_modified|sql_deleted/i);
});
