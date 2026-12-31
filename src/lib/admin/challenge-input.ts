import "server-only";

import { ApiError } from "@/lib/api-error";
import type { Difficulty } from "@/lib/supabase/database.types";

import { readBoolean, readChoice, readInteger, readText } from "./input";
import { DIFFICULTIES, LIMITS } from "./limits";

function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, LIMITS.slug)
    .replace(/^-+|-+$/g, "");
}

export function readChallenge(body: Record<string, unknown>) {
  const title = readText(body, "title", { max: LIMITS.title });
  const slug =
    readText(body, "slug", { max: LIMITS.slug, optional: true }) ||
    slugify(title);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    throw new ApiError(400, "slug_format");
  }

  return {
    p_slug: slug,
    p_title: title,
    p_description: readText(body, "description", { max: LIMITS.description }),
    p_category: readText(body, "category", { max: LIMITS.category }),
    p_difficulty: readChoice<Difficulty>(body, "difficulty", DIFFICULTIES),
    p_points: readInteger(body, "points", { min: 1, max: LIMITS.points }),
    p_update_solves: readBoolean(body, "updateSolves"),
  };
}

export function readHint(body: Record<string, unknown>) {
  return {
    p_content: readText(body, "content", { max: LIMITS.hint }),
    p_cost: readInteger(body, "cost", { min: 0, max: LIMITS.points }),
  };
}
