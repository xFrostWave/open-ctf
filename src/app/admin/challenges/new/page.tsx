import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { getChallengeList } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";

import { LoadingText } from "../../loading-text";
import { ChallengeForm } from "../challenge-form";

export const generateMetadata = pageTitle("titles.newChallenge");

export default async function NewChallengePage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader label={t("admin.challenges")} title={t("admin.newChallenge")}>
        {t("admin.newChallengeIntro")}
      </PageHeader>
      <div className="max-w-3xl py-8">
        <Suspense fallback={<LoadingText />}>
          <NewChallenge />
        </Suspense>
      </div>
    </>
  );
}

async function NewChallenge() {
  const challenges = await getChallengeList(await requireAdmin());
  const categories = [...new Set(challenges.map((row) => row.category))];
  return <ChallengeForm categories={categories} />;
}
