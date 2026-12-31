import type { ReactNode } from "react";

import { BrandImage } from "@/components/brand-image";
import { brandConfig } from "@/config/brand.config";

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-5 border border-border bg-surface px-6 py-12 text-center">
      <BrandImage asset={brandConfig.assets.notFound} />
      <div className="flex flex-col gap-2">
        <p className="font-mono text-sm">{title}</p>
        {children && <div className="text-sm text-muted">{children}</div>}
      </div>
    </div>
  );
}
