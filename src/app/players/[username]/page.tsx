import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { PlayerStats, SolveLog } from "@/components/player-profile";
import { SectionTitle } from "@/components/section-title";
import { getI18n, pageTitle } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { getPlayerProfile } from "@/lib/players";
import { isValidUsername } from "@/lib/validation";

export const generateMetadata = pageTitle("titles.player");

export default async function PlayerPage({
  params,
}: PageProps<"/players/[username]">) {
  const { t } = await getI18n();
  return (
    <Suspense
      fallback={
        <PageHeader label={t("common.player")} title={t("common.loading")} />
      }
    >
      <Player params={params} />
    </Suspense>
  );
}

async function Player({
  params,
}: Pick<PageProps<"/players/[username]">, "params">) {
  const { t } = await getI18n();
  await getCurrentUser();
  const { username } = await params;
  if (!isValidUsername(username)) notFound();

  const profile = await getPlayerProfile(username, "public");
  if (!profile) notFound();

  return (
    <>
      <PageHeader label={t("common.player")} title={profile.summary.username} />
      <div className="flex flex-col gap-12 py-8">
        <PlayerStats summary={profile.summary} />
        <section className="flex flex-col gap-4">
          <SectionTitle>{t("profile.solveLog")}</SectionTitle>
          <SolveLog solves={profile.solves} />
        </section>
      </div>
    </>
  );
}
