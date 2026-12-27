import assert from 'node:assert/strict';
import test from 'node:test';
import { makeSession } from './sessions';
import { parseSession } from '../src/core/session';
import { isUuid, randomUuid } from '../src/core/uuid';

const valid = makeSession(1);
const reason = (value: unknown) => {
  const result = parseSession(value);
  return result.ok ? null : result.reason;
};

test('a valid session comes back equal, also through JSON', () => {
  assert.deepEqual(parseSession(JSON.parse(JSON.stringify(valid))), { ok: true, session: valid });
  assert.equal(reason(makeSession(2, { sourceId: 'x', endedAt: null, status: 'in_progress', sets: [] })), null);
});

test('something that is not an object is refused', () => {
  for (const value of [null, undefined, 1, 'x', [], [valid]]) assert.match(reason(value)!, /^session/);
});

test('every missing field is named', () => {
  for (const field of Object.keys(valid)) {
    const copy: Record<string, unknown> = { ...valid };
    delete copy[field];
    assert.ok(reason(copy)?.startsWith(field), field);
  }
  for (const field of Object.keys(valid.sets[0]!)) {
    const set: Record<string, unknown> = { ...valid.sets[0] };
    delete set[field];
    assert.ok(reason({ ...valid, sets: [valid.sets[1], set] })?.startsWith(`sets[1].${field}`), field);
  }
});

test('every wrong field is named', () => {
  const wrong: Record<string, unknown[]> = {
    id: ['', 'abc', 5, valid.id.replace('4', 'G'), 'ABCDEF00-0000-4000-8000-000000000000'],
    schemaVersion: [0, 2, '1'],
    path: ['', 'cardio', 'toString'],
    sourceId: ['', 3],
    status: ['done', null],
    startedAt: [-1, 1.5, NaN, Infinity, '5', null],
    endedAt: [-1, 1.5, '5'],
    localDate: ['2026-02-30', '2026-2-3', '', null],
    sets: [null, {}, 'x'],
    updatedAt: [-1, null],
  };
  for (const [field, values] of Object.entries(wrong)) {
    for (const value of values) assert.ok(reason({ ...valid, [field]: value })?.startsWith(field), `${field}: ${String(value)}`);
  }
});

test('a set has either reps or a hold, and whole grams', () => {
  const [reps, hold] = valid.sets;
  const bad: [object, string][] = [
    [{ ...reps, holdMs: 5 }, 'holdMs'],
    [{ ...reps, reps: null }, 'reps'],
    [{ ...hold, reps: 5 }, 'reps'],
    [{ ...hold, holdMs: null }, 'holdMs'],
    [{ ...reps, kind: 'time' }, 'kind'],
    [{ ...reps, addedGrams: 1.25 }, 'addedGrams'],
    [{ ...reps, addedGrams: -5 }, 'addedGrams'],
  ];
  for (const [set, field] of bad) assert.ok(reason({ ...valid, sets: [set] })?.startsWith(`sets[0].${field}`), field);
});

test('unknown fields are left out', () => {
  const extra = { ...valid, colour: 'red', sets: valid.sets.map((set) => ({ ...set, mood: 1 })) };
  assert.deepEqual(parseSession(extra), { ok: true, session: valid });
});

test('a clock that went back does not make a session invalid', () => {
  assert.equal(reason({ ...valid, endedAt: valid.startedAt - 5000 }), null);
});

test('randomUuid makes different, valid ids', () => {
  const ids = Array.from({ length: 100 }, randomUuid);
  assert.ok(ids.every(isUuid));
  assert.ok(ids.every((id) => id[14] === '4' && '89ab'.includes(id[19]!)));
  assert.equal(new Set(ids).size, 100);
});
