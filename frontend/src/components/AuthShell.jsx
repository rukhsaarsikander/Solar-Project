import { ShieldCheck, Sun } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import solarRooftop from '../assets/solar/solar-rooftop-wide.png';
import { fallbackSettings, localizedSettingValue } from '../content/solarCmsFallback';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';

export default function AuthShell({
    eyebrow,
    heading,
    description,
    highlights = [],
    topAction,
    children,
}) {
    const { language } = useLanguage();
    const siteName = localizedSettingValue(fallbackSettings, 'site_name', language);
    const governmentLabel = localizedSettingValue(fallbackSettings, 'government_label', language);
    const footerDescription = localizedSettingValue(fallbackSettings, 'footer_description', language);

    useEffect(() => {
        document.title = `${heading} | ${siteName}`;
    }, [heading, siteName]);

    return (
        <div dir={language === 'ur' ? 'rtl' : 'ltr'} className="min-h-screen bg-[#F7F8FC] text-[#222934]">
            <header className="border-b border-slate-100 bg-white">
                <div className="mx-auto flex min-h-[76px] max-w-[1220px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
                    <Link to="/" className="flex min-w-0 items-center gap-3 no-underline">
                        <img
                            src={fallbackSettings.logo_url}
                            alt={governmentLabel}
                            className="h-10 w-auto shrink-0 object-contain sm:h-11"
                        />
                        <span className="min-w-0">
                            <span className="block max-w-[320px] truncate text-sm font-bold leading-tight text-[#1E293B] sm:text-base">
                                {siteName}
                            </span>
                            <span className="mt-0.5 block text-xs font-medium text-[#475569]">
                                {governmentLabel}
                            </span>
                        </span>
                    </Link>

                    <div className="flex items-center gap-2 sm:gap-4">
                        <LanguageSwitcher />
                        {topAction}
                    </div>
                </div>
            </header>

            <main className="mx-auto grid max-w-[1220px] grid-cols-1 items-stretch gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10 lg:px-8">
                <aside className="relative isolate overflow-hidden rounded-[24px] bg-[#5046E5] px-6 py-8 text-white shadow-[0_18px_50px_rgba(80,70,229,0.18)] sm:px-9 sm:py-10 lg:min-h-[640px] lg:px-11 lg:py-12">
                    <img
                        src={solarRooftop}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 -z-20 h-full w-full object-cover opacity-25 mix-blend-screen"
                    />
                    <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[#5046E5]/95 via-[#5046E5]/90 to-[#282276]/95" />
                    <div className="absolute -end-24 -top-24 -z-10 size-72 rounded-full border-[18px] border-white/10" />
                    <div className="absolute -bottom-28 -start-20 -z-10 size-72 rounded-full border-[18px] border-white/10" />

                    <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-[11px] font-bold tracking-[0.12em] text-white/95">
                        <Sun className="size-4" aria-hidden="true" />
                        <span>{eyebrow}</span>
                    </div>
                    <h1 className="mt-7 max-w-xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[42px]">
                        {heading}
                    </h1>
                    <p className="mt-4 max-w-xl text-sm leading-7 text-white/85 sm:text-base">
                        {description}
                    </p>

                    {highlights.length > 0 && (
                        <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 lg:grid-cols-1">
                            {highlights.map((item) => (
                                <div
                                    key={item.title}
                                    className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                                >
                                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15 text-white">
                                        <ShieldCheck className="size-5" aria-hidden="true" />
                                    </span>
                                    <span className="min-w-0">
                                        <strong className="block text-sm font-semibold">
                                            {item.title}
                                        </strong>
                                        <span className="mt-1 block text-xs leading-5 text-white/80 sm:text-sm">
                                            {item.subtitle}
                                        </span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </aside>

                <section className="min-w-0 self-center rounded-[24px] border border-slate-100 bg-white p-5 shadow-[0_14px_44px_rgba(15,23,42,0.08)] sm:p-8 lg:p-10">
                    {children}
                </section>
            </main>

            <footer className="border-t border-slate-100 bg-white">
                <div className="mx-auto flex max-w-[1220px] flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                    <span className="font-semibold text-slate-700">{siteName}</span>
                    <span>{footerDescription}</span>
                    <Link to="/" className="font-semibold text-[#5046E5] no-underline hover:underline">
                        {language === 'ur' ? 'صفحہ اول' : 'Home'}
                    </Link>
                </div>
            </footer>
        </div>
    );
}
