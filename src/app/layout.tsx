import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";
import type { CSSProperties } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { brandConfig } from "@/config/brand.config";
import { I18nProvider } from "@/i18n/client";
import { dictionaries } from "@/i18n/messages";
import { pickClientMessages } from "@/i18n/namespaces";
import { getI18n, getLocale } from "@/i18n/server";

import "./globals.css";

const headingFont = Newsreader({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
});

const bodyFont = IBM_Plex_Sans({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

const codeFont = IBM_Plex_Mono({
  variable: "--font-code",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
});

const { assets, palette } = brandConfig;

/**
 * The language comes from a cookie, and <html lang> cannot wait in a <Suspense>
 * boundary. Reading the cookie takes no time, so blocking on it is fine. Pages
 * must still load their data inside <Suspense>.
 */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const { localize } = await getI18n();
  return {
    title: {
      default: brandConfig.clubName,
      template: `%s | ${brandConfig.clubName}`,
    },
    description: localize(brandConfig.description),
    icons: assets.logo ? { icon: assets.logo.src } : undefined,
  };
}

const brandVariables = Object.fromEntries(
  Object.entries(palette).map(([token, color]) => [`--brand-${token}`, color]),
) as CSSProperties;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${headingFont.variable} ${bodyFont.variable} ${codeFont.variable} h-full antialiased`}
      style={brandVariables}
    >
      <body className="flex min-h-full flex-col font-sans">
        <I18nProvider
          locale={locale}
          messages={pickClientMessages(dictionaries[locale])}
        >
          <SiteHeader />
          <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6">
            {children}
          </main>
          <SiteFooter />
        </I18nProvider>
      </body>
    </html>
  );
}
