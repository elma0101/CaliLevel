import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS, parseSettings } from './settings';

test('good values are kept', () => {
  const settings = { language: 'fr', lastBackupDate: '2026-12-27' };
  assert.deepEqual(parseSettings(settings, ['en', 'fr']), settings);
});

test('missing or wrong values become the defaults, one by one', () => {
  for (const value of [null, undefined, 5, 'x', [], {}, { language: 3, lastBackupDate: 4 }, { language: 'xx', lastBackupDate: '2026-02-30' }]) {
    assert.deepEqual(parseSettings(value, ['en']), DEFAULT_SETTINGS);
  }
  assert.deepEqual(parseSettings({ language: 'xx', lastBackupDate: '2026-12-27' }, ['en']), { language: 'en', lastBackupDate: '2026-12-27' });
});
