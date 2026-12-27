/**
 * Hash routes of the app.
 * - Tabs: `#/today` (the default, also for unknown routes), `#/paths`, `#/history`, `#/profile`.
 * - Pages open over a tab: `#/<tab>/<page>`. The app passes the pages that exist in this build.
 */
export const TABS = ['today', 'paths', 'history', 'profile'] as const;
export type Tab = (typeof TABS)[number];

export interface Route {
  tab: Tab;
  /** The page open over the tab, or null. */
  page: string | null;
}

export type PagesByTab = Partial<Record<Tab, readonly string[]>>;

const DEFAULT_ROUTE: Route = { tab: 'today', page: null };

function isTab(value: string | undefined): value is Tab {
  return (TABS as readonly (string | undefined)[]).includes(value);
}

export function parseRoute(hash: string, pages: PagesByTab = {}): Route {
  const path = hash.trim().split('?')[0] ?? '';
  const [tab, page, ...rest] = path.toLowerCase().replace(/^#?\/?/, '').replace(/\/+$/, '').split('/');
  if (!isTab(tab) || rest.length > 0) return DEFAULT_ROUTE;
  if (page === undefined) return { tab, page: null };
  return pages[tab]?.includes(page) ? { tab, page } : DEFAULT_ROUTE;
}

export function routeToHash({ tab, page }: Route): string {
  return page === null ? `#/${tab}` : `#/${tab}/${page}`;
}
