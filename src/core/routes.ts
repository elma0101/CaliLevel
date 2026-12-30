/**
 * Hash routes of the app.
 * - Tabs: `#/today` (the default, also for unknown routes), `#/paths`, `#/history`, `#/profile`.
 * - Pages open over a tab, and over each other: `#/<tab>/<page>`, where the page can have more
 *   than one part: `#/paths/muscle-up/strict-pull-up` is over `#/paths/muscle-up`. The app passes
 *   the pages that exist in this build.
 */
export const TABS = ['today', 'paths', 'history', 'profile'] as const;
export type Tab = (typeof TABS)[number];

export interface Route {
  tab: Tab;
  /** The page open over the tab, with all its parts, or null. */
  page: string | null;
}

export type PagesByTab = Partial<Record<Tab, readonly string[]>>;

const DEFAULT_ROUTE: Route = { tab: 'today', page: null };

function isTab(value: string | undefined): value is Tab {
  return (TABS as readonly (string | undefined)[]).includes(value);
}

export function parseRoute(hash: string, pages: PagesByTab = {}): Route {
  const path = hash.trim().split('?')[0] ?? '';
  const [tab, ...parts] = path.toLowerCase().replace(/^#?\/?/, '').replace(/\/+$/, '').split('/');
  if (!isTab(tab)) return DEFAULT_ROUTE;
  if (parts.length === 0) return { tab, page: null };
  const page = parts.join('/');
  return pages[tab]?.includes(page) ? { tab, page } : DEFAULT_ROUTE;
}

export function routeToHash({ tab, page }: Route): string {
  return page === null ? `#/${tab}` : `#/${tab}/${page}`;
}

/**
 * The page and the pages under it, the lowest first. A part of an address that is not a page
 * itself is skipped: with the pages `a` and `a/b/c`, `a/b/c` is directly over `a`.
 */
export function pageStack({ tab, page }: Route, pages: PagesByTab): string[] {
  const parts = page?.split('/') ?? [];
  return parts.map((_, n) => parts.slice(0, n + 1).join('/')).filter((path) => pages[tab]?.includes(path));
}

/** One level up: the page under this one, or the tab. */
export function parentRoute(route: Route, pages: PagesByTab): Route {
  return { tab: route.tab, page: pageStack(route, pages).at(-2) ?? null };
}

/** The page next to this one, with another last part; null when there is no such page. */
export function siblingRoute({ tab, page }: Route, last: string, pages: PagesByTab): Route | null {
  const sibling = [...(page?.split('/').slice(0, -1) ?? []), last].join('/');
  return pages[tab]?.includes(sibling) ? { tab, page: sibling } : null;
}
