/** Shared class lists for buttons and links styled as buttons. */
const button =
  "inline-flex items-center justify-center rounded-xs border px-4 py-2 font-mono text-sm disabled:cursor-not-allowed disabled:border-border disabled:bg-surface disabled:text-muted";

export const primaryButton = `${button} border-accent bg-accent font-medium text-background hover:bg-background hover:text-accent`;

export const secondaryButton = `${button} border-border hover:border-accent hover:text-accent`;
