import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmModal({
    open,
    title,
    description,
    confirmLabel = 'Confirm',
    confirmTone = 'danger',
    loading = false,
    onConfirm,
    onCancel,
}) {
    if (!open) return null;

    const confirmButtonClass =
        confirmTone === 'danger'
            ? 'bg-rose-600 hover:bg-rose-700 focus-visible:outline-rose-600'
            : 'bg-teal-700 hover:bg-teal-800 focus-visible:outline-teal-700';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
        >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                <div className="flex items-start gap-4">
                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
                        <AlertTriangle className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                            <h3 id="confirm-modal-title" className="text-base font-bold text-slate-800">
                                {title}
                            </h3>
                            <button
                                type="button"
                                onClick={onCancel}
                                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                                aria-label="Close dialog"
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                    </div>
                </div>

                <div className="mt-6 flex items-center justify-end gap-3">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={loading}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-70 ${confirmButtonClass}`}
                    >
                        {loading ? 'Processing...' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
