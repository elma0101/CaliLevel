import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionStore } from '../../core/sessionStore';
import type { SettingsStore } from '../../core/settings';
import { formatDay } from '../../i18n/format';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Button';
import { Row } from '../../ui/Row';
import { useData } from './useData';

export function DataSection({ store, settings }: { store: SessionStore; settings: SettingsStore }) {
  const { t, i18n } = useTranslation('profile');
  const { lastBackupDate } = useSyncExternalStore(settings.subscribe, () => settings.current);
  const data = useData(store, settings);
  const fileInput = useRef<HTMLInputElement>(null);
  // The result can be below the edge of a small screen, and a failure must be seen.
  const statusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (data.message.length > 0) statusRef.current?.scrollIntoView({ block: 'nearest' });
  }, [data.message, data.sheet]);
  const day = (date: string) => <time dateTime={date}>{formatDay(date, i18n.language)}</time>;

  const status = (
    <div ref={statusRef} role="status" className="flex scroll-mb-4 flex-col gap-1">
      {data.busy ? <p>{t('data.working')}</p> : data.message.map((line) => <p key={line}>{line}</p>)}
    </div>
  );

  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t('data.title')}</h2>
      <p className="text-muted">{t('data.local')}</p>
      <Fact label={t('data.lastBackup')}>{lastBackupDate ? day(lastBackupDate) : t('data.never')}</Fact>
      <Row label={t('data.export')} disabled={data.busy} onClick={() => void data.exportData()} />
      <Row label={t('data.import')} disabled={data.busy} onClick={() => fileInput.current?.click()} />
      <Row label={t('data.delete')} disabled={data.busy} onClick={() => data.open('delete')} />
      {/* No `accept`: some phones then hide the file. What is in it is checked instead. */}
      <input
        ref={fileInput}
        type="file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // the same file can be chosen again
          if (file) void data.chooseFile(file);
        }}
      />
      {!data.sheet && status}

      <Sheet open={data.sheet === 'import'} title={t('importing.title')} onClose={() => data.open(null)}>
        {data.summary && (
          <>
            <p>{t('importing.holds', { count: data.summary.count })}</p>
            {data.summary.first && data.summary.last && (
              <div>
                <Fact label={t('importing.first')}>{day(data.summary.first)}</Fact>
                <Fact label={t('importing.last')}>{day(data.summary.last)}</Fact>
              </div>
            )}
          </>
        )}
        <p>{t('importing.merge')}</p>
        <Button look="main" disabled={data.busy} onClick={() => void data.confirmImport()}>
          {t('importing.confirm')}
        </Button>
        <Button onClick={() => data.open(null)}>{t('data.cancel')}</Button>
      </Sheet>

      <Sheet open={data.sheet === 'delete'} title={t('deleting.title')} onClose={() => data.open(null)}>
        <p>{t('deleting.body')}</p>
        <Button look="main" disabled={data.busy} onClick={() => void data.exportData()}>
          {t('deleting.exportFirst')}
        </Button>
        {status}
        <Button look="danger" disabled={data.busy} onClick={() => void data.confirmDelete()}>
          {t('deleting.confirm')}
        </Button>
        <Button onClick={() => data.open(null)}>{t('data.cancel')}</Button>
      </Sheet>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex flex-wrap justify-between gap-x-4">
      <span>{label}</span>
      <span className="text-muted">{children}</span>
    </p>
  );
}

function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  return (
    <BottomSheet open={open} onClose={onClose} labelledBy={titleId}>
      <div className="flex flex-col gap-3">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {children}
      </div>
    </BottomSheet>
  );
}
