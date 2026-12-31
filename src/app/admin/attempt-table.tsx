"use client";

import Link from "next/link";

import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { useAdminI18n } from "@/i18n/client";
import type { AdminAttemptRow } from "@/lib/supabase/database.types";

export function AttemptTable({ attempts }: { attempts: AdminAttemptRow[] }) {
  const { t, utc } = useAdminI18n();
  return (
    <Table>
      <caption className="sr-only">{t("admin.attemptsCaption")}</caption>
      <thead>
        <tr>
          <HeadCell>{t("admin.timeUtc")}</HeadCell>
          <HeadCell>{t("common.player")}</HeadCell>
          <HeadCell>{t("common.challenge")}</HeadCell>
          <HeadCell>{t("admin.result")}</HeadCell>
        </tr>
      </thead>
      <tbody>
        {attempts.map((attempt) => (
          <tr key={attempt.id} className={bodyRow}>
            <Cell className="font-mono whitespace-nowrap text-muted">
              {utc(attempt.created_at, "seconds")}
            </Cell>
            <Cell className="font-mono">
              <Link
                href={`/admin/players/${attempt.user_id}`}
                className="hover:text-accent"
              >
                {attempt.username}
              </Link>
            </Cell>
            <Cell className="wrap-anywhere">{attempt.challenge_title}</Cell>
            <Cell
              className={`font-mono ${attempt.is_correct ? "text-accent" : "text-muted"}`}
            >
              {attempt.is_correct ? t("admin.correct") : t("admin.wrong")}
            </Cell>
          </tr>
        ))}
        {attempts.length === 0 && (
          <tr>
            <Cell colSpan={4} className="text-muted">
              {t("admin.noSubmissions")}
            </Cell>
          </tr>
        )}
      </tbody>
    </Table>
  );
}
