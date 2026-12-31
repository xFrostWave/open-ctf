"use client";

import { useState, type FormEvent } from "react";

import { FormError, TextField } from "@/components/form";
import { secondaryButton } from "@/components/styles";
import { useAdminI18n } from "@/i18n/client";
import type { ChallengeDetail } from "@/lib/admin/queries";
import {
  MAX_FILE_BYTES,
  MAX_FILES_PER_CHALLENGE,
} from "@/lib/supabase/storage";

import { ConfirmAction } from "../../confirm-action";
import { Panel } from "../../panel";
import { useAdminAction } from "../../use-admin-action";

/** The server only accepts names in this form, and checks again. */
function toSafeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^[^A-Za-z0-9]+/, "")
    .slice(-120);
}

export function FilePanel({
  challengeId,
  files,
}: {
  challengeId: string;
  files: ChallengeDetail["files"];
}) {
  const { t, bytes } = useAdminI18n();
  const url = `/api/admin/challenges/${challengeId}/files`;
  return (
    <Panel
      title={t("admin.files")}
      status={`${files.length}/${MAX_FILES_PER_CHALLENGE}`}
    >
      {files.map((file) => (
        <div
          key={file.id}
          className="flex w-full flex-col items-start gap-3 border-b border-border pb-5"
        >
          <div className="flex w-full items-baseline justify-between gap-4 font-mono text-sm">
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
          <p className="font-mono text-xs break-all text-muted">
            sha256 {file.sha256}
          </p>
          <ConfirmAction
            label={t("admin.delete")}
            confirmLabel={t("admin.deleteFile")}
            description={t("admin.deleteFileEffect", { file: file.file_name })}
            method="DELETE"
            url={`${url}/${file.id}`}
          />
        </div>
      ))}
      {files.length < MAX_FILES_PER_CHALLENGE && <UploadForm url={url} />}
    </Panel>
  );
}

function UploadForm({ url }: { url: string }) {
  const { t, bytes } = useAdminI18n();
  const { pending, error, upload } = useAdminAction();
  const [file, setFile] = useState<File | null>(null);
  const isTooLarge = file !== null && file.size > MAX_FILE_BYTES;
  const limit = bytes(MAX_FILE_BYTES);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file || isTooLarge) return;
    if (await upload(url, file, toSafeName(file.name))) {
      form.reset();
      setFile(null);
    }
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
    >
      <TextField
        id="file"
        type="file"
        label={t("admin.uploadLabel")}
        hint={
          file
            ? t("admin.uploadSavedAs", {
                file: toSafeName(file.name),
                size: bytes(file.size),
              })
            : t("admin.uploadHint", { size: limit })
        }
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        required
      />
      <FormError
        message={
          isTooLarge ? t("admin.uploadTooLarge", { size: limit }) : error
        }
      />
      <button
        type="submit"
        disabled={pending || isTooLarge}
        className={`${secondaryButton} self-start`}
      >
        {pending ? t("admin.uploading") : t("admin.upload")}
      </button>
    </form>
  );
}
