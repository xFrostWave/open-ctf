import { io } from "next/cache";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { getOptionalUser } from "@/lib/auth";
import { getScoreboard } from "@/lib/scoreboard";

import { LiveScoreboard } from "./live-scoreboard";

export const generateMetadata = pageTitle("titles.scoreboard");

export default async function ScoreboardPage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader label={t("scoreboard.label")} title={t("scoreboard.title")}>
        {t("scoreboard.intro")}
      </PageHeader>
      <section className="flex flex-col gap-6 py-8">
        <Suspense
          fallback={
            <p className="font-mono text-sm text-muted">
              {t("scoreboard.loading")}
            </p>
          }
        >
          <Ranking />
        </Suspense>
      </section>
    </>
  );
}

async function Ranking() {
  await io();
  const [scoreboard, user] = await Promise.all([
    getScoreboard(),
    getOptionalUser(),
  ]);
  return (
    <LiveScoreboard
      initialScoreboard={scoreboard}
      currentUsername={user?.username ?? null}
    />
  );
}
