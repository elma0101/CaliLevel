import type { ReactNode } from 'react';

/** The content of a tab: its title, then the rest in one readable column. */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-[calc(var(--safe-top)+20px)] pb-6">
      <h1 className="mb-4 text-title font-bold">{title}</h1>
      {children}
    </div>
  );
}
