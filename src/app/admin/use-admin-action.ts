"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useI18n } from "@/i18n/client";
import type { AdminResponse } from "@/lib/admin/response";

type Method = "POST" | "PUT" | "PATCH" | "DELETE";

/** Null when the server cannot be reached. */
async function send<Data extends object>(
  url: string,
  init: RequestInit,
): Promise<AdminResponse<Data> | null> {
  try {
    const response = await fetch(url, init);
    return (await response.json()) as AdminResponse<Data>;
  } catch {
    return null;
  }
}

/** Runs one admin request at a time and refreshes the page's data after it. */
export function useAdminAction() {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function execute<Data extends object>(url: string, init: RequestInit) {
    setError(null);
    setPending(true);
    const result = await send<Data>(url, init);
    setPending(false);
    if (!result?.ok) {
      setError(result?.message ?? t("common.unreachable"));
      return null;
    }
    router.refresh();
    return result;
  }

  return {
    pending,
    error,
    /** Resolves to null on failure, with the reason in `error`. */
    run: <Data extends object>(
      method: Method,
      url: string,
      body: object = {},
    ) =>
      execute<Data>(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    upload: (url: string, file: File, fileName: string) =>
      execute(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-File-Name": fileName,
        },
        body: file,
      }),
  };
}
