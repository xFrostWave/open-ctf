/**
 * Loads the public demo challenges from examples/ into Supabase, with their
 * hints and files. Only salted hashes of the flags are stored.
 *
 *   npm run seed:demo          show the target project and what would change
 *   npm run seed:demo apply    create or update the demo challenges
 *   npm run seed:demo remove   delete them, including their solves and files
 *
 * Requires Node.js 22.18+ (runs TypeScript directly) and .env.local.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

import { brandConfig } from "../src/config/brand.config.ts";
import {
  generateSalt,
  hashFlag,
  MAX_FLAG_LENGTH,
  requirePepper,
} from "../src/lib/flags/hash.ts";
import type {
  Database,
  Difficulty,
} from "../src/lib/supabase/database.types.ts";
import { CHALLENGE_FILES_BUCKET } from "../src/lib/supabase/storage.ts";

interface DemoChallenge {
  slug: string;
  title: string;
  description: string;
  category: string;
  difficulty: Difficulty;
  points: number;
  flagBody: string;
  hints?: { content: string; cost: number }[];
  /** File names in examples/files/. */
  files?: string[];
}

const EXAMPLES_DIR = new URL("../examples/", import.meta.url);
const FILES_DIR = new URL("files/", EXAMPLES_DIR);

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set. See .env.example.`);
  return value;
}

function loadDemoChallenges(): DemoChallenge[] {
  return readdirSync(EXAMPLES_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => {
      const challenge = JSON.parse(
        readFileSync(new URL(file, EXAMPLES_DIR), "utf8"),
      ) as DemoChallenge;
      // The prefix keeps `apply` and `remove` away from real challenges.
      if (!challenge.slug.startsWith("demo-")) {
        throw new Error(`${file}: demo slugs must start with "demo-".`);
      }
      return challenge;
    });
}

async function main() {
  const command = process.argv[2] ?? "preview";
  if (!["preview", "apply", "remove"].includes(command)) {
    throw new Error(`Unknown command "${command}". Use apply or remove.`);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo flags are public. Refusing to run in production.");
  }

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const challenges = loadDemoChallenges();

  console.log(`Target project: ${new URL(url).host}`);
  for (const { slug, points } of challenges) {
    console.log(`  ${slug} (${points} points)`);
  }

  if (command === "preview") {
    console.log(
      "\nNothing was changed. Demo flags are public: use a development project." +
        "\nRun `npm run seed:demo apply` to load them.",
    );
    return;
  }

  const supabase = createClient<Database>(
    url,
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  if (command === "remove") {
    const slugs = challenges.map(({ slug }) => slug);
    const { data: rows, error: selectError } = await supabase
      .from("challenges")
      .select("id")
      .in("slug", slugs);
    if (selectError) throw selectError;

    const ids = rows.map(({ id }) => id);
    const { data: files, error: filesError } = await supabase
      .from("challenge_files")
      .select("storage_path")
      .in("challenge_id", ids);
    if (filesError) throw filesError;
    if (files.length > 0) {
      const { error: storageError } = await supabase.storage
        .from(CHALLENGE_FILES_BUCKET)
        .remove(files.map(({ storage_path }) => storage_path));
      if (storageError) throw storageError;
    }

    // Solves block challenge deletion, so remove them first.
    const { error: solvesError } = await supabase
      .from("solves")
      .delete()
      .in("challenge_id", ids);
    if (solvesError) throw solvesError;

    const { error: deleteError } = await supabase
      .from("challenges")
      .delete()
      .in("id", ids);
    if (deleteError) throw deleteError;

    console.log(`\nRemoved ${ids.length} demo challenges.`);
    return;
  }

  const pepper = requirePepper(process.env.FLAG_PEPPER);
  for (const { flagBody, hints = [], files = [], ...challenge } of challenges) {
    const flag = `${brandConfig.flagPrefix}{${flagBody}}`;
    if (flag.length > MAX_FLAG_LENGTH) {
      throw new Error(`${challenge.slug}: the flag is too long.`);
    }

    const { data: row, error: challengeError } = await supabase
      .from("challenges")
      .upsert(
        {
          ...challenge,
          description: challenge.description.replaceAll(
            "{{flagPrefix}}",
            brandConfig.flagPrefix,
          ),
          is_published: true,
        },
        { onConflict: "slug" },
      )
      .select("id")
      .single();
    if (challengeError) throw challengeError;

    const salt = generateSalt();
    const { error: secretError } = await supabase
      .from("challenge_secrets")
      .upsert({
        challenge_id: row.id,
        salt,
        flag_hash: hashFlag(flag, salt, pepper),
      });
    if (secretError) throw secretError;

    for (const [index, hint] of hints.entries()) {
      const { error: hintError } = await supabase
        .from("hints")
        .upsert(
          { challenge_id: row.id, position: index + 1, ...hint },
          { onConflict: "challenge_id,position" },
        );
      if (hintError) throw hintError;
    }

    for (const fileName of files) {
      const content = readFileSync(new URL(fileName, FILES_DIR));
      const storagePath = `${row.id}/${fileName}`;
      const { error: uploadError } = await supabase.storage
        .from(CHALLENGE_FILES_BUCKET)
        .upload(storagePath, content, {
          contentType: "application/octet-stream",
          upsert: true,
        });
      if (uploadError) throw uploadError;

      const { error: fileError } = await supabase
        .from("challenge_files")
        .upsert(
          {
            challenge_id: row.id,
            storage_path: storagePath,
            file_name: fileName,
            size_bytes: content.byteLength,
            sha256: createHash("sha256").update(content).digest("hex"),
          },
          { onConflict: "challenge_id,file_name" },
        );
      if (fileError) throw fileError;
    }
  }

  console.log(`\nLoaded ${challenges.length} demo challenges.`);
}

main().catch((error: unknown) => {
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String(error.message)
      : String(error);
  console.error(`\nSeed failed: ${message}`);
  process.exitCode = 1;
});
