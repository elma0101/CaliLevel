import assert from 'node:assert/strict';
import test from 'node:test';
import { validateContent, type RawContent } from '../../src/core/content/validate';
import { madeUpFiles, type MadeUpFiles } from './madeUp';

const list = (raw: RawContent) => validateContent(raw).map(({ file, id, field, message }) => `${file} | ${id} | ${field} | ${message}`);

/** The problems after one change to good content. The change may break the types. */
function after(change: (files: MadeUpFiles & Record<string, any>) => void): string[] {
  const files = madeUpFiles();
  change(files as MadeUpFiles & Record<string, any>);
  return list(files);
}

test('good content has no problems', () => {
  assert.deepEqual(list(madeUpFiles()), []);
});

const EX = 'exercises.json | jump';
const ONE = 'roadmaps/one.json | one';
const TX = 'texts/en/exercises.json | jump';
const TR = 'texts/en/roadmaps.json | one';
const first = (files: any) => files.exercises[0];
const step = (files: any) => files.roadmaps.one.steps[0];
const jump = (files: any) => files.texts.en.exercises.jump;

const CASES: Record<string, [(files: any) => void, string[]]> = {
  'an unknown field': [(f) => (first(f).video = 'x'), [`${EX} | video | is unknown`]],
  'a missing field': [(f) => delete first(f).perSide, [`${EX} | perSide | is missing`]],
  'a missing field deep in a roadmap': [(f) => delete step(f).exercises[0].sets, [`${ONE} | steps[0].exercises[0].sets | is missing`]],
  'an unknown field in a text': [(f) => (jump(f).tip = 'x'), [`${TX} | tip | is unknown`]],
  'a wrong kind': [(f) => (first(f).equipment = ['rings']), [`${EX} | equipment[0] | must be one of high-bar, low-bar, parallel-bars, box, band, floor`]],
  'an unknown joint': [(f) => (first(f).joints = { knee: 'high' }), [`${EX} | joints.knee | is unknown`]],
  'a wrong joint load': [(f) => (first(f).joints = { wrist: 'low' }), [`${EX} | joints.wrist | must be one of high, light`]],
  'a wrong path': [(f) => (f.roadmaps.one.path = 'yoga'), [`${ONE} | path | must be one of skills, endurance, weighted`]],
  'a yes or no that is a text': [(f) => (first(f).perSide = 'yes'), [`${EX} | perSide | must be true or false`]],
  'an empty text': [(f) => (jump(f).how = ''), [`${TX} | how | is empty`]],
  'an empty text in a list': [(f) => (jump(f).safety = [' ']), [`${TX} | safety[0] | is empty`]],
  'a space at the start': [(f) => (jump(f).name = ' Jump'), [`${TX} | name | has a space at the start or end`]],
  'a space at the end, in a list': [(f) => (jump(f).mistakes = ['Fine.', 'Not fine. ']), [`${TX} | mistakes[1] | has a space at the start or end`]],
  'a text that is not a text': [(f) => (jump(f).easier = null), [`${TX} | easier | must be a text`]],
  'an empty note of a step': [(f) => (f.texts.en.roadmaps.one.steps['only-step'].note = ''), [`${TR} | steps.only-step.note | is empty`]],
  'an id used twice': [(f) => f.exercises.push({ ...first(f) }), [`${EX} | id | is used twice`]],
  'a step id used twice': [(f) => f.roadmaps.one.steps.push(step(f)), [`${ONE} | steps[1].id | is used twice`]],
  'a link to nothing': [(f) => (first(f).easierId = 'nothing'), [`${EX} | easierId | no exercise "nothing"`]],
  'a link to itself': [(f) => (first(f).harderId = 'jump'), [`${EX} | harderId | is a link to itself`]],
  'a roadmap with an unknown exercise': [(f) => (step(f).standard[0].exerciseId = 'nothing'), [`${ONE} | steps[0].standard[0].exerciseId | no exercise "nothing"`]],
  'reps on a hold': [(f) => (step(f).exercises[1].reps = [1, 2]), [`${ONE} | steps[0].exercises[1].reps | must be null: jump-hold counts holdSeconds`]],
  'holdSeconds on reps': [(f) => (step(f).standard[0].holdSeconds = 5), [`${ONE} | steps[0].standard[0].holdSeconds | must be null: jump counts reps`]],
  'no reps on reps': [(f) => (step(f).exercises[0].reps = null), [`${ONE} | steps[0].exercises[0].reps | must be a range [from, to]`]],
  'a lowering time on a hold': [(f) => (step(f).exercises[1].loweringSeconds = 5), [`${ONE} | steps[0].exercises[1].loweringSeconds | is only for reps: jump-hold is a hold`]],
  'a range that goes down': [(f) => (step(f).exercises[0].reps = [6, 4]), [`${ONE} | steps[0].exercises[0].reps | goes down`]],
  'a range that is not whole': [(f) => (f.roadmaps.one.restBetweenHardSetsSeconds = [60, 90.5]), [`${ONE} | restBetweenHardSetsSeconds | must have whole numbers, 1 or more`]],
  'a number that is not whole': [(f) => (step(f).exercises[0].sets = 2.5), [`${ONE} | steps[0].exercises[0].sets | must be a whole number, 1 or more`]],
  'a number below 1': [(f) => (step(f).standard[0].reps = 0), [`${ONE} | steps[0].standard[0].reps | must be a whole number, 1 or more`]],
  'a number that is a text': [(f) => (f.roadmaps.one.standardDays = '2'), [`${ONE} | standardDays | must be a whole number, 1 or more`]],
  'a step without a standard': [(f) => (step(f).standard = []), [`${ONE} | steps[0].standard | is empty`]],
  'a missing text': [(f) => delete f.texts.en.exercises.jump, [`${TX} |  | has no text`]],
  'an extra text': [(f) => (f.texts.en.exercises.fly = jump(f)), ['texts/en/exercises.json | fly |  | is a text for an id that does not exist']],
  'a missing roadmap text': [(f) => delete f.texts.en.roadmaps.one, [`${TR} |  | has no text`]],
  'a missing step text': [(f) => (f.texts.en.roadmaps.one.steps = {}), [`${TR} | steps.only-step | is missing`]],
  'an extra step text': [(f) => (f.texts.en.roadmaps.one.steps.more = { name: 'More', note: null }), [`${TR} | steps.more | is unknown`]],
  'a cue of 7 words': [(f) => (jump(f).cues = ['One two three four five six.', 'One two three four five six seven.']), [`${TX} | cues[1] | has 7 words, and at most 6 can be read during a set`]],
  'no name to count with, for an exercise in a standard': [(f) => delete jump(f).counted, [`${TX} | counted | is missing: a standard counts its reps`]],
  'a missing plural form': [(f) => (jump(f).counted = { one: 'jump' }), [`${TX} | counted.other | is missing`]],
  'a plural form that the language does not have': [(f) => (jump(f).counted.few = 'jumps'), [`${TX} | counted.few | is unknown`]],
  'an empty plural form': [(f) => (jump(f).counted.other = ''), [`${TX} | counted.other | is empty`]],
  'a roadmap whose file has another name': [(f) => (f.roadmaps.one.id = 'uno'), [`${ONE} | id | must be the name of the file`]],
  'an approval of nothing': [(f) => (f.approvals['exercise/fly/en'] = { fingerprint: 'a'.repeat(64), on: '2026-12-30' }), ['approvals.json | exercise/fly/en |  | is an approval of something that does not exist']],
  'a broken approval': [(f) => (f.approvals['exercise/jump/en'] = { fingerprint: 'abc', on: '2026-02-30' }), ['approvals.json | exercise/jump/en | fingerprint | must be a SHA-256', 'approvals.json | exercise/jump/en | on | must be a date, YYYY-MM-DD']],
  'an id that is not in ids.json': [(f) => f.ids.exercises.shift(), ['ids.json | jump | exercises | is new: add it to ids.json']],
  'a published step that no longer exists': [(f) => f.ids.steps.push('one/old-step'), ['ids.json | one/old-step | steps | no longer exists: an id is never renamed or removed']],
  'files that are not what they should be': [
    (f) => Object.assign(f, { exercises: {}, roadmaps: { one: [] }, texts: { en: { exercises: [], roadmaps: null } }, approvals: [], ids: null }),
    ['exercises.json |  |  | must be a list', `${ONE} |  | must be an object`, 'texts/en/exercises.json |  |  | must be an object', 'texts/en/roadmaps.json |  |  | must be an object', 'ids.json |  |  | must be an object', 'approvals.json |  |  | must be an object'],
  ],
};

