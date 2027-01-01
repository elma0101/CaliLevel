import { useMemo, useSyncExternalStore } from 'react';
import { parentRoute, parseRoute, routeToHash, type PagesByTab, type Route } from '../core/routes';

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

/** Shows this route in place of the open one: back does not return to the open one. */
export function replaceRoute(route: Route): void {
  window.location.replace(routeToHash(route));
}

/** Goes one level up. It leaves no history entry, so the browser's back does not reopen the page. */
export function closePage(route: Route, pages: PagesByTab): void {
  replaceRoute(parentRoute(route, pages));
}
