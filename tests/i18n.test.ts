import assert from "node:assert/strict";
import { test } from "node:test";

import { brandConfig } from "../src/config/brand.config.ts";
import { formatMessage, type Message } from "../src/i18n/create-i18n.ts";
import {
  formatBytes,
  formatNumber,
  formatTimestamp,
  formatUtcOffset,
} from "../src/i18n/format.ts";
import { isLocale, LOCALES } from "../src/i18n/locale.ts";
import { en } from "../src/i18n/messages/en.ts";
import { tr } from "../src/i18n/messages/tr.ts";

/** { "auth.email": "Email", "common.solveCount.one": "{count} solve", ... } */
function flatten(value: object, path = ""): Record<string, string> {
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, child]) =>
      typeof child === "string"
        ? [[path + key, child]]
        : Object.entries(flatten(child, `${path}${key}.`)),
    ),
  );
}

function placeholders(message: string): string[] {
  return [...message.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();
}

const messages = { en: flatten(en), tr: flatten(tr) };

test("tr and en have the same keys", () => {
  assert.deepEqual(
    Object.keys(messages.tr).sort(),
    Object.keys(messages.en).sort(),
  );
});

test("tr and en have the same placeholders", () => {
  for (const [key, message] of Object.entries(messages.en)) {
    assert.deepEqual(
      placeholders(messages.tr[key] ?? ""),
      placeholders(message),
      key,
    );
  }
});

test("no message is empty or has a malformed placeholder", () => {
  for (const locale of LOCALES) {
    for (const [key, message] of Object.entries(messages[locale])) {
      assert.notEqual(message.trim(), "", `${locale} ${key}`);
      assert.doesNotMatch(
        message.replace(/\{\w+\}/g, ""),
        /[{}]/,
        `${locale} ${key}`,
      );
    }
  }
});

test("placeholders in Turkish messages take no suffix", () => {
  for (const [key, message] of Object.entries(messages.tr)) {
    assert.doesNotMatch(message, /\}['’]?\p{L}/u, key);
  }
});

test("localized brand texts exist in every language", () => {
  const { tagline, description, footerNotice, rules, links } = brandConfig;
  const texts = [
    tagline,
    description,
    footerNotice,
    rules.title,
    rules.acceptanceLabel,
    ...rules.outOfScope,
    ...links.map(({ label }) => label),
  ];
  assert.ok(isLocale(brandConfig.defaultLocale));
  for (const text of texts) {
    if (typeof text === "string") continue;
    for (const locale of LOCALES) assert.ok(text[locale].trim());
  }
});

test("formatMessage inserts values and picks the plural form", () => {
  const solves: Message = { one: "{count} solve", other: "{count} solves" };
  assert.equal(formatMessage("en", solves, { count: 1 }), "1 solve");
  assert.equal(formatMessage("en", solves, { count: 0 }), "0 solves");
  assert.equal(formatMessage("en", solves, { count: 1234 }), "1,234 solves");
  assert.equal(formatMessage("tr", "{n} puan", { n: 1234 }), "1.234 puan");
  // Values are inserted as they are, even when they look like a placeholder.
  assert.equal(
    formatMessage("en", "{a} {b}", { a: "CTF{b}", b: "x" }),
    "CTF{b} x",
  );
});

test("timestamps follow the locale and the time zone", () => {
  const iso = "2026-01-31T22:05:09.123456+00:00";
  assert.equal(formatTimestamp("tr", iso), "31.01.2026 22:05");
  assert.equal(formatTimestamp("en", iso), "2026-01-31 22:05");
  assert.equal(
    formatTimestamp("en", iso, { precision: "seconds" }),
    "2026-01-31 22:05:09",
  );
  assert.equal(
    formatTimestamp("tr", iso, { timeZone: "Europe/Istanbul" }),
    "01.02.2026 01:05",
  );
  assert.equal(
    formatTimestamp("en", "2026-01-31T00:00:00Z"),
    "2026-01-31 00:00",
  );
});

test("UTC offsets respect daylight saving time", () => {
  const winter = "2026-01-31T12:00:00Z";
  const summer = "2026-07-31T12:00:00Z";
  assert.equal(formatUtcOffset(winter, "UTC"), "UTC");
  assert.equal(formatUtcOffset(winter, "Europe/Istanbul"), "UTC+3");
  assert.equal(formatUtcOffset(winter, "Europe/Berlin"), "UTC+1");
  assert.equal(formatUtcOffset(summer, "Europe/Berlin"), "UTC+2");
  assert.equal(formatUtcOffset(winter, "Asia/Kolkata"), "UTC+5:30");
});

test("numbers and file sizes follow the locale", () => {
  assert.equal(formatNumber("tr", 1250), "1.250");
  assert.equal(formatNumber("en", 1250), "1,250");
  assert.equal(formatBytes("tr", 1536), "1,5 KB");
  assert.equal(formatBytes("en", 50 * 1024 * 1024), "50.0 MB");
});
