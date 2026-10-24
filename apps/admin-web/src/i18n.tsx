import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_WEB_CATALOGS, translate, type TranslationEntries } from '@interview/i18n';
import { API_URL } from './infrastructure/apiClient';
const LOCALE_STORAGE_KEY = 'interview.locale';
const normalizeLocale = (value: string) => value.toLowerCase().startsWith('vi') ? 'vi' : 'en';

type I18nContextValue = {
  locale: string;
  loading: boolean;
  setLocale: (locale: string) => void;
  refreshCatalog: () => void;
  t: (key: string, values?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue>({ locale: 'vi', loading: false, setLocale: () => undefined, refreshCatalog: () => undefined, t: (key) => key });

export function I18nProvider({ children }: PropsWithChildren) {
  const [locale, setLocaleState] = useState(() => normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY) ?? 'vi'));
  const [catalogRevision, setCatalogRevision] = useState(0);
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
  }, [catalogRevision, locale]);

  const value = useMemo<I18nContextValue>(() => ({
    locale,
    loading,
    refreshCatalog: () => setCatalogRevision((revision) => revision + 1),
    setLocale: (nextLocale: string) => { const normalized = normalizeLocale(nextLocale); localStorage.setItem(LOCALE_STORAGE_KEY, normalized); setLocaleState(normalized); },
    t: (key, values) => translate({ ...(locale === 'vi' ? DEFAULT_WEB_CATALOGS.vi : DEFAULT_WEB_CATALOGS.en), ...entries }, key, values),
  }), [entries, loading, locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() { return useContext(I18nContext); }
