"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getBrowserZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const getServerZone = () => null;

/**
 * Time zone of the browser. Null on the server and while hydrating, so that
 * both render the same text.
 */
export function useTimeZone(): string | null {
  return useSyncExternalStore(subscribe, getBrowserZone, getServerZone);
}
