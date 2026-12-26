import {
  CommonProvider,
  themePresets,
  useLocale,
  useTranslationAdapter,
  type CommonConfig,
} from "@cas/common-ui";
import { AppStartup } from "@interview/design-system";
import {
  DEFAULT_WEB_CATALOGS,
  translate as translateEntries,
  type TranslationEntries,
} from "@interview/i18n";
import { useCallback, useEffect, useMemo, type PropsWithChildren } from "react";
import { API_URL } from "./infrastructure/apiClient";

const localeCode = (locale: string) =>
  locale.toLowerCase().startsWith("vi") ? "vi" : "en";
const commonLocale = (locale: string) =>
  localeCode(locale) === "vi" ? "vi-VN" : "en-US";
const resource = (entries: TranslationEntries) =>
  Object.fromEntries(
    Object.entries(entries).map(([key, value]) => [
      key,
      value.replace(/\{(\w+)\}/g, "{{$1}}"),
    ]),
  );
async function loadCatalog(locale: string, signal?: AbortSignal) {
  if (!API_URL) return {};
  try {
    const response = await fetch(
      API_URL + "/i18n/catalog?locale=" + localeCode(locale),
      { cache: "no-store", signal },
    );
    if (!response.ok) return {};
    const catalog = (await response.json()) as { entries: TranslationEntries };
    return resource(catalog.entries);
  } catch (error) {
    if (signal?.aborted) throw error;
    return {};
  }
}
export function I18nProvider({
  children,
  userId,
}: PropsWithChildren<{ userId?: string }>) {
  const config = useMemo<CommonConfig>(
    () => ({
      projectId: "interview-admin",
      userId,
      theme: {
        mode: "light",
        tokens: { ...themePresets["shadcn-mira-sky"], density: "adaptive" },
      },
      persistence: { enabled: true, namespace: "interview-admin" },
      i18n: {
        enabled: true,
        defaultLocale: commonLocale(
          localStorage.getItem("interview.locale") ?? "vi",
        ),
        fallbackLocale: "en-US",
        supportedLocales: ["vi-VN", "en-US"],
        namespaces: [
          "common",
          "validation",
          "table",
          "filter",
          "layout",
          "theme",
          "accessibility",
          "errors",
        ],
        defaultNamespace: "common",
        persist: true,
        resources: {
          "vi-VN": { common: resource(DEFAULT_WEB_CATALOGS.vi) },
          "en-US": { common: resource(DEFAULT_WEB_CATALOGS.en) },
        },
        loadResource: (locale, namespace, signal) =>
          namespace === "common"
            ? loadCatalog(locale, signal)
            : Promise.resolve({}),
      },
    }),
    [userId],
  );
  return (
    <CommonProvider config={config}>
      <LocaleReady>{children}</LocaleReady>
    </CommonProvider>
  );
}
function LocaleReady({ children }: PropsWithChildren) {
  const { ready } = useTranslationAdapter("common");
  const { locale } = useLocale();
  const loadingLabel = translateEntries(
    DEFAULT_WEB_CATALOGS[localeCode(locale)],
    "auth-loading",
  );
  return (
    <AppStartup ready={ready} loadingLabel={loadingLabel}>
      {children}
    </AppStartup>
  );
}
export function useTranslation() {
  const common = useLocale();
  const { t: translate, ready } = useTranslationAdapter("common");
  // The API still expects the existing short locale codes.
  const locale = localeCode(common.locale);
  useEffect(() => {
    localStorage.setItem("interview.locale", locale);
  }, [locale]);
  const setLocale = useCallback(
    (next: string) => {
      void common.changeLanguage(commonLocale(next));
    },
    [common.changeLanguage],
  );
  const refreshCatalog = useCallback(() => {
    void loadCatalog(common.locale)
      .then((entries) => {
        common.i18n.addResourceBundle(
          common.locale,
          "common",
          entries,
          true,
          true,
        );
        return common.retry();
      })
      .catch(() => undefined);
  }, [common.locale, common.i18n, common.retry]);
  const t = useCallback(
    (key: string, values?: Record<string, string | number>) =>
      ready
        ? String(translate(key, values ?? {}))
        : translateEntries(DEFAULT_WEB_CATALOGS[locale], key, values),
    [translate, ready, locale],
  );
  return { locale, loading: common.isLoading, setLocale, refreshCatalog, t };
}
