import type { ComponentProps } from "react";

import { EnglishTerms } from "@/components/english-terms";

export function Table(props: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto border border-border">
      <table className="w-full border-collapse text-left text-sm" {...props} />
    </div>
  );
}

const align = "data-[numeric]:text-right";

export function HeadCell({
  numeric,
  className = "",
  children,
  ...props
}: ComponentProps<"th"> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      data-numeric={numeric || undefined}
      className={`meta border-b border-border bg-surface px-2 py-2.5 sm:px-4 font-normal whitespace-nowrap text-muted ${align} ${className}`}
      {...props}
    >
      <EnglishTerms>{children}</EnglishTerms>
    </th>
  );
}

export function Cell({
  numeric,
  className = "",
  ...props
}: ComponentProps<"td"> & { numeric?: boolean }) {
  return (
    <td
      data-numeric={numeric || undefined}
      className={`px-2 py-3 sm:px-4 data-[numeric]:font-mono data-[numeric]:tabular-nums ${align} ${className}`}
      {...props}
    />
  );
}

export const bodyRow = "border-b border-border last:border-b-0";
