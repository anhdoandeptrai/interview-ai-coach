import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { translate, type TranslationEntries } from '@interview/i18n';
import { API_URL } from './infrastructure/apiClient';
const LOCALE_STORAGE_KEY = 'interview.locale';
const UI_FALLBACKS: TranslationEntries = {
  'recruiter-dashboard-activity': 'Recruiter activity',
  'recruiter-dashboard-activity-description': 'Keep your hiring pipeline moving with clear signals.',
  'recruiter-dashboard-opportunity-list': 'Active opportunities',
  'recruiter-published': 'Published',
  'recruiter-drafts': 'Drafts',
};
type I18nContextValue = { locale: string; loading: boolean; setLocale: (locale: string) => void; t: (key: string, values?: Record<string, string | number>) => string };
const I18nContext = createContext<I18nContextValue>({ locale: 'en', loading: false, setLocale: () => undefined, t: (key) => key });

export function I18nProvider({ children }: PropsWithChildren) {
  const [locale, setLocaleState] = useState(() => localStorage.getItem(LOCALE_STORAGE_KEY) ?? 'en');
  const [entries, setEntries] = useState<TranslationEntries>({});
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const catalogUrl = API_URL ? `${API_URL}/i18n/catalog?locale=${encodeURIComponent(locale)}` : null;
    if (!catalogUrl) { setEntries({}); setLoading(false); return () => { cancelled = true; }; }
    fetch(catalogUrl)
      .then((response) => response.ok ? response.json() as Promise<{ entries: TranslationEntries }> : Promise.reject(new Error('Could not load language catalog')))
      .then((catalog) => { if (!cancelled) setEntries(catalog.entries); })
      .catch(() => { if (!cancelled) setEntries({}); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [locale]);
  const value = useMemo<I18nContextValue>(() => ({ locale, loading, setLocale: (next) => { localStorage.setItem(LOCALE_STORAGE_KEY, next); setLocaleState(next); }, t: (key, values) => translate(entries[key] ? entries : UI_FALLBACKS, key, values) }), [entries, loading, locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() { return useContext(I18nContext); }
