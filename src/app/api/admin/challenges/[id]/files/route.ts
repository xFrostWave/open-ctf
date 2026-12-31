import { createHash, randomUUID } from "node:crypto";

import { after } from "next/server";

import {
  adminRoute,
  expectStatus,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { removeStoredFiles, sweepStaleFiles } from "@/lib/admin/files";
import { ApiError } from "@/lib/api-error";
import { checkRequestOrigin, readLimitedBody } from "@/lib/json-request";
import {
  CHALLENGE_FILES_BUCKET,
  FILE_NAME_PATTERN,
  MAX_FILE_BYTES,
  MAX_FILES_PER_CHALLENGE,
} from "@/lib/supabase/storage";

const tooLarge = () =>
  new ApiError(413, "file_too_large", { size: MAX_FILE_BYTES });

/**
 * Uploads one file. The body is the raw file and X-File-Name its name.
 * src/proxy.ts must skip this route, because Next.js cuts proxied bodies off.
 */
export const POST = adminRoute<{ id: string }>(
  async (admin, request, params) => {
    const originError = checkRequestOrigin(request, "application/octet-stream");
    if (originError) throw originError;

    const challengeId = requireId(params.id);
    const fileName = request.headers.get("x-file-name") ?? "";
    if (!FILE_NAME_PATTERN.test(fileName)) {
      throw new ApiError(400, "file_name");
    }

    // Refuse early when the header is honest. The reader enforces the limit.
    if (Number(request.headers.get("content-length")) > MAX_FILE_BYTES) {
      throw tooLarge();
    }
    const content = await readLimitedBody(request, MAX_FILE_BYTES);
    if (content === null) throw tooLarge();
    if (content.byteLength === 0) throw new ApiError(400, "file_empty");

    // The path never contains user input.
    const storagePath = `${challengeId}/${randomUUID()}`;
    const reserved = unwrap(
      await admin.db.rpc("admin_reserve_file", {
        p_actor_id: admin.id,
        p_challenge_id: challengeId,
        p_file_name: fileName,
        p_storage_path: storagePath,
        p_max_files: MAX_FILES_PER_CHALLENGE,
      }),
    );
    expectStatus(reserved, "reserved");

    try {
      // A fixed type, so a browser never renders the file.
      const { error } = await admin.db.storage
        .from(CHALLENGE_FILES_BUCKET)
        .upload(storagePath, content, {
          contentType: "application/octet-stream",
          upsert: false,
        });
      if (error) throw new Error(`Storage: ${error.message}`);

      const attached = unwrap(
        await admin.db.rpc("admin_attach_file", {
          p_actor_id: admin.id,
          p_challenge_id: challengeId,
          p_storage_path: storagePath,
          p_file_name: fileName,
          p_size_bytes: content.byteLength,
          p_sha256: createHash("sha256").update(content).digest("hex"),
          p_max_files: MAX_FILES_PER_CHALLENGE,
        }),
      );
      expectStatus(attached, "attached");
    } catch (error) {
      // An unclear failure may still have attached the file, so leave those to
      // the sweep, which only touches paths without a row.
      if (error instanceof ApiError) {
        await removeStoredFiles(admin, [storagePath]);
      }
      throw error;
    }

    after(() => sweepStaleFiles(admin));
    return reply({}, 201);
  },
);
