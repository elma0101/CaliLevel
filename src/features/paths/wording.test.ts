import assert from 'node:assert/strict';
import test from 'node:test';
import i18next from 'i18next';
import type { Prescription, Standard } from '../../core/content/types';
import { addFormats } from '../../i18n';
import paths from '../../i18n/locales/en/paths.json';
import { prescriptionText, standardText, type Wording } from './wording';

const instance = i18next.createInstance();
void instance.init({ lng: 'en', ns: ['paths'], defaultNS: 'paths', resources: { en: { paths } }, initAsync: false, interpolation: { escapeValue: false } });
addFormats(instance);

const names: Record<string, string> = { squat: 'Deep squat', sit: 'L-sit', wall: 'Wall sit', arm: 'Arm circle' };
const wording: Wording = {
  t: instance.getFixedT('en', 'paths') as Wording['t'],
  language: 'en',
  exercise: (id) => ({ perSide: id === 'arm' }),
  name: (id) => names[id]!,
};
const standard = (exerciseId: string, changes: Partial<Standard>): Standard => ({ exerciseId, reps: null, holdSeconds: null, ...changes });
const sets = (exerciseId: string, changes: Partial<Prescription>): Prescription => ({ exerciseId, sets: 3, reps: null, holdSeconds: null, ...changes });

test('a standard: one exercise, two exercises, three exercises', () => {
  const squat = standard('squat', { reps: 8 });
  const wall = standard('wall', { holdSeconds: 20 });
  assert.equal(standardText([squat], wording), '8 reps of deep squat');
  assert.equal(standardText([squat, standard('wall', { reps: 10 })], wording), '8 reps of deep squat and 10 reps of wall sit');
  assert.equal(standardText([squat, wall, standard('sit', { reps: 2 })], wording), '8 reps of deep squat, wall sit for 20 seconds, and 2 reps of L-sit');
});

test('a standard: one rep, a hold, a lowering time, each arm, a large number', () => {
  assert.equal(standardText([standard('squat', { reps: 1 })], wording), '1 rep of deep squat');
  assert.equal(standardText([standard('sit', { holdSeconds: 1 })], wording), 'L-sit for 1 second');
  assert.equal(standardText([standard('squat', { reps: 3, loweringSeconds: 5 })], wording), '3 reps of deep squat, each lowered for 5 seconds');
  assert.equal(standardText([standard('arm', { reps: 12 })], wording), '12 reps of arm circle, each arm');
  assert.equal(standardText([standard('squat', { reps: 1000 })], wording), '1,000 reps of deep squat');
});

test('sets: a range, one number, one set, a hold, a lowering time, each arm', () => {
  assert.equal(prescriptionText(sets('squat', { reps: [5, 8] }), wording), '3 sets of 5–8 reps');
  assert.equal(prescriptionText(sets('squat', { reps: [3, 3] }), wording), '3 sets of 3 reps');
  assert.equal(prescriptionText(sets('squat', { sets: 1, reps: [1, 1] }), wording), '1 set of 1 rep');
  assert.equal(prescriptionText(sets('wall', { holdSeconds: [20, 30] }), wording), '3 sets of 20–30 seconds');
  assert.equal(prescriptionText(sets('wall', { holdSeconds: [15, 15] }), wording), '3 sets of 15 seconds');
  assert.equal(prescriptionText(sets('squat', { reps: [2, 3], loweringSeconds: 5 }), wording), '3 sets of 2–3 reps, each lowered for 5 seconds');
  assert.equal(prescriptionText(sets('arm', { reps: [12, 15] }), wording), '3 sets of 12–15 reps, each arm');
});
