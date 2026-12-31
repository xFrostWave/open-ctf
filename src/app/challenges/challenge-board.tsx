"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { MetricStrip } from "@/components/metric-strip";
import { useI18n } from "@/i18n/client";
import type { ChallengeListItem, ChallengeOverview } from "@/lib/challenges";
import type { EventPhase } from "@/lib/supabase/database.types";

import { ChallengeDialog } from "./challenge-dialog";

/** Why flags and hints are closed, or null while they are open. */
const CLOSED_REASONS = {
  upcoming: "challenges.upcoming",
  running: null,
  paused: "challenges.paused",
  ended: "challenges.ended",
} as const satisfies Record<EventPhase, string | null>;

function sumPoints(items: ChallengeListItem[]): number {
  return items.reduce((sum, item) => sum + item.points, 0);
}

export function ChallengeBoard({
  overview,
  eventPhase,
}: {
  overview: ChallengeOverview;
  eventPhase: EventPhase;
}) {
  const { t, number } = useI18n();
  const router = useRouter();
  const [category, setCategory] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Solves from this visit, shown before the refreshed server data arrives.
  const [newlySolved, setNewlySolved] = useState<ReadonlySet<string>>(
    new Set(),
  );

  if (overview.challenges.length === 0) {
    return (
      <div className="py-8">
        <EmptyState
          title={
            eventPhase === "upcoming"
              ? t("challenges.opensLater")
              : t("challenges.none")
          }
        />
      </div>
    );
  }

  const items = overview.challenges.map((challenge) => ({
    ...challenge,
    solved: challenge.solved || newlySolved.has(challenge.id),
  }));
  const solved = items.filter((item) => item.solved);
  const categories = [...new Set(items.map((item) => item.category))];
  const visible = category
    ? items.filter((item) => item.category === category)
    : items;
  const closedReason = CLOSED_REASONS[eventPhase];
  const selected = items.find((item) => item.id === selectedId);

  function handleSolved(challengeId: string) {
    setNewlySolved((current) => new Set(current).add(challengeId));
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8 py-8">
      <section aria-label={t("challenges.progress")} className="flex flex-col">
        <MetricStrip
          metrics={[
            {
              label: t("challenges.solvedLabel"),
              value: `${solved.length}/${items.length}`,
            },
            {
              label: t("challenges.pointsSolved"),
              value: `${number(sumPoints(solved))}/${number(sumPoints(items))}`,
            },
            {
              label: t("challenges.scoreAfterHints"),
              value: number(overview.score),
            },
            {
              label: t("common.rank"),
              value: overview.rank ? `#${number(overview.rank)}` : "—",
            },
          ]}
        />
        <div
          role="progressbar"
          aria-label={t("challenges.challengesSolved")}
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={solved.length}
          className="h-1.5 border border-t-0 border-border"
        >
          <div
            className="h-full bg-accent"
            style={{ width: `${(solved.length / items.length) * 100}%` }}
          />
        </div>
      </section>

      <section aria-label={t("challenges.list")}>
        <div
          role="group"
          aria-label={t("challenges.filter")}
          className="flex flex-wrap gap-x-7 border-b border-border font-mono text-sm"
        >
          {[null, ...categories].map((option) => {
            const group = option
              ? items.filter((item) => item.category === option)
              : items;
            return (
              <button
                key={option ?? "all"}
                type="button"
                aria-pressed={category === option}
                onClick={() => setCategory(option)}
                className="-mb-px border-b border-transparent py-3 text-muted hover:text-foreground aria-pressed:border-accent aria-pressed:text-foreground"
              >
                {option ?? t("challenges.all")}{" "}
                <span className="text-muted">
                  {group.filter((item) => item.solved).length}/{group.length}
                </span>
              </button>
            );
          })}
        </div>
        <ul>
          {visible.map((challenge) => (
            <li key={challenge.id} className="border-b border-border">
              <ChallengeRow
                challenge={challenge}
                onOpen={() => setSelectedId(challenge.id)}
              />
            </li>
          ))}
        </ul>
      </section>

      {selected && (
        <ChallengeDialog
          key={selected.id}
          challenge={selected}
          score={overview.score}
          closedReason={
            overview.disqualified
              ? t("challenges.disqualified")
              : closedReason && t(closedReason)
          }
          onClose={() => setSelectedId(null)}
          onSolved={() => handleSolved(selected.id)}
          onRefresh={() => router.refresh()}
        />
      )}
    </div>
  );
}

function ChallengeRow({
  challenge,
  onOpen,
}: {
  challenge: ChallengeListItem;
  onOpen: () => void;
}) {
  const { t, rich } = useI18n();
  const extras = [
    t("common.solveCount", { count: challenge.solveCount }),
    challenge.files.length > 0 &&
      t("challenges.fileCount", { count: challenge.files.length }),
    challenge.hints.length > 0 &&
      t("challenges.hintCount", { count: challenge.hints.length }),
  ].filter(Boolean);

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className="group grid w-full grid-cols-[1fr_auto] gap-x-6 gap-y-2 py-5 text-left hover:bg-surface sm:grid-cols-[9rem_1fr_auto] sm:px-4"
    >
      <span className="col-span-2 flex gap-3 font-mono text-xs leading-5 sm:col-span-1 sm:flex-col sm:gap-0.5 sm:pt-1.5">
        <span className="text-accent">{challenge.category}</span>
        <span className="text-muted">
          {t(`common.difficulty_${challenge.difficulty}`)}
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-1.5">
        <span className="font-serif text-xl font-semibold wrap-anywhere group-hover:text-accent">
          {challenge.title}
        </span>
        <span className="line-clamp-1 text-sm text-muted">
          {challenge.description}
        </span>
        <span className="font-mono text-xs leading-5 text-muted">
          {extras.join(" / ")}
          {challenge.firstBlood && (
            <>
              {" / "}
              {rich("challenges.firstBlood", {
                player: (
                  <span className="text-foreground">
                    {challenge.firstBlood}
                  </span>
                ),
              })}
            </>
          )}
        </span>
      </span>
      <span className="flex flex-col items-end gap-1 pt-1 font-mono text-sm">
        <span>{t("common.points", { points: challenge.points })}</span>
        {challenge.solved && (
          <span className="text-xs text-accent">{t("challenges.solved")}</span>
        )}
        {challenge.revoked && (
          <span className="text-xs text-muted">{t("challenges.revoked")}</span>
        )}
      </span>
    </button>
  );
}
