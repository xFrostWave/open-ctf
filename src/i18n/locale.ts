export const LOCALES = ["tr", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const LOCALE_COOKIE = "open_ctf_locale";

/** Text that is the same in every language, or one version per language. */
export type LocalizedText = string | Readonly<Record<Locale, string>>;

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

export function localize(text: LocalizedText, locale: Locale): string {
  return typeof text === "string" ? text : text[locale];
}
