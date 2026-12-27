import type { WorkoutSession } from '../src/core/session';

/** A valid UUID that ends with the number, so that the order of the ids is known. */
export const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export function makeSession(n: number, changes: Partial<WorkoutSession> = {}): WorkoutSession {
  const startedAt = changes.startedAt ?? 1_790_000_000_000 + n * 60_000;
  return {
    id: uuid(n),
    schemaVersion: 1,
    path: 'skills',
    sourceId: null,
    status: 'finished',
    startedAt,
    endedAt: startedAt + 1000,
    localDate: '2026-09-21',
    sets: [
      { id: 'a', exerciseId: 'pull-up', kind: 'reps', reps: 5, holdMs: null, addedGrams: 1250, loggedAt: startedAt },
      { id: 'b', exerciseId: 'plank', kind: 'hold', reps: null, holdMs: 30_000, addedGrams: 0, loggedAt: startedAt },
    ],
    updatedAt: startedAt,
    ...changes,
  };
}
