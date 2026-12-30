import type { ReactNode } from 'react';

const LOOKS = {
  plain: 'border border-line bg-surface disabled:text-muted',
  main: 'bg-accent text-on-accent disabled:opacity-60',
  danger: 'bg-danger text-on-danger disabled:opacity-60',
};

interface ButtonProps {
  onClick: () => void;
  look?: keyof typeof LOOKS;
  disabled?: boolean;
  children: ReactNode;
}

export function Button({ onClick, look = 'plain', disabled, children }: ButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-touch w-full rounded-card px-4 py-3 font-semibold ${LOOKS[look]}`}
    >
      {children}
    </button>
  );
}
