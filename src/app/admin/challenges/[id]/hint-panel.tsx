"use client";

import { useState, type FormEvent } from "react";

import { FormError, TextAreaField, TextField } from "@/components/form";
import { secondaryButton } from "@/components/styles";
import { useAdminI18n } from "@/i18n/client";
import { LIMITS } from "@/lib/admin/limits";
import type { AdminHintRow } from "@/lib/supabase/database.types";

import { ConfirmAction } from "../../confirm-action";
import { Panel } from "../../panel";
import { useAdminAction } from "../../use-admin-action";

export function HintPanel({
  challengeId,
  hints,
}: {
  challengeId: string;
  hints: AdminHintRow[];
}) {
  const { t } = useAdminI18n();
  const url = `/api/admin/challenges/${challengeId}/hints`;
  return (
    <Panel title={t("admin.hints")} status={hints.length}>
      {hints.map((hint, index) => (
        <Hint
          key={hint.id}
          hint={hint}
          number={index + 1}
          url={`${url}/${hint.id}`}
        />
      ))}
      <HintForm method="POST" url={url} title={t("admin.addHintTitle")} />
    </Panel>
  );
}

function Hint({
  hint,
  number,
  url,
}: {
  hint: AdminHintRow;
  number: number;
  url: string;
}) {
  const { t } = useAdminI18n();
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <div className="w-full border-b border-border pb-5">
        <HintForm
          method="PUT"
          url={url}
          title={t("admin.editHint", { number })}
          hint={hint}
          onClose={() => setIsEditing(false)}
        />
      </div>
    );
  }
  return (
    <article className="flex w-full flex-col gap-3 border-b border-border pb-5">
      <h3 className="font-mono text-sm">
        {t("admin.hint", { number })}{" "}
        <span className="text-muted">
          /{" "}
          {hint.cost === 0
            ? t("common.free")
            : t("common.points", { points: hint.cost })}
          {" / "}
          {t("admin.unlockCount", { count: hint.unlock_count })}
        </span>
      </h3>
      <p className="text-sm leading-6 whitespace-pre-wrap wrap-anywhere">
        {hint.content}
      </p>
      <div className="flex flex-wrap items-start gap-3">
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className={secondaryButton}
        >
          {t("admin.edit")}
        </button>
        <ConfirmAction
          label={t("admin.delete")}
          confirmLabel={t("admin.deleteHint")}
          description={
            hint.unlock_count === 0
              ? t("admin.deleteHintUnused")
              : t("admin.deleteHintUsed", { count: hint.unlock_count })
          }
          method="DELETE"
          url={url}
        />
      </div>
    </article>
  );
}

function HintForm({
  method,
  url,
  title,
  hint,
  onClose,
}: {
  method: "POST" | "PUT";
  url: string;
  title: string;
  hint?: AdminHintRow;
  onClose?: () => void;
}) {
  const { t } = useAdminI18n();
  const { pending, error, run } = useAdminAction();
  const id = hint?.id ?? "new-hint";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const saved = await run(method, url, {
      content: data.get("content"),
      cost: Number(data.get("cost")),
    });
    if (!saved) return;
    form.reset();
    onClose?.();
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
    >
      <h3 className="font-mono text-sm">{title}</h3>
      <TextAreaField
        id={`${id}-content`}
        name="content"
        label={t("admin.hintText")}
        hint={
          hint && hint.unlock_count > 0 ? t("admin.hintTextUsed") : undefined
        }
        defaultValue={hint?.content}
        maxLength={LIMITS.hint}
        rows={3}
        required
      />
      <TextField
        id={`${id}-cost`}
        name="cost"
        type="number"
        label={t("admin.hintCost")}
        hint={t("admin.hintCostHint")}
        defaultValue={hint?.cost ?? 0}
        min={0}
        max={LIMITS.points}
        step={1}
        required
      />
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={secondaryButton}>
          {pending
            ? t("admin.saving")
            : hint
              ? t("admin.saveHint")
              : t("admin.addHint")}
        </button>
        {onClose && (
          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            className={secondaryButton}
          >
            {t("common.cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
