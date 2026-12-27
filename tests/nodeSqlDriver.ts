/** SqlDriver on Node's own SQLite: the tests run the same SQL as the app. */
import { DatabaseSync } from 'node:sqlite';
import type { SqlDriver, SqlStatement } from '../src/platform/storage/sqlDriver';

export class NodeSqlDriver implements SqlDriver {
  constructor(readonly database = new DatabaseSync(':memory:')) {}

  async open(): Promise<void> {}

  async query({ sql, values }: SqlStatement): Promise<Record<string, unknown>[]> {
    return this.database.prepare(sql).all(...values) as Record<string, unknown>[];
  }

  async write(statements: SqlStatement[]): Promise<void> {
    this.transaction(() => {
      for (const { sql, values } of statements) this.database.prepare(sql).run(...values);
    });
  }

  async runScript(statements: string[]): Promise<void> {
    this.transaction(() => {
      for (const statement of statements) this.database.exec(statement);
    });
  }

  private transaction(work: () => void): void {
    this.database.exec('begin');
    try {
      work();
      this.database.exec('commit');
    } catch (error) {
      this.database.exec('rollback');
      throw error;
    }
  }
}
