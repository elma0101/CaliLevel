/** Runs the store on the real database of this device. The app's own workouts are never opened. */
import type { WorkoutSession } from '../../core/session';
import type { Cursor, SessionStore } from '../../core/sessionStore';
import type { CheckTarget } from '../../platform/storage/checkTarget';
import { makeTestWorkout, makeTestWorkouts } from './testWorkouts';

export const CHECKS = ['fields', 'replace', 'quickSaves', 'pages', 'refusedWrite', 'manySessions', 'secondStore', 'cleanUp'] as const;
export type CheckId = (typeof CHECKS)[number];

export interface CheckResult {
  check: CheckId;
  /** Why it failed; null when it passed. */
  reason: string | null;
  /** Only for `manySessions`: how long the write took. */
  ms: number | null;
}

/** With milliseconds, which a database that keeps seconds or small numbers would lose. */
const NOW = 1_790_000_000_123;
const QUICK_SAVES = 20;
const PAGED = 50;
const PAGE = 7;
export const MANY = 1000;

function expect(condition: boolean, reason: string): asserts condition {
  if (!condition) throw new Error(reason);
}

/** The first field that is not equal, or null. The order of the fields does not matter. */
function difference(expected: unknown, found: unknown, field = 'session'): string | null {
  if (Object.is(expected, found)) return null;
  if (typeof expected !== 'object' || typeof found !== 'object' || expected === null || found === null) {
    return `${field}: expected ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`;
  }
  for (const key of new Set([...Object.keys(expected), ...Object.keys(found)])) {
    const result = difference((expected as Record<string, unknown>)[key], (found as Record<string, unknown>)[key], `${field}.${key}`);
    if (result) return result;
  }
  return null;
}

function expectEqual(expected: unknown, found: unknown): void {
  const reason = difference(expected, found);
  expect(reason === null, reason ?? '');
}

async function readPages(store: SessionStore): Promise<string[]> {
  const ids: string[] = [];
  let before: Cursor | undefined;
  do {
    const page = await store.list({ limit: PAGE, before });
    expect(page.unreadable === 0, `${page.unreadable} sessions could not be read`);
    ids.push(...page.sessions.map((session) => session.id));
    expect(ids.length <= PAGED, 'The pages repeat sessions');
    before = page.next ?? undefined;
  } while (before);
  return ids;
}

/** Each one starts on an empty database, and throws the reason when it fails. */
const RUN: Record<Exclude<CheckId, 'cleanUp'>, (store: SessionStore, target: CheckTarget) => Promise<number | void>> = {
  async fields(store) {
    const session: WorkoutSession = { ...makeTestWorkout(NOW), sourceId: null };
    await store.put(session);
    expectEqual(session, await store.get(session.id));
  },

  async replace(store) {
    const session = makeTestWorkout(NOW);
    await store.put(session);
    const changed: WorkoutSession = { ...session, status: 'abandoned', path: 'weighted', sets: session.sets.slice(1), updatedAt: NOW + 1 };
    await store.put(changed);
    expectEqual([changed], (await store.exportAll()).sessions);
  },

  async quickSaves(store) {
    const session = makeTestWorkout(NOW);
    const versions = Array.from({ length: QUICK_SAVES }, (_, n) => ({ ...session, updatedAt: NOW + n }));
    await Promise.all(versions.map((version) => store.put(version)));
    expectEqual([versions.at(-1)], (await store.exportAll()).sessions);
  },

  async pages(store) {
    const sessions = Array.from({ length: PAGED }, () => makeTestWorkout(NOW));
    await store.putMany(sessions);
    const ids = await readPages(store);
    expect(new Set(ids).size === ids.length, 'A session is there twice');
    expect(ids.length === PAGED, `${PAGED - ids.length} sessions are missing`);
    const expected = sessions.map((session) => session.id).sort().reverse();
    expect(ids.every((id, n) => id === expected[n]), 'The order is wrong');
  },

  async refusedWrite(store, target) {
    const session = makeTestWorkout(NOW);
    await store.put(session);
    let refused = false;
    try {
      await target.writeWithFault([{ ...session, updatedAt: NOW + 1 }, makeTestWorkout(NOW), makeTestWorkout(NOW)]);
    } catch {
      refused = true; // as it should be
    }
    expect(refused, 'The database accepted a row with a fault');
    expectEqual([session], (await store.exportAll()).sessions);
  },

  async manySessions(store) {
    const sessions = makeTestWorkouts(MANY, NOW);
    const start = performance.now();
    await store.putMany(sessions);
    const ms = Math.round(performance.now() - start);
    const count = await store.count();
    expect(count === MANY, `${count} sessions instead of ${MANY}`);
    return ms;
  },

  async secondStore(store, target) {
    const session = makeTestWorkout(NOW);
    await store.put(session);
    expectEqual([session], (await (await target.open()).exportAll()).sessions);
  },
};

export async function checkStorage(target: CheckTarget): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const attempt = async (check: CheckId, task: () => Promise<number | void>) => {
    try {
      results.push({ check, reason: null, ms: (await task()) ?? null });
    } catch (error) {
      console.error(error);
      results.push({ check, reason: error instanceof Error ? error.message : String(error), ms: null });
    }
  };

  for (const check of CHECKS) {
    if (check === 'cleanUp') continue;
    await attempt(check, async () => {
      const store = await target.open();
      await store.clear();
      return RUN[check](store, target);
    });
  }
  // Also after a failure.
  await attempt('cleanUp', async () => {
    const store = await target.open();
    await store.clear();
    const count = await store.count();
    await target.close();
    expect(count === 0, `${count} sessions are left`);
  });
  return results;
}
