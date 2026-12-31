"use client";

import { useState, type FormEvent } from "react";

import {
  FormError,
  SubmitButton,
  TextField,
  useValidationMessages,
} from "@/components/form";
import { RulesList } from "@/components/rules-list";
import { brandConfig } from "@/config/brand.config";
import { useI18n } from "@/i18n/client";
import { authErrorKey } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";
import {
  isValidUsername,
  MIN_PASSWORD_LENGTH,
  USERNAME_PATTERN,
} from "@/lib/validation";

export function RegisterForm() {
  const { locale, t, localize } = useI18n();
  const validation = useValidationMessages();
  const usernameRule = t("auth.usernameRule");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username"));
    const rulesAccepted = form.get("rules") === "on";
    setError(null);

    if (!isValidUsername(username)) {
      setError(t("auth.invalidUsername", { rule: usernameRule }));
      return;
    }
    if (!rulesAccepted) {
      setError(t("auth.rulesNotAccepted"));
      return;
    }

    setPending(true);
    try {
      // These checks are for convenience. The handle_new_user() database
      // trigger enforces them, because this API can be called directly.
      const { data, error: authError } = await createClient().auth.signUp({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
        options: {
          data: {
            username,
            rules_accepted: rulesAccepted,
            rules_version: brandConfig.rules.version,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (authError) {
        // A trigger rejection arrives as a bare 500 without an error code. The
        // input is already validated, so the username is most likely taken.
        setError(
          authError.status === 500
            ? t("auth.usernameTaken")
            : t(authErrorKey(authError)),
        );
        setPending(false);
        return;
      }
      if (data.session) {
        // Full navigation, so nothing cached for a signed-out visitor is reused.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/challenges");
        return;
      }
      setConfirmationSent(true);
    } catch {
      setError(t("auth.registerUnreachable"));
      setPending(false);
    }
  }

  if (confirmationSent) {
    return (
      <p
        role="status"
        className="border border-border bg-surface px-5 py-4 text-sm leading-6"
      >
        {t("auth.checkInbox")}
      </p>
    );
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-2"
    >
      <div className="flex flex-col gap-5">
        <TextField
          id="username"
          name="username"
          label={t("auth.username")}
          hint={t("auth.usernameHint", { rule: usernameRule })}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          minLength={3}
          maxLength={24}
          pattern={USERNAME_PATTERN.source}
          required
        />
        <TextField
          id="email"
          name="email"
          type="email"
          label={t("auth.email")}
          hint={t("auth.emailHint")}
          autoComplete="email"
          required
        />
        <TextField
          id="password"
          name="password"
          type="password"
          label={t("auth.password")}
          hint={t("auth.passwordHint", { min: MIN_PASSWORD_LENGTH })}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </div>
      <div className="flex flex-col gap-5">
        <section className="border border-border">
          <h2 className="border-b border-border bg-surface px-5 py-3 font-mono text-sm font-medium">
            {localize(brandConfig.rules.title)}
          </h2>
          <div className="px-5">
            <RulesList locale={locale} />
          </div>
          <label className="flex items-start gap-3 border-t border-border bg-surface px-5 py-4 text-sm leading-6">
            <input
              type="checkbox"
              name="rules"
              required
              className="mt-1 size-4 shrink-0 accent-accent"
              {...validation}
            />
            {localize(brandConfig.rules.acceptanceLabel)}
          </label>
        </section>
        <FormError message={error} />
        <SubmitButton pending={pending}>
          {pending ? t("auth.registering") : t("auth.register")}
        </SubmitButton>
      </div>
    </form>
  );
}
