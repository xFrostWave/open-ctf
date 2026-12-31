import type { ReactNode } from "react";

/** Titled box that groups one setting or one part of a record. */
export function Panel({
  title,
  status,
  children,
}: {
  title: string;
  status?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border border-border">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border bg-surface px-5 py-3 font-mono text-sm">
        <h2 className="font-medium">{title}</h2>
        {status && <div className="text-muted">{status}</div>}
      </header>
      <div className="flex flex-col items-start gap-5 p-5">{children}</div>
    </section>
  );
}
