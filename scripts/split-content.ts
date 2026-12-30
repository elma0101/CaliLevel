/**
 * Split the owner's file into src/content/, once, for phase 1. tests/content.test.ts proves that
 * nothing changed. It stops when src/content/ has exercises, so it never overwrites them.
 *   tsx scripts/split-content.ts tests/content/muscle-up-content.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Content } from '../src/core/content/types';

const target = path.resolve(import.meta.dirname, '../src/content');
if (existsSync(path.join(target, 'exercises.json'))) throw new Error('src/content/ already has exercises');

const { exercises, roadmaps, texts } = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as Content;
const write = (file: string, value: unknown) => {
  mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
  writeFileSync(path.join(target, file), `${JSON.stringify(value, null, 2)}\n`);
};

write('exercises.json', exercises);
for (const roadmap of roadmaps) write(`roadmaps/${roadmap.id}.json`, roadmap);
for (const [language, inLanguage] of Object.entries(texts)) {
  write(`texts/${language}/exercises.json`, inLanguage.exercises);
  write(`texts/${language}/roadmaps.json`, inLanguage.roadmaps);
}
write('approvals.json', {});
write('ids.json', {
  exercises: exercises.map((exercise) => exercise.id),
  roadmaps: roadmaps.map((roadmap) => roadmap.id),
  steps: roadmaps.flatMap((roadmap) => roadmap.steps.map((step) => `${roadmap.id}/${step.id}`)),
});
