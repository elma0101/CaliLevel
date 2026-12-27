import { useTranslation } from 'react-i18next';

export function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation('common');
  return (
    <main role="alert" className="mx-auto flex min-h-full max-w-xl flex-col items-start justify-center gap-4 px-4 py-[calc(var(--safe-top)+20px)]">
      <h1 className="text-title font-bold">{t('error.title')}</h1>
      <p>{t('error.body')}</p>
      <button type="button" onClick={onRetry} className="min-h-touch rounded-card bg-accent px-6 py-3 font-semibold text-on-accent">
        {t('error.retry')}
      </button>
    </main>
  );
}
