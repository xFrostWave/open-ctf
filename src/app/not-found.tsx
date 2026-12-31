import Link from "next/link";

import { BrandImage } from "@/components/brand-image";
import { secondaryButton } from "@/components/styles";
import { brandConfig } from "@/config/brand.config";
import { getI18n, pageTitle } from "@/i18n/server";

export const generateMetadata = pageTitle("titles.notFound");

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-5 py-16">
      <section className="border border-border">
        <h1 className="border-b border-border bg-surface px-5 py-3 font-mono text-sm font-medium">
          {t("notFound.heading")}
        </h1>
        <div className="flex flex-col gap-8 px-5 py-8">
          <BrandImage
            asset={brandConfig.assets.notFound}
            className="self-center"
          />
          <div className="flex flex-col gap-2 font-mono text-sm">
            <p lang="en">{t("notFound.status")}</p>
            <p className="text-muted">{t("notFound.body")}</p>
          </div>
        </div>
      </section>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className={secondaryButton}>
          {t("notFound.home")}
        </Link>
        <Link href="/challenges" className={secondaryButton}>
          {t("nav.challenges")}
        </Link>
        <Link href="/scoreboard" className={secondaryButton}>
          {t("nav.scoreboard")}
        </Link>
      </div>
    </div>
  );
}
