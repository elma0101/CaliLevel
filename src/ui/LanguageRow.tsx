import { Check } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../i18n';
import type { Language } from '../i18n/languages';
import { BottomSheet } from './BottomSheet';
import { Row } from './Row';

/** The current language, and a sheet to change it. Nothing when there is no choice to make. */
export function LanguageRow({ languages }: { languages: readonly Language[] }) {
  const { t, i18n } = useTranslation('common');
  const [open, setOpen] = useState(false);
  const titleId = useId();
  if (languages.length < 2) return null;

  const current = languages.find(({ code }) => code === i18n.language);
  const choose = (code: string) => {
    setOpen(false);
    void changeLanguage(code);
  };
  return (
    <>
      <Row label={t('language.label')} value={current?.name} onClick={() => setOpen(true)} />
      <BottomSheet open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <h2 id={titleId} className="mb-2 text-lg font-semibold">
          {t('language.choose')}
        </h2>
        {languages.map(({ code, name }) => (
          <button
            key={code}
            type="button"
            aria-pressed={code === current?.code}
            data-language={code}
            onClick={() => choose(code)}
            className="flex min-h-touch w-full items-center justify-between gap-3 py-3 text-start"
          >
            {name}
            {code === current?.code && <Check aria-hidden="true" className="size-5 shrink-0 text-accent" />}
          </button>
        ))}
      </BottomSheet>
    </>
  );
}
