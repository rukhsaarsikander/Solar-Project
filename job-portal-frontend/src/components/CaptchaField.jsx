import { RefreshCw, ShieldCheck } from 'lucide-react';

export default function CaptchaField({
    captchaImg,
    captchaValue,
    onChange,
    onRefresh,
    loading = false,
    errors = {},
}) {
    const fieldErrors = errors.captcha || [];

    return (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700" htmlFor="captcha">
                    <ShieldCheck className="size-4 text-teal-700" />
                    <span>Security verification (CAPTCHA)</span>
                    <span className="text-rose-500">*</span>
                </label>
                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-teal-700/40 hover:text-teal-700 disabled:opacity-50"
                >
                    <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                </button>
            </div>

            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[190px_minmax(0,1fr)]">
                <div className="flex h-[52px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white px-1">
                    {captchaImg ? (
                        <img
                            src={captchaImg}
                            alt="CAPTCHA challenge"
                            className="h-full w-auto max-w-full select-none object-contain"
                        />
                    ) : (
                        <span className="text-xs text-slate-400">Loading challenge...</span>
                    )}
                </div>

                <div>
                    <input
                        id="captcha"
                        name="captcha"
                        type="text"
                        value={captchaValue}
                        onChange={onChange}
                        placeholder="Enter characters shown"
                        autoComplete="off"
                        required
                        aria-invalid={Boolean(fieldErrors.length)}
                        className="block min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-medium tracking-wider text-slate-800 outline-none transition placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10 aria-[invalid=true]:border-rose-400"
                    />
                </div>
            </div>

            {fieldErrors.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs leading-5 text-rose-700">
                    {fieldErrors.map((error, index) => (
                        <li key={index}>{error}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}
