import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { content } from '../../content';
import type { ContentItem } from '../../core/content/approval';
import { isLeft, makeReviewFile } from '../../core/content/review';
import { textsIn } from '../../core/content/types';
import { getLocalDateIso } from '../../core/dates';
import { exportBackupFile } from '../../platform/backupFile';
import { Button } from '../../ui/Button';
import { PushPage } from '../../ui/PushPage';
import { Row } from '../../ui/Row';
import { useReview } from './review';

interface ReviewPageProps {
  id: string;
  covered: boolean;
  onBack: () => void;
  /** The address of an item: its kind and its id. */
  onOpen: (page: string) => void;
}

/** Every exercise and roadmap with its state, and the file with the answers. */
export function ReviewPage({ onOpen, id: address, covered, onBack }: ReviewPageProps) {
  const { t, i18n } = useTranslation(['diagnostics', 'common']);
  const { items, state, retry } = useReview();
  const unread = state === 'unread';
  const [message, setMessage] = useState('');
  const answers = items.flatMap((item) => (item.answer ? [item.answer] : []));

  const share = async () => {
    setMessage('');
    const { name, text } = makeReviewFile({ on: getLocalDateIso(), answers });
    const result = await exportBackupFile(name, text);
    if (result !== 'cancelled') setMessage(t(result === 'done' ? 'review.shared' : 'review.notShared'));
  };

  return (
    <PushPage title={t('review.title')} id={address} covered={covered} onBack={onBack}>
      <div className="flex flex-col gap-3">
        <p>{t('review.intro')}</p>
        <p role="status" className="font-semibold empty:hidden">
          {unread ? t('review.unread') : state === 'copied' ? t('review.copied') : ''}
        </p>
        {unread ? (
          <Button onClick={() => void retry()}>{t('common:error.retry')}</Button>
        ) : (
          <p className="font-semibold">{t('review.left', { count: items.filter((item) => isLeft(item.review)).length })}</p>
        )}
        <Button look="main" disabled={unread || answers.length === 0} onClick={() => void share()}>
          {t('review.share')}
        </Button>
        <p role="status">{message}</p>
        <ul className="flex flex-col gap-2">
          {items.map(({ key, review }) => {
            const [kind, id] = key.split('/') as [ContentItem['kind'], string, string];
            const { name } = textsIn(content, i18n.language, (all) => (kind === 'roadmap' ? all.roadmaps[id] : all.exercises[id]));
            return (
              <li key={key} data-item={key} data-review={unread ? 'unread' : review}>
                <Row
                  label={kind === 'roadmap' ? t('review.roadmap', { name }) : name}
                  value={unread ? undefined : t(`review.states.${review}`)}
                  onClick={() => onOpen(`${kind}/${id}`)}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </PushPage>
  );
}
