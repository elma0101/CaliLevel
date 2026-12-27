import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBackAction } from './backNavigation';
import { TABS } from './routes';

test('an open sheet closes first, wherever the user is', () => {
  for (const tab of TABS) {
    assert.equal(resolveBackAction({ sheetOpen: true, route: { tab, page: null } }), 'close_sheet');
    assert.equal(resolveBackAction({ sheetOpen: true, route: { tab, page: 'example' } }), 'close_sheet');
  }
});

test('then the open page closes', () => {
  for (const tab of TABS) assert.equal(resolveBackAction({ sheetOpen: false, route: { tab, page: 'example' } }), 'close_page');
});

test('then the other tabs go to Today', () => {
  for (const tab of ['paths', 'history', 'profile'] as const) {
    assert.equal(resolveBackAction({ sheetOpen: false, route: { tab, page: null } }), 'go_today');
  }
});

test('Today exits the app', () => {
  assert.equal(resolveBackAction({ sheetOpen: false, route: { tab: 'today', page: null } }), 'exit');
});
