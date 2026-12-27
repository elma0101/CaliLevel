import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS } from '../../core/settings';
import { AppSettings } from './AppSettings';
import { createMemoryAdapter } from './storageAdapter';

const KEY = 'app_settings_v1';

test('settings are kept, and read again', async () => {
  const adapter = createMemoryAdapter();
  const settings = new AppSettings(adapter);
  await settings.load(['en', 'fr']);
  assert.deepEqual(settings.current, DEFAULT_SETTINGS);
  let changes = 0;
  const stop = settings.subscribe(() => changes++);
  await Promise.all([settings.update({ language: 'fr' }), settings.update({ lastBackupDate: '2026-12-27' })]);
  stop();
  assert.equal(changes, 2);
  const again = new AppSettings(adapter);
  await again.load(['en', 'fr']);
  assert.deepEqual(again.current, { language: 'fr', lastBackupDate: '2026-12-27' });
});

test('damaged or unreadable settings become the defaults', async (t) => {
  t.mock.method(console, 'error', () => undefined);
  for (const adapter of [
    createMemoryAdapter({ [KEY]: '{' }),
    { ...createMemoryAdapter(), get: () => Promise.reject(new Error('no access')) },
  ]) {
    const settings = new AppSettings(adapter);
    await settings.load(['en']);
    assert.deepEqual(settings.current, DEFAULT_SETTINGS);
  }
});

test('reset leaves nothing behind', async () => {
  const adapter = createMemoryAdapter();
  const settings = new AppSettings(adapter);
  void settings.update({ lastBackupDate: '2026-12-27' });
  await settings.reset();
  assert.equal(adapter.data.size, 0);
  assert.deepEqual(settings.current, DEFAULT_SETTINGS);
});
