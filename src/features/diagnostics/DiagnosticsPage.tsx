import { useTranslation } from 'react-i18next';
import type { SessionStore } from '../../core/sessionStore';
import { ENGLISH } from '../../i18n/languages';
import { LanguageRow } from '../../ui/LanguageRow';
import { PushPage } from '../../ui/PushPage';
import { ContentPanel } from './ContentPanel';
import { StorageCheck } from './StorageCheck';
import { StoragePanel } from './StoragePanel';
import { TEST_LANGUAGE } from './testLanguage';

export function DiagnosticsPage({ store, onBack }: { store: SessionStore; onBack: () => void }) {
  const { t } = useTranslation(['diagnostics', 'common']);
  return (
    <PushPage title={t('diagnostics:title')} onBack={onBack}>
      <p className="mb-6 text-muted">{t('diagnostics:intro')}</p>
      <LanguageRow
        languages={[
          { ...ENGLISH, name: t('common:language.names.en') },
          { ...TEST_LANGUAGE, name: t('diagnostics:testLanguage') },
        ]}
      />
      <StoragePanel store={store} />
      <StorageCheck />
      <ContentPanel />
    </PushPage>
  );
}
