import { useTranslation } from 'react-i18next';
import items from 'virtual:content-review';
import { content } from '../../content';
import { contentItems } from '../../core/content/approval';

const names = new Map(contentItems(content).map(({ key, texts }) => [key, (texts as { name: string }).name]));

/** Everything in this test build, with its drafts marked as drafts. */
export function ContentPanel() {
  const { t } = useTranslation('diagnostics');
  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{t('content.title')}</h2>
      <p className="text-muted">{t('content.intro')}</p>
      <p className="font-semibold">{t('content.drafts', { count: items.filter((item) => item.state !== 'approved').length })}</p>
      <ul className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        {items.map(({ key, state }) => (
          <li key={key} data-item={key} data-state={state}>
            <p translate="no">{names.get(key)}</p>
            <p className="text-muted">{t(`content.states.${state}`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
