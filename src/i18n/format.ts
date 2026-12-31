import type { Locale } from "./locale.ts";

const INTL_LOCALES: Record<Locale, string> = { tr: "tr-TR", en: "en-GB" };

export type TimePrecision = "minutes" | "seconds";

const dateFormats = new Map<string, Intl.DateTimeFormat>();

function getDateFormat(
  locale: Locale,
  timeZone: string,
  precision: TimePrecision,
): Intl.DateTimeFormat {
  const key = `${locale}/${timeZone}/${precision}`;
  let format = dateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: precision === "seconds" ? "2-digit" : undefined,
      hourCycle: "h23",
    });
    dateFormats.set(key, format);
  }
  return format;
}

/**
 * "31.01.2026 18:05" in Turkish, "2026-01-31 18:05" in English. Built from
 * numeric parts only: month names and separators differ between the ICU data of
 * servers and browsers, which would break hydration.
 */
export function formatTimestamp(
  locale: Locale,
  iso: string,
  {
    timeZone = "UTC",
    precision = "minutes",
  }: { timeZone?: string; precision?: TimePrecision } = {},
): string {
  const parts = Object.fromEntries(
    getDateFormat(locale, timeZone, precision)
      .formatToParts(new Date(iso))
      .map(({ type, value }) => [type, value]),
  );
  const { year, month, day, hour, minute, second } = parts;
  const date =
    locale === "tr" ? `${day}.${month}.${year}` : `${year}-${month}-${day}`;
  return [date, [hour, minute, second].filter(Boolean).join(":")].join(" ");
}

/** Offset of a time zone at that moment, e.g. "UTC+3". */
export function formatUtcOffset(iso: string, timeZone: string): string {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(new Date(iso))
    .find(({ type }) => type === "timeZoneName")?.value;
  // Some ICU versions write "GMT+0" for UTC, others "GMT".
  return (name ?? "GMT").replace(/^GMT(\+0)?$/, "UTC").replace("GMT", "UTC");
}

export function formatNumber(
  locale: Locale,
  value: number,
  fractionDigits = 0,
): string {
  return value.toLocaleString(INTL_LOCALES[locale], {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatBytes(locale: Locale, bytes: number): string {
  if (bytes < 1024) return `${formatNumber(locale, bytes)} B`;
  if (bytes < 1024 ** 2) return `${formatNumber(locale, bytes / 1024, 1)} KB`;
  return `${formatNumber(locale, bytes / 1024 ** 2, 1)} MB`;
}
