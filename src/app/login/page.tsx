import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { RulesList } from "@/components/rules-list";
import { brandConfig } from "@/config/brand.config";
import { getI18n, pageTitle } from "@/i18n/server";

import { LoginForm } from "./login-form";

export const generateMetadata = pageTitle("titles.login");

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { locale, t, rich, localize } = await getI18n();
  return (
    <>
      <PageHeader label={t("auth.account")} title={t("auth.signIn")}>
        {rich("auth.noAccount", {
          register: (
            <Link href="/register" className="text-accent hover:underline">
              {t("home.register")}
            </Link>
          ),
        })}
      </PageHeader>
      <div className="grid items-start gap-x-12 gap-y-10 py-8 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Suspense>
            <Notice searchParams={searchParams} />
          </Suspense>
          <LoginForm />
        </div>
        <section className="border border-border">
          <h2 className="border-b border-border bg-surface px-5 py-3 font-mono text-sm font-medium">
            {localize(brandConfig.rules.title)}
          </h2>
          <div className="px-5">
            <RulesList locale={locale} />
          </div>
        </section>
      </div>
    </>
  );
}

async function Notice({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { notice } = await searchParams;
  if (notice !== "confirm") return null;
  const { t } = await getI18n();

  return (
    <p
      role="status"
      className="border border-border bg-surface px-5 py-4 text-sm leading-6"
    >
      {t("auth.confirmNotice")}
    </p>
  );
}
