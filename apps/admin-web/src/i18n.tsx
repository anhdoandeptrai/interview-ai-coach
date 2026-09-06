import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { translate, type TranslationEntries } from '@interview/i18n';
import { API_URL } from './infrastructure/apiClient';
const LOCALE_STORAGE_KEY = 'interview.locale';
const UI_FALLBACKS: TranslationEntries = {
  'admin-dashboard-activity-title': 'Activity trend',
  'admin-dashboard-activity-description': 'Completed practice activity across the workspace.',
  'admin-dashboard-media-ready': 'Analyzed media',
  'admin-dashboard-waiting-model': 'Waiting for model',
};

type I18nContextValue = {
  locale: string;
  loading: boolean;
  setLocale: (locale: string) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
};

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

  const value = useMemo<I18nContextValue>(() => ({
    locale,
    loading,
    setLocale: (nextLocale: string) => { localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale); setLocaleState(nextLocale); },
    t: (key, values) => translate(entries[key] ? entries : UI_FALLBACKS, key, values),
  }), [entries, loading, locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() { return useContext(I18nContext); }
