"use client";

import { useRouter } from "next/navigation";

import { useAdminI18n } from "@/i18n/client";

import { ConfirmAction } from "../../confirm-action";
import { Panel } from "../../panel";

export function DeleteChallenge({
  challengeId,
  slug,
  solveCount,
}: {
  challengeId: string;
  slug: string;
  solveCount: number;
}) {
  const { t, rich } = useAdminI18n();
  const router = useRouter();
  return (
    <Panel title={t("admin.delete")}>
      <p className="text-sm leading-6 text-muted">{t("admin.deleteInfo")}</p>
      <ConfirmAction
        label={t("admin.deleteChallenge")}
        confirmLabel={t("admin.deleteConfirm")}
        description={
          solveCount === 0
            ? t("admin.deleteEffect")
            : rich("admin.deleteEffectSolves", {
                solves: (
                  <strong>
                    {t("common.solveCount", { count: solveCount })}
                  </strong>
                ),
              })
        }
        method="DELETE"
        url={`/api/admin/challenges/${challengeId}`}
        input={{
          name: "slug",
          label: t("admin.typeToConfirm", { slug }),
          expected: slug,
        }}
        onDone={() => router.replace("/admin/challenges")}
      />
    </Panel>
  );
}
