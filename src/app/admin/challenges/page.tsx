import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { primaryButton } from "@/components/styles";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { getI18n, pageTitle } from "@/i18n/server";
import { getChallengeList } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";

import { LoadingText } from "../loading-text";

export const generateMetadata = pageTitle("titles.challenges");

export default async function AdminChallengesPage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader label={t("admin.label")} title={t("admin.challenges")}>
        {t("admin.challengesIntro")}
      </PageHeader>
      <div className="flex flex-col items-start gap-6 py-8">
        <Link href="/admin/challenges/new" className={primaryButton}>
          {t("admin.newChallenge")}
        </Link>
        <Suspense fallback={<LoadingText />}>
          <ChallengeTable />
        </Suspense>
      </div>
    </>
  );
}

async function ChallengeTable() {
  const challenges = await getChallengeList(await requireAdmin());
  const { t, number } = await getI18n();
  if (challenges.length === 0) {
    return <p className="text-sm text-muted">{t("admin.noChallenges")}</p>;
  }
  return (
    <div className="w-full">
      <Table>
        <caption className="sr-only">{t("admin.challengesCaption")}</caption>
        <thead>
          <tr>
            <HeadCell>{t("admin.status")}</HeadCell>
            <HeadCell>{t("common.challenge")}</HeadCell>
            <HeadCell>{t("common.category")}</HeadCell>
            <HeadCell numeric>{t("common.pointsLabel")}</HeadCell>
            <HeadCell>{t("admin.flag")}</HeadCell>
            <HeadCell numeric>{t("admin.hints")}</HeadCell>
            <HeadCell numeric>{t("admin.files")}</HeadCell>
            <HeadCell numeric>{t("common.solves")}</HeadCell>
          </tr>
        </thead>
        <tbody>
          {challenges.map((challenge) => (
            <tr key={challenge.id} className={bodyRow}>
              <Cell
                className={`font-mono ${challenge.is_published ? "text-accent" : "text-muted"}`}
              >
                {challenge.is_published
                  ? t("admin.published")
                  : t("admin.draft")}
              </Cell>
              <Cell>
                <Link
                  href={`/admin/challenges/${challenge.id}`}
                  className="wrap-anywhere hover:text-accent"
                >
                  {challenge.title}
                </Link>
                <span className="block font-mono text-xs text-muted">
                  {challenge.slug}
                </span>
              </Cell>
              <Cell className="font-mono text-muted">
                {challenge.category} /{" "}
                {t(`common.difficulty_${challenge.difficulty}`)}
              </Cell>
              <Cell numeric>{number(challenge.points)}</Cell>
              <Cell className="font-mono">
                {challenge.has_flag
                  ? t("admin.flagSet")
                  : t("admin.flagMissing")}
              </Cell>
              <Cell numeric>{challenge.hint_count}</Cell>
              <Cell numeric>{challenge.file_count}</Cell>
              <Cell numeric>{number(challenge.solve_count)}</Cell>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
