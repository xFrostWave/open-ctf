"use client";

import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { LocalTime, TimeZoneLabel } from "@/components/local-time";
import { MetricStrip } from "@/components/metric-strip";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { useI18n } from "@/i18n/client";
import type { Scoreboard } from "@/lib/scoreboard";
import { usePolling } from "@/lib/use-polling";

const POLL_INTERVAL_MS = 15_000;

export function LiveScoreboard({
  initialScoreboard,
  currentUsername,
}: {
  initialScoreboard: Scoreboard;
  /** Null for visitors, who cannot open player profiles. */
  currentUsername: string | null;
}) {
  const { t, rich, number } = useI18n();
  const {
    data: { rows, frozenAt },
    isStale,
  } = usePolling("/api/scoreboard", initialScoreboard, POLL_INTERVAL_MS);

  const freezeNotice = frozenAt && (
    <p className="border border-border bg-surface px-5 py-4 font-mono text-sm">
      {rich("scoreboard.frozen", {
        time: (
          <span className="text-accent">
            <LocalTime iso={frozenAt} withZone />
          </span>
        ),
      })}
    </p>
  );

  if (rows.length === 0) {
    return (
      <>
        {freezeNotice}
        <EmptyState title={t("common.noSolves")}>
          {t("scoreboard.empty")}
        </EmptyState>
      </>
    );
  }

  const totalSolves = rows.reduce((sum, row) => sum + row.solve_count, 0);
  const firstBloods = rows.reduce((sum, row) => sum + row.first_blood_count, 0);

  return (
    <>
      {freezeNotice}
      <MetricStrip
        metrics={[
          { label: t("scoreboard.rankedPlayers"), value: number(rows.length) },
          { label: t("scoreboard.topScore"), value: number(rows[0].score) },
          { label: t("scoreboard.totalSolves"), value: number(totalSolves) },
          { label: "First Bloods", value: number(firstBloods) },
        ]}
      />
      <Table>
        <caption className="sr-only">{t("scoreboard.caption")}</caption>
        <thead>
          <tr>
            <HeadCell numeric className="w-px">
              {t("common.rank")}
            </HeadCell>
            <HeadCell>{t("common.player")}</HeadCell>
            <HeadCell numeric>{t("common.score")}</HeadCell>
            <HeadCell numeric>{t("common.solves")}</HeadCell>
            <HeadCell numeric>
              <span className="sm:hidden">FB</span>
              <span lang="en" className="hidden sm:inline">
                First Bloods
              </span>
            </HeadCell>
            <HeadCell numeric className="hidden md:table-cell">
              {rich("scoreboard.lastSolve", { zone: <TimeZoneLabel /> })}
            </HeadCell>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isCurrent = row.username === currentUsername;
            return (
              <tr
                key={row.username}
                className={`${bodyRow} ${isCurrent ? "bg-surface" : ""}`}
              >
                <Cell numeric className="text-muted">
                  {number(row.rank)}
                </Cell>
                <Cell className="font-mono wrap-anywhere">
                  {currentUsername ? (
                    <Link
                      href={`/players/${row.username}`}
                      className="hover:text-accent"
                    >
                      {row.username}
                    </Link>
                  ) : (
                    row.username
                  )}
                  {isCurrent && (
                    <span className="text-accent"> {t("scoreboard.you")}</span>
                  )}
                </Cell>
                <Cell numeric className="text-accent">
                  {number(row.score)}
                </Cell>
                <Cell numeric>{number(row.solve_count)}</Cell>
                <Cell numeric>{number(row.first_blood_count)}</Cell>
                <Cell numeric className="hidden text-muted md:table-cell">
                  <LocalTime iso={row.last_solve_at} />
                </Cell>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <p role="status" className="font-mono text-xs text-muted">
        {isStale
          ? t("scoreboard.stale")
          : t("common.updatesEvery", { seconds: POLL_INTERVAL_MS / 1000 })}
      </p>
    </>
  );
}
