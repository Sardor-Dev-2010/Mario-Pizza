/**Shared list pagination: one implementation for every table page.*/

import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({
  page,
  hasNext,
  hasPrevious,
  onChange,
  totalPages,
  label = "Ro‘yxat sahifalari",
}: {
  page: number;
  hasNext: boolean;
  hasPrevious?: boolean;
  onChange: (page: number) => void;
  totalPages?: number;
  label?: string;
}) {
  const previous = hasPrevious ?? page > 1;
  if (!hasNext && !previous) return null;
  const buttonClass =
    "inline-flex min-h-11 items-center gap-1 rounded-btn px-3 text-label font-semibold text-brand-600 transition-colors duration-brand hover:bg-mist disabled:cursor-not-allowed disabled:text-ink-400 disabled:hover:bg-transparent";
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-2">
      <button
        type="button"
        className={buttonClass}
        disabled={!previous}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={16} aria-hidden="true" /> Oldingi
      </button>
      <span aria-current="page" className="text-label tabular-nums text-ink-600">
        {totalPages ? `${page} / ${totalPages}` : `Sahifa ${page}`}
      </span>
      <button
        type="button"
        className={buttonClass}
        disabled={!hasNext}
        onClick={() => onChange(page + 1)}
      >
        Keyingi <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
