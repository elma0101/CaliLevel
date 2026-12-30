/** The owner's own content. These tests never approve anything. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { describeProblems, loadContent, readContentFiles } from '../../scripts/content/load';
import { content as inApp } from '../../src/content';
import { validateContent } from '../../src/core/content/validate';

test('the content has no problems', () => {
  assert.equal(describeProblems(validateContent(readContentFiles())), '');
});

test('src/content/index.ts imports every file', () => {
  assert.deepEqual(inApp, loadContent().content);
});
