import type { ReactNode } from "react";

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-serif text-2xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}
