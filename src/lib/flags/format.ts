import { brandConfig } from "@/config/brand.config";

/** True for `PREFIX{...}` with something inside and no line breaks. */
export function hasFlagFormat(flag: string): boolean {
  const start = `${brandConfig.flagPrefix}{`;
  return (
    flag.startsWith(start) &&
    flag.endsWith("}") &&
    flag.length > start.length + 1 &&
    !/[\r\n\0]/.test(flag)
  );
}
