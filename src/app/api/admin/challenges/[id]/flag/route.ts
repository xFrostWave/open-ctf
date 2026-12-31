import {
  adminRoute,
  expectStatus,
  readBody,
  reply,
  requireId,
  unwrap,
} from "@/lib/admin/api";
import { readText } from "@/lib/admin/input";
import { ApiError } from "@/lib/api-error";
import { brandConfig } from "@/config/brand.config";
import { hasFlagFormat } from "@/lib/flags/format";
import {
  generateSalt,
  hashFlag,
  MAX_FLAG_LENGTH,
  requirePepper,
} from "@/lib/flags/hash";

/** Sets or replaces the flag. Write-only: nothing ever returns it. */
export const PUT = adminRoute<{ id: string }>(
  async (admin, request, params) => {
    const id = requireId(params.id);
    const flag = readText(await readBody(request), "flag", {
      max: MAX_FLAG_LENGTH,
    });
    if (!hasFlagFormat(flag)) {
      throw new ApiError(400, "flag_format", {
        format: `${brandConfig.flagPrefix}{...}`,
      });
    }

    const salt = generateSalt();
    const status = unwrap(
      await admin.db.rpc("admin_set_challenge_flag", {
        p_actor_id: admin.id,
        p_challenge_id: id,
        p_salt: salt,
        p_flag_hash: hashFlag(
          flag,
          salt,
          requirePepper(process.env.FLAG_PEPPER),
        ),
      }),
    );
    expectStatus(status, "updated");
    return reply({});
  },
);
