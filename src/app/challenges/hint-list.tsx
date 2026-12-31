"use client";

import { useState } from "react";

import { secondaryButton } from "@/components/styles";
import { useI18n } from "@/i18n/client";
import type { ChallengeHint } from "@/lib/challenges";
import type { UnlockHintResponse } from "@/lib/hints/unlock";

/** Null when the server cannot be reached. */
async function unlockHint(
  hintId: string,
  expectedCost: number,
): Promise<UnlockHintResponse | null> {
  try {
    const response = await fetch("/api/unlock-hint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hintId, expectedCost }),
    });
    return (await response.json()) as UnlockHintResponse;
  } catch {
    return null;
  }
}

export function HintList({
  hints,
  score,
  canUnlock,
  onChange,
}: {
  hints: ChallengeHint[];
  score: number;
  canUnlock: boolean;
  /** Called when the server data shown on the page is out of date. */
  onChange: () => void;
}) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="meta text-muted">{t("challenges.hints")}</h3>
      <ul className="border border-border text-sm">
        {hints.map((hint) => (
          <li
            key={hint.id}
            className="border-b border-border px-4 py-3 last:border-b-0"
          >
            <Hint
              hint={hint}
              score={score}
              canUnlock={canUnlock}
              onChange={onChange}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Hint({
  hint,
  score,
  canUnlock,
  onChange,
}: {
  hint: ChallengeHint;
  score: number;
  canUnlock: boolean;
  onChange: () => void;
}) {
  const { t } = useI18n();
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const content = hint.content ?? unlocked;
  const isFree = hint.cost === 0;
  const canAfford = hint.cost <= score;

  async function handleUnlock() {
    setError(null);
    setPending(true);
    const result = await unlockHint(hint.id, hint.cost);
    setPending(false);
    setIsConfirming(false);

    switch (result?.status) {
      case "unlocked":
        setUnlocked(result.content);
        break;
      case "cost_changed":
        setError(t("challenges.costChanged", { points: result.cost }));
        break;
      case "insufficient_points":
        setError(t("challenges.notEnoughPoints"));
        break;
      case "challenge_solved":
        setError(t("challenges.alreadySolved"));
        break;
      case "error":
        setError(result.message);
        return;
      case undefined:
        setError(t("common.unreachable"));
        return;
    }
    onChange();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-9.5 flex-wrap items-center justify-between gap-3 font-mono">
        <p>
          {t("challenges.hint", { number: hint.position })}{" "}
          <span className="text-muted">
            /{" "}
            {isFree
              ? t("common.free")
              : t("common.points", { points: hint.cost })}
          </span>
        </p>
        {content === null &&
          (!canUnlock ? (
            <span className="text-xs text-muted">{t("challenges.locked")}</span>
          ) : isConfirming ? (
            <span className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={handleUnlock}
                className={secondaryButton}
              >
                {pending
                  ? t("challenges.unlocking")
                  : t("challenges.spend", { points: hint.cost })}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => setIsConfirming(false)}
                className={secondaryButton}
              >
                {t("common.cancel")}
              </button>
            </span>
          ) : canAfford ? (
            <button
              type="button"
              disabled={pending}
              onClick={isFree ? handleUnlock : () => setIsConfirming(true)}
              className={secondaryButton}
            >
              {pending ? t("challenges.unlocking") : t("challenges.unlock")}
            </button>
          ) : (
            <span className="text-xs text-muted">
              {t("challenges.balance", { points: score })}
            </span>
          ))}
      </div>
      {content !== null && (
        <p className="leading-6 whitespace-pre-wrap wrap-anywhere">{content}</p>
      )}
      <p role="alert" className="font-mono text-sm text-danger empty:hidden">
        {error}
      </p>
    </div>
  );
}
