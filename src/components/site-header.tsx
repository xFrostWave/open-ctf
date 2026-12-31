import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { signOut } from "@/app/auth/actions";
import { BrandMark } from "@/components/brand-mark";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { NavLinks, NavList, type NavItem } from "@/components/nav-links";
import { getI18n } from "@/i18n/server";
import { getOptionalUser, type CurrentUser } from "@/lib/auth";

export async function SiteHeader() {
  const { t } = await getI18n();
  const navItems: readonly NavItem[] = [
    { href: "/challenges", label: t("nav.challenges") },
    { href: "/scoreboard", label: t("nav.scoreboard") },
    { href: "/profile", label: t("nav.profile") },
  ];
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-4">
        <BrandMark />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 font-mono text-sm">
          <nav
            aria-label={t("nav.main")}
            className="flex flex-wrap gap-x-6 gap-y-2"
          >
            <Suspense fallback={<NavList items={navItems} pathname={null} />}>
              <NavLinks items={navItems} />
            </Suspense>
            <Suspense>
              <AdminLink />
            </Suspense>
          </nav>
          <LocaleSwitcher />
          <Suspense fallback={<div className="h-8.5 w-28" />}>
            <Account />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

const accountButton =
  "rounded-xs border border-border px-3 py-1.5 hover:border-accent hover:text-accent";

async function getHeaderUser(): Promise<CurrentUser | null> {
  try {
    return await getOptionalUser();
  } catch (error) {
    unstable_rethrow(error);
    // The header is on every page. A database error must not take them down.
    return null;
  }
}

async function AdminLink() {
  const user = await getHeaderUser();
  if (user?.role !== "admin") return null;
  const { t } = await getI18n();
  return <NavLinks items={[{ href: "/admin", label: t("nav.admin") }]} />;
}

async function Account() {
  const [{ t }, user] = await Promise.all([getI18n(), getHeaderUser()]);

  if (!user) {
    return (
      <Link href="/login" className={accountButton}>
        {t("nav.signIn")}
      </Link>
    );
  }
  return (
    <form action={signOut} className="flex items-center gap-4">
      <Link
        href="/profile"
        className="hidden text-muted hover:text-accent sm:inline"
      >
        {user.username}
      </Link>
      <button type="submit" className={accountButton}>
        {t("nav.signOut")}
      </button>
    </form>
  );
}
