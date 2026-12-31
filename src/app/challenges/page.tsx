import { Suspense } from "react";

import { EventStatus } from "@/components/event-status";
import { PageHeader } from "@/components/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { getChallengeOverview } from "@/lib/challenges";
import { getEventState } from "@/lib/event";

import { ChallengeBoard } from "./challenge-board";

export const generateMetadata = pageTitle("titles.challenges");

export default async function ChallengesPage() {
  const { t } = await getI18n();
  return (
    <Suspense
      fallback={
        <PageHeader label={t("nav.challenges")} title={t("challenges.index")} />
      }
    >
      <Challenges />
    </Suspense>
  );
}

async function Challenges() {
  const [{ t }, overview, event] = await Promise.all([
    getI18n(),
    getChallengeOverview(),
    getEventState(),
  ]);
  return (
    <>
      <PageHeader label={t("nav.challenges")} title={t("challenges.index")}>
        <EventStatus event={event} />
      </PageHeader>
      {overview.disqualified && (
        <p className="mt-8 border border-border bg-surface px-5 py-4 font-mono text-sm">
          {t("challenges.disqualifiedNotice")}
        </p>
      )}
      <ChallengeBoard overview={overview} eventPhase={event.phase} />
    </>
  );
}
