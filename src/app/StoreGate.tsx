import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NewerDatabaseError, type SessionStore } from '../core/sessionStore';
import { ErrorScreen } from '../ui/ErrorScreen';

type State = 'opening' | 'open' | 'failed' | 'newer';

/** Shows the app once the workouts are open. An empty history must never stand for a failure. */
export function StoreGate({ store, children }: { store: SessionStore; children: ReactNode }) {
  const { t } = useTranslation('common');
  const [state, setState] = useState<State>('opening');

  const open = useCallback(async () => {
    setState('opening');
    try {
      await store.init();
      setState('open');
    } catch (error) {
      console.error(error);
      setState(error instanceof NewerDatabaseError ? 'newer' : 'failed');
    }
  }, [store]);
  useEffect(() => void open(), [open]);

  if (state === 'open') return children;
  if (state === 'opening') return null;
  return (
    <ErrorScreen
      title={state === 'newer' ? t('store.newerTitle') : t('store.failedTitle')}
      body={state === 'newer' ? t('store.newerBody') : t('store.failedBody')}
      onRetry={() => void open()}
    />
  );
}
