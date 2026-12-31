"use client";

import { useState, type FormEvent } from "react";

import { FormError, TextField } from "@/components/form";
import { secondaryButton } from "@/components/styles";
import { brandConfig } from "@/config/brand.config";
import { useAdminI18n } from "@/i18n/client";

import { Panel } from "../../panel";
import { useAdminAction } from "../../use-admin-action";

export function FlagPanel({
  challengeId,
  hasFlag,
}: {
  challengeId: string;
  hasFlag: boolean;
}) {
  const { t } = useAdminI18n();
  const { pending, error, run } = useAdminAction();
  const [isSaved, setIsSaved] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setIsSaved(false);
    const saved = await run(
      "PUT",
      `/api/admin/challenges/${challengeId}/flag`,
      { flag: new FormData(form).get("flag") },
    );
    if (saved) {
      form.reset();
      setIsSaved(true);
    }
  }

  return (
    <Panel
      title={t("admin.flag")}
      status={hasFlag ? t("admin.flagSet") : t("admin.flagMissing")}
    >
      <form
        method="post"
        onSubmit={handleSubmit}
        className="flex w-full flex-col gap-4"
      >
        <TextField
          id="flag"
          name="flag"
          label={hasFlag ? t("admin.replaceFlagLabel") : t("admin.newFlag")}
          hint={hasFlag ? t("admin.replaceFlagHint") : t("admin.newFlagHint")}
          placeholder={`${brandConfig.flagPrefix}{...}`}
          maxLength={256}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
        <FormError message={error} />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={pending} className={secondaryButton}>
            {pending
              ? t("admin.saving")
              : hasFlag
                ? t("admin.replaceFlag")
                : t("admin.saveFlag")}
          </button>
          <p role="status" className="font-mono text-sm text-accent">
            {isSaved && t("admin.saved")}
          </p>
        </div>
      </form>
    </Panel>
  );
}
