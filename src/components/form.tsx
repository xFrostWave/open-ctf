"use client";

import type { ComponentProps, FormEvent, ReactNode } from "react";

import { primaryButton } from "@/components/styles";
import { useI18n } from "@/i18n/client";

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
}

const control =
  "w-full rounded-xs border border-border bg-background px-3 py-2 font-mono text-sm file:mr-4 file:text-accent placeholder:text-muted hover:border-muted focus-visible:border-accent";

function hintIdOf({ id, hint }: Pick<FieldProps, "id" | "hint">) {
  return hint ? `${id}-hint` : undefined;
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * Replaces the browser's own validation messages, which follow the language of
 * the browser instead of the page. Spread the result on a form control.
 */
export function useValidationMessages() {
  const { t } = useI18n();

  function describe(control: Control): string {
    const { validity } = control;
    const { min, max, minLength, maxLength } = control as HTMLInputElement;
    if (validity.valueMissing) {
      return control.type === "checkbox"
        ? t("validation.requiredCheckbox")
        : t("validation.required");
    }
    if (validity.typeMismatch && control.type === "email") {
      return t("validation.email");
    }
    if (validity.patternMismatch) return t("validation.format");
    if (validity.tooShort) return t("validation.tooShort", { min: minLength });
    if (validity.tooLong) return t("validation.tooLong", { max: maxLength });
    if (validity.rangeUnderflow) {
      return t("validation.tooSmall", { min: Number(min) });
    }
    if (validity.rangeOverflow) {
      return t("validation.tooLarge", { max: Number(max) });
    }
    if (validity.stepMismatch) return t("validation.wholeNumber");
    return t("validation.invalid");
  }

  return {
    onInvalid(event: FormEvent<Control>) {
      const control = event.currentTarget;
      // Clear the last message first: it counts as an error of its own.
      control.setCustomValidity("");
      if (!control.validity.valid) control.setCustomValidity(describe(control));
    },
    onInput(event: FormEvent<Control>) {
      event.currentTarget.setCustomValidity("");
    },
  };
}

function Field({
  id,
  label,
  hint,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintIdOf({ id, hint })} className="text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextField({
  id,
  label,
  hint,
  ...input
}: ComponentProps<"input"> & FieldProps) {
  const validation = useValidationMessages();
  return (
    <Field id={id} label={label} hint={hint}>
      <input
        id={id}
        aria-describedby={hintIdOf({ id, hint })}
        className={control}
        {...validation}
        {...input}
      />
    </Field>
  );
}

export function TextAreaField({
  id,
  label,
  hint,
  ...textarea
}: ComponentProps<"textarea"> & FieldProps) {
  const validation = useValidationMessages();
  return (
    <Field id={id} label={label} hint={hint}>
      <textarea
        id={id}
        aria-describedby={hintIdOf({ id, hint })}
        className={`${control} leading-6`}
        {...validation}
        {...textarea}
      />
    </Field>
  );
}

export function SelectField({
  id,
  label,
  hint,
  ...select
}: ComponentProps<"select"> & FieldProps) {
  const validation = useValidationMessages();
  return (
    <Field id={id} label={label} hint={hint}>
      <select
        id={id}
        aria-describedby={hintIdOf({ id, hint })}
        className={`${control} h-9.5`}
        {...validation}
        {...select}
      />
    </Field>
  );
}

export function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <button type="submit" disabled={pending} className={primaryButton}>
      {children}
    </button>
  );
}

export function FormError({ message }: { message: string | null }) {
  return (
    <p role="alert" className="font-mono text-sm text-danger empty:hidden">
      {message}
    </p>
  );
}
