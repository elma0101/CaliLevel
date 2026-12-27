import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSession } from '../../core/session';
import { makeTestWorkout, makeTestWorkouts, TEST_SOURCE } from './testWorkouts';

test('a test workout is valid and has reps, a hold, and reps with 1.25 kg', () => {
  const workout = makeTestWorkout(1_790_000_000_000);
  assert.deepEqual(parseSession(workout), { ok: true, session: workout });
  assert.deepEqual(workout.sets.map(({ kind, addedGrams }) => [kind, addedGrams]), [['reps', 0], ['hold', 0], ['reps', 1250]]);
});

test('many test workouts are valid, different and spread over the past year', () => {
  const now = 1_790_000_000_000;
  const workouts = makeTestWorkouts(1000, now);
  assert.ok(workouts.every((workout) => parseSession(workout).ok && workout.sourceId === TEST_SOURCE));
  assert.equal(new Set(workouts.map((workout) => workout.id)).size, 1000);
  const days = workouts.map((workout) => (now - workout.startedAt) / 86_400_000);
  assert.ok(Math.min(...days) >= 0 && Math.max(...days) > 360 && Math.max(...days) < 366);
});
