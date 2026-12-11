import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AUTH_COPY, translateAuthMessage } from '../content/authTranslations';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

const STYLES = {
    success: {
        wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-900',
        icon: CheckCircle2,
        iconClass: 'text-emerald-600',
    },
    error: {
        wrapper: 'border-rose-200 bg-rose-50 text-rose-900',
        icon: AlertCircle,
        iconClass: 'text-rose-600',
    },
    info: {
        wrapper: 'border-indigo-200 bg-indigo-50 text-indigo-900',
        icon: Info,
        iconClass: 'text-indigo-700',
    },
};

export default function ToastContainer() {
    const { toasts, dismiss } = useToast();
    const { language } = useLanguage();
    const copy = AUTH_COPY[language].common;

    if (toasts.length === 0) return null;

    return (
        <div
            className="pointer-events-none fixed right-4 top-4 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:top-6"
            aria-live="polite"
        >
            {toasts.map((item) => {
                const style = STYLES[item.type] || STYLES.info;
                const Icon = style.icon;
                const message = typeof item.message === 'object'
                    ? (item.message[language] || item.message.en)
                    : translateAuthMessage(item.message, language);

                return (
                    <div
                        key={item.id}
                        dir={language === 'ur' ? 'rtl' : 'ltr'}
                        className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg shadow-slate-900/10 transition ${style.wrapper}`}
                        role="status"
                    >
                        <Icon className={`mt-0.5 size-4 shrink-0 ${style.iconClass}`} />
                        <p className="m-0 flex-1 text-sm font-medium leading-5">
                            {message}
                        </p>
                        <button
                            type="button"
                            onClick={() => dismiss(item.id)}
                            className="rounded-lg p-0.5 opacity-60 transition hover:bg-black/5 hover:opacity-100"
                            aria-label={copy.dismiss}
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                );
            })}
        </div>
    );
}
