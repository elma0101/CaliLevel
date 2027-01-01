/** The checks of the content files. They run in `npm test` and before every build. */
import { isoDateToDayNumber } from '../dates.ts';
import { PATH_IDS } from '../session.ts';
import {
  checkBoolean, checkCount, checkFields, checkList, checkNewId, checkOneOf, checkRange, checkText, isObject, join, type Fields, type Report,
} from './checks.ts';
import { EQUIPMENT, EXERCISE_KINDS, JOINT_LOADS, JOINTS } from './types.ts';

export interface Problem {
  /** Path under src/content/. */
  file: string;
  /** The exercise, roadmap or item; empty when the whole file is wrong. */
  id: string;
  field: string;
  message: string;
}

/** The files as they were read, before any check. */
export interface RawContent {
  exercises: unknown;
  /** By file name, without `.json`. */
  roadmaps: Record<string, unknown>;
  /** By language. */
  texts: Record<string, { exercises: unknown; roadmaps: unknown }>;
  approvals: unknown;
  ids: unknown;
}

/** Cues are read during a set. */
const MAX_CUE_WORDS = 6;

const EXERCISE_FIELDS = ['id', 'kind', 'perSide', 'equipment', 'joints', 'easierId', 'harderId', 'notOnConsecutiveDays'];
const ROADMAP_FIELDS = ['id', 'path', 'standardDays', 'restBetweenHardSetsSeconds', 'warmUp', 'jointWork', 'steps'];
const EXERCISE_TEXTS = ['name', 'how', 'cues', 'mistakes', 'easier', 'harder', 'safety'];
const ROADMAP_TEXTS = ['name', 'summary', 'stepRule', 'setRule', 'painRule', 'steps'];

/** Every problem at once. An empty list: the files can be read as `Content`. */
export function validateContent(raw: RawContent): Problem[] {
  const problems: Problem[] = [];
  const reporter = (file: string, id: string): Report => (field, message) => problems.push({ file, id, field, message });

  const kinds = checkExercises(raw.exercises, reporter);
  const used = new Set<string>();
  const inStandard = new Set<string>();
  const steps = new Map<string, string[]>();
  for (const [name, roadmap] of Object.entries(raw.roadmaps)) {
    const report = reporter(`roadmaps/${name}.json`, name);
    steps.set(name, checkRoadmap(roadmap, name, kinds, used, report));
    for (const id of repsInStandards(roadmap, kinds)) inStandard.add(id);
  }
  for (const id of kinds.keys()) if (!used.has(id)) reporter('exercises.json', id)('id', 'is not used by any roadmap');

  for (const [language, texts] of Object.entries(raw.texts)) {
    const inFile = (name: string) => (id: string) => reporter(`texts/${language}/${name}.json`, id);
    checkTexts(texts.exercises, [...kinds.keys()], inFile('exercises'), (value, id, report) => checkExerciseTexts(value, inStandard.has(id), language, report));
    checkTexts(texts.roadmaps, [...steps.keys()], inFile('roadmaps'), (value, id, report) => checkRoadmapTexts(value, steps.get(id) ?? [], report));
  }

  const ids = {
    exercises: [...kinds.keys()],
    roadmaps: [...steps.keys()],
    steps: [...steps].flatMap(([roadmap, list]) => list.map((step) => `${roadmap}/${step}`)),
  };
  checkIds(raw.ids, ids, (id) => reporter('ids.json', id));
  const items = Object.keys(raw.texts).flatMap((language) => [
    ...ids.exercises.map((id) => `exercise/${id}/${language}`),
    ...ids.roadmaps.map((id) => `roadmap/${id}/${language}`),
  ]);
  checkApprovals(raw.approvals, items, (id) => reporter('approvals.json', id));
  return problems;
}

