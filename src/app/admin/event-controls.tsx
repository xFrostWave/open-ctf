"use client";

import type { FormEvent } from "react";

import { FormError } from "@/components/form";
import { secondaryButton } from "@/components/styles";
import { useAdminI18n } from "@/i18n/client";
import type { LiveOverview } from "@/lib/admin/queries";

import { ConfirmAction } from "./confirm-action";
import { Panel } from "./panel";
import { useAdminAction } from "./use-admin-action";
import { fromInputValue, UtcField } from "./utc-field";

const EVENT_URL = "/api/admin/event";

export function EventControls({
  settings,
}: {
  settings: LiveOverview["settings"];
}) {
  const { t, utc } = useAdminI18n();
  const frozenAt = settings.scoreboard_frozen_at;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <WindowPanel
        key={`${settings.starts_at}/${settings.ends_at}`}
        settings={settings}
      />
      <Panel
        title={t("admin.submissions")}
        status={
          settings.submissions_paused
            ? t("admin.submissionsPaused")
            : t("admin.submissionsOpen")
        }
      >
        <p className="text-sm leading-6 text-muted">{t("admin.pauseInfo")}</p>
        {settings.submissions_paused ? (
          <ConfirmAction
            key="resume"
            label={t("admin.resume")}
            confirmLabel={t("admin.resumeConfirm")}
            description={t("admin.resumeInfo")}
            method="PATCH"
            url={EVENT_URL}
            body={{ action: "pause", paused: false }}
          />
        ) : (
          <ConfirmAction
            key="pause"
            label={t("admin.pause")}
            confirmLabel={t("admin.pauseConfirm")}
            description={t("admin.pauseEffect")}
            method="PATCH"
            url={EVENT_URL}
            body={{ action: "pause", paused: true }}
          />
        )}
      </Panel>
      <Panel
        title={t("admin.freeze")}
        status={
          frozenAt
            ? t("admin.utc", { time: utc(frozenAt) })
            : t("admin.notFrozen")
        }
      >
        <p className="text-sm leading-6 text-muted">{t("admin.freezeInfo")}</p>
        {frozenAt ? (
          <ConfirmAction
            key="reveal"
            label={t("admin.reveal")}
            confirmLabel={t("admin.revealConfirm")}
            description={t("admin.revealEffect")}
            method="PATCH"
            url={EVENT_URL}
            body={{ action: "freeze", frozen: false, at: null }}
          />
        ) : (
          <>
            <ConfirmAction
              key="freeze"
              label={t("admin.freezeNow")}
              confirmLabel={t("admin.freezeConfirm")}
              description={t("admin.freezeEffect")}
              method="PATCH"
              url={EVENT_URL}
              body={{ action: "freeze", frozen: true, at: null }}
            />
            <ScheduleFreeze />
          </>
        )}
      </Panel>
    </div>
  );
}

function WindowPanel({ settings }: { settings: LiveOverview["settings"] }) {
  const { t } = useAdminI18n();
  const { pending, error, run } = useAdminAction();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await run("PATCH", EVENT_URL, {
      action: "window",
      startsAt: fromInputValue(form.get("startsAt")),
      endsAt: fromInputValue(form.get("endsAt")),
    });
  }

  return (
    <Panel title={t("admin.window")} status="UTC">
      <form
        method="post"
        onSubmit={handleSubmit}
        className="flex w-full flex-col gap-4"
      >
        <UtcField
          id="starts-at"
          name="startsAt"
          label={t("admin.startsAt")}
          hint={t("admin.startsHint")}
          initial={settings.starts_at}
        />
        <UtcField
          id="ends-at"
          name="endsAt"
          label={t("admin.endsAt")}
          hint={t("admin.endsHint")}
          initial={settings.ends_at}
        />
        <FormError message={error} />
        <button type="submit" disabled={pending} className={secondaryButton}>
          {pending ? t("admin.saving") : t("admin.saveWindow")}
        </button>
      </form>
    </Panel>
  );
}

function ScheduleFreeze() {
  const { t } = useAdminI18n();
  const { pending, error, run } = useAdminAction();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const at = fromInputValue(new FormData(event.currentTarget).get("at"));
    await run("PATCH", EVENT_URL, { action: "freeze", frozen: true, at });
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4 border-t border-border pt-5"
    >
      <UtcField id="freeze-at" name="at" label={t("admin.freezeAt")} required />
      <FormError message={error} />
      <button type="submit" disabled={pending} className={secondaryButton}>
        {pending ? t("admin.saving") : t("admin.scheduleFreeze")}
      </button>
    </form>
  );
}
