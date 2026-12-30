/** A workout as it is stored, and the check of every field when it is read. */
import { isoDateToDayNumber } from './dates.ts';
import { isUuid } from './uuid.ts';

export const PATH_IDS = ['skills', 'endurance', 'weighted'] as const;
export type PathId = (typeof PATH_IDS)[number];

const STATUSES = ['in_progress', 'finished', 'abandoned'] as const;
export type SessionStatus = (typeof STATUSES)[number];

export interface WorkoutSession {
  /** Random UUID made on the phone. */
  id: string;
  schemaVersion: 1;
  path: PathId;
  /** Later: the roadmap step, circuit or program. */
  sourceId: string | null;
  status: SessionStatus;
  /** Epoch, ms. */
  startedAt: number;
  endedAt: number | null;
  /** YYYY-MM-DD where the user was at the start. */
  localDate: string;
  sets: LoggedSet[];
  updatedAt: number;
}

export interface LoggedSet {
  id: string;
  exerciseId: string;
  kind: 'reps' | 'hold';
  /** When kind is 'reps'. */
  reps: number | null;
  /** When kind is 'hold'. */
  holdMs: number | null;
  /** Whole grams, 0 for bodyweight only. */
  addedGrams: number;
  loggedAt: number;
}

export type ParseResult = { ok: true; session: WorkoutSession } | { ok: false; reason: string };

class Invalid extends Error {}

type Fields = Record<string, unknown>;

function check(condition: boolean, field: string, expected: string): asserts condition {
  if (!condition) throw new Invalid(`${field} must be ${expected}`);
}

function asFields(value: unknown, field: string): Fields {
  check(typeof value === 'object' && value !== null && !Array.isArray(value), field, 'an object');
  return value as Fields;
}

function text(value: unknown, field: string): string {
  check(typeof value === 'string' && value !== '', field, 'a text that is not empty');
  return value;
}

function wholeNumber(value: unknown, field: string): number {
  check(Number.isSafeInteger(value) && (value as number) >= 0, field, 'a whole number, 0 or more');
  return value as number;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], field: string): T {
  check((options as readonly unknown[]).includes(value), field, `one of ${options.join(', ')}`);
  return value as T;
}

function parseSet(value: unknown, field: string): LoggedSet {
  const set = asFields(value, field);
  const kind = oneOf(set.kind, ['reps', 'hold'], `${field}.kind`);
  if (kind === 'reps') check(set.holdMs === null, `${field}.holdMs`, 'null for reps');
  else check(set.reps === null, `${field}.reps`, 'null for a hold');
  return {
    id: text(set.id, `${field}.id`),
    exerciseId: text(set.exerciseId, `${field}.exerciseId`),
    kind,
    reps: kind === 'reps' ? wholeNumber(set.reps, `${field}.reps`) : null,
    holdMs: kind === 'hold' ? wholeNumber(set.holdMs, `${field}.holdMs`) : null,
    addedGrams: wholeNumber(set.addedGrams, `${field}.addedGrams`),
    loggedAt: wholeNumber(set.loggedAt, `${field}.loggedAt`),
  };
}

/**
 * Checks every field. Unknown fields are left out of the result. The order of the times is not
 * checked: a phone can correct its clock during a workout, and that must not lose the workout.
 */
export function parseSession(value: unknown): ParseResult {
  try {
    const fields = asFields(value, 'session');
    check(fields.schemaVersion === 1, 'schemaVersion', '1');
    check(isUuid(fields.id), 'id', 'a UUID in lower case');
    check(typeof fields.localDate === 'string' && isoDateToDayNumber(fields.localDate) !== null, 'localDate', 'a real date, YYYY-MM-DD');
    check(Array.isArray(fields.sets), 'sets', 'a list');
    return {
      ok: true,
      session: {
        id: fields.id,
        schemaVersion: 1,
        path: oneOf(fields.path, PATH_IDS, 'path'),
        sourceId: fields.sourceId === null ? null : text(fields.sourceId, 'sourceId'),
        status: oneOf(fields.status, STATUSES, 'status'),
        startedAt: wholeNumber(fields.startedAt, 'startedAt'),
        endedAt: fields.endedAt === null ? null : wholeNumber(fields.endedAt, 'endedAt'),
        localDate: fields.localDate,
        sets: fields.sets.map((set, index) => parseSet(set, `sets[${index}]`)),
        updatedAt: wholeNumber(fields.updatedAt, 'updatedAt'),
      },
    };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, reason: error.message };
    throw error;
  }
}
