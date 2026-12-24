import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../servicess/api';
import { useLanguage } from '../context/LanguageContext';
import AboutSection from '../components/landing/AboutSection';
import ConsumersSection from '../components/landing/ConsumersSection';
import FaqSection from '../components/landing/FaqSection';
import HeroSection from '../components/landing/HeroSection';
import SolarFooter from '../components/landing/SolarFooter';
import SolarNavbar from '../components/landing/SolarNavbar';
import WebPortalSection from '../components/landing/WebPortalSection';
import {
    fallbackFaqs,
    fallbackSections,
    fallbackSectionsUr,
    fallbackSettings,
    localizedCmsValue,
    localizedSettingValue,
    resolveSection,
} from '../content/solarCmsFallback';

export default function Home() {
    const { language } = useLanguage();
    const location = useLocation();
    const [sections, setSections] = useState([]);
    const [faqs, setFaqs] = useState(fallbackFaqs);
    const [announcements, setAnnouncements] = useState([]);
    const [settings, setSettings] = useState(fallbackSettings);
    const [registrationOpen, setRegistrationOpen] = useState(null);
    const [loading, setLoading] = useState(true);
    const [hasLoadError, setHasLoadError] = useState(false);

    useEffect(() => {
        let isCurrent = true;

        Promise.allSettled([
            api.get('/api/public/pages/home'),
            api.get('/api/public/faqs'),
            api.get('/api/public/announcements'),
            api.get('/api/public/settings'),
        ]).then((results) => {
            if (!isCurrent) return;

            const [home, faqResult, announcementResult, settingsResult] = results;
            if (settingsResult.status === 'fulfilled') {
                setRegistrationOpen(settingsResult.value.data.registration_open ?? null);
            }
            setSections(home.status === 'fulfilled' ? home.value.data.data.sections || [] : []);
            setFaqs(faqResult.status === 'fulfilled' && faqResult.value.data.data.length
                ? faqResult.value.data.data
                : fallbackFaqs);
            setAnnouncements(announcementResult.status === 'fulfilled'
                ? announcementResult.value.data.data
                : []);
            const savedSettings = settingsResult.status === 'fulfilled'
                ? settingsResult.value.data.data || {}
                : {};
            setSettings({
                ...fallbackSettings,
                ...savedSettings,
                logo_url: savedSettings.logo_url || fallbackSettings.logo_url,
                logo_white_url: savedSettings.logo_white_url || fallbackSettings.logo_white_url,
            });
            setHasLoadError(results.some((result) => result.status === 'rejected'));
        }).finally(() => {
            if (isCurrent) setLoading(false);
        });

        return () => {
            isCurrent = false;
        };
    }, []);

    useEffect(() => {
        document.title = localizedSettingValue(settings, 'site_name', language);
    }, [language, settings]);

    useEffect(() => {
        if (!location.hash) return;
        const target = document.getElementById(location.hash.slice(1));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
        }
    }, [location.hash, loading]);

    const content = useMemo(() => {
        const byKey = Object.fromEntries(
            sections.filter((section) => section.section_key).map((section) => [section.section_key, section])
        );

        return Object.fromEntries(
            Object.entries(fallbackSections).map(([key, fallback]) => [
                key,
                resolveSection(byKey[key], fallback, fallbackSectionsUr[key], language),
            ])
        );
    }, [sections, language]);

    return (
        <div className="min-h-screen bg-white text-[#222934]">
            <SolarNavbar settings={settings} />
            {announcements.map((announcement) => {
                const titleFallback = language === 'ur' ? 'اعلان' : 'Announcement';
                const title = localizedCmsValue(announcement, 'title', language, titleFallback);
                const message = announcement[`content_${language}`];

                return (
                    <aside key={announcement.id} className="bg-[#FFF7D6] px-4 py-3 text-center text-sm text-[#624B00]" role="status">
                        <strong>{title}</strong>
                        {message && <span className="ms-2">{message}</span>}
                    </aside>
                );
            })}
            {loading && (
                <p className="bg-slate-50 px-4 py-2 text-center text-xs text-slate-600" role="status">
                    {language === 'ur' ? 'ویب سائٹ کا تازہ ترین مواد لوڈ ہو رہا ہے…' : 'Loading the latest website content…'}
                </p>
            )}
            {!loading && hasLoadError && (
                <p className="bg-slate-50 px-4 py-2 text-center text-xs text-slate-600" role="status">
                    {language === 'ur'
                        ? 'کچھ شائع شدہ مواد لوڈ نہیں ہو سکا۔ دستیاب مواد دکھایا جا رہا ہے۔'
                        : 'Some published content could not be loaded. Showing available website content.'}
                </p>
            )}
            <main>
                <HeroSection content={content.hero} language={language} registrationOpen={registrationOpen} />
                <AboutSection content={content.about} language={language} />
                <ConsumersSection content={content.consumers} language={language} />
                <WebPortalSection content={content.portal} language={language} />
                <FaqSection
                    content={content.faq}
                    faqs={faqs}
                    language={language}
                />
            </main>
            <SolarFooter settings={settings} language={language} />
        </div>
    );
}
