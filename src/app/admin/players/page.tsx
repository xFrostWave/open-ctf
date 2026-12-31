import Link from "next/link";
import { Suspense } from "react";

import { TextField } from "@/components/form";
import { PageHeader } from "@/components/page-header";
import { secondaryButton } from "@/components/styles";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { getI18n, pageTitle } from "@/i18n/server";
import { getPlayers, PAGE_SIZE } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";
import type { AdminPlayerRow } from "@/lib/supabase/database.types";

import { LoadingText } from "../loading-text";

export const generateMetadata = pageTitle("titles.players");

type Props = PageProps<"/admin/players">;

export default async function AdminPlayersPage({ searchParams }: Props) {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader label={t("admin.label")} title={t("admin.players")}>
        {t("admin.playersIntro")}
      </PageHeader>
      <Suspense fallback={<LoadingText />}>
        <Players searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function statusKey(player: AdminPlayerRow) {
  if (player.role === "admin") return "admin.role_admin";
  return player.disqualified_at ? "admin.disqualifiedLabel" : "admin.active";
}

function pageHref(search: string, page: number): string {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("q", search);
  return `/admin/players?${params}`;
}

async function Players({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireAdmin();
  const { t, number, utc } = await getI18n();
  const { q, page: pageParam } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 24) : "";
  const page = Math.min(
    Math.max(Math.trunc(Number(pageParam)) || 1, 1),
    10_000,
  );
  const { rows, total } = await getPlayers(admin, { search, page });

  return (
    <div className="flex flex-col gap-6 py-8">
      <form className="flex flex-wrap items-end gap-3">
        <TextField
          key={search}
          id="q"
          name="q"
          type="search"
          label={t("admin.usernameContains")}
          defaultValue={search}
          maxLength={24}
          autoCapitalize="none"
          spellCheck={false}
        />
        <button type="submit" className={secondaryButton}>
          {t("admin.search")}
        </button>
      </form>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t("admin.noPlayers")}</p>
      ) : (
        <Table>
          <caption className="sr-only">{t("admin.playersCaption")}</caption>
          <thead>
            <tr>
              <HeadCell numeric>{t("common.rank")}</HeadCell>
              <HeadCell>{t("common.player")}</HeadCell>
              <HeadCell>{t("admin.status")}</HeadCell>
              <HeadCell numeric>{t("common.score")}</HeadCell>
              <HeadCell numeric>{t("common.solves")}</HeadCell>
              <HeadCell numeric>First Bloods</HeadCell>
              <HeadCell numeric>{t("admin.wrongFlags")}</HeadCell>
              <HeadCell numeric>{t("admin.registeredUtc")}</HeadCell>
            </tr>
          </thead>
          <tbody>
            {rows.map((player) => (
              <tr key={player.user_id} className={bodyRow}>
                <Cell numeric className="text-muted">
                  {player.rank ? number(player.rank) : "—"}
                </Cell>
                <Cell className="font-mono">
                  <Link
                    href={`/admin/players/${player.user_id}`}
                    className="hover:text-accent"
                  >
                    {player.username}
                  </Link>
                </Cell>
                <Cell
                  className={`font-mono ${player.role === "admin" ? "text-accent" : "text-muted"}`}
                >
                  {t(statusKey(player))}
                </Cell>
                <Cell numeric>{number(player.score)}</Cell>
                <Cell numeric>{number(player.solve_count)}</Cell>
                <Cell numeric>{number(player.first_blood_count)}</Cell>
                <Cell numeric>{number(player.failure_count)}</Cell>
                <Cell numeric className="whitespace-nowrap text-muted">
                  {utc(player.registered_at)}
                </Cell>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <nav
        aria-label={t("admin.pages")}
        className="flex flex-wrap items-center gap-4 font-mono text-sm"
      >
        {page > 1 && (
          <Link href={pageHref(search, page - 1)} className={secondaryButton}>
            {t("admin.previous")}
          </Link>
        )}
        {page * PAGE_SIZE < total && (
          <Link href={pageHref(search, page + 1)} className={secondaryButton}>
            {t("admin.next")}
          </Link>
        )}
        <span className="text-muted">
          {t("admin.accountCount", { count: total })},{" "}
          {t("admin.page", { page })}
        </span>
      </nav>
    </div>
  );
}
