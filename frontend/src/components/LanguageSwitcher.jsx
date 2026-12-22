import { useLanguage } from '../context/LanguageContext';
import { AUTH_COPY } from '../content/authTranslations';
import ThemeSwitcher from './ThemeSwitcher';

export default function LanguageSwitcher() {
    const { language, setLanguage } = useLanguage();
    const copy = AUTH_COPY[language].common;

    return (
        <div className="inline-flex shrink-0 items-center gap-2">
        <div
            className="inline-flex items-center rounded-full border border-slate-100 bg-white p-1 shadow-[0_2px_10px_rgba(15,23,42,0.08)]"
            role="group"
            aria-label={copy.languageSelection}
        >
            <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-medium transition ${
                    language === 'en'
                        ? 'bg-[#5046E5] text-white shadow-[0_4px_12px_rgba(80,70,229,0.28)]'
                        : 'text-[#334155] hover:text-[#5046E5]'
                }`}
            >
                English
            </button>
            <button
                type="button"
                onClick={() => setLanguage('ur')}
                aria-pressed={language === 'ur'}
                lang="ur"
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[14px] font-medium transition ${
                    language === 'ur'
                        ? 'bg-[#5046E5] text-white shadow-[0_4px_12px_rgba(80,70,229,0.28)]'
                        : 'text-[#334155] hover:text-[#5046E5]'
                }`}
            >
                اردو
            </button>
        </div>
        <ThemeSwitcher />
        </div>
    );
}
