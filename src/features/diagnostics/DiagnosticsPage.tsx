import { useTranslation } from 'react-i18next';
import { ENGLISH } from '../../i18n/languages';
import { LanguageRow } from '../../ui/LanguageRow';
import { PushPage } from '../../ui/PushPage';
import { TEST_LANGUAGE } from './testLanguage';

export function DiagnosticsPage({ onBack }: { onBack: () => void }) {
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
    </PushPage>
  );
}
