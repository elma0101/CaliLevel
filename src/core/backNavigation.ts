/** Android back button: close the open sheet → close the open page → go to Today → exit. */
import type { Route } from './routes';

export type BackAction = 'close_sheet' | 'close_page' | 'go_today' | 'exit';

export function resolveBackAction({ sheetOpen, route }: { sheetOpen: boolean; route: Route }): BackAction {
  if (sheetOpen) return 'close_sheet';
  if (route.page !== null) return 'close_page';
  if (route.tab !== 'today') return 'go_today';
  return 'exit';
}
