export type TranslationEntries = Record<string, string>;

export type TranslationCatalog = {
  locale: string;
  version: number;
  entries: TranslationEntries;
};

export function interpolate(template: string, values: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));
}

export function translate(entries: TranslationEntries, key: string, values?: Record<string, string | number>) {
  return interpolate(entries[key] ?? key, values);
}
