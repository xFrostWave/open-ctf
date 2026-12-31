import Link from "next/link";
import { Suspense } from "react";

import { SelectField, TextField } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { SectionTitle } from "@/components/section-title";
import { secondaryButton } from "@/components/styles";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { getI18n, pageTitle } from "@/i18n/server";
import {
  getAttempts,
  getChallengeList,
  getTopFailures,
  type AttemptFilter,
} from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import { isUuid } from "@/lib/validation";

import { AttemptTable } from "../attempt-table";
import { LoadingText } from "../loading-text";

export const generateMetadata = pageTitle("titles.submissions");

type Props = PageProps<"/admin/submissions">;

export default async function AdminSubmissionsPage({ searchParams }: Props) {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader label={t("admin.label")} title={t("admin.submissions")}>
        {t("admin.submissionsIntro")}
      </PageHeader>
      <Suspense fallback={<LoadingText />}>
        <Submissions searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Reads "<timestamp>_<id>", the position of the last row shown. */
function readCursor(value: unknown): AttemptFilter["before"] {
  if (typeof value !== "string") return null;
  const [at, id] = value.split("_");
  const isTimestamp =
    /^\d{4}-\d{2}-\d{2}T[\d:.+Z-]+$/.test(at) && !Number.isNaN(Date.parse(at));
  return isTimestamp && isUuid(id) ? { at, id } : null;
}

async function Submissions({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireAdmin();
  const { t, number, utc } = await getI18n();
  const { player, challenge, result, before } = await searchParams;
  const username = typeof player === "string" ? player.trim().slice(0, 24) : "";
  const challengeId = isUuid(challenge) ? challenge : null;
  const outcome = result === "correct" || result === "wrong" ? result : "";

  const [{ rows, next }, challenges, topFailures] = await Promise.all([
    getAttempts(admin, {
      username: username || null,
      challengeId,
      isCorrect: outcome ? outcome === "correct" : null,
      before: readCursor(before),
    }),
    getChallengeList(admin),
    getTopFailures(admin),
  ]);

  const filters = new URLSearchParams();
  if (username) filters.set("player", username);
  if (challengeId) filters.set("challenge", challengeId);
  if (outcome) filters.set("result", outcome);
  const firstPage = `/admin/submissions?${filters}`;
  if (next) filters.set("before", `${next.created_at}_${next.id}`);

  return (
    <div className="flex flex-col gap-10 py-8">
      <section className="flex flex-col gap-4">
        <SectionTitle>{t("admin.topFailures")}</SectionTitle>
        {topFailures.length === 0 ? (
          <p className="text-sm text-muted">{t("admin.topFailuresEmpty")}</p>
        ) : (
          <Table>
            <caption className="sr-only">
              {t("admin.topFailuresCaption")}
            </caption>
            <thead>
              <tr>
                <HeadCell>{t("common.player")}</HeadCell>
                <HeadCell numeric>{t("admin.wrongFlags")}</HeadCell>
                <HeadCell numeric>{t("admin.challenges")}</HeadCell>
                <HeadCell numeric>{t("admin.lastUtc")}</HeadCell>
              </tr>
            </thead>
            <tbody>
              {topFailures.map((row) => (
                <tr key={row.user_id} className={bodyRow}>
                  <Cell className="font-mono">
                    <Link
                      href={`/admin/players/${row.user_id}`}
                      className="hover:text-accent"
                    >
                      {row.username}
                    </Link>
                  </Cell>
                  <Cell numeric>{number(row.failure_count)}</Cell>
                  <Cell numeric>{number(row.challenge_count)}</Cell>
                  <Cell numeric className="text-muted">
                    {utc(row.last_attempt_at, "seconds")}
                  </Cell>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
      <section className="flex flex-col gap-4">
        <SectionTitle>{t("admin.allSubmissions")}</SectionTitle>
        <form
          key={firstPage}
          className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_10rem_auto]"
        >
          <TextField
            id="player"
            name="player"
            label={t("admin.username")}
            defaultValue={username}
            maxLength={24}
            autoCapitalize="none"
            spellCheck={false}
          />
          <SelectField
            id="challenge"
            name="challenge"
            label={t("common.challenge")}
            defaultValue={challengeId ?? ""}
          >
            <option value="">{t("admin.all")}</option>
            {challenges.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="result"
            name="result"
            label={t("admin.result")}
            defaultValue={outcome}
          >
            <option value="">{t("admin.all")}</option>
            <option value="correct">{t("admin.correct")}</option>
            <option value="wrong">{t("admin.wrong")}</option>
          </SelectField>
          <button type="submit" className={secondaryButton}>
            {t("admin.filter")}
          </button>
        </form>
        <AttemptTable attempts={rows} />
        <nav aria-label={t("admin.pages")} className="flex flex-wrap gap-3">
          {before && (
            <Link href={firstPage} className={secondaryButton}>
              {t("admin.newest")}
            </Link>
          )}
          {next && (
            <Link
              href={`/admin/submissions?${filters}`}
              className={secondaryButton}
            >
              {t("admin.older")}
            </Link>
          )}
        </nav>
      </section>
    </div>
  );
}
