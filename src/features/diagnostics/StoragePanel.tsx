import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionStore, StoreInfo } from '../../core/sessionStore';
import { Button } from '../../ui/Button';
import { makeTestWorkout, makeTestWorkouts, TEST_SOURCE } from './testWorkouts';

const MANY = 1000;

export function StoragePanel({ store }: { store: SessionStore }) {
  const { t, i18n } = useTranslation('diagnostics');
  const [facts, setFacts] = useState<(StoreInfo & { count: number }) | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  /** Runs a task, then shows its message and the new number of workouts, or the failure. */
  const run = useCallback(
    async (task: () => Promise<string>) => {
      setBusy(true);
      try {
        setMessage(await task());
        setFacts({ ...(await store.info()), count: await store.count() });
      } catch (error) {
        console.error(error);
        setMessage(t('storage.failed', { reason: error instanceof Error ? error.message : String(error) }));
      }
      setBusy(false);
    },
    [store, t],
  );
  useEffect(() => void run(async () => ''), [run]);

  const save = (count: number) =>
    run(async () => {
      if (count === 1) await store.put(makeTestWorkout(Date.now()));
      else await store.putMany(makeTestWorkouts(count, Date.now()));
      return t('storage.saved', { count });
    });
  const remove = () =>
    run(async () => {
      await store.removeBySource(TEST_SOURCE);
      return t('storage.removed');
    });

  const number = new Intl.NumberFormat(i18n.language);
  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t('storage.title')}</h2>
      {facts && (
        <dl className="rounded-card border border-line bg-surface p-4">
          <Fact label={t('storage.type')} value={facts.type} />
          <Fact label={t('storage.version')} value={number.format(facts.version)} />
          <Fact label={t('storage.sessions')} value={number.format(facts.count)} />
        </dl>
      )}
      <Button disabled={busy} onClick={() => void save(1)}>
        {t('storage.saveOne')}
      </Button>
      <Button disabled={busy} onClick={() => void save(MANY)}>
        {t('storage.saveMany', { count: MANY })}
      </Button>
      <Button disabled={busy} onClick={() => void remove()}>
        {t('storage.remove')}
      </Button>
      <p role="status">{busy ? t('storage.working') : message}</p>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4">
      <dt>{label}</dt>
      <dd translate="no" className="text-muted">
        {value}
      </dd>
    </div>
  );
}
