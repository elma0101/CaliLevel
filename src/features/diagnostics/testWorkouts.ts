import { getLocalDateIso } from '../../core/dates';
import { PATH_IDS, type LoggedSet, type WorkoutSession } from '../../core/session';
import { randomUuid } from '../../core/uuid';

/** Marks the test workouts, so that deleting them touches nothing else. */
export const TEST_SOURCE = 'diagnostics';
export const TEST_EXERCISE = 'test-exercise';

const MINUTE = 60_000;
const YEAR = 365 * 24 * 60 * MINUTE;

/** A finished workout of 3 sets: reps, a hold, and reps with 1.25 kg. */
export function makeTestWorkout(endedAt: number, path: WorkoutSession['path'] = 'skills'): WorkoutSession {
  const startedAt = endedAt - 10 * MINUTE;
  const set = (minute: number, values: Pick<LoggedSet, 'kind' | 'reps' | 'holdMs' | 'addedGrams'>): LoggedSet => ({
    id: randomUuid(),
    exerciseId: TEST_EXERCISE,
    ...values,
    loggedAt: startedAt + minute * MINUTE,
  });
  return {
    id: randomUuid(),
    schemaVersion: 1,
    path,
    sourceId: TEST_SOURCE,
    status: 'finished',
    startedAt,
    endedAt,
    localDate: getLocalDateIso(new Date(startedAt)),
    sets: [
      set(2, { kind: 'reps', reps: 8, holdMs: null, addedGrams: 0 }),
      set(5, { kind: 'hold', reps: null, holdMs: 20_000, addedGrams: 0 }),
      set(8, { kind: 'reps', reps: 5, holdMs: null, addedGrams: 1250 }),
    ],
    updatedAt: endedAt,
  };
}

/** Spread evenly over the year before `now`, on the three paths. */
export function makeTestWorkouts(count: number, now: number): WorkoutSession[] {
  return Array.from({ length: count }, (_, n) =>
    makeTestWorkout(now - Math.round((n * YEAR) / count), PATH_IDS[n % PATH_IDS.length]),
  );
}
