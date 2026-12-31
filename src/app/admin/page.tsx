import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { SectionTitle } from "@/components/section-title";
import { bodyRow, Cell, HeadCell, Table } from "@/components/table";
import { getI18n } from "@/i18n/server";
import { getAuditLog, getLiveOverview } from "@/lib/admin/queries";
import { requireAdmin } from "@/lib/admin/session";

import { EventControls } from "./event-controls";
import { LiveDashboard } from "./live-dashboard";
import { LoadingText } from "./loading-text";

const AUDIT_ENTRIES = 20;

export default async function AdminPage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader label={t("admin.label")} title={t("admin.eventTitle")}>
        {t("admin.eventIntro")}
      </PageHeader>
      <Suspense fallback={<LoadingText />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  const admin = await requireAdmin();
  const { t, utc } = await getI18n();
  const [overview, log] = await Promise.all([
    getLiveOverview(admin),
    getAuditLog(admin, AUDIT_ENTRIES),
  ]);

  return (
    <div className="flex flex-col gap-12 py-8">
      <LiveDashboard initial={overview}>
        <EventControls settings={overview.settings} />
      </LiveDashboard>
      <section className="flex flex-col gap-4">
        <SectionTitle>{t("admin.log")}</SectionTitle>
        {log.length === 0 ? (
          <p className="text-sm text-muted">{t("admin.logEmpty")}</p>
        ) : (
          <Table>
            <caption className="sr-only">{t("admin.logCaption")}</caption>
            <thead>
              <tr>
                <HeadCell>{t("admin.timeUtc")}</HeadCell>
                <HeadCell>{t("admin.label")}</HeadCell>
                <HeadCell>{t("admin.logAction")}</HeadCell>
                <HeadCell>{t("admin.logTarget")}</HeadCell>
                <HeadCell>{t("admin.logDetails")}</HeadCell>
              </tr>
            </thead>
            <tbody className="font-mono">
              {log.map((entry) => (
                <tr key={entry.id} className={bodyRow}>
                  <Cell className="whitespace-nowrap text-muted">
                    {utc(entry.created_at)}
                  </Cell>
                  <Cell>{entry.actor_name}</Cell>
                  <Cell className="whitespace-nowrap">{entry.action}</Cell>
                  <Cell>{entry.target}</Cell>
                  <Cell className="text-muted wrap-anywhere">
                    {Object.entries(entry.details)
                      .map(([key, value]) => `${key}=${value ?? "none"}`)
                      .join(", ")}
                  </Cell>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
    </div>
  );
}
