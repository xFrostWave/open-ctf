import { io } from "next/cache";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { BrandImage } from "@/components/brand-image";
import { EnglishTerms } from "@/components/english-terms";
import { EventStatus } from "@/components/event-status";
import { MetricStrip } from "@/components/metric-strip";
import { RulesList } from "@/components/rules-list";
import { SectionTitle } from "@/components/section-title";
import { primaryButton, secondaryButton } from "@/components/styles";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { brandConfig } from "@/config/brand.config";
import { getI18n } from "@/i18n/server";
import { getEventState, type EventState } from "@/lib/event";
import {
  MAX_FAILED_ATTEMPTS,
  RATE_LIMIT_WINDOW_SECONDS,
} from "@/lib/flags/limits";
import { getPlatformOverview } from "@/lib/platform";

type Overview = Awaited<ReturnType<typeof getPlatformOverview>>;

export default async function Home() {
  const { locale, t, localize } = await getI18n();
  const scoringNotes = [
    t("home.noteFormat", { format: `${brandConfig.flagPrefix}{...}` }),
    t("home.noteOnce"),
    t("home.noteFirstBlood"),
    t("home.noteHints"),
    t("home.noteTies"),
    t("home.noteRateLimit", {
      attempts: MAX_FAILED_ATTEMPTS,
      seconds: RATE_LIMIT_WINDOW_SECONDS,
    }),
  ];
  return (
    <>
      <section className="grid items-center gap-10 py-14 lg:grid-cols-[1fr_auto]">
        <div className="flex max-w-xl flex-col gap-5">
          <p className="meta text-accent">
            <EnglishTerms>{localize(brandConfig.tagline)}</EnglishTerms>
          </p>
          <h1 className="font-serif text-5xl font-semibold tracking-tight">
            {brandConfig.clubName}
          </h1>
          <p className="leading-7 text-muted">
            {localize(brandConfig.description)}
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href="/challenges" className={primaryButton}>
              {t("home.openChallenges")}
            </Link>
            <Link href="/register" className={secondaryButton}>
              {t("home.register")}
            </Link>
            <Link href="/scoreboard" className={secondaryButton}>
              {t("home.scoreboard")}
            </Link>
          </div>
        </div>
        <BrandImage
          asset={brandConfig.assets.hero}
          preload
          className="h-auto w-full max-w-lg lg:w-lg"
        />
      </section>

      <Suspense fallback={<PlatformOverview overview={null} />}>
        <LiveOverview />
      </Suspense>

      <div className="mt-14 grid gap-x-12 gap-y-12 lg:grid-cols-2">
        <section id="rules" className="flex scroll-mt-6 flex-col gap-4">
          <SectionTitle>{localize(brandConfig.rules.title)}</SectionTitle>
          <div className="border-y border-border">
            <RulesList locale={locale} />
          </div>
        </section>
        <section className="flex flex-col gap-4">
          <SectionTitle>{t("home.scoring")}</SectionTitle>
          <ul className="flex flex-col border-y border-border text-sm leading-6">
            {scoringNotes.map((note) => (
              <li
                key={note}
                className="border-b border-border py-3 last:border-b-0"
              >
                {note}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

async function LiveOverview() {
  await io();
  let overview: Overview | null = null;
  let event: EventState | null = null;
  try {
    [overview, event] = await Promise.all([
      getPlatformOverview(),
      getEventState(),
    ]);
  } catch (error) {
    unstable_rethrow(error);
    // The rest of the page is still useful without the figures.
    console.error("Could not load the platform overview:", error);
  }
  return (
    <>
      <PlatformOverview overview={overview} />
      {event && (
        <div className="mt-4">
          <EventStatus event={event} />
        </div>
      )}
    </>
  );
}

async function PlatformOverview({ overview }: { overview: Overview | null }) {
  const { t, number } = await getI18n();
  const stats = overview?.stats;
  const show = (value?: number) => (value === undefined ? "—" : number(value));
  return (
    <section
      aria-label={t("home.platformStatus")}
      className="flex flex-col gap-6"
    >
      <MetricStrip
        metrics={[
          { label: t("home.challenges"), value: show(stats?.challenge_count) },
          {
            label: t("home.pointsAvailable"),
            value: show(stats?.total_points),
          },
          { label: t("home.players"), value: show(stats?.player_count) },
          { label: t("common.solves"), value: show(stats?.solve_count) },
        ]}
      />
      {overview && overview.categories.length > 0 && (
        <Table>
          <caption className="sr-only">{t("home.categoryCaption")}</caption>
          <thead>
            <tr>
              <HeadCell>{t("common.category")}</HeadCell>
              <HeadCell numeric>{t("home.challenges")}</HeadCell>
              <HeadCell numeric>{t("common.pointsLabel")}</HeadCell>
            </tr>
          </thead>
          <tbody>
            {overview.categories.map((row) => (
              <tr key={row.category} className={bodyRow}>
                <Cell>{row.category}</Cell>
                <Cell numeric>{number(row.challenge_count)}</Cell>
                <Cell numeric>{number(row.total_points)}</Cell>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}
