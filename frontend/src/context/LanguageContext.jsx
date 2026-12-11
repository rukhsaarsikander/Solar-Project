import { createContext, useContext, useEffect, useState } from 'react';

const LANGUAGE_STORAGE_KEY = 'jp_portal_language';
const LanguageContext = createContext(null);

function getStoredLanguage() {
    try {
        return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'ur' ? 'ur' : 'en';
    } catch {
        return 'en';
    }
}

export function LanguageProvider({ children }) {
    const [language, setLanguage] = useState(getStoredLanguage);

    useEffect(() => {
        document.documentElement.lang = language;
        document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
        try {
            localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
        } catch {
            // Language switching still works when browser storage is unavailable.
        }
    }, [language]);

    return (
        <LanguageContext.Provider value={{ language, setLanguage }}>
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
