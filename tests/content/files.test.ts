/** The owner's own content. These tests never approve anything. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { describeProblems, loadContent, readContentFiles } from '../../scripts/content/load';
import { content as inApp } from '../../src/content';
import { validateContent } from '../../src/core/content/validate';

test('the content has no problems', () => {
  assert.equal(describeProblems(validateContent(readContentFiles())), '');
});

test('the split changed nothing: src/content/ is equal to the file of the owner', () => {
  const original = JSON.parse(readFileSync(new URL('./muscle-up-content.json', import.meta.url), 'utf8')) as Record<string, unknown>;
  const { exercises, roadmaps, texts } = loadContent().content;
  assert.deepEqual({ note: original.note, exercises, roadmaps, texts }, original);
});

test('src/content/index.ts imports every file', () => {
  assert.deepEqual(inApp, loadContent().content);
});
