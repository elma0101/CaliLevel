import { CalendarDays, History, Route, UserRound, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TABS, type Tab } from '../core/routes';

const ICONS: Record<Tab, LucideIcon> = { today: CalendarDays, paths: Route, history: History, profile: UserRound };

export function TabBar({ active, onSelect }: { active: Tab; onSelect: (tab: Tab) => void }) {
  const { t } = useTranslation('common');
  return (
    <nav aria-label={t('nav.label')} className="shrink-0 border-t border-line bg-surface pb-(--safe-bottom)">
      <div className="mx-auto grid max-w-xl grid-cols-4">
        {TABS.map((tab) => {
          const Icon = ICONS[tab];
          const current = tab === active;
          return (
            <button
              key={tab}
              type="button"
              aria-current={current ? 'page' : undefined}
              onClick={() => onSelect(tab)}
              className={`flex min-h-14 min-w-0 flex-col items-center gap-1 px-1 py-2 text-center text-sm ${
                current ? 'font-bold text-accent' : 'text-muted'
              }`}
            >
              <Icon aria-hidden="true" className="size-6 shrink-0" strokeWidth={current ? 2.5 : 2} />
              <span className="max-w-full">{t(`tabs.${tab}`)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
