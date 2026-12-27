import { useTranslation } from 'react-i18next';
import { Screen } from '../../ui/Screen';

export function TodayScreen() {
  const { t } = useTranslation('today');
  return (
    <Screen title={t('title')}>
      <p>{t('empty')}</p>
    </Screen>
  );
}
