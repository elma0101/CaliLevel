import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface PushPageProps {
  /** Another id in the same place shows another page: from its top, with the same way back. */
  id: string;
  title: string;
  onBack: () => void;
  /** Another page is open over this one. It stays there, with its scroll position. */
  covered?: boolean;
  /** Stays at the bottom of the screen (see BottomBar). */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * A page over the tabs, with a back button. The shell makes what is under it inert.
 * Focus moves in, and returns to the button that opened the page.
 */
export function PushPage({ id, title, onBack, covered = false, footer, children }: PushPageProps) {
  const { t } = useTranslation('common');
  const pageRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  // Read while drawing: once the page is there, the tabs are inert and have lost the focus.
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    },
    [opener],
  );
  useEffect(() => {
    pageRef.current?.scrollTo(0, 0);
    backRef.current?.focus({ preventScroll: true });
  }, [id]);
  useEffect(() => {
    // The page over it was opened by its address, so there was no button to give the focus back to.
    if (!covered && document.activeElement === document.body) backRef.current?.focus({ preventScroll: true });
  }, [covered]);
  return (
    <section
      ref={pageRef}
      aria-label={title}
      inert={covered}
      className={`absolute inset-0 z-10 flex flex-col overflow-x-clip overflow-y-auto bg-page ${covered ? 'invisible' : ''}`}
    >
      <div className={`mx-auto w-full max-w-xl shrink-0 grow px-4 pt-[calc(var(--safe-top)+8px)] ${footer ? 'pb-6' : 'pb-[calc(var(--safe-bottom)+24px)]'}`}>
        <header className="mb-4 flex items-center gap-2">
          <button ref={backRef} type="button" aria-label={t('nav.back')} onClick={onBack} className="-ms-3 grid size-touch shrink-0 place-items-center">
            <ArrowLeft aria-hidden="true" className="size-6 rtl:-scale-x-100" />
          </button>
          <h1 className="min-w-0 text-lg font-bold">{title}</h1>
        </header>
        {children}
      </div>
      {footer}
    </section>
  );
}
