import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * A page over the tabs, with a back button. The shell makes the tabs inert while it is open.
 * Focus moves in, and returns to the button that opened the page.
 */
export function PushPage({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  const { t } = useTranslation('common');
  const backRef = useRef<HTMLButtonElement>(null);
  // Read while drawing: once the page is there, the tabs are inert and have lost the focus.
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    backRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener]);
  return (
    <section aria-label={title} className="absolute inset-0 z-10 overflow-y-auto bg-page">
      <div className="mx-auto max-w-xl px-4 pt-[calc(var(--safe-top)+8px)] pb-[calc(var(--safe-bottom)+24px)]">
        <header className="mb-4 flex items-center gap-2">
          <button ref={backRef} type="button" aria-label={t('nav.back')} onClick={onBack} className="-ms-3 grid size-touch shrink-0 place-items-center">
            <ArrowLeft aria-hidden="true" className="size-6 rtl:-scale-x-100" />
          </button>
          <h1 className="min-w-0 text-lg font-bold">{title}</h1>
        </header>
        {children}
      </div>
    </section>
  );
}
