import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ meta, onPageChange }) {
    if (!meta || meta.last_page <= 1) return null;

    const { current_page, last_page, total } = meta;

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500">
            <span>
                Showing page <strong className="text-slate-700">{current_page}</strong> of{' '}
                <strong className="text-slate-700">{last_page}</strong> ({total} total)
            </span>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    disabled={current_page <= 1}
                    onClick={() => onPageChange(current_page - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                    <ChevronLeft className="size-3.5" />
                    <span>Previous</span>
                </button>
                <button
                    type="button"
                    disabled={current_page >= last_page}
                    onClick={() => onPageChange(current_page + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                    <span>Next</span>
                    <ChevronRight className="size-3.5" />
                </button>
            </div>
        </div>
    );
}
