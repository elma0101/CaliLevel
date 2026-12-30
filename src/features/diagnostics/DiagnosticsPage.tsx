import { useTranslation } from 'react-i18next';
import type { SessionStore } from '../../core/sessionStore';
import { ENGLISH } from '../../i18n/languages';
import { LanguageRow } from '../../ui/LanguageRow';
import { PushPage } from '../../ui/PushPage';
import { Row } from '../../ui/Row';
import { StorageCheck } from './StorageCheck';
import { StoragePanel } from './StoragePanel';
import { TEST_LANGUAGE } from './testLanguage';

interface DiagnosticsPageProps {
  id: string;
  covered: boolean;
  onBack: () => void;
  store: SessionStore;
  onOpen: (page: string) => void;
}

export function DiagnosticsPage({ store, onOpen, id, covered, onBack }: DiagnosticsPageProps) {
  const { t } = useTranslation(['diagnostics', 'common']);
  return (
    <PushPage title={t('diagnostics:title')} id={id} covered={covered} onBack={onBack}>
      <p className="mb-6 text-muted">{t('diagnostics:intro')}</p>
      <div className="flex flex-col gap-3">
        <Row label={t('diagnostics:review.open')} onClick={() => onOpen('review')} />
        <LanguageRow
          languages={[
            { ...ENGLISH, name: t('common:language.names.en') },
            { ...TEST_LANGUAGE, name: t('diagnostics:testLanguage') },
          ]}
        />
      </div>
      <StoragePanel store={store} />
      <StorageCheck />
    </PushPage>
  );
}
