import assert from 'node:assert/strict';
import test from 'node:test';
import { pageStack, parentRoute, parseRoute, routeToHash, siblingRoute, TABS, type Route } from './routes';

test('each tab has its own route', () => {
  for (const tab of TABS) assert.deepEqual(parseRoute(`#/${tab}`), { tab, page: null });
});

test('an empty or unknown route opens Today', () => {
  for (const hash of ['', '#', '#/', '#/nope', '#/today/nope', '#/profile/a/b', '#/constructor', '#/__proto__']) {
    assert.deepEqual(parseRoute(hash), { tab: 'today', page: null }, hash);
  }
});

test('case, a final slash and a query do not matter', () => {
  assert.deepEqual(parseRoute('#/Paths/'), { tab: 'paths', page: null });
  assert.deepEqual(parseRoute('#/history?x=1'), { tab: 'history', page: null });
});

test('a page opens only when this build has it, and only over its own tab', () => {
  const pages = { profile: ['example'] };
  assert.deepEqual(parseRoute('#/profile/example', pages), { tab: 'profile', page: 'example' });
  assert.deepEqual(parseRoute('#/paths/example', pages), { tab: 'today', page: null });
  assert.deepEqual(parseRoute('#/profile/example'), { tab: 'today', page: null });
});

test('routeToHash is the inverse of parseRoute', () => {
  const pages = { profile: ['example'] };
  for (const route of [{ tab: 'history', page: null }, { tab: 'profile', page: 'example' }] as const) {
    assert.deepEqual(parseRoute(routeToHash(route), pages), route);
  }
});

const PAGES = { paths: ['up', 'up/pull', 'up/dip', 'down', 'down/pull'], profile: ['tools', 'tools/list', 'tools/list/item/pull'] };
const at = (tab: Route['tab'], page: string | null): Route => ({ tab, page });

test('a page over a page has its own address', () => {
  assert.deepEqual(parseRoute('#/paths/up/pull', PAGES), at('paths', 'up/pull'));
  assert.deepEqual(parseRoute('#/Paths/Up/Pull/', PAGES), at('paths', 'up/pull'));
  assert.equal(routeToHash(at('paths', 'up/pull')), '#/paths/up/pull');
});

test('an unknown exercise, one of another roadmap, or one part too many opens Today', () => {
  for (const hash of ['#/paths/up/nope', '#/paths/down/dip', '#/paths/up/pull/more', '#/paths/pull', '#/paths/up//pull', '#/history/up/pull', '#/profile/tools/list/item']) {
    assert.deepEqual(parseRoute(hash, PAGES), at('today', null), hash);
  }
});

test('back goes one level up: exercise, roadmap, Paths', () => {
  assert.deepEqual(parentRoute(at('paths', 'up/pull'), PAGES), at('paths', 'up'));
  assert.deepEqual(parentRoute(at('paths', 'up'), PAGES), at('paths', null));
  assert.deepEqual(parentRoute(at('profile', 'tools/list/item/pull'), PAGES), at('profile', 'tools/list'), 'a part that is not a page is skipped');
});

test('the pages under a page, the lowest first', () => {
  assert.deepEqual(pageStack(at('profile', 'tools/list/item/pull'), PAGES), ['tools', 'tools/list', 'tools/list/item/pull']);
  assert.deepEqual(pageStack(at('paths', null), PAGES), []);
});

test('a link leads to the exercise in the same roadmap, or nowhere', () => {
  assert.deepEqual(siblingRoute(at('paths', 'up/pull'), 'dip', PAGES), at('paths', 'up/dip'));
  assert.equal(siblingRoute(at('paths', 'down/pull'), 'dip', PAGES), null);
});
