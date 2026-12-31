"use client";

import { useEffect, useRef } from "react";

import { secondaryButton } from "@/components/styles";
import { useI18n } from "@/i18n/client";
import type { ChallengeFile, ChallengeListItem } from "@/lib/challenges";

import { FlagForm } from "./flag-form";
import { HintList } from "./hint-list";

export function ChallengeDialog({
  challenge,
  score,
  closedReason,
  onClose,
  onSolved,
  onRefresh,
}: {
  challenge: ChallengeListItem;
  score: number;
  closedReason: string | null;
  onClose: () => void;
  onSolved: () => void;
  onRefresh: () => void;
}) {
  const { t, rich } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // showModal() provides the focus trap, the Escape key and focus restore.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="challenge-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // The content fills the dialog, so only the backdrop hits it directly.
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl border border-border bg-background text-foreground backdrop:bg-background/85"
    >
      <div className="flex items-center justify-between gap-4 border-b border-border bg-surface py-2 pr-2 pl-5 font-mono text-xs text-muted">
        <p>
          <span className="text-accent">{challenge.category}</span>
          {" / "}
          {t(`common.difficulty_${challenge.difficulty}`)}
          {" / "}
          {t("common.points", { points: challenge.points })}
        </p>
        <button type="button" onClick={onClose} className={secondaryButton}>
          {t("challenges.close")}
        </button>
      </div>
      <div className="flex flex-col gap-6 p-5">
        <div className="flex flex-col gap-1.5">
          <h2
            id="challenge-title"
            className="font-serif text-3xl font-semibold tracking-tight wrap-anywhere"
          >
            {challenge.title}
          </h2>
          <p className="font-mono text-xs text-muted">
            {t("common.solveCount", { count: challenge.solveCount })}
            {" / "}
            {challenge.firstBlood
              ? rich("challenges.firstBlood", {
                  player: (
                    <span className="text-foreground">
                      {challenge.firstBlood}
                    </span>
                  ),
                })
              : t("challenges.firstBloodOpen")}
          </p>
        </div>
        {/* Plain text on purpose: descriptions are never rendered as HTML. */}
        <p className="text-sm leading-6 whitespace-pre-wrap wrap-anywhere">
          {challenge.description}
        </p>
        {challenge.files.length > 0 && <FileList files={challenge.files} />}
        {challenge.hints.length > 0 && (
          <HintList
            hints={challenge.hints}
            score={score}
            canUnlock={
              !challenge.solved && !challenge.revoked && closedReason === null
            }
            onChange={onRefresh}
          />
        )}
        <FlagForm
          challengeId={challenge.id}
          solved={challenge.solved}
          closedReason={
            challenge.revoked ? t("challenges.solveRevoked") : closedReason
          }
          onSolved={onSolved}
        />
      </div>
    </dialog>
  );
}

function FileList({ files }: { files: ChallengeFile[] }) {
  const { t, bytes } = useI18n();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="meta text-muted">{t("challenges.files")}</h3>
      <ul className="border border-border font-mono text-sm">
        {files.map((file) => (
          <li
            key={file.id}
            className="border-b border-border px-4 py-3 last:border-b-0"
          >
            <div className="flex items-baseline justify-between gap-4">
              <a
                href={`/api/files/${file.id}`}
                className="text-accent wrap-anywhere hover:underline"
              >
                {file.file_name}
              </a>
              <span className="shrink-0 text-muted">
                {bytes(file.size_bytes)}
              </span>
            </div>
            <p className="mt-1 text-xs break-all text-muted">
              sha256 {file.sha256}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
