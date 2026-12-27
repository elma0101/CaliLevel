import { ChevronRight } from 'lucide-react';

/** A full-width button of a list, with an optional current value. */
interface RowProps {
  label: string;
  value?: string;
  disabled?: boolean;
  onClick: () => void;
}

export function Row({ label, value, disabled, onClick }: RowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => {
        // A tap does not focus a button on iOS. The page or sheet that opens gives the focus back here.
        event.currentTarget.focus({ preventScroll: true });
        onClick();
      }}
      className="flex min-h-touch w-full items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 text-start disabled:text-muted"
    >
      <span className="flex min-w-0 grow flex-wrap justify-between gap-x-4">
        <span className="font-semibold">{label}</span>
        {value !== undefined && <span className="text-muted">{value}</span>}
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted rtl:-scale-x-100" />
    </button>
  );
}
