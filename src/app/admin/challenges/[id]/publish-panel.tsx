"use client";

import { useAdminI18n } from "@/i18n/client";

import { ConfirmAction } from "../../confirm-action";
import { Panel } from "../../panel";

export function PublishPanel({
  challengeId,
  isPublished,
  hasFlag,
}: {
  challengeId: string;
  isPublished: boolean;
  hasFlag: boolean;
}) {
  const { t } = useAdminI18n();
  const url = `/api/admin/challenges/${challengeId}/published`;
  return (
    <Panel
      title={t("admin.status")}
      status={isPublished ? t("admin.published") : t("admin.draft")}
    >
      {isPublished ? (
        <ConfirmAction
          key="unpublish"
          label={t("admin.unpublish")}
          confirmLabel={t("admin.unpublish")}
          description={t("admin.unpublishEffect")}
          method="PUT"
          url={url}
          body={{ published: false }}
        />
      ) : hasFlag ? (
        <ConfirmAction
          key="publish"
          label={t("admin.publish")}
          confirmLabel={t("admin.publish")}
          description={t("admin.publishEffect")}
          method="PUT"
          url={url}
          body={{ published: true }}
        />
      ) : (
        <p className="text-sm text-muted">{t("admin.publishNeedsFlag")}</p>
      )}
    </Panel>
  );
}
