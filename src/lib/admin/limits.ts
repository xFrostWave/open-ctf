/** Input limits shared by the admin forms and the API. */
export const LIMITS = {
  title: 120,
  slug: 80,
  description: 20_000,
  category: 40,
  points: 100_000,
  hint: 4_000,
  reason: 300,
} as const;

export const DIFFICULTIES = ["easy", "medium", "hard", "insane"] as const;
