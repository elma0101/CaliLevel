import { useTranslation } from 'react-i18next';
import type { WorkoutSession } from '../../core/session';
import type { SessionStore } from '../../core/sessionStore';
import { formatDay } from '../../i18n/format';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { useHistory } from './useHistory';

export function HistoryScreen({ store, active }: { store: SessionStore; active: boolean }) {
  const { t } = useTranslation('history');
  const { loaded, failed, reload, showMore } = useHistory(store, active);
  return (
    <Screen title={t('title')}>
      <div className="flex flex-col gap-3">
        {failed && (
          <div role="alert" className="flex flex-col gap-3">
            <p>{t('failed')}</p>
            <Button onClick={reload}>{t('retry')}</Button>
          </div>
        )}
        {loaded && loaded.unreadable > 0 && <p role="status">{t('unreadable', { count: loaded.unreadable })}</p>}
        {!failed && loaded && loaded.sessions.length + loaded.unreadable === 0 && <p>{t('empty')}</p>}
        {loaded && loaded.sessions.length > 0 && (
          <ul className="flex flex-col gap-3">
            {loaded.sessions.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))}
          </ul>
        )}
        {!failed && loaded?.next && <Button onClick={showMore}>{t('showMore')}</Button>}
      </div>
    </Screen>
  );
}

function SessionRow({ session }: { session: WorkoutSession }) {
  const { t, i18n } = useTranslation(['history', 'paths']);
  return (
    <li className="rounded-card border border-line bg-surface p-4">
      <time dateTime={session.localDate} className="font-semibold">
        {formatDay(session.localDate, i18n.language)}
      </time>
      <p className="flex flex-wrap gap-x-4 text-muted">
        <span>{t(`paths:${session.path}.name`)}</span>
        <span>{t('history:sets', { count: session.sets.length })}</span>
        {session.status !== 'finished' && <span>{t('history:notFinished')}</span>}
      </p>
    </li>
  );
}
