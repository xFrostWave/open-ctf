import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { getChallengeDetail } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { isUuid } from "@/lib/validation";

import { Panel } from "../../panel";
import { ChallengeForm } from "../challenge-form";
import { DeleteChallenge } from "./delete-challenge";
import { FilePanel } from "./file-panel";
import { FlagPanel } from "./flag-panel";
import { HintPanel } from "./hint-panel";
import { PublishPanel } from "./publish-panel";

export const generateMetadata = pageTitle("titles.editChallenge");

type Props = PageProps<"/admin/challenges/[id]">;

export default async function EditChallengePage({ params }: Props) {
  const { t } = await getI18n();
  return (
    <Suspense
      fallback={
        <PageHeader label={t("admin.challenges")} title={t("common.loading")} />
      }
    >
      <EditChallenge params={params} />
    </Suspense>
  );
}

async function EditChallenge({ params }: Pick<Props, "params">) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const challenge = await getChallengeDetail(admin, id);
  if (!challenge) notFound();

  const { t } = await getI18n();
  return (
    <>
      <PageHeader label={t("admin.challenges")} title={challenge.title}>
        <span className="font-mono text-sm">
          {challenge.is_published ? t("admin.published") : t("admin.draft")}
          {" / "}
          {t("common.solveCount", { count: challenge.solveCount })}
        </span>
      </PageHeader>
      <div className="grid items-start gap-6 py-8 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={t("admin.details")}>
            <ChallengeForm
              challenge={challenge}
              categories={challenge.categories}
            />
          </Panel>
          <HintPanel challengeId={id} hints={challenge.hints} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <PublishPanel
            challengeId={id}
            isPublished={challenge.is_published}
            hasFlag={challenge.hasFlag}
          />
          <FlagPanel challengeId={id} hasFlag={challenge.hasFlag} />
          <FilePanel challengeId={id} files={challenge.files} />
          <DeleteChallenge
            challengeId={id}
            slug={challenge.slug}
            solveCount={challenge.solveCount}
          />
        </div>
      </div>
    </>
  );
}
