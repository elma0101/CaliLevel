import type { ReactNode } from 'react';

export function Button({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-touch w-full rounded-card border border-line bg-surface px-4 py-3 font-semibold disabled:text-muted"
    >
      {children}
    </button>
  );
}
