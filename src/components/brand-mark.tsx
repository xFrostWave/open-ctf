import Link from "next/link";

import { BrandImage } from "@/components/brand-image";
import { brandConfig } from "@/config/brand.config";

export function BrandMark() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight hover:text-accent"
    >
      <BrandImage asset={brandConfig.assets.logo} className="size-8" preload />
      {brandConfig.clubName}
    </Link>
  );
}
