import "server-only";

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { cache } from "react";

import { brandConfig } from "@/config/brand.config";

import { createI18n, type I18n, type MessageKey } from "./create-i18n";
import { isLocale, LOCALE_COOKIE, type Locale } from "./locale";
import { dictionaries } from "./messages";

export const getLocale = cache(async (): Promise<Locale> => {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : brandConfig.defaultLocale;
});

/** For Server Components, Route Handlers and Server Actions. */
export const getI18n = cache(async (): Promise<I18n> => {
  const locale = await getLocale();
  return createI18n(locale, dictionaries[locale]);
});

/** `export const generateMetadata = pageTitle("titles.login")` */
export function pageTitle(key: MessageKey<"titles">) {
  return async (): Promise<Metadata> => ({ title: (await getI18n()).t(key) });
}
