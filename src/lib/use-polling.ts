"use client";

import { useEffect, useState } from "react";

/**
 * Refreshes `initial` from a JSON endpoint while the tab is visible, and
 * catches up as soon as it is shown again. New `initial` data from the server
 * replaces what was polled.
 */
export function usePolling<Data>(
  url: string,
  initial: Data,
  intervalMs: number,
) {
  const [source, setSource] = useState(initial);
  const [data, setData] = useState(initial);
  const [isStale, setIsStale] = useState(false);

  if (source !== initial) {
    setSource(initial);
    setData(initial);
  }

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        setData((await response.json()) as Data);
        setIsStale(false);
      } catch {
        if (controller.signal.aborted) return;
        setIsStale(true);
      }
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        timer = setTimeout(refresh, intervalMs);
      }
    }

    function handleVisibilityChange() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") void refresh();
    }

    schedule();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [url, intervalMs]);

  return { data, isStale };
}
