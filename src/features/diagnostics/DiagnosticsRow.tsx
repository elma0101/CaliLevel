import { useTranslation } from 'react-i18next';
import { Row } from '../../ui/Row';

export function DiagnosticsRow({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation('diagnostics');
  return <Row label={t('open')} onClick={onOpen} />;
}
