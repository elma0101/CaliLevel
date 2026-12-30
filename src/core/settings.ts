import { isoDateToDayNumber } from './dates';

export interface Settings {
  /** Code of the chosen language. */
  language: string;
  /** The user's local date of the last export, YYYY-MM-DD. */
  lastBackupDate: string | null;
}

export const DEFAULT_SETTINGS: Settings = { language: 'en', lastBackupDate: null };

/** Each missing or wrong value becomes its default. `languages` are the ones of this build. */
export function parseSettings(value: unknown, languages: readonly string[]): Settings {
  const fields = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const { language, lastBackupDate } = fields;
  return {
    language: typeof language === 'string' && languages.includes(language) ? language : DEFAULT_SETTINGS.language,
    lastBackupDate:
      typeof lastBackupDate === 'string' && isoDateToDayNumber(lastBackupDate) !== null ? lastBackupDate : DEFAULT_SETTINGS.lastBackupDate,
  };
}

export interface SettingsStore {
  readonly current: Settings;
  /** Calls back after each change; returns the function that stops it. */
  subscribe(onChange: () => void): () => void;
  update(changes: Partial<Settings>): Promise<void>;
  /** Back to the defaults, with nothing left on the phone. */
  reset(): Promise<void>;
}
