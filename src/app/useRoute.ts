import { useMemo, useSyncExternalStore } from 'react';
import { parseRoute, routeToHash, type PagesByTab, type Route } from '../core/routes';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(pages: PagesByTab): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return useMemo(() => parseRoute(hash, pages), [hash, pages]);
}

export function openRoute(route: Route): void {
  window.location.hash = routeToHash(route);
}

/** Closes the open page. It leaves no history entry, so the browser's back does not reopen it. */
export function closePage(route: Route): void {
  window.location.replace(routeToHash({ tab: route.tab, page: null }));
}
