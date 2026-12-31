"use client";

import { createContext, use, useMemo, type ReactNode } from "react";

import { createI18n, type I18n, type Messages } from "./create-i18n";
import type { Locale } from "./locale";
import type { ClientNamespace } from "./namespaces";

const I18nContext = createContext<I18n<ClientNamespace> | null>(null);

/** Hands the messages that Client Components need to the browser. */
export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Pick<Messages, ClientNamespace> & Partial<Messages>;
  children: ReactNode;
}) {
  const i18n = useMemo(
    () => createI18n<ClientNamespace>(locale, messages),
    [locale, messages],
  );
  return <I18nContext value={i18n}>{children}</I18nContext>;
}

export function useI18n(): I18n<ClientNamespace> {
  const i18n = use(I18nContext);
  if (!i18n) throw new Error("useI18n() needs an <I18nProvider>.");
  return i18n;
}

/** Only below src/app/admin/layout.tsx, which provides the admin messages. */
export function useAdminI18n() {
  return useI18n() as I18n<ClientNamespace | "admin">;
}
