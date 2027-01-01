import { useMemo, useRef, type ReactNode } from 'react';
import { content } from '../content';
import { resolveBackAction } from '../core/backNavigation';
import { TABS, type Tab } from '../core/routes';
import type { SessionStore } from '../core/sessionStore';
import type { SettingsStore } from '../core/settings';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { PathsScreen } from '../features/paths/PathsScreen';
import { ProfileScreen } from '../features/profile/ProfileScreen';
import { TodayScreen } from '../features/today/TodayScreen';
import { tapLight } from '../platform/haptics';
import { useNativeShell } from '../platform/useNativeShell';
import { closeTopSheet, hasOpenSheet } from '../ui/sheetStack';
import { TabBar } from '../ui/TabBar';
import { addressesOf, pagesOf } from './pages';
import { PageStack } from './PageStack';
import { closePage, openRoute, useRoute } from './useRoute';

/** Test builds only (see start.tsx). */
export type Diagnostics = typeof import('../features/diagnostics');

interface AppProps {
  store: SessionStore;
  settings: SettingsStore;
  diagnostics: Diagnostics | null;
}

export function App({ store, settings, diagnostics }: AppProps) {
  const pages = useMemo(() => pagesOf(content, diagnostics?.pages ?? null), [diagnostics]);
  const addresses = useMemo(() => addressesOf(pages), [pages]);
  const route = useRoute(addresses);
  const panels = useRef<Partial<Record<Tab, HTMLElement | null>>>({});

  useNativeShell({
    onBack: () => {
      const action = resolveBackAction({ sheetOpen: hasOpenSheet(), route });
      if (action === 'exit') return 'exit';
      if (action === 'close_sheet') closeTopSheet();
      else if (action === 'close_page') closePage(route, addresses);
      else openRoute({ tab: 'today', page: null });
      return 'handled';
    },
  });

  const selectTab = (tab: Tab) => {
    tapLight();
    if (tab === route.tab) panels.current[tab]?.scrollTo({ top: 0, behavior: 'smooth' });
    else openRoute({ tab, page: null });
  };

  const screens: Record<Tab, ReactNode> = {
    today: <TodayScreen />,
    paths: <PathsScreen content={content} onOpenRoadmap={(id) => openRoute({ tab: 'paths', page: id })} />,
    history: <HistoryScreen store={store} active={route.tab === 'history'} />,
    profile: (
      <ProfileScreen store={store} settings={settings} appName={__APP_NAME__} version={__APP_VERSION__}>
        {diagnostics && <diagnostics.Row onOpen={() => openRoute({ tab: 'profile', page: diagnostics.page })} />}
      </ProfileScreen>
    ),
  };

  return (
    <div className="relative h-full overflow-clip">
      <div className="flex h-full flex-col" inert={route.page !== null}>
        {/* Hidden tabs stay in the page (not display: none), so each keeps its scroll position. */}
        <main className="relative min-h-0 grow">
          {TABS.map((tab) => (
            <section
              key={tab}
              ref={(element) => {
                panels.current[tab] = element;
              }}
              data-tab={tab}
              inert={tab !== route.tab}
              className={`absolute inset-0 overflow-x-clip overflow-y-auto overscroll-contain ${tab === route.tab ? '' : 'invisible'}`}
            >
              {screens[tab]}
            </section>
          ))}
        </main>
        <TabBar active={route.tab} onSelect={selectTab} />
      </div>
      <PageStack route={route} pages={pages} addresses={addresses} content={content} store={store} diagnostics={diagnostics} />
    </div>
  );
}
