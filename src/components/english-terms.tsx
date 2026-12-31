import type { ReactNode } from "react";

const TERMS = /(First Bloods?|Admin)/;

/**
 * Marks English terms as English. On a Turkish page the browser would otherwise
 * uppercase them by Turkish rules: "FİRST BLOOD".
 */
export function EnglishTerms({ children }: { children: ReactNode }) {
  if (typeof children !== "string") return children;
  return children.split(TERMS).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <span key={index} lang="en">
        {part}
      </span>
    ),
  );
}
