import Image from "next/image";

import type { BrandAsset } from "@/config/brand.config";

/**
 * Decorative brand image. Served as-is: the optimizer would re-encode pixel
 * art with lossy compression. Renders nothing when the asset is not set.
 */
export function BrandImage({
  asset,
  className = "",
  preload = false,
}: {
  asset: BrandAsset | null;
  className?: string;
  preload?: boolean;
}) {
  if (!asset) return null;
  return (
    <Image
      src={asset.src}
      width={asset.width}
      height={asset.height}
      alt=""
      unoptimized
      preload={preload}
      className={asset.pixelated ? `pixelated ${className}` : className}
    />
  );
}
