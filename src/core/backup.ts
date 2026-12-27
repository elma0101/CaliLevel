/** The backup file: what is in it, how it is checked, and how it is merged into the store. */
import { getLocalDateIso } from './dates';
import { parseSession, type WorkoutSession } from './session';
import type { SessionStore } from './sessionStore';
import type { Settings } from './settings';

/** Never change it, also not with the app's name: old files must stay readable. */
const BACKUP_APP = 'calisthenics-app';
const BACKUP_FORMAT = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export interface BackupFile {
  name: string;
  text: string;
  /** Damaged records that are not in the file. */
  missing: number;
}

export interface Backup {
  sessions: WorkoutSession[];
  /** As found in the file: the reader checks it. */
  settings: unknown;
}

export type BackupProblem = 'not_backup' | 'newer' | 'too_large' | 'invalid_session';
export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; problem: BackupProblem };

export async function makeBackup(store: SessionStore, settings: Settings, now: Date): Promise<BackupFile> {
  const { sessions, unreadable } = await store.exportAll();
  const content = { app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: now.toISOString(), settings, sessions };
  return { name: `training-backup-${getLocalDateIso(now)}.json`, text: JSON.stringify(content), missing: unreadable };
}

/** Checks the whole file. One invalid session refuses all of it. */
export function parseBackup(text: string): ParsedBackup {
  const refuse = (problem: BackupProblem): ParsedBackup => ({ ok: false, problem });
  let file: Record<string, unknown> | null;
  try {
    // Some programs put an invisible mark at the start of a text file.
    file = JSON.parse(text.replace(/^\uFEFF/, '')) as Record<string, unknown> | null;
  } catch {
    return refuse('not_backup');
  }
  if (file?.app !== BACKUP_APP || !Number.isInteger(file.format) || (file.format as number) < 1) return refuse('not_backup');
  if ((file.format as number) > BACKUP_FORMAT) return refuse('newer');
  if (!Array.isArray(file.sessions)) return refuse('not_backup');

  const sessions: WorkoutSession[] = [];
  for (const value of file.sessions as unknown[]) {
    const result = parseSession(value);
    if (!result.ok) return refuse(isFromNewerApp(value) ? 'newer' : 'invalid_session');
    sessions.push(result.session);
  }
  return { ok: true, backup: { sessions, settings: file.settings } };
}

function isFromNewerApp(session: unknown): boolean {
  const version = (session as { schemaVersion?: unknown } | null)?.schemaVersion;
  return typeof version === 'number' && version > 1;
}

export interface BackupSummary {
  count: number;
  /** YYYY-MM-DD; null when the file has no workouts. */
  first: string | null;
  last: string | null;
}

export function summarise({ sessions }: Backup): BackupSummary {
  const dates = sessions.map((session) => session.localDate).sort();
  return { count: sessions.length, first: dates[0] ?? null, last: dates.at(-1) ?? null };
}

/**
 * Merges the workouts into the store. The same id: the newer `updatedAt` wins, and the one on
 * the phone when they are equal. Nothing is deleted, and all is written at once or not at all.
 */
export async function importSessions(store: SessionStore, { sessions }: Backup): Promise<{ added: number; updated: number }> {
  const onPhone = new Map((await store.exportAll()).sessions.map((session) => [session.id, session]));
  const toWrite = new Map<string, WorkoutSession>();
  for (const session of sessions) {
    const known = toWrite.get(session.id) ?? onPhone.get(session.id);
    if (!known || session.updatedAt > known.updatedAt) toWrite.set(session.id, session);
  }
  await store.putMany([...toWrite.values()]);
  const updated = [...toWrite.keys()].filter((id) => onPhone.has(id)).length;
  return { added: toWrite.size - updated, updated };
}
