"use client";

import { primaryButton } from "@/components/styles";
import { useI18n } from "@/i18n/client";

export default function PageError() {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-16">
      <section className="border border-border">
        <h1 className="border-b border-border bg-surface px-5 py-3 font-mono text-sm font-medium">
          {t("errorPage.heading")}
        </h1>
        <div className="flex flex-col items-start gap-5 px-5 py-6 text-sm">
          <p className="text-muted">{t("errorPage.body")}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={primaryButton}
          >
            {t("errorPage.reload")}
          </button>
        </div>
      </section>
    </div>
  );
}
