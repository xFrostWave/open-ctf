"use client";

import { useState, type FormEvent } from "react";

import { FormError, SubmitButton, TextField } from "@/components/form";
import { useI18n } from "@/i18n/client";
import { authErrorKey } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setPending(true);

    try {
      // Called from the browser so Supabase rate-limits each player's own IP,
      // not the single IP of this server.
      const { error: authError } = await createClient().auth.signInWithPassword(
        {
          email: String(form.get("email")).trim(),
          password: String(form.get("password")),
        },
      );
      if (authError) {
        setError(t(authErrorKey(authError)));
        setPending(false);
        return;
      }
      // Full navigation, so nothing cached for a signed-out visitor is reused.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/challenges");
    } catch {
      setError(t("auth.signInUnreachable"));
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5">
      <TextField
        id="email"
        name="email"
        type="email"
        label={t("auth.email")}
        autoComplete="email"
        required
      />
      <TextField
        id="password"
        name="password"
        type="password"
        label={t("auth.password")}
        autoComplete="current-password"
        required
      />
      <FormError message={error} />
      <SubmitButton pending={pending}>
        {pending ? t("auth.signingIn") : t("auth.signIn")}
      </SubmitButton>
    </form>
  );
}
