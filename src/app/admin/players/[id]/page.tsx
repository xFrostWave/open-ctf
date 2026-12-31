import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { MetricStrip } from "@/components/metric-strip";
import { PageHeader } from "@/components/page-header";
import { SectionTitle } from "@/components/section-title";
import { getI18n, pageTitle } from "@/i18n/server";
import { getPlayerDetail } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import type { AdminPlayerSolveRow } from "@/lib/supabase/database.types";
import { isUuid } from "@/lib/validation";

import { ConfirmAction } from "../../confirm-action";
import { Panel } from "../../panel";

export const generateMetadata = pageTitle("titles.player");

type Props = PageProps<"/admin/players/[id]">;

export default async function AdminPlayerPage({ params }: Props) {
  const { t } = await getI18n();
  return (
    <Suspense
      fallback={
        <PageHeader label={t("admin.players")} title={t("common.loading")} />
      }
    >
      <Player params={params} />
    </Suspense>
  );
}

async function Player({ params }: Pick<Props, "params">) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const player = await getPlayerDetail(admin, id);
  if (!player) notFound();

  const { t, number, utc } = await getI18n();
  const reasonInput = { name: "reason", label: t("admin.reason") };
  const url = `/api/admin/players/${id}/disqualified`;
  return (
    <>
      <PageHeader label={t("admin.players")} title={player.username}>
        <span className="font-mono text-sm">
          {t(`admin.role_${player.role}`)}
          {" / "}
          {t("admin.registeredAt", { time: utc(player.registered_at) })}
          {" / "}
          <Link
            href={`/admin/submissions?player=${player.username}`}
            className="text-accent hover:underline"
          >
            {t("admin.submissionsLink")}
          </Link>
        </span>
      </PageHeader>
      <div className="flex flex-col gap-10 py-8">
        <MetricStrip
          metrics={[
            {
              label: t("admin.liveRank"),
              value: player.rank ? `#${number(player.rank)}` : "—",
            },
            { label: t("common.score"), value: number(player.score) },
            {
              label: t("admin.solvesFirstBloods"),
              value: `${number(player.solve_count)} / ${number(player.first_blood_count)}`,
            },
            {
              label: t("admin.wrongFlags"),
              value: number(player.failure_count),
            },
          ]}
        />
        <Panel
          title={t("admin.participation")}
          status={
            player.disqualified_at
              ? t("admin.disqualifiedAt", { time: utc(player.disqualified_at) })
              : t("admin.active")
          }
        >
          {player.role === "admin" ? (
            <p className="text-sm text-muted">{t("admin.adminsNotRanked")}</p>
          ) : player.disqualified_at ? (
            <ConfirmAction
              key="reinstate"
              label={t("admin.reinstate")}
              confirmLabel={t("admin.reinstate")}
              description={t("admin.reinstateEffect")}
              method="PUT"
              url={url}
              body={{ active: false }}
              input={reasonInput}
            />
          ) : (
            <ConfirmAction
              key="disqualify"
              label={t("admin.disqualify")}
              confirmLabel={t("admin.disqualify")}
              description={t("admin.disqualifyEffect")}
              method="PUT"
              url={url}
              body={{ active: true }}
              input={reasonInput}
            />
          )}
        </Panel>
        <section className="flex flex-col gap-4">
          <SectionTitle>{t("admin.solves")}</SectionTitle>
          {player.solves.length === 0 ? (
            <p className="text-sm text-muted">{t("common.noSolves")}</p>
          ) : (
            <ul className="border border-border">
              {player.solves.map((solve) => (
                <Solve key={solve.solve_id} solve={solve} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

async function Solve({ solve }: { solve: AdminPlayerSolveRow }) {
  const { t, utc } = await getI18n();
  const reasonInput = { name: "reason", label: t("admin.reason") };
  const url = `/api/admin/solves/${solve.solve_id}/revoked`;
  const notes = [
    t("common.points", { points: solve.awarded_points }),
    t("admin.wrongBefore", { number: solve.failure_count }),
    solve.is_first_blood && "First Blood",
    !solve.is_published && t("admin.challengeUnpublished"),
    solve.revoked_at && t("admin.revokedAt", { time: utc(solve.revoked_at) }),
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-b-0">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="wrap-anywhere">{solve.challenge_title}</p>
        <p className="font-mono text-xs text-muted">
          {t("admin.utc", { time: utc(solve.solved_at, "seconds") })}
          {" / "}
          {notes.join(" / ")}
        </p>
      </div>
      {solve.revoked_at ? (
        <ConfirmAction
          key="restore"
          label={t("admin.restoreSolve")}
          confirmLabel={t("admin.restore")}
          description={t("admin.restoreEffect")}
          method="PUT"
          url={url}
          body={{ active: false }}
          input={reasonInput}
        />
      ) : (
        <ConfirmAction
          key="revoke"
          label={t("admin.revokeSolve")}
          confirmLabel={t("admin.revoke")}
          description={t("admin.revokeEffect")}
          method="PUT"
          url={url}
          body={{ active: true }}
          input={reasonInput}
        />
      )}
    </li>
  );
}
