import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ENGLISH } from '../../i18n/languages';
import { LanguageRow } from '../../ui/LanguageRow';
import { Screen } from '../../ui/Screen';

interface ProfileScreenProps {
  appName: string;
  version: string;
  /** Rows added by the app shell (diagnostics, in test builds). */
  children?: ReactNode;
}

export function ProfileScreen({ appName, version, children }: ProfileScreenProps) {
  const { t } = useTranslation(['profile', 'common']);
  return (
    <Screen title={t('profile:title')}>
      <div className="flex flex-col gap-3">
        <div className="rounded-card border border-line bg-surface p-4">
          <p className="text-lg font-semibold">{appName}</p>
          <p className="text-muted">{t('profile:version', { version })}</p>
        </div>
        <LanguageRow languages={[{ ...ENGLISH, name: t('common:language.names.en') }]} />
        {children}
      </div>
    </Screen>
  );
}
