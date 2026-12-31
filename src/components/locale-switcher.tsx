import { setLocale } from "@/i18n/actions";
import { LOCALES, type Locale } from "@/i18n/locale";
import { getI18n } from "@/i18n/server";

const LOCALE_NAMES: Record<Locale, string> = { tr: "Türkçe", en: "English" };

export async function LocaleSwitcher() {
  const { locale: current, t } = await getI18n();
  return (
    <form
      action={setLocale}
      role="group"
      aria-label={t("nav.language")}
      className="flex divide-x divide-border rounded-xs border border-border"
    >
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="submit"
          name="locale"
          value={locale}
          lang={locale}
          aria-label={LOCALE_NAMES[locale]}
          aria-pressed={locale === current}
          className="px-2.5 py-1.5 text-muted hover:text-foreground aria-pressed:text-accent"
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </form>
  );
}
