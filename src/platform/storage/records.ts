/** A session as one row: `body` is the truth, the other fields are for searching. */
import { parseSession, type WorkoutSession } from '../../core/session';
import type { Cursor, MergeResult, SessionPage } from '../../core/sessionStore';

export interface SessionRecord {
  id: string;
  startedAt: number;
  localDate: string;
  path: string;
  sourceId: string | null;
  status: string;
  updatedAt: number;
  schemaVersion: number;
  body: string;
}

export type StoredRow = Pick<SessionRecord, 'id' | 'startedAt' | 'body'>;

/** Refuses an invalid session, so that the app never writes a record it cannot read. */
export function toRecord(input: WorkoutSession): SessionRecord {
  const result = parseSession(input);
  if (!result.ok) throw new Error(`Invalid session: ${result.reason}`);
  const { id, startedAt, localDate, path, sourceId, status, updatedAt, schemaVersion } = result.session;
  return { id, startedAt, localDate, path, sourceId, status, updatedAt, schemaVersion, body: JSON.stringify(result.session) };
}

/** Null when the record is damaged. */
export function fromRow(row: StoredRow): WorkoutSession | null {
  let value: unknown;
  try {
    value = JSON.parse(row.body);
  } catch {
    return null; // not JSON: the caller counts it as unreadable
  }
  const result = parseSession(value);
  return result.ok && result.session.id === row.id ? result.session : null;
}

export function readRows(rows: StoredRow[]): { sessions: WorkoutSession[]; unreadable: number } {
  const sessions = rows.map(fromRow).filter((session) => session !== null);
  return { sessions, unreadable: rows.length - sessions.length };
}

/** The rules of `SessionStore.merge`. A damaged record counts as missing: a good copy replaces it. */
export function mergeRecords(stored: StoredRow[], incoming: SessionRecord[]): { toWrite: SessionRecord[]; result: MergeResult } {
  const known = new Map(readRows(stored).sessions.map((session) => [session.id, session.updatedAt]));
  const toWrite = new Map<string, SessionRecord>();
  for (const record of incoming) {
    const updatedAt = toWrite.get(record.id)?.updatedAt ?? known.get(record.id);
    if (updatedAt === undefined || record.updatedAt > updatedAt) toWrite.set(record.id, record);
  }
  const updated = [...toWrite.keys()].filter((id) => known.has(id)).length;
  return { toWrite: [...toWrite.values()], result: { added: toWrite.size - updated, updated } };
}

/**
 * A page from `limit + 1` rows: the extra row only tells that there is a next page. `next` comes
 * from the last row of the page, readable or not, so a damaged row never repeats or stops the list.
 */
export function toPage(rows: StoredRow[], limit: number): SessionPage {
  const shown = rows.slice(0, limit);
  const last = shown.at(-1);
  const next: Cursor | null = rows.length > limit && last ? { startedAt: last.startedAt, id: last.id } : null;
  return { ...readRows(shown), next };
}

export function readOne(row: StoredRow | undefined): WorkoutSession | null {
  if (!row) return null;
  const session = fromRow(row);
  if (!session) throw new Error(`Session ${row.id} is damaged`);
  return session;
}
