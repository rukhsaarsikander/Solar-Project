import { AlertTriangle, ArrowLeft, ArrowRight, FileX2, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SolarFooter from '../components/landing/SolarFooter';
import SolarNavbar from '../components/landing/SolarNavbar';
import { fallbackSettings, localizedSettingValue } from '../content/solarCmsFallback';
import { useLanguage } from '../context/LanguageContext';
import api from '../servicess/api';

const PAGE_COPY = {
    en: {
        home: 'Home',
        loading: 'Loading page content…',
        notFoundEyebrow: '404 · PAGE UNAVAILABLE',
        notFoundTitle: 'Page Not Found',
        notFoundDescription: 'This page does not exist, has been unpublished, or is currently unavailable to public visitors.',
        errorEyebrow: 'UNABLE TO LOAD PAGE',
        errorTitle: 'Something went wrong',
        errorDescription: 'We could not load this page right now. Please try again in a moment.',
        retry: 'Try Again',
        backHome: 'Back to Home',
        emptySections: 'No published content sections are available for this page yet.',
        publishedLabel: 'Published',
    },
    ur: {
        home: 'صفحہ اول',
        loading: 'صفحے کا مواد لوڈ ہو رہا ہے…',
        notFoundEyebrow: '404 · صفحہ دستیاب نہیں',
        notFoundTitle: 'صفحہ نہیں ملا',
        notFoundDescription: 'یہ صفحہ موجود نہیں ہے، غیر شائع شدہ ہے، یا فی الحال عوامی صارفین کے لیے دستیاب نہیں ہے۔',
        errorEyebrow: 'صفحہ لوڈ نہیں ہو سکا',
        errorTitle: 'کچھ غلط ہو گیا',
        errorDescription: 'اس وقت یہ صفحہ لوڈ نہیں کیا جا سکا۔ براہ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔',
        retry: 'دوبارہ کوشش کریں',
        backHome: 'صفحہ اول پر واپس جائیں',
        emptySections: 'اس صفحے کے لیے ابھی کوئی شائع شدہ مواد موجود نہیں ہے۔',
        publishedLabel: 'شائع شدہ',
    },
};

function resolveLocalizedText(record, field, language) {
    const primary = record?.[`${field}_${language}`];
    if (typeof primary === 'string' && primary.trim()) {
        return { text: primary.trim(), isFallback: false, lang: language };
    }

    const fallbackLanguage = language === 'ur' ? 'en' : 'ur';
    const secondary = record?.[`${field}_${fallbackLanguage}`];
    if (typeof secondary === 'string' && secondary.trim()) {
        return { text: secondary.trim(), isFallback: true, lang: fallbackLanguage };
    }

    return { text: '', isFallback: false, lang: language };
}

function resolveStructuredData(section, language) {
    const primary = language === 'ur' ? section?.data_ur : section?.data_en;
    if (primary && typeof primary === 'object' && Object.keys(primary).length > 0) {
        return { data: primary, lang: language };
    }

    const fallbackLanguage = language === 'ur' ? 'en' : 'ur';
    const secondary = language === 'ur' ? section?.data_en : section?.data_ur;
    if (secondary && typeof secondary === 'object' && Object.keys(secondary).length > 0) {
        return { data: secondary, lang: fallbackLanguage };
    }

    return { data: null, lang: language };
}

function formatPublishedDate(value, language) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    try {
        return new Intl.DateTimeFormat(language === 'ur' ? 'ur-PK' : 'en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        }).format(date);
    } catch {
        return date.toLocaleDateString();
    }
}

function CheckList({ items }) {
    return (
        <ul className="mt-4 space-y-2.5">
            {items.map((item, idx) => (
                <li
                    key={`${idx}-${String(item)}`}
                    className="flex items-start gap-3 text-[14px] leading-relaxed text-[#5E6773] sm:text-[15px]"
                >
                    <span
                        aria-hidden="true"
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white"
                    >
                        <svg viewBox="0 0 16 16" fill="none" className="h-3 w-3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3.5 8.5 6.5 11.5 12.5 5" />
                        </svg>
                    </span>
                    <span>{typeof item === 'string' ? item : JSON.stringify(item)}</span>
                </li>
            ))}
        </ul>
    );
}

function StructuredSectionData({ data, lang }) {
    if (!data) return null;

    if (Array.isArray(data)) {
        if (data.length === 0) return null;
        return (
            <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className="mt-5">
                <CheckList items={data} />
            </div>
        );
    }

    const entries = Object.entries(data).filter(([, value]) => {
        if (Array.isArray(value)) return value.length > 0;
        if (typeof value === 'string') return value.trim().length > 0;
        return typeof value === 'number' || typeof value === 'boolean';
    });

    if (entries.length === 0) return null;

    return (
        <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className="mt-6 space-y-4 border-t border-slate-100 pt-5">
            {entries.map(([key, value]) => {
                if (Array.isArray(value)) {
                    return (
                        <div key={key}>
                            <CheckList items={value} />
                        </div>
                    );
                }

                const label = key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
                return (
                    <div key={key} className="rounded-xl bg-[#F4F3FE]/80 px-4 py-3 text-[14px] text-[#334155]">
                        <span className="font-semibold text-[#222934]">{label}: </span>
                        <span>{String(value)}</span>
                    </div>
                );
            })}
        </div>
    );
}

export default function PublicCmsPage({ slug: propSlug }) {
    const { slug: routeSlug } = useParams();
    const slug = propSlug || routeSlug;
    const { language } = useLanguage();
    const copy = PAGE_COPY[language];

    const [reloadKey, setReloadKey] = useState(0);
    const requestKey = `${slug ?? ''}:${reloadKey}`;
    const [fetchState, setFetchState] = useState({
        loadedKey: '',
        page: null,
        statusCode: null,
    });
    const [settings, setSettings] = useState(fallbackSettings);

    useEffect(() => {
        if (!slug) return undefined;

        let isCurrent = true;

        Promise.allSettled([
            api.get(`/api/public/pages/${encodeURIComponent(slug)}`),
            api.get('/api/public/settings'),
        ]).then(([pageResult, settingsResult]) => {
            if (!isCurrent) return;

            if (settingsResult.status === 'fulfilled') {
                const savedSettings = settingsResult.value.data?.data || {};
                setSettings({
                    ...fallbackSettings,
                    ...savedSettings,
                    logo_url: savedSettings.logo_url || fallbackSettings.logo_url,
                    logo_white_url: savedSettings.logo_white_url || fallbackSettings.logo_white_url,
                });
            }

            if (pageResult.status === 'fulfilled') {
                const fetchedPage = pageResult.value.data?.data;
                if (fetchedPage && fetchedPage.status === 'published') {
                    setFetchState({
                        loadedKey: requestKey,
                        page: fetchedPage,
                        statusCode: 200,
                    });
                } else {
                    setFetchState({
                        loadedKey: requestKey,
                        page: null,
                        statusCode: 404,
                    });
                }
            } else {
                setFetchState({
                    loadedKey: requestKey,
                    page: null,
                    statusCode: pageResult.reason?.response?.status || 500,
                });
            }
        });

        return () => {
            isCurrent = false;
        };
    }, [slug, requestKey]);

    const loading = Boolean(slug) && fetchState.loadedKey !== requestKey;
    const page = loading || !slug ? null : fetchState.page;
    const statusCode = loading ? null : (slug ? fetchState.statusCode : 404);

    const resolvedTitle = useMemo(() => resolveLocalizedText(page, 'title', language), [page, language]);

    const orderedSections = useMemo(() => {
        if (!Array.isArray(page?.sections)) return [];
        return page.sections
            .filter((section) => section && section.is_active !== false)
            .slice()
            .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.id ?? 0) - (b.id ?? 0));
    }, [page]);

    useEffect(() => {
        const siteName = localizedSettingValue(settings, 'site_name', language);
        if (loading) {
            document.title = siteName;
        } else if (page && resolvedTitle.text) {
            document.title = `${resolvedTitle.text} | ${siteName}`;
        } else {
            document.title = `${copy.notFoundTitle} | ${siteName}`;
        }
    }, [loading, page, resolvedTitle.text, settings, language, copy.notFoundTitle]);

    const BackArrow = language === 'ur' ? ArrowRight : ArrowLeft;
    const publishedDate = formatPublishedDate(page?.published_at, language);

    return (
        <div dir={language === 'ur' ? 'rtl' : 'ltr'} className="flex min-h-screen flex-col bg-white text-[#222934]">
            <SolarNavbar settings={settings} />

            <main className="flex-1">
                {loading && (
                    <section className="bg-[#F4F3FE]/60 py-20">
                        <div className="mx-auto flex max-w-[1160px] flex-col items-center justify-center gap-4 px-4 text-center sm:px-6 lg:px-8">
                            <div className="size-10 animate-spin rounded-full border-4 border-indigo-200 border-t-[#5046E5]" />
                            <p className="text-sm font-medium text-[#475569]" role="status">
                                {copy.loading}
                            </p>
                        </div>
                    </section>
                )}

                {!loading && !page && (
                    <section className="relative overflow-hidden bg-[#F4F3FE] py-16 sm:py-24">
                        <div className="mx-auto max-w-[720px] px-4 sm:px-6">
                            <div className="rounded-[24px] border border-slate-100 bg-white p-8 text-center shadow-[0_14px_44px_rgba(15,23,42,0.08)] sm:p-12">
                                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E8E6FF] text-[#5046E5]">
                                    {statusCode === 404
                                        ? <FileX2 className="h-8 w-8" aria-hidden="true" />
                                        : <AlertTriangle className="h-8 w-8" aria-hidden="true" />}
                                </div>

                                <span className="inline-block rounded-full bg-[#E8E6FF] px-4 py-1 text-[12px] font-semibold tracking-wide text-[#5046E5]">
                                    {statusCode === 404 ? copy.notFoundEyebrow : copy.errorEyebrow}
                                </span>

                                <h1 className="mt-4 text-[28px] font-bold tracking-tight text-[#222934] sm:text-[34px]">
                                    {statusCode === 404 ? copy.notFoundTitle : copy.errorTitle}
                                </h1>

                                <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-[#5E6773]">
                                    {statusCode === 404 ? copy.notFoundDescription : copy.errorDescription}
                                </p>

                                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                                    <Link
                                        to="/"
                                        className="inline-flex items-center gap-2 rounded-full bg-[#5046E5] px-7 py-2.5 text-[14px] font-medium text-white no-underline transition hover:bg-[#4338CA]"
                                    >
                                        <BackArrow className="h-4 w-4" aria-hidden="true" />
                                        <span>{copy.backHome}</span>
                                    </Link>

                                    {statusCode !== 404 && (
                                        <button
                                            type="button"
                                            onClick={() => setReloadKey((prev) => prev + 1)}
                                            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-2.5 text-[14px] font-medium text-[#334155] transition hover:bg-slate-50"
                                        >
                                            <RefreshCw className="h-4 w-4" aria-hidden="true" />
                                            <span>{copy.retry}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {!loading && page && (
                    <>
                        {/* Page Header */}
                        <section className="relative overflow-hidden bg-[#F4F3FE] py-12 sm:py-16">
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -end-24 -bottom-24 hidden h-64 w-64 rounded-full border-[6px] border-[#ECEBFC] md:block"
                            >
                                <div className="m-5 h-[calc(100%-40px)] w-[calc(100%-40px)] rounded-full border-[5px] border-[#ECEBFC]" />
                            </div>

                            <div className="relative mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                                <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-[13px] font-medium text-[#5E6773]">
                                    <Link to="/" className="text-[#5046E5] no-underline hover:underline">
                                        {copy.home}
                                    </Link>
                                    <span aria-hidden="true">/</span>
                                    <span dir={resolvedTitle.lang === 'ur' ? 'rtl' : 'ltr'} className="text-[#334155]">
                                        {resolvedTitle.text || page.slug}
                                    </span>
                                </nav>

                                <div className="max-w-[820px]">
                                    <h1
                                        dir={resolvedTitle.lang === 'ur' ? 'rtl' : 'ltr'}
                                        className="text-[30px] font-bold leading-tight tracking-tight text-[#222934] sm:text-[40px] lg:text-[44px]"
                                    >
                                        {resolvedTitle.text || page.slug}
                                    </h1>

                                    {publishedDate && (
                                        <p className="mt-4 inline-flex items-center rounded-full bg-[#E8E6FF] px-4 py-1 text-[13px] font-medium text-[#5046E5]">
                                            {copy.publishedLabel}: {publishedDate}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* Page Sections */}
                        {orderedSections.length === 0 ? (
                            <section className="bg-white py-14 sm:py-20">
                                <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                                    <div className="rounded-[18px] border border-slate-100 bg-slate-50/70 p-8 text-center text-[15px] text-[#5E6773]">
                                        {copy.emptySections}
                                    </div>
                                </div>
                            </section>
                        ) : (
                            orderedSections.map((section, index) => {
                                const heading = resolveLocalizedText(section, 'heading', language);
                                const body = resolveLocalizedText(section, 'content', language);
                                const structured = resolveStructuredData(section, language);
                                const hasImage = Boolean(section.image_url);
                                const isAltBand = index % 2 === 1;
                                const imageOnRight = index % 2 === 1;

                                return (
                                    <section
                                        key={section.id ?? `${section.sort_order}-${index}`}
                                        className={`${isAltBand ? 'bg-[#F4F3FE]/55' : 'bg-white'} py-12 sm:py-16`}
                                    >
                                        <div className="mx-auto max-w-[1160px] px-4 sm:px-6 lg:px-8">
                                            {hasImage ? (
                                                <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
                                                    <div className={`lg:col-span-5 ${imageOnRight ? 'lg:order-2' : ''}`}>
                                                        <img
                                                            src={section.image_url}
                                                            alt={heading.text || resolvedTitle.text || page.slug}
                                                            className="aspect-[16/10] w-full rounded-[16px] object-cover shadow-[0_8px_28px_rgba(15,23,42,0.08)]"
                                                        />
                                                    </div>

                                                    <div className={`lg:col-span-7 ${imageOnRight ? 'lg:order-1' : ''}`}>
                                                        {heading.text && (
                                                            <h2
                                                                dir={heading.lang === 'ur' ? 'rtl' : 'ltr'}
                                                                className="text-[24px] font-bold leading-snug tracking-tight text-[#222934] sm:text-[30px]"
                                                            >
                                                                {heading.text}
                                                            </h2>
                                                        )}

                                                        {body.text && (
                                                            <div
                                                                dir={body.lang === 'ur' ? 'rtl' : 'ltr'}
                                                                className="mt-4 whitespace-pre-line text-[15px] leading-[1.75] text-[#5E6773] sm:text-[16px]"
                                                            >
                                                                {body.text}
                                                            </div>
                                                        )}

                                                        <StructuredSectionData data={structured.data} lang={structured.lang} />
                                                    </div>
                                                </div>
                                            ) : (
                                                <article className="rounded-[20px] border border-slate-100 bg-white p-6 shadow-[0_6px_28px_rgba(15,23,42,0.06)] sm:p-10">
                                                    {heading.text && (
                                                        <h2
                                                            dir={heading.lang === 'ur' ? 'rtl' : 'ltr'}
                                                            className="text-[24px] font-bold leading-snug tracking-tight text-[#222934] sm:text-[30px]"
                                                        >
                                                            {heading.text}
                                                        </h2>
                                                    )}

                                                    {body.text && (
                                                        <div
                                                            dir={body.lang === 'ur' ? 'rtl' : 'ltr'}
                                                            className={`${heading.text ? 'mt-4' : ''} whitespace-pre-line text-[15px] leading-[1.8] text-[#5E6773] sm:text-[16px]`}
                                                        >
                                                            {body.text}
                                                        </div>
                                                    )}

                                                    <StructuredSectionData data={structured.data} lang={structured.lang} />
                                                </article>
                                            )}
                                        </div>
                                    </section>
                                );
                            })
                        )}

                        <section className="border-t border-slate-100 bg-white py-8">
                            <div className="mx-auto flex max-w-[1160px] items-center justify-between px-4 sm:px-6 lg:px-8">
                                <Link
                                    to="/"
                                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2 text-[14px] font-medium text-[#334155] no-underline transition hover:border-[#5046E5]/30 hover:text-[#5046E5]"
                                >
                                    <BackArrow className="h-4 w-4" aria-hidden="true" />
                                    <span>{copy.backHome}</span>
                                </Link>
                            </div>
                        </section>
                    </>
                )}
            </main>

            <SolarFooter settings={settings} language={language} />
        </div>
    );
}
