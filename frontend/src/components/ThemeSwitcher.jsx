import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useLanguage } from '../context/LanguageContext';

const changeEvent = 'solar-theme-change';

function subscribe(callback) {
    window.addEventListener(changeEvent, callback);
    return () => window.removeEventListener(changeEvent, callback);
}

function getTheme() {
    return document.documentElement.dataset.theme || 'light';
}

export default function ThemeSwitcher() {
    const dark = useSyncExternalStore(subscribe, getTheme) === 'dark';
    const { language } = useLanguage();
    const label = language === 'ur' ? 'تاریک تھیم' : 'Dark theme';
    const Icon = dark ? Sun : Moon;

    function toggle() {
        const next = dark ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try {
            localStorage.setItem('solar-theme', next);
        } catch {
            // Keep the selected theme for this visit if storage is unavailable.
        }
        window.dispatchEvent(new Event(changeEvent));
    }

    return (
        <button type="button" onClick={toggle} aria-pressed={dark} aria-label={label}
            title={language === 'ur' ? (dark ? 'روشن تھیم' : label) : (dark ? 'Switch to light theme' : 'Switch to dark theme')}
            className="theme-switcher inline-grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500">
            <Icon className="size-4" aria-hidden="true" />
        </button>
    );
}
