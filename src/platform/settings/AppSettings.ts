import { DEFAULT_SETTINGS, parseSettings, type Settings, type SettingsStore } from '../../core/settings';
import { isNativeApp } from '../platform';
import { SerialQueue } from '../storage/serialQueue';
import { createLocalStorageAdapter, createPreferencesAdapter, type StorageAdapter } from './storageAdapter';

const KEY = 'app_settings_v1';

export class AppSettings implements SettingsStore {
  current: Settings = DEFAULT_SETTINGS;
  private readonly listeners = new Set<() => void>();
  private readonly queue = new SerialQueue();

  constructor(private readonly adapter: StorageAdapter) {}

  /** Never fails: settings that cannot be read must not keep the user from the workouts. */
  async load(languages: readonly string[]): Promise<void> {
    try {
      this.current = parseSettings(JSON.parse((await this.adapter.get(KEY)) ?? 'null'), languages);
    } catch (error) {
      console.error(error);
      this.current = DEFAULT_SETTINGS;
    }
  }

  subscribe = (onChange: () => void): (() => void) => {
    this.listeners.add(onChange);
    return () => this.listeners.delete(onChange);
  };

  update(changes: Partial<Settings>): Promise<void> {
    this.change({ ...this.current, ...changes });
    const text = JSON.stringify(this.current);
    return this.queue.run(() => this.adapter.set(KEY, text));
  }

  reset(): Promise<void> {
    this.change(DEFAULT_SETTINGS);
    return this.queue.run(() => this.adapter.remove(KEY));
  }

  private change(settings: Settings): void {
    this.current = settings;
    for (const listener of this.listeners) listener();
  }
}

/** Preferences in the app, localStorage on the web. */
export async function createAppSettings(): Promise<AppSettings> {
  if (!isNativeApp()) return new AppSettings(createLocalStorageAdapter(window.localStorage));
  const { Preferences } = await import('@capacitor/preferences');
  return new AppSettings(createPreferencesAdapter(Preferences));
}
