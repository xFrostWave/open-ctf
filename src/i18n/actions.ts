"use server";

import { cookies } from "next/headers";

import { isLocale, LOCALE_COOKIE } from "./locale";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** Setting the cookie also re-renders the current page in the new language. */
export async function setLocale(form: FormData) {
  const locale = form.get("locale");
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
    sameSite: "lax",
    httpOnly: true,
  });
}
