"use client";

import { useState, type FormEvent } from "react";

import { SubmitButton, TextField } from "@/components/form";
import { brandConfig } from "@/config/brand.config";
import { useI18n } from "@/i18n/client";
import type { SubmitFlagResponse } from "@/lib/flags/submission";

type Feedback = { tone: "accent" | "danger"; text: string };

/** Null when the server cannot be reached. */
async function submitFlag(
  challengeId: string,
  flag: string,
): Promise<SubmitFlagResponse | null> {
  try {
    const response = await fetch("/api/submit-flag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeId, flag }),
    });
    return (await response.json()) as SubmitFlagResponse;
  } catch {
    return null;
  }
}

export function FlagForm({
  challengeId,
  solved,
  closedReason,
  onSolved,
}: {
  challengeId: string;
  solved: boolean;
  /** Why flags are not accepted, or null when they are. */
  closedReason: string | null;
  onSolved: () => void;
}) {
  const { t } = useI18n();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pending, setPending] = useState(false);

  function describe(result: SubmitFlagResponse | null): Feedback {
    switch (result?.status) {
      case "correct":
        return {
          tone: "accent",
          text: t("challenges.correct", { points: result.awardedPoints }),
        };
      case "already_solved":
        return { tone: "accent", text: t("challenges.alreadySolved") };
      case "incorrect":
        return { tone: "danger", text: t("challenges.incorrect") };
      case "rate_limited":
        return {
          tone: "danger",
          text: t("challenges.rateLimited", {
            seconds: result.retryAfterSeconds,
          }),
        };
      case "error":
        return { tone: "danger", text: result.message };
      case undefined:
        return { tone: "danger", text: t("common.unreachable") };
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const flag = String(new FormData(event.currentTarget).get("flag"));
    setFeedback(null);
    setPending(true);

    const result = await submitFlag(challengeId, flag);
    setFeedback(describe(result));
    setPending(false);
    if (result?.status === "correct" || result?.status === "already_solved") {
      onSolved();
    }
  }

  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      {solved ? (
        !feedback && (
          <p className="font-mono text-sm text-accent">
            {t("challenges.solvedStatus")}
          </p>
        )
      ) : closedReason === null ? (
        <form
          method="post"
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          <TextField
            id="flag"
            name="flag"
            label="Flag"
            placeholder={`${brandConfig.flagPrefix}{...}`}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={256}
            required
          />
          <SubmitButton pending={pending}>
            {pending ? t("challenges.checking") : t("challenges.submit")}
          </SubmitButton>
        </form>
      ) : (
        <p className="font-mono text-sm text-muted">{closedReason}</p>
      )}
      <p
        role="status"
        className={`font-mono text-sm empty:hidden ${feedback?.tone === "accent" ? "text-accent" : "text-danger"}`}
      >
        {feedback?.text}
      </p>
    </div>
  );
}