/** Returns the kind of each exercise, by id. */
function checkExercises(value: unknown, reporter: (file: string, id: string) => Report): Map<string, unknown> {
  const kinds = new Map<string, unknown>();
  if (!Array.isArray(value)) {
    reporter('exercises.json', '')('', 'must be a list');
    return kinds;
  }
  const seen = new Set<string>();
  const links: [string, Fields, Report][] = [];
  value.forEach((item: unknown, n) => {
    const id = isObject(item) && typeof item.id === 'string' ? item.id : `[${n}]`;
    const report = reporter('exercises.json', id);
    const exercise = checkFields(item, '', EXERCISE_FIELDS, report);
    if (!exercise) return;
    checkNewId(exercise.id, 'id', seen, report);
    checkOneOf(exercise.kind, EXERCISE_KINDS, 'kind', report);
    checkBoolean(exercise.perSide, 'perSide', report);
    checkBoolean(exercise.notOnConsecutiveDays, 'notOnConsecutiveDays', report);
    checkList(exercise.equipment, 'equipment', report, (name, field) => checkOneOf(name, EQUIPMENT, field, report));
    if (exercise.joints !== undefined) {
      const joints = checkFields(exercise.joints, 'joints', [], report, JOINTS);
      for (const joint of JOINTS) checkOneOf(joints?.[joint], JOINT_LOADS, `joints.${joint}`, report);
    }
    if (typeof exercise.id === 'string') kinds.set(exercise.id, exercise.kind);
    links.push([id, exercise, report]);
  });
  for (const [id, exercise, report] of links) {
    for (const field of ['easierId', 'harderId']) {
      const target = exercise[field];
      if (target === undefined || target === null) continue;
      if (target === id) report(field, 'is a link to itself');
      else if (!kinds.has(target as string)) report(field, `no exercise ${JSON.stringify(target)}`);
    }
  }
  return kinds;
}

/** Returns the ids of its steps, and adds the exercises that it mentions to `used`. */
function checkRoadmap(value: unknown, name: string, kinds: Map<string, unknown>, used: Set<string>, report: Report): string[] {
  const roadmap = checkFields(value, '', ROADMAP_FIELDS, report);
  if (!roadmap) return [];
  checkNewId(roadmap.id, 'id', new Set(), report);
  if (roadmap.id !== undefined && roadmap.id !== name) report('id', 'must be the name of the file');
  checkOneOf(roadmap.path, PATH_IDS, 'path', report);
  checkCount(roadmap.standardDays, 'standardDays', report);
  checkRange(roadmap.restBetweenHardSetsSeconds, 'restBetweenHardSetsSeconds', report);

  /** `amount` checks reps and holdSeconds: a range to do, or one number to reach. */
  const amounts = (items: unknown, path: string, names: string[], amount: typeof checkCount) =>
    checkList(items, path, report, (item, field) => {
      const fields = checkFields(item, field, ['exerciseId', ...names, 'reps', 'holdSeconds'], report, ['loweringSeconds']);
      if (!fields) return;
      if (names.includes('sets')) checkCount(fields.sets, join(field, 'sets'), report);
      checkCount(fields.loweringSeconds, join(field, 'loweringSeconds'), report);
      const id = fields.exerciseId;
      if (id === undefined) return;
      if (typeof id !== 'string' || !kinds.has(id)) return report(join(field, 'exerciseId'), `no exercise ${JSON.stringify(id)}`);
      used.add(id);
      const [counted, other] = kinds.get(id) === 'hold' ? ['holdSeconds', 'reps'] : ['reps', 'holdSeconds'];
      amount(fields[counted!], join(field, counted!), report);
      if (fields[other!] !== undefined && fields[other!] !== null) report(join(field, other!), `must be null: ${id} counts ${counted}`);
      if (counted === 'holdSeconds' && fields.loweringSeconds !== undefined) report(join(field, 'loweringSeconds'), `is only for reps: ${id} is a hold`);
    });

  amounts(roadmap.warmUp, 'warmUp', ['sets'], checkRange);
  amounts(roadmap.jointWork, 'jointWork', ['sets'], checkRange);
  const stepIds = new Set<string>();
  checkList(roadmap.steps, 'steps', report, (item, field) => {
    const step = checkFields(item, field, ['id', 'exercises', 'standard'], report);
    if (!step) return;
    checkNewId(step.id, join(field, 'id'), stepIds, report);
    amounts(step.exercises, join(field, 'exercises'), ['sets'], checkRange);
    amounts(step.standard, join(field, 'standard'), [], checkCount);
    for (const list of ['exercises', 'standard']) if (Array.isArray(step[list]) && step[list].length === 0) report(join(field, list), 'is empty');
  });
  return [...stepIds];
}

