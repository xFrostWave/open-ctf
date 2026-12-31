"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  FormError,
  SelectField,
  SubmitButton,
  TextAreaField,
  TextField,
} from "@/components/form";
import { useAdminI18n } from "@/i18n/client";
import { DIFFICULTIES, LIMITS } from "@/lib/admin/limits";
import type { ChallengeDetail } from "@/lib/admin/queries";

import { useAdminAction } from "../use-admin-action";

/** Without `challenge` the form creates a draft and opens it. */
export function ChallengeForm({
  challenge,
  categories,
}: {
  challenge?: ChallengeDetail;
  categories: string[];
}) {
  const { t } = useAdminI18n();
  const router = useRouter();
  const { pending, error, run } = useAdminAction();
  const [isSaved, setIsSaved] = useState(false);
  const solveCount = challenge?.solveCount ?? 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaved(false);
    const form = new FormData(event.currentTarget);
    const body = {
      title: form.get("title"),
      slug: form.get("slug"),
      category: form.get("category"),
      difficulty: form.get("difficulty"),
      points: Number(form.get("points")),
      description: form.get("description"),
      updateSolves: form.get("updateSolves") === "on",
    };

    if (challenge) {
      const url = `/api/admin/challenges/${challenge.id}`;
      setIsSaved((await run("PUT", url, body)) !== null);
      return;
    }
    const created = await run<{ id: string }>(
      "POST",
      "/api/admin/challenges",
      body,
    );
    if (created) router.push(`/admin/challenges/${created.id}`);
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      onChange={() => setIsSaved(false)}
      className="flex w-full flex-col gap-5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="title"
          name="title"
          label={t("admin.title")}
          defaultValue={challenge?.title}
          maxLength={LIMITS.title}
          required
        />
        <TextField
          id="slug"
          name="slug"
          label={t("admin.slug")}
          hint={t("admin.slugHint")}
          defaultValue={challenge?.slug}
          maxLength={LIMITS.slug}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          autoCapitalize="none"
          spellCheck={false}
        />
        <TextField
          id="category"
          name="category"
          label={t("common.category")}
          list="categories"
          defaultValue={challenge?.category}
          maxLength={LIMITS.category}
          required
        />
        <datalist id="categories">
          {categories.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
        <div className="grid grid-cols-2 gap-5">
          <SelectField
            id="difficulty"
            name="difficulty"
            label={t("admin.difficulty")}
            defaultValue={challenge?.difficulty ?? "easy"}
          >
            {DIFFICULTIES.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {t(`common.difficulty_${difficulty}`)}
              </option>
            ))}
          </SelectField>
          <TextField
            id="points"
            name="points"
            type="number"
            label={t("common.pointsLabel")}
            defaultValue={challenge?.points}
            min={1}
            max={LIMITS.points}
            step={1}
            required
          />
        </div>
      </div>
      <TextAreaField
        id="description"
        name="description"
        label={t("admin.description")}
        hint={t("admin.descriptionHint")}
        defaultValue={challenge?.description}
        maxLength={LIMITS.description}
        rows={10}
        required
      />
      {solveCount > 0 && (
        <label className="flex items-start gap-3 text-sm leading-6">
          <input
            type="checkbox"
            name="updateSolves"
            className="mt-1 size-4 shrink-0 accent-accent"
          />
          {t("admin.updateSolves", { count: solveCount })}
        </label>
      )}
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pending={pending}>
          {pending
            ? t("admin.saving")
            : challenge
              ? t("admin.saveChanges")
              : t("admin.createDraft")}
        </SubmitButton>
        <p role="status" className="font-mono text-sm text-accent">
          {isSaved && t("admin.saved")}
        </p>
      </div>
    </form>
  );
}
