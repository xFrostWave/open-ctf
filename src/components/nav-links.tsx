"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavItem {
  href: string;
  label: string;
  /** Highlight only this page, not the pages below it. */
  exact?: boolean;
}

function isCurrent(pathname: string | null, href: string, exact = false) {
  if (pathname === null) return false;
  return pathname === href || (!exact && pathname.startsWith(`${href}/`));
}

export function NavLinks({ items }: { items: readonly NavItem[] }) {
  return <NavList items={items} pathname={usePathname()} />;
}

export function NavList({
  items,
  pathname,
}: {
  items: readonly NavItem[];
  pathname: string | null;
}) {
  return items.map(({ href, label, exact }) => (
    <Link
      key={href}
      href={href}
      aria-current={isCurrent(pathname, href, exact) ? "page" : undefined}
      className="border-b border-transparent py-1 text-muted hover:text-foreground aria-[current=page]:border-accent aria-[current=page]:text-foreground"
    >
      {label}
    </Link>
  ));
}
