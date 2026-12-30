import type { ReactNode } from 'react';

/** The `footer` of a PushPage. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 shrink-0 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-xl flex-col gap-2 px-4 pt-3 pb-[calc(var(--safe-bottom)+12px)]">{children}</div>
    </div>
  );
}
