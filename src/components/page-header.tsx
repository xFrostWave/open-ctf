import type { ReactNode } from "react";

import { EnglishTerms } from "@/components/english-terms";

export function PageHeader({
  label,
  title,
  children,
}: {
  label: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-border py-10">
      <p className="meta text-accent">
        <EnglishTerms>{label}</EnglishTerms>
      </p>
      <h1 className="font-serif text-4xl font-semibold tracking-tight wrap-anywhere">
        {title}
      </h1>
      {children && (
        <div className="max-w-2xl leading-7 text-muted">{children}</div>
      )}
    </div>
  );
}
