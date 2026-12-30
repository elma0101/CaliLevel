import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { importSessions, makeBackup, MAX_BACKUP_BYTES, parseBackup, summarise, type Backup, type BackupSummary } from '../../core/backup';
import { getLocalDateIso } from '../../core/dates';
import type { SessionStore } from '../../core/sessionStore';
import { DEFAULT_SETTINGS, parseSettings, type SettingsStore } from '../../core/settings';
import { changeLanguage, knownLanguages } from '../../i18n';
import { exportBackupFile } from '../../platform/backupFile';

export type OpenSheet = 'import' | 'delete' | null;

/** Export, import and deletion. Every result or failure ends in `message`. */
export function useData(store: SessionStore, settings: SettingsStore) {
  const { t } = useTranslation('profile');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string[]>([]);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [chosen, setChosen] = useState<{ backup: Backup; summary: BackupSummary } | null>(null);

  const run = async (failure: string, task: () => Promise<string[]>) => {
    setBusy(true);
    setMessage([]);
    try {
      setMessage(await task());
    } catch (error) {
      console.error(error);
      setMessage([failure]);
    }
    setBusy(false);
  };

  const exportData = () =>
    run(t('exported.failed'), async () => {
      const now = new Date();
      const file = await makeBackup(store, settings.current, now);
      const result = await exportBackupFile(file.name, file.text);
      if (result === 'failed') return [t('exported.failed')];
      if (result === 'cancelled') return [];
      await settings.update({ lastBackupDate: getLocalDateIso(now) });
      return file.missing > 0 ? [t('exported.done'), t('exported.missing', { count: file.missing })] : [t('exported.done')];
    });

  /** Checks the file and asks. Nothing is written yet. */
  const chooseFile = (file: File) =>
    run(t('importing.failed'), async () => {
      if (file.size > MAX_BACKUP_BYTES) return [t('problems.too_large')];
      const result = parseBackup(await file.text());
      if (!result.ok) return [t(`problems.${result.problem}`)];
      setChosen({ backup: result.backup, summary: summarise(result.backup) });
      setSheet('import');
      return [];
    });

  const confirmImport = () =>
    run(t('importing.failed'), async () => {
      if (!chosen) return [];
      setSheet(null);
      const { added, updated } = await importSessions(store, chosen.backup);
      // The date of the last backup is not taken: it was made on another phone, or before.
      const { language } = parseSettings(chosen.backup.settings, knownLanguages());
      if (language !== settings.current.language) await changeLanguage(language);
      const lines = [];
      if (added > 0) lines.push(t('importing.added', { count: added }));
      if (updated > 0) lines.push(t('importing.updated', { count: updated }));
      return lines.length > 0 ? lines : [t('importing.nothing')];
    });

  const confirmDelete = () =>
    run(t('deleting.failed'), async () => {
      await store.clear();
      await changeLanguage(DEFAULT_SETTINGS.language);
      await settings.reset();
      setSheet(null);
      return [t('deleting.done')];
    });

  const open = (next: OpenSheet) => {
    setMessage([]);
    setSheet(next);
  };

  return { busy, message, sheet, open, summary: chosen?.summary ?? null, exportData, chooseFile, confirmImport, confirmDelete };
}
