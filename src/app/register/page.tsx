import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { getI18n, pageTitle } from "@/i18n/server";

import { RegisterForm } from "./register-form";

export const generateMetadata = pageTitle("titles.register");

export default async function RegisterPage() {
  const { t, rich } = await getI18n();
  return (
    <>
      <PageHeader label={t("auth.account")} title={t("auth.createAccount")}>
        {rich("auth.alreadyRegistered", {
          signIn: (
            <Link href="/login" className="text-accent hover:underline">
              {t("auth.signIn")}
            </Link>
          ),
        })}
      </PageHeader>
      <div className="py-8">
        <RegisterForm />
      </div>
    </>
  );
}
