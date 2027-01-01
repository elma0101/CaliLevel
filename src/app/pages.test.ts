import assert from 'node:assert/strict';
import test from 'node:test';
import { madeUpFiles, toContent } from '../../tests/content/madeUp';
import { addressesOf, pagesOf } from './pages';

const content = toContent(madeUpFiles());

test('each roadmap has a page, and over it only its own exercises', () => {
  const { paths, profile } = addressesOf(pagesOf(content, null));
  assert.deepEqual(paths, [
    'one', 'one/shared-warm-up', 'one/jump', 'one/jump-hold',
    'two', 'two/shared-warm-up', 'two/crawl', 'two/crawl-hold',
  ]);
  assert.deepEqual(profile, [], 'no review in a normal build');
});

test('a build without content has no pages', () => {
  assert.deepEqual(addressesOf(pagesOf({ exercises: [], roadmaps: [], texts: {} }, null)), { today: [], paths: [], history: [], profile: [] });
});

test('a test build has the review, with a page for every item', () => {
  const Page = () => null;
  const profile = addressesOf(pagesOf(content, { own: { tools: Page, 'tools/review': Page }, items: 'tools/review' })).profile!;
  for (const page of ['tools', 'tools/review', 'tools/review/roadmap/one', 'tools/review/roadmap/one/jump', 'tools/review/exercise/crawl']) {
    assert.ok(profile.includes(page), page);
  }
});
