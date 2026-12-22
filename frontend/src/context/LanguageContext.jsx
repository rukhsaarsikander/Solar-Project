import { createContext, useContext, useEffect, useState } from 'react';

const LANGUAGE_STORAGE_KEY = 'jp_portal_language';
const LanguageContext = createContext(null);

function applyDocumentLanguage(language) {
    const root = document.documentElement;
    root.lang = language === 'ur' ? 'ur-PK' : 'en';
    root.dir = language === 'ur' ? 'rtl' : 'ltr';
    root.dataset.language = language;
}

function getStoredLanguage() {
    try {
        return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'ur' ? 'ur' : 'en';
    } catch {
        return 'en';
    }
}

export function LanguageProvider({ children }) {
    const [language, setLanguage] = useState(() => {
        const stored = getStoredLanguage();
        applyDocumentLanguage(stored);
        return stored;
    });

    useEffect(() => {
        applyDocumentLanguage(language);
        try {
            localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
        } catch {
            // Language switching still works when browser storage is unavailable.
        }
    }, [language]);

    return (
        <LanguageContext.Provider value={{ language, setLanguage, direction: language === 'ur' ? 'rtl' : 'ltr', isRtl: language === 'ur' }}>
            {children}
        </LanguageContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}
