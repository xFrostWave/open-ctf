import type { Metadata } from "next";
import { Suspense } from "react";

import { NavLinks, NavList, type NavItem } from "@/components/nav-links";
import { brandConfig } from "@/config/brand.config";
import { I18nProvider } from "@/i18n/client";
import { dictionaries } from "@/i18n/messages";
import { pickClientMessages } from "@/i18n/namespaces";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: {
      default: t("nav.admin"),
      template: `%s | ${t("nav.admin")} | ${brandConfig.clubName}`,
    },
    robots: { index: false },
  };
}

/** Navigation only. Every page below calls requireAdmin() itself. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { locale, t } = await getI18n();
  const messages = dictionaries[locale];
  const navItems: readonly NavItem[] = [
    { href: "/admin", label: t("nav.event"), exact: true },
    { href: "/admin/challenges", label: t("nav.challenges") },
    { href: "/admin/players", label: t("nav.players") },
    { href: "/admin/submissions", label: t("nav.submissions") },
  ];
  return (
    <I18nProvider
      locale={locale}
      messages={{ ...pickClientMessages(messages), admin: messages.admin }}
    >
      <nav
        aria-label={t("nav.admin")}
        className="flex flex-wrap gap-x-7 gap-y-1 border-b border-border py-3 font-mono text-sm"
      >
        <Suspense fallback={<NavList items={navItems} pathname={null} />}>
          <NavLinks items={navItems} />
        </Suspense>
      </nav>
      {children}
    </I18nProvider>
  );
}
