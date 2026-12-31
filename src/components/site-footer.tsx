import Link from "next/link";

import { brandConfig } from "@/config/brand.config";
import { getI18n } from "@/i18n/server";

const linkClass = "hover:text-accent";

export async function SiteFooter() {
  const { t, localize } = await getI18n();
  const platformLinks = [
    { href: "/challenges", label: t("nav.challenges") },
    { href: "/scoreboard", label: t("nav.scoreboard") },
    { href: "/#rules", label: t("nav.rules") },
  ];
  return (
    <footer className="mt-20 border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-baseline justify-between gap-x-10 gap-y-4 px-6 py-6 font-mono text-sm text-muted">
        <p>
          {brandConfig.clubName} — {localize(brandConfig.tagline)}
        </p>
        <nav
          aria-label={t("nav.footer")}
          className="flex flex-wrap gap-x-6 gap-y-2"
        >
          {platformLinks.map(({ href, label }) => (
            <Link key={href} href={href} className={linkClass}>
              {label}
            </Link>
          ))}
          {brandConfig.links.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              rel="noopener noreferrer"
              className={linkClass}
            >
              {localize(label)}
            </a>
          ))}
        </nav>
      </div>
      <div className="mx-auto w-full max-w-6xl px-6">
        <p className="border-t border-border py-4 text-sm text-muted">
          {localize(brandConfig.footerNotice)}
        </p>
      </div>
    </footer>
  );
}
