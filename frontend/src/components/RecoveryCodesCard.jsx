import { AlertTriangle, Check, Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { TWO_FACTOR_COPY } from '../content/twoFactorTranslations';
import { useLanguage } from '../context/LanguageContext';

export default function RecoveryCodesCard({ codes = [], onDone, doneLabel }) {
    const { language } = useLanguage();
    const t = TWO_FACTOR_COPY[language].recovery;
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(codes.join('\n'));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard API may be unavailable in restricted contexts
        }
    };

    const handleDownload = () => {
        const content = [
            'Punjab Solar Scheme Portal - Two-Factor Recovery Codes',
            'Each code can be used only once.',
            '',
            ...codes,
        ].join('\n');

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'punjab-solar-2fa-recovery-codes.txt';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-start gap-3">
                <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <AlertTriangle className="size-5" />
                </div>
                <div>
                    <h4 className="text-base font-bold text-slate-800">{t.title}</h4>
                    <p className="mt-1 text-xs leading-5 text-amber-900/90">{t.warning}</p>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" dir="ltr">
                {codes.map((code) => (
                    <div
                        key={code}
                        className="rounded-xl border border-amber-200/80 bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-wider text-slate-800 shadow-2xs"
                    >
                        {code}
                    </div>
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                    {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                    <span>{copied ? t.copied : t.copyAll}</span>
                </button>

                <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                    <Download className="size-4" />
                    <span>{t.download}</span>
                </button>

                {onDone && (
                    <button
                        type="button"
                        onClick={onDone}
                        className="ms-auto inline-flex items-center justify-center rounded-xl bg-[#5046E5] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#4338CA]"
                    >
                        {doneLabel || t.done}
                    </button>
                )}
            </div>
        </div>
    );
}
