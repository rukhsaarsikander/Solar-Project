import { RefreshCw, ShieldCheck } from 'lucide-react';
import { AUTH_COPY, translateAuthMessage } from '../content/authTranslations';
import { useLanguage } from '../context/LanguageContext';

export default function CaptchaField({
    captchaImg,
    captchaValue,
    onChange,
    onRefresh,
    loading = false,
    errors = {},
}) {
    const { language } = useLanguage();
    const copy = AUTH_COPY[language].captcha;
    const fieldErrors = errors.captcha || [];

    return (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700" htmlFor="captcha">
                    <ShieldCheck className="size-4 text-[#5046E5]" />
                    <span>{copy.label}</span>
                    <span className="text-rose-500">*</span>
                </label>
                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={loading}
                    aria-label={copy.refresh}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-[#5046E5]/40 hover:text-[#5046E5] disabled:opacity-50"
                >
                    <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>{copy.refresh}</span>
                </button>
            </div>

            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[190px_minmax(0,1fr)]">
                <div className="flex h-[52px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white px-1">
                    {captchaImg ? (
                        <img
                            src={captchaImg}
                            alt={copy.imageAlt}
                            className="h-full w-auto max-w-full select-none object-contain"
                        />
                    ) : (
                        <span className="text-xs text-slate-400">{copy.loading}</span>
                    )}
                </div>

                <div>
                    <input
                        id="captcha"
                        name="captcha"
                        type="text"
                        value={captchaValue}
                        onChange={onChange}
                        placeholder={copy.placeholder}
                        autoComplete="off"
                        required
                        dir="ltr"
                        aria-invalid={Boolean(fieldErrors.length)}
                        className="block min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-medium tracking-wider text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-[#5046E5] focus:ring-4 focus:ring-[#5046E5]/10 aria-[invalid=true]:border-rose-400"
                    />
                </div>
            </div>

            {fieldErrors.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs leading-5 text-rose-700">
                    {fieldErrors.map((error, index) => (
                        <li key={index}>{translateAuthMessage(error, language, 'captcha', true)}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}
