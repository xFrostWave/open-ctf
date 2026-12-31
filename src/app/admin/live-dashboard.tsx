"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { MetricStrip } from "@/components/metric-strip";
import { SectionTitle } from "@/components/section-title";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { useAdminI18n } from "@/i18n/client";
import type { LiveOverview } from "@/lib/admin/queries";
import { usePolling } from "@/lib/use-polling";

import { AttemptTable } from "./attempt-table";

const POLL_INTERVAL_MS = 10_000;

export function LiveDashboard({
  initial,
  children,
}: {
  initial: LiveOverview;
  children: ReactNode;
}) {
  const { t, number, utc } = useAdminI18n();
  const { data, isStale } = usePolling(
    "/api/admin/overview",
    initial,
    POLL_INTERVAL_MS,
  );
  const { counts, event, standings, attempts } = data;

  return (
    <>
      <section
        aria-label={t("admin.liveFigures")}
        className="flex flex-col gap-4"
      >
        <MetricStrip
          metrics={[
            { label: t("admin.players"), value: number(counts.player_count) },
            {
              label: t("admin.publishedDrafts"),
              value: `${number(counts.published_count)} / ${number(counts.draft_count)}`,
            },
            { label: t("common.solves"), value: number(counts.solve_count) },
            {
              label: t("admin.wrongLastHour"),
              value: `${number(counts.failures_last_hour)} / ${number(counts.attempts_last_hour)}`,
            },
          ]}
        />
        <p className="font-mono text-sm text-muted">
          <span className="text-foreground">
            {t(`common.phase_${event.phase}`)}
          </span>
          {" / "}
          {event.frozen_at
            ? t("admin.boardFrozen", { time: utc(event.frozen_at) })
            : t("admin.boardLive")}
          {" / "}
          {t("admin.disqualifiedCount", { number: counts.disqualified_count })}
        </p>
        <p role="status" className="font-mono text-xs text-muted">
          {isStale
            ? t("admin.stale")
            : t("common.updatesEvery", { seconds: POLL_INTERVAL_MS / 1000 })}
        </p>
      </section>
      {children}
      <div className="grid gap-x-8 gap-y-12 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-4">
          <SectionTitle>{t("admin.standings")}</SectionTitle>
          <Table>
            <caption className="sr-only">{t("admin.standingsCaption")}</caption>
            <thead>
              <tr>
                <HeadCell numeric>{t("common.rank")}</HeadCell>
                <HeadCell>{t("common.player")}</HeadCell>
                <HeadCell numeric>{t("common.score")}</HeadCell>
                <HeadCell numeric>{t("common.solves")}</HeadCell>
                <HeadCell numeric>FB</HeadCell>
              </tr>
            </thead>
            <tbody>
              {standings.map((row) => (
                <tr key={row.username} className={bodyRow}>
                  <Cell numeric className="text-muted">
                    {number(row.rank)}
                  </Cell>
                  <Cell className="font-mono">
                    <Link
                      href={`/admin/players?q=${row.username}`}
                      className="hover:text-accent"
                    >
                      {row.username}
                    </Link>
                  </Cell>
                  <Cell numeric className="text-accent">
                    {number(row.score)}
                  </Cell>
                  <Cell numeric>{number(row.solve_count)}</Cell>
                  <Cell numeric>{number(row.first_blood_count)}</Cell>
                </tr>
              ))}
              {standings.length === 0 && (
                <tr>
                  <Cell colSpan={5} className="text-muted">
                    {t("common.noSolves")}
                  </Cell>
                </tr>
              )}
            </tbody>
          </Table>
        </section>
        <section className="flex min-w-0 flex-col gap-4">
          <SectionTitle>{t("admin.recentSubmissions")}</SectionTitle>
          <AttemptTable attempts={attempts} />
        </section>
      </div>
    </>
  );
}
