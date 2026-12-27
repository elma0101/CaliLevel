import { useTranslation } from 'react-i18next';
import { Screen } from '../../ui/Screen';

const PATHS = ['skills', 'endurance', 'weighted'] as const;

export function PathsScreen() {
  const { t } = useTranslation('paths');
  return (
    <Screen title={t('title')}>
      <ul className="flex flex-col gap-3">
        {PATHS.map((path) => (
          <li key={path} className="rounded-card border border-line bg-surface p-4">
            <h2 className="text-lg font-semibold">{t(`${path}.name`)}</h2>
            <p className="text-muted">{t(`${path}.line`)}</p>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
