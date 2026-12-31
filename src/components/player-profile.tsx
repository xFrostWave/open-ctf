import { EmptyState } from "@/components/empty-state";
import { EnglishTerms } from "@/components/english-terms";
import { LocalTime, TimeZoneLabel } from "@/components/local-time";
import { MetricStrip } from "@/components/metric-strip";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { getI18n } from "@/i18n/server";
import type { PlayerProfile } from "@/lib/players";

export async function PlayerStats({ summary }: Pick<PlayerProfile, "summary">) {
  const { t, number } = await getI18n();
  return (
    <MetricStrip
      metrics={[
        {
          label: t("common.rank"),
          value: summary.rank ? `#${number(summary.rank)}` : "—",
        },
        { label: t("common.score"), value: number(summary.score) },
        { label: t("common.solves"), value: number(summary.solve_count) },
        { label: "First Bloods", value: number(summary.first_blood_count) },
      ]}
    />
  );
}

export async function SolveLog({ solves }: Pick<PlayerProfile, "solves">) {
  const { t, rich, number } = await getI18n();
  if (solves.length === 0) {
    return <EmptyState title={t("common.noSolves")} />;
  }
  return (
    <Table>
      <caption className="sr-only">{t("profile.solveCaption")}</caption>
      <thead>
        <tr>
          <HeadCell>
            {rich("profile.solvedAt", { zone: <TimeZoneLabel /> })}
          </HeadCell>
          <HeadCell>{t("common.challenge")}</HeadCell>
          <HeadCell className="hidden sm:table-cell">
            {t("common.category")}
          </HeadCell>
          <HeadCell numeric>{t("common.pointsLabel")}</HeadCell>
        </tr>
      </thead>
      <tbody>
        {solves.map((solve) => (
          <tr
            key={`${solve.challenge_title}-${solve.solved_at}`}
            className={bodyRow}
          >
            <Cell className="font-mono text-muted">
              <LocalTime iso={solve.solved_at} />
            </Cell>
            <Cell>
              <span className="wrap-anywhere">{solve.challenge_title}</span>
              {solve.is_first_blood && (
                <span className="meta ml-3 whitespace-nowrap text-accent">
                  <EnglishTerms>First Blood</EnglishTerms>
                </span>
              )}
            </Cell>
            <Cell className="hidden font-mono text-muted sm:table-cell">
              {solve.category} / {t(`common.difficulty_${solve.difficulty}`)}
            </Cell>
            <Cell numeric>{number(solve.awarded_points)}</Cell>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
