/** Reads src/content/ from the disk, for the build and the scripts. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Approvals } from '../../src/core/content/approval.ts';
import type { Content, Roadmap } from '../../src/core/content/types.ts';
import { validateContent, type Problem, type RawContent } from '../../src/core/content/validate.ts';

export const CONTENT_DIR = path.resolve(import.meta.dirname, '../../src/content');

export const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

function readJson(dir: string, file: string): unknown {
  try {
    return JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
  } catch (error) {
    throw new Error(`src/content/${file}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function readContentFiles(dir = CONTENT_DIR): RawContent {
  const roadmaps = readdirSync(path.join(dir, 'roadmaps')).sort().map((file) => path.basename(file, '.json'));
  const languages = readdirSync(path.join(dir, 'texts')).sort();
  return {
    exercises: readJson(dir, 'exercises.json'),
    roadmaps: Object.fromEntries(roadmaps.map((name) => [name, readJson(dir, `roadmaps/${name}.json`)])),
    texts: Object.fromEntries(
      languages.map((language) => [
        language,
        { exercises: readJson(dir, `texts/${language}/exercises.json`), roadmaps: readJson(dir, `texts/${language}/roadmaps.json`) },
      ]),
    ),
    approvals: readJson(dir, 'approvals.json'),
    ids: readJson(dir, 'ids.json'),
  };
}

export function describeProblems(problems: Problem[]): string {
  return problems.map(({ file, id, field, message }) => `  ${[file, id, field].filter(Boolean).join(' › ')}: ${message}`).join('\n');
}

/** Throws one error with every problem of the files. */
export function loadContent(dir = CONTENT_DIR): { content: Content; approvals: Approvals } {
  const raw = readContentFiles(dir);
  const problems = validateContent(raw);
  if (problems.length > 0) throw new Error(`The content has ${problems.length} problem(s):\n${describeProblems(problems)}`);
  return {
    content: { exercises: raw.exercises, roadmaps: Object.values(raw.roadmaps) as Roadmap[], texts: raw.texts } as Content,
    approvals: raw.approvals as Approvals,
  };
}
