import type { Messages } from "./create-i18n";

/** Sent to every browser. The other namespaces stay on the server. */
const CLIENT_NAMESPACES = [
  "common",
  "validation",
  "auth",
  "challenges",
  "scoreboard",
  "errorPage",
] as const;

export type ClientNamespace = (typeof CLIENT_NAMESPACES)[number];

export function pickClientMessages(
  messages: Messages,
): Pick<Messages, ClientNamespace> {
  return Object.fromEntries(
    CLIENT_NAMESPACES.map((namespace) => [namespace, messages[namespace]]),
  ) as Pick<Messages, ClientNamespace>;
}
