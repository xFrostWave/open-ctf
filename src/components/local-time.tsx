"use client";

import { useI18n } from "@/i18n/client";
import { formatTimestamp, formatUtcOffset } from "@/i18n/format";
import { useTimeZone } from "@/lib/use-time-zone";

/**
 * Timestamp in the viewer's time zone. The server renders it in UTC, and the
 * tooltip always shows UTC. `withZone` adds the offset, e.g. "UTC+3".
 */
export function LocalTime({
  iso,
  withZone = false,
}: {
  iso: string;
  withZone?: boolean;
}) {
  const { locale, utc } = useI18n();
  const timeZone = useTimeZone() ?? "UTC";
  return (
    <time
      dateTime={iso}
      title={`${utc(iso)} UTC`}
      className="whitespace-nowrap"
    >
      {formatTimestamp(locale, iso, { timeZone })}
      {withZone && ` ${formatUtcOffset(iso, timeZone)}`}
    </time>
  );
}

/** Column label for <LocalTime>: "UTC" from the server, then "local". */
export function TimeZoneLabel() {
  const { t } = useI18n();
  return useTimeZone() === null ? "UTC" : t("common.localTime");
}
