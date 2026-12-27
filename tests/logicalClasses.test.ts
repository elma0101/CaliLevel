/** Right-to-left languages need logical classes: `ms-`, `pe-`, `start-`, `text-start`… */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFiles } from './files';

const PHYSICAL_CLASS =
  /(?<![\w-])-?(?:(?:ml|mr|pl|pr|left|right|scroll-m[lr]|scroll-p[lr])-(?:\d|\[|\(|px\b|auto\b|full\b|safe\b)[\w./%-]*|(?:border-[lr]|rounded-(?:[lr]|tl|tr|bl|br))(?![\w])[\w-]*|(?:text|float|clear)-(?:left|right)(?![\w-]))/g;

const PHYSICAL_CSS =
  /(?<![\w-])(?:(?:margin|padding|border|scroll-margin|scroll-padding)-(?:left|right)[\w-]*|left|right|border-(?:top|bottom)-(?:left|right)-radius)\s*:|(?:text-align|float|clear)\s*:\s*(?:left|right)/g;

const classProblems = (text: string) => text.match(PHYSICAL_CLASS) ?? [];
/** The phone's safe areas are physical: a notch does not move with the language. */
const cssProblems = (text: string) =>
  text.split('\n').filter((line) => !/var\(--safe-(left|right)\)/.test(line)).join('\n').match(PHYSICAL_CSS) ?? [];

test('src/ has no left or right classes or styles', () => {
  for (const { path, text } of readFiles('src', /\.tsx?$/)) assert.deepEqual(classProblems(text), [], path);
  for (const { path, text } of readFiles('src', /\.css$/)) assert.deepEqual(cssProblems(text), [], path);
});

test('the check finds them, with variants and negative values too', () => {
  const bad = ['ml-2', '-mr-4', 'pl-[3px]', 'md:pr-1.5', 'left-0', 'right-1/2', 'text-left', 'hover:text-right', 'border-l', 'border-r-2', 'rounded-tl-lg', 'float-left', 'pl-(--x)'];
  for (const name of bad) assert.equal(classProblems(`className="flex ${name} grow"`).length, 1, name);
  const good = ['ms-2', 'pe-4', 'start-0', 'text-start', 'border-line', 'rounded-card', 'border-s', 'place-items-center', '-scale-x-100'];
  for (const name of good) assert.deepEqual(classProblems(`className="flex ${name} grow"`), [], name);
  assert.equal(cssProblems('a { margin-left: 2px; }').length, 1);
  assert.equal(cssProblems('a { text-align: right; }').length, 1);
  assert.deepEqual(cssProblems('a { padding-left: var(--safe-left); }'), []);
});