for (const [name, [change, expected]] of Object.entries(CASES)) {
  test(`finds ${name}`, () => assert.deepEqual(after(change), expected));
}

test('finds an id that is not lower case with hyphens', () => {
  for (const id of ['Jump', 'jump_up', 'jump up', '-jump', 'jump--up', '']) {
    assert.ok(after((files) => (files.exercises[0]!.id = id)).some((line) => line.includes('| id | must be lower case with hyphens')), id);
  }
});

test('finds an exercise that no roadmap uses', () => {
  const problems = after((files) => {
    delete files.roadmaps.two;
    delete (files.texts.en.roadmaps as Record<string, unknown>).two;
    files.ids.roadmaps.pop();
    files.ids.steps.pop();
  });
  assert.deepEqual(problems, ['crawl', 'crawl-hold'].map((id) => `exercises.json | ${id} | id | is not used by any roadmap`));
});

test('a renamed id is found: people have it in their history', () => {
  const problems = after((files) => {
    const rename = (value: unknown) => JSON.parse(JSON.stringify(value).replaceAll('"crawl"', '"creep"'));
    const ids = files.ids;
    Object.assign(files, rename(files), { ids });
  });
  assert.deepEqual(problems, ['ids.json | crawl | exercises | no longer exists: an id is never renamed or removed', 'ids.json | creep | exercises | is new: add it to ids.json']);
});

test('each language is checked, and all problems come at once', () => {
  const problems = after((files) => {
    (files.texts as RawContent['texts']).de = { exercises: { ...files.texts.en.exercises, jump: { ...files.texts.en.exercises.jump, name: '' } }, roadmaps: {} };
    files.exercises[0]!.easierId = 'nothing';
  });
  assert.deepEqual(problems, [
    `${EX} | easierId | no exercise "nothing"`,
    'texts/de/exercises.json | jump | name | is empty',
    'texts/de/roadmaps.json | one |  | has no text',
    'texts/de/roadmaps.json | two |  | has no text',
  ]);
});

test('an exercise that no standard counts needs no name to count with', () => {
  assert.deepEqual(after((files) => delete files.texts.en.exercises['shared-warm-up']!.counted), []);
});

test('each language has its own plural forms', () => {
  const problems = after((files) => {
    (files.texts as RawContent['texts']).fr = structuredClone(files.texts.en);
    for (const texts of Object.values(files.texts.en.exercises)) if (texts.name.startsWith('jump-hold')) delete texts.counted;
  });
  assert.ok(problems.length > 0 && problems.every((line) => /^texts\/fr\/exercises\.json \| .+ \| counted\.many \| is missing$/.test(line)), problems.join('\n'));
});
