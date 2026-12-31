"use client";

import { useId, useState, type ReactNode } from "react";

import { FormError, TextField } from "@/components/form";
import { primaryButton, secondaryButton } from "@/components/styles";
import { useAdminI18n } from "@/i18n/client";
import { LIMITS } from "@/lib/admin/limits";

import { useAdminAction } from "./use-admin-action";

/**
 * A button that explains its effect and asks again before it sends anything.
 * `input` adds a required text field: a reason, or a value to type back.
 */
export function ConfirmAction({
  label,
  confirmLabel,
  description,
  method,
  url,
  body = {},
  input,
  onDone,
}: {
  label: string;
  confirmLabel: string;
  description: ReactNode;
  method: "PUT" | "PATCH" | "DELETE";
  url: string;
  body?: object;
  input?: { name: string; label: string; expected?: string };
  onDone?: () => void;
}) {
  const { t } = useAdminI18n();
  const inputId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [value, setValue] = useState("");
  const { pending, error, run } = useAdminAction();

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={secondaryButton}
      >
        {label}
      </button>
    );
  }

  function close() {
    setIsOpen(false);
    setValue("");
  }

  const isReady =
    !input || (input.expected ? value === input.expected : value.trim() !== "");

  return (
    <form
      method="post"
      onSubmit={async (event) => {
        event.preventDefault();
        const payload = input ? { ...body, [input.name]: value } : body;
        if (await run(method, url, payload)) {
          close();
          onDone?.();
        }
      }}
      className="flex w-full max-w-xl flex-col gap-4 border border-border bg-surface p-4 text-left"
    >
      <div className="text-sm leading-6">{description}</div>
      {input && (
        <TextField
          id={inputId}
          label={input.label}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={LIMITS.reason}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
        />
      )}
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending || !isReady}
          className={primaryButton}
        >
          {pending ? t("admin.saving") : confirmLabel}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={close}
          className={secondaryButton}
        >
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}
