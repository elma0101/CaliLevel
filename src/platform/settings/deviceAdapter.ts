import { isNativeApp } from '../platform';
import { createLocalStorageAdapter, createPreferencesAdapter, type StorageAdapter } from './storageAdapter';

/** Preferences in the app, localStorage on the web. */
export async function createDeviceAdapter(): Promise<StorageAdapter> {
  if (!isNativeApp()) return createLocalStorageAdapter(window.localStorage);
  const { Preferences } = await import('@capacitor/preferences');
  return createPreferencesAdapter(Preferences);
}
