"use client";

import { useState } from "react";

import { TextField } from "@/components/form";
import { useAdminI18n } from "@/i18n/client";
import { formatTimestamp, formatUtcOffset } from "@/i18n/format";
import { useTimeZone } from "@/lib/use-time-zone";

/** <input type="datetime-local"> has no time zone. This field holds UTC. */
function toInputValue(iso: string | null): string {
  return iso ? new Date(iso).toISOString().slice(0, 16) : "";
}

export function fromInputValue(
  value: FormDataEntryValue | null,
): string | null {
  return value ? new Date(`${value}Z`).toISOString() : null;
}

/** UTC date and time input that also shows the value in the browser's zone. */
export function UtcField({
  id,
  name,
  label,
  hint,
  initial = null,
  required,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  initial?: string | null;
  required?: boolean;
}) {
  const { locale, t } = useAdminI18n();
  const timeZone = useTimeZone();
  const [value, setValue] = useState(toInputValue(initial));

  const iso = fromInputValue(value);
  const local =
    iso && timeZone
      ? `${formatTimestamp(locale, iso, { timeZone })} (${formatUtcOffset(iso, timeZone)})`
      : "—";

  return (
    <div className="flex flex-col gap-2">
      <TextField
        id={id}
        name={name}
        type="datetime-local"
        label={label}
        hint={hint}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        required={required}
      />
      <output htmlFor={id} className="font-mono text-xs text-muted">
        {t("admin.localPreview", { time: local })}
      </output>
    </div>
  );
}
