import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRoute, routeToHash, TABS } from './routes';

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
