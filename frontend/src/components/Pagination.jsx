import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

export default function Pagination({
  page,
  totalPages,
  total,
  limit,
  loading = false,
  onPageChange,
  itemLabel = 'results',
}) {
  if (!total || total <= 0) return null;

  const safeTotalPages = Math.max(1, totalPages || 1);
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const canPrev = page > 1 && !loading;
  const canNext = page < safeTotalPages && !loading;

  return (
    <div
      className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row"
      aria-label="Pagination"
      aria-busy={loading}
    >
      <p className="text-sm text-slate-600">
        Showing <span className="font-medium text-slate-900">{start}</span>–
        <span className="font-medium text-slate-900">{end}</span> of{' '}
        <span className="font-medium text-slate-900">{total}</span> {itemLabel}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={!canPrev}
          className="btn-secondary px-3 py-1.5"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>

        <span className="inline-flex min-w-[6.5rem] items-center justify-center gap-1.5 px-2 text-sm font-medium text-slate-700">
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" />}
          Page {page} of {safeTotalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={!canNext}
          className="btn-secondary px-3 py-1.5"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
