import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createCheckTarget } from '../../platform/storage/checkTarget';
import { Button } from '../../ui/Button';
import { checkStorage, MANY, type CheckResult } from './checkStorage';

/** Two at the same time would empty each other's database, also after leaving the page. */
let running: Promise<CheckResult[]> | null = null;

function runCheck(): Promise<CheckResult[]> {
  running ??= createCheckTarget()
    .then(checkStorage)
    .finally(() => {
      running = null;
    });
  return running;
}

export function StorageCheck() {
  const { t } = useTranslation('diagnostics');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<CheckResult[]>([]);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setResults([]);
    setError('');
    try {
      setResults(await runCheck());
    } catch (reason) {
      console.error(reason);
      setError(t('check.failed', { reason: reason instanceof Error ? reason.message : String(reason) }));
    }
    setBusy(false);
  };

  const failed = results.filter((result) => result.reason !== null).length;
  const summary = results.length === 0 ? error : failed > 0 ? t('check.someFailed', { count: failed }) : t('check.allPassed');
  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t('check.title')}</h2>
      <p className="text-muted">{t('check.intro')}</p>
      <Button disabled={busy} onClick={() => void start()}>
        {t('check.run')}
      </Button>
      <p role="status" className="font-semibold">
        {busy ? t('storage.working') : summary}
      </p>
      {results.length > 0 && (
        <ul className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
          {results.map(({ check, reason, ms }) => (
            <li key={check} data-check={check} data-passed={reason === null}>
              <p>{t(`check.names.${check}`, { count: MANY })}</p>
              <p className="font-semibold wrap-anywhere">
                {reason !== null ? t('check.failed', { reason }) : ms === null ? t('check.passed') : t('check.passedIn', { ms })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
