/** Made-up content: tests never use or approve the owner's own texts. */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { itemStates, type Approvals } from '../../src/core/content/approval';
import type { Content, Exercise, ExerciseTexts, Roadmap, RoadmapTexts } from '../../src/core/content/types';
import type { RawContent } from '../../src/core/content/validate';
import { sha256 } from '../../scripts/content/load';

const exercise = (id: string, changes: Partial<Exercise> = {}): Exercise => ({
  id, kind: 'reps', perSide: false, equipment: ['floor'], joints: { wrist: 'light' }, easierId: null, harderId: null, notOnConsecutiveDays: false, ...changes,
});

const exerciseTexts = (name: string): ExerciseTexts => ({
  name: `${name} of the made-up kind`, counted: { one: `counted ${name}`, other: `counted ${name}s` }, how: `How to do the ${name}, in "quotes" and with an é.`, cues: [`Cue of the ${name}.`], mistakes: [`Mistake of the ${name}.`],
  easier: `Easier than the ${name}.`, harder: `Harder than the ${name}.`, safety: [],
});

const roadmap = (id: string, exerciseId: string): Roadmap => ({
  id, path: 'skills', standardDays: 2, restBetweenHardSetsSeconds: [60, 90],
  warmUp: [{ exerciseId: 'shared-warm-up', sets: 1, reps: [5, 5], holdSeconds: null }],
  jointWork: [],
  steps: [{
    id: 'only-step',
    exercises: [{ exerciseId, sets: 3, reps: [4, 6], holdSeconds: null, loweringSeconds: 3 }, { exerciseId: `${exerciseId}-hold`, sets: 2, reps: null, holdSeconds: [10, 20] }],
    standard: [{ exerciseId, reps: 6, holdSeconds: null }],
  }],
});

const roadmapTexts = (name: string): RoadmapTexts => ({
  name: `Roadmap ${name}`, summary: `Summary of roadmap ${name}.`, stepRule: `Step rule of ${name}.`, setRule: `Set rule of ${name}.`, painRule: `Pain rule of ${name}.`,
  steps: { 'only-step': { name: `Only step of ${name}`, note: null } },
});

/** Two roadmaps, `one` and `two`, which share a warm-up. */
export function madeUpFiles() {
  const names = ['jump', 'jump-hold', 'crawl', 'crawl-hold', 'shared-warm-up'];
  return {
    exercises: names.map((id) => exercise(id, { kind: id.endsWith('-hold') ? 'hold' : 'reps', ...(id === 'jump' && { harderId: 'crawl' }) })),
    roadmaps: { one: roadmap('one', 'jump'), two: roadmap('two', 'crawl') } as Record<string, Roadmap>,
    texts: { en: { exercises: Object.fromEntries(names.map((id) => [id, exerciseTexts(id)])), roadmaps: { one: roadmapTexts('one'), two: roadmapTexts('two') } } },
    approvals: {} as Approvals,
    ids: { exercises: names, roadmaps: ['one', 'two'], steps: ['one/only-step', 'two/only-step'] },
  } satisfies RawContent;
}

export type MadeUpFiles = ReturnType<typeof madeUpFiles>;

export const toContent = ({ exercises, roadmaps, texts }: MadeUpFiles): Content => ({ exercises, roadmaps: Object.values(roadmaps), texts });

/** Approves the items whose key matches, as they are now. */
export function approve(content: Content, match: RegExp): Approvals {
  const items = itemStates(content, {}, sha256).filter(({ key }) => match.test(key));
  return Object.fromEntries(items.map(({ key, fingerprint }) => [key, { fingerprint, on: '2026-12-30' }]));
}

/** Everything that roadmap `one` needs. */
export const ONE = /^(roadmap\/one|exercise\/(jump|jump-hold|shared-warm-up))\/en$/;

/** As the files of src/content/. */
export function writeFiles(dir: string, files: MadeUpFiles): void {
  const write = (name: string, value: unknown) => {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), JSON.stringify(value));
  };
  write('exercises.json', files.exercises);
  for (const [name, roadmap] of Object.entries(files.roadmaps)) write(`roadmaps/${name}.json`, roadmap);
  write('texts/en/exercises.json', files.texts.en.exercises);
  write('texts/en/roadmaps.json', files.texts.en.roadmaps);
  write('approvals.json', files.approvals);
  write('ids.json', files.ids);
}
