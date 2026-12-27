import { useTranslation } from 'react-i18next';
import { Screen } from '../../ui/Screen';

export function HistoryScreen() {
  const { t } = useTranslation('history');
  return (
    <Screen title={t('title')}>
      <p>{t('empty')}</p>
    </Screen>
  );
}