/** One text for each id: none missing, none extra. */
function checkTexts(value: unknown, ids: string[], reporter: (id: string) => Report, check: (value: unknown, id: string, report: Report) => void): void {
  if (!isObject(value)) return reporter('')('', 'must be an object');
  for (const id of ids) if (value[id] === undefined) reporter(id)('', 'has no text');
  for (const [id, texts] of Object.entries(value)) {
    if (ids.includes(id)) check(texts, id, reporter(id));
    else reporter(id)('', 'is a text for an id that does not exist');
  }
}

/** The exercises whose reps a standard counts. The roadmap can still be wrong in any way. */
function repsInStandards(roadmap: unknown, kinds: Map<string, unknown>): string[] {
  const listIn = (value: unknown, name: string): unknown[] => (isObject(value) && Array.isArray(value[name]) ? value[name] : []);
  const ids = listIn(roadmap, 'steps').flatMap((step) => listIn(step, 'standard')).map((item) => (isObject(item) ? item.exerciseId : null));
  return ids.filter((id) => typeof id === 'string').filter((id) => kinds.get(id) === 'reps');
}

function checkExerciseTexts(value: unknown, inStandard: boolean, language: string, report: Report): void {
  const texts = checkFields(value, '', EXERCISE_TEXTS, report, ['counted']);
  if (!texts) return;
  if (texts.counted !== undefined) {
    const forms = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
    const counted = checkFields(texts.counted, 'counted', forms, report);
    for (const form of forms) checkText(counted?.[form], `counted.${form}`, report);
  } else if (inStandard) report('counted', 'is missing: a standard counts its reps');
  for (const name of ['name', 'how', 'easier', 'harder']) checkText(texts[name], name, report);
  for (const name of ['cues', 'mistakes', 'safety']) checkList(texts[name], name, report, (item, field) => checkText(item, field, report));
  if (!Array.isArray(texts.cues)) return;
  texts.cues.forEach((cue: unknown, n) => {
    const words = typeof cue === 'string' ? cue.trim().split(/\s+/).length : 0;
    if (words > MAX_CUE_WORDS) report(`cues[${n}]`, `has ${words} words, and at most ${MAX_CUE_WORDS} can be read during a set`);
  });
}

function checkRoadmapTexts(value: unknown, steps: string[], report: Report): void {
  const texts = checkFields(value, '', ROADMAP_TEXTS, report);
  if (!texts) return;
  for (const name of ROADMAP_TEXTS) if (name !== 'steps') checkText(texts[name], name, report);
  if (texts.steps === undefined) return;
  const byStep = checkFields(texts.steps, 'steps', steps, report);
  for (const id of steps) {
    if (byStep?.[id] === undefined) continue;
    const step = checkFields(byStep[id], `steps.${id}`, ['name', 'note'], report);
    checkText(step?.name, `steps.${id}.name`, report);
    if (step?.note !== null) checkText(step?.note, `steps.${id}.note`, report);
  }
}

/** ids.json has every id of the content, and the content still has every id of ids.json. */
function checkIds(value: unknown, existing: Record<string, string[]>, reporter: (id: string) => Report): void {
  const lists = checkFields(value, '', Object.keys(existing), reporter(''));
  for (const [kind, ids] of Object.entries(existing)) {
    const published = lists?.[kind];
    if (published === undefined) continue;
    if (!Array.isArray(published)) {
      reporter('')(kind, 'must be a list');
      continue;
    }
    for (const id of published as unknown[]) {
      if (!(ids as unknown[]).includes(id)) reporter(String(id))(kind, 'no longer exists: an id is never renamed or removed');
    }
    for (const id of ids) if (!published.includes(id)) reporter(id)(kind, 'is new: add it to ids.json');
  }
}

function checkApprovals(value: unknown, items: string[], reporter: (id: string) => Report): void {
  if (!isObject(value)) return reporter('')('', 'must be an object');
  for (const [item, entry] of Object.entries(value)) {
    const report = reporter(item);
    if (!items.includes(item)) report('', 'is an approval of something that does not exist');
    const approval = checkFields(entry, '', ['fingerprint', 'on'], report);
    if (!approval) continue;
    if (approval.fingerprint !== undefined && !/^[0-9a-f]{64}$/.test(String(approval.fingerprint))) report('fingerprint', 'must be a SHA-256');
    if (approval.on !== undefined && isoDateToDayNumber(String(approval.on)) === null) report('on', 'must be a date, YYYY-MM-DD');
  }
}
