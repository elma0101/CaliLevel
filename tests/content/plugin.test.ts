/** Real Vite builds with the plugin: a draft is never in a normal build. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { build, type Rolldown } from 'vite';
import { containsText } from '../../scripts/bundle';
import { textsOutside } from '../../scripts/content/bundleTexts';
import { loadContent, sha256 } from '../../scripts/content/load';
import { contentPlugin } from '../../scripts/content/plugin';
import { approvedContent, type Approvals } from '../../src/core/content/approval';
import { ROOT } from '../files';
import { approve, madeUpFiles, ONE, toContent, type MadeUpFiles } from './madeUp';

const NOTHING = { exercises: [], roadmaps: [], texts: {} };

/** Builds `entry` and returns the JavaScript. */
async function bundle(entry: string, options: Parameters<typeof contentPlugin>[0]): Promise<string> {
  const result = await build({
    root: path.dirname(entry),
    configFile: false,
    logLevel: 'silent',
    plugins: [contentPlugin(options)],
    build: { write: false, minify: true, lib: { entry, formats: ['es'], fileName: 'out' } },
  });
  return (result as Rolldown.RolldownOutput[]).flatMap(({ output }) => output.map((file) => (file.type === 'chunk' ? file.code : ''))).join('\n');
}

/** Made-up content in a folder of its own, with an entry that uses all of it. */
async function withFiles<T>(files: MadeUpFiles, extra: string, work: (entry: string, dir: string) => Promise<T>): Promise<T> {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'content-')));
  try {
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
    const names = ['exercises', 'roadmaps/one', 'roadmaps/two', 'texts/en/exercises', 'texts/en/roadmaps'];
    const entry = path.join(dir, 'entry.js');
    writeFileSync(entry, `${names.map((name, n) => `import f${n} from './${name}.json';`).join('\n')}\n${extra}\nexport default [${names.map((_, n) => `f${n}`).join(', ')}];`);
    return await work(entry, dir);
  } finally {
    rmSync(dir, { recursive: true });
  }
}

async function buildWith(approvals: (files: MadeUpFiles) => Approvals, drafts: boolean): Promise<{ found: string[]; missing: string[] }> {
  const files = madeUpFiles();
  files.approvals = approvals(files);
  const code = await withFiles(files, '', (entry, dir) => bundle(entry, { drafts, dir }));
  const texts = [...textsOutside(toContent(files), NOTHING)];
  assert.equal(texts.length, 7);
  const has = (list: string[], some: boolean) => (some ? list.some((text) => containsText(code, text)) : list.every((text) => containsText(code, text)));
  return { found: texts.filter(([, list]) => has(list, true)).map(([key]) => key).sort(), missing: texts.filter(([, list]) => !has(list, false)).map(([key]) => key).sort() };
}

const ALL = ['exercise/crawl-hold/en', 'exercise/crawl/en', 'exercise/jump-hold/en', 'exercise/jump/en', 'exercise/shared-warm-up/en', 'roadmap/one/en', 'roadmap/two/en'];
const OF_ONE = ALL.filter((key) => ONE.test(key));

test('a normal build: nothing approved, partly approved, one roadmap approved, all approved', async () => {
  assert.deepEqual(await buildWith(() => ({}), false), { found: [], missing: ALL });
  assert.deepEqual(await buildWith((files) => approve(toContent(files), /^exercise/), false), { found: [], missing: ALL });
  assert.deepEqual(await buildWith((files) => approve(toContent(files), ONE), false), { found: OF_ONE, missing: ALL.filter((key) => !OF_ONE.includes(key)) });
  assert.deepEqual(await buildWith((files) => approve(toContent(files), /./), false), { found: ALL, missing: [] });
});

test('a test build has everything, and tells which items are drafts', async () => {
  assert.deepEqual(await buildWith((files) => approve(toContent(files), ONE), true), { found: ALL, missing: [] });
  const files = madeUpFiles();
  files.approvals = { ...approve(toContent(files), ONE), 'roadmap/two/en': { fingerprint: '0'.repeat(64), on: '2026-12-30' } };
  const review = "import items from 'virtual:content-review';\nexport const states = items.map((item) => item.key + '=' + item.state).join();";
  const states = (drafts: boolean) =>
    withFiles(files, review, async (entry, dir) => {
      const code = await bundle(entry, { drafts, dir });
      return ((await import(`data:text/javascript,${encodeURIComponent(code)}`)) as { states: string }).states;
    });
  assert.deepEqual((await states(true)).split(',').sort(), [
    'exercise/crawl-hold/en=never', 'exercise/crawl/en=never', 'exercise/jump-hold/en=approved', 'exercise/jump/en=approved',
    'exercise/shared-warm-up/en=approved', 'roadmap/one/en=approved', 'roadmap/two/en=changed',
  ]);
  assert.equal(await states(false), '', 'a normal build knows nothing about drafts');
});

test('a problem in the content stops every build', async () => {
  const files = madeUpFiles();
  files.exercises[0]!.easierId = 'nothing';
  for (const drafts of [false, true]) {
    await assert.rejects(withFiles(files, '', (entry, dir) => bundle(entry, { drafts, dir })), /exercises\.json › jump › easierId: no exercise "nothing"/);
  }
});

test('the real content, through src/content/index.ts: a normal build has no text of a draft', async () => {
  const { content, approvals } = loadContent();
  const entry = path.join(ROOT, 'src/content/index.ts');
  const normal = await bundle(entry, { drafts: false });
  const included = approvedContent(content, approvals, sha256);
  for (const [key, texts] of textsOutside(content, included)) assert.deepEqual(texts.filter((text) => containsText(normal, text)), [], key);
  const complete = await bundle(entry, { drafts: true });
  for (const [key, texts] of textsOutside(content, NOTHING)) assert.deepEqual(texts.filter((text) => !containsText(complete, text)), [], key);
});
