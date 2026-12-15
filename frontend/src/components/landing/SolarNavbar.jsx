import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { fallbackSettings, localizedSettingValue } from '../../content/solarCmsFallback';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../servicess/api';
import LanguageSwitcher from '../LanguageSwitcher';

function getPageNavTitle(page, language) {
    if (language === 'ur') {
        return page.title_ur?.trim() || page.title_en?.trim() || page.slug;
    }
    return page.title_en?.trim() || page.title_ur?.trim() || page.slug;
}

export default function SolarNavbar({ settings = fallbackSettings, pages: propPages }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [fetchedPages, setFetchedPages] = useState([]);
    const [failedLogoUrl, setFailedLogoUrl] = useState(null);
    const { language } = useLanguage();
    const location = useLocation();
    const localized = (key) => localizedSettingValue(settings, key, language);
    const isHomePage = location.pathname === '/';
    const configuredLogoUrl = settings.logo_url || fallbackSettings.logo_url;
    const logoUrl = failedLogoUrl === configuredLogoUrl
        ? fallbackSettings.logo_url
        : configuredLogoUrl;

    useEffect(() => {
        if (Array.isArray(propPages)) return undefined;

        let isCurrent = true;
        api.get('/api/public/pages')
            .then((response) => {
                if (!isCurrent) return;
                setFetchedPages(Array.isArray(response.data?.data) ? response.data.data : []);
            })
            .catch(() => {
                if (isCurrent) setFetchedPages([]);
            });

        return () => {
            isCurrent = false;
        };
    }, [propPages]);

    const publishedPages = (Array.isArray(propPages) ? propPages : fetchedPages).filter(
        (page) => page?.slug && page.slug !== 'home' && page.status === 'published'
    );

    const anchorLinkClass = 'whitespace-nowrap text-[14px] font-medium text-[#334155] no-underline transition hover:text-[#5046E5]';
    const mobileLinkClass = 'text-[15px] font-medium text-[#334155] no-underline hover:text-[#5046E5]';

    return (
        <header dir={language === 'ur' ? 'rtl' : 'ltr'} className="sticky top-0 z-40 border-b border-slate-100 bg-white">
            <div className="mx-auto flex min-h-[74px] max-w-[1220px] items-center justify-between gap-4 px-4 py-2 sm:px-6 lg:px-8">
                <Link
                    to="/"
                    className="flex min-w-0 items-center gap-3 text-start no-underline"
                >
                    <img
                        src={logoUrl}
                        alt={localized('government_label')}
                        className="h-10 w-auto shrink-0 object-contain sm:h-11"
                        onError={() => {
                            if (configuredLogoUrl !== fallbackSettings.logo_url) {
                                setFailedLogoUrl(configuredLogoUrl);
                            }
                        }}
                    />
                    <div className="min-w-0">
                        <span className="block truncate text-[14px] font-bold leading-tight text-[#1E293B] sm:text-[16px]">
                            {localized('site_name')}
                        </span>
                        <span className="mt-0.5 block text-[12px] font-medium text-[#475569] sm:text-[13px]">
                            {localized('government_label')}
                        </span>
                    </div>
                </Link>

                {/* Desktop navigation */}
                <nav
                    aria-label={language === 'ur' ? 'بنیادی نیویگیشن' : 'Primary navigation'}
                    className="hidden flex-wrap items-center justify-end gap-4 lg:flex xl:gap-6"
                >
                    <LanguageSwitcher />

                    {isHomePage ? (
                        <>
                            <a href="#web-portal" className={anchorLinkClass}>
                                {localized('nav_user_guide')}
                            </a>
                            <a href="#eligibility" className={anchorLinkClass}>
                                {localized('nav_application_result')}
                            </a>
                        </>
                    ) : (
                        <>
                            <Link to="/#web-portal" className={anchorLinkClass}>
                                {localized('nav_user_guide')}
                            </Link>
                            <Link to="/#eligibility" className={anchorLinkClass}>
                                {localized('nav_application_result')}
                            </Link>
                        </>
                    )}

                    {publishedPages.map((page) => {
                        const targetPath = `/pages/${page.slug}`;
                        const isActive = location.pathname === targetPath;
                        return (
                            <Link
                                key={page.id ?? page.slug}
                                to={targetPath}
                                aria-current={isActive ? 'page' : undefined}
                                className={`whitespace-nowrap text-[14px] no-underline transition ${
                                    isActive
                                        ? 'font-semibold text-[#5046E5]'
                                        : 'font-medium text-[#334155] hover:text-[#5046E5]'
                                }`}
                            >
                                {getPageNavTitle(page, language)}
                            </Link>
                        );
                    })}

                    <Link
                        to="/login"
                        className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#5046E5] px-7 py-2 text-[14px] font-medium text-white no-underline transition hover:bg-[#4338CA]"
                    >
                        {localized('nav_login')}
                    </Link>
                </nav>

                {/* Mobile menu toggle */}
                <button
                    type="button"
                    onClick={() => setMobileOpen((prev) => !prev)}
                    aria-label={language === 'ur'
                        ? (mobileOpen ? 'نیویگیشن مینو بند کریں' : 'نیویگیشن مینو کھولیں')
                        : (mobileOpen ? 'Close navigation menu' : 'Open navigation menu')}
                    aria-expanded={mobileOpen}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 lg:hidden"
                >
                    {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
            </div>

            {/* Mobile dropdown */}
            {mobileOpen && (
                <div className="border-t border-slate-100 bg-white px-4 py-4 shadow-sm lg:hidden">
                    <div className="flex flex-col gap-4">
                        <div><LanguageSwitcher /></div>

                        {isHomePage ? (
                            <>
                                <a
                                    href="#web-portal"
                                    onClick={() => setMobileOpen(false)}
                                    className={mobileLinkClass}
                                >
                                    {localized('nav_user_guide')}
                                </a>
                                <a
                                    href="#eligibility"
                                    onClick={() => setMobileOpen(false)}
                                    className={mobileLinkClass}
                                >
                                    {localized('nav_application_result')}
                                </a>
                            </>
                        ) : (
                            <>
                                <Link
                                    to="/#web-portal"
                                    onClick={() => setMobileOpen(false)}
                                    className={mobileLinkClass}
                                >
                                    {localized('nav_user_guide')}
                                </Link>
                                <Link
                                    to="/#eligibility"
                                    onClick={() => setMobileOpen(false)}
                                    className={mobileLinkClass}
                                >
                                    {localized('nav_application_result')}
                                </Link>
                            </>
                        )}

                        {publishedPages.map((page) => {
                            const targetPath = `/pages/${page.slug}`;
                            const isActive = location.pathname === targetPath;
                            return (
                                <Link
                                    key={page.id ?? page.slug}
                                    to={targetPath}
                                    onClick={() => setMobileOpen(false)}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`text-[15px] no-underline ${
                                        isActive
                                            ? 'font-semibold text-[#5046E5]'
                                            : 'font-medium text-[#334155] hover:text-[#5046E5]'
                                    }`}
                                >
                                    {getPageNavTitle(page, language)}
                                </Link>
                            );
                        })}

                        <Link
                            to="/login"
                            onClick={() => setMobileOpen(false)}
                            className="inline-flex w-full items-center justify-center rounded-full bg-[#5046E5] px-6 py-2.5 text-[14px] font-medium text-white no-underline transition hover:bg-[#4338CA]"
                        >
                            {localized('nav_login')}
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
