import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Decision } from '../../core/content/review';
import { BottomBar } from '../../ui/BottomBar';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button } from '../../ui/Button';
import { useReview } from './review';

/** At the bottom of a draft: approve it, or say what must change. */
export function ReviewBar({ itemKey }: { itemKey: string }) {
  const { t } = useTranslation(['diagnostics', 'common']);
  const { items, state, save, retry } = useReview();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const titleId = useId();
  const noteId = useId();
  const item = items.find(({ key }) => key === itemKey)!;
  const unread = state === 'unread';

  const answer = async (decision: Decision) => {
    setAsking(false);
    setFailed(false);
    try {
      await save({ item: item.key, fingerprint: item.fingerprint, decision, note: decision === 'change' ? note.trim() : null });
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  };
  const ask = () => {
    setNote(item.answer?.note ?? '');
    setAsking(true);
  };

  return (
    <BottomBar>
      <p role="status" data-review={unread ? 'unread' : item.review}>
        {unread ? t('review.unread') : failed ? t('review.failed') : t('review.draft', { state: t(`review.states.${item.review}`) })}
      </p>
      {unread && <Button onClick={() => void retry()}>{t('common:error.retry')}</Button>}
      <div className="flex flex-wrap gap-2 *:w-auto *:grow">
        <Button look="main" disabled={unread} onClick={() => void answer('approve')}>
          {t('review.approve')}
        </Button>
        <Button disabled={unread} onClick={ask}>
          {t('review.change')}
        </Button>
      </div>
      <BottomSheet open={asking} onClose={() => setAsking(false)} labelledBy={titleId}>
        <div className="flex flex-col gap-3">
          <h2 id={titleId} className="text-lg font-semibold">
            {t('review.change')}
          </h2>
          <label htmlFor={noteId}>{t('review.note')}</label>
          <textarea
            id={noteId}
            data-sheet-focus
            data-sheet-still
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="w-full rounded-card border border-line bg-page p-3"
          />
          <Button look="main" disabled={note.trim() === ''} onClick={() => void answer('change')}>
            {t('review.save')}
          </Button>
          <Button onClick={() => setAsking(false)}>{t('review.cancel')}</Button>
        </div>
      </BottomSheet>
    </BottomBar>
  );
}
