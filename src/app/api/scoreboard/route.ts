import { io } from "next/cache";

import { describeError } from "@/lib/api-error";
import { getScoreboard } from "@/lib/scoreboard";

/** Public: returns the same columns as the scoreboard page. */
export async function GET() {
  await io();
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await getScoreboard(), { headers });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return Response.json(await describeError("scoreboard_unavailable"), {
      status: 503,
      headers,
    });
  }
}
