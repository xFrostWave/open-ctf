import type { ReactNode } from "react";

import { EnglishTerms } from "@/components/english-terms";

export interface Metric {
  label: string;
  value: ReactNode;
}

/** Bordered row of figures. Cells share single 1px dividers at any width. */
export function MetricStrip({ metrics }: { metrics: readonly Metric[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
      {metrics.map(({ label, value }) => (
        <div
          key={label}
          className="flex flex-col-reverse justify-end gap-1 bg-surface px-5 py-4"
        >
          <dt className="meta text-muted">
            <EnglishTerms>{label}</EnglishTerms>
          </dt>
          <dd className="font-mono text-2xl tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
