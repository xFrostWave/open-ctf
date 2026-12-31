import type { ReactNode } from "react";

import { LocalTime } from "@/components/local-time";
import { getI18n } from "@/i18n/server";
import type { EventState } from "@/lib/event";

export async function EventStatus({ event }: { event: EventState }) {
  const { t, rich } = await getI18n();
  const start = event.startsAt && <LocalTime iso={event.startsAt} withZone />;
  const end = event.endsAt && <LocalTime iso={event.endsAt} withZone />;

  let period: ReactNode = t("event.noLimit");
  if (start && end) {
    period = (
      <>
        {start} → {end}
      </>
    );
  } else if (start) {
    period = rich("event.from", { start });
  } else if (end) {
    period = rich("event.until", { end });
  }

  return (
    <p className="font-mono text-sm text-muted">
      <span className="text-foreground">
        {t(`common.phase_${event.phase}`)}
      </span>
      {" / "}
      {period}
    </p>
  );
}
