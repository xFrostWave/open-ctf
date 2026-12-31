import { Suspense } from "react";

import { LocalTime } from "@/components/local-time";
import { PageHeader } from "@/components/page-header";
import { PlayerStats, SolveLog } from "@/components/player-profile";
import { SectionTitle } from "@/components/section-title";
import { getI18n, pageTitle } from "@/i18n/server";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { getHintsForUser, getPlayerProfile } from "@/lib/players";
import type { UserHintRow } from "@/lib/supabase/database.types";

export const generateMetadata = pageTitle("titles.profile");

export default async function ProfilePage() {
  const { t } = await getI18n();
  return (
    <Suspense
      fallback={
        <PageHeader label={t("profile.label")} title={t("common.loading")} />
      }
    >
      <Profile />
    </Suspense>
  );
}

function accountNoteKey(user: CurrentUser) {
  if (user.role === "admin") return "profile.admin";
  if (user.disqualified) return "profile.disqualified";
  return "profile.visibility";
}

async function Profile() {
  const { t } = await getI18n();
  const user = await getCurrentUser();
  const [profile, hints] = await Promise.all([
    getPlayerProfile(user.username, "owner"),
    getHintsForUser(user.id),
  ]);
  if (!profile) throw new Error("The signed-in user has no profile.");

  return (
    <>
      <PageHeader label={t("profile.label")} title={user.username}>
        {t(accountNoteKey(user))}
      </PageHeader>
      <div className="flex flex-col gap-12 py-8">
        <PlayerStats summary={profile.summary} />
        <section className="flex flex-col gap-4">
          <SectionTitle>{t("profile.solveLog")}</SectionTitle>
          <SolveLog solves={profile.solves} />
        </section>
        <UnlockedHints hints={hints.filter((hint) => hint.unlocked_at)} />
      </div>
    </>
  );
}

async function UnlockedHints({ hints }: { hints: UserHintRow[] }) {
  const { t } = await getI18n();
  return (
    <section className="flex flex-col gap-4">
      <SectionTitle>{t("profile.unlockedHints")}</SectionTitle>
      {hints.length === 0 ? (
        <p className="border border-border bg-surface px-5 py-4 text-sm text-muted">
          {t("profile.noHints")}
        </p>
      ) : (
        <ul className="border border-border">
          {hints.map((hint) => (
            <li
              key={hint.id}
              className="grid gap-x-6 gap-y-2 border-b border-border px-5 py-4 last:border-b-0 sm:grid-cols-[14rem_1fr]"
            >
              <div className="flex flex-col gap-1">
                <p className="text-sm wrap-anywhere">
                  {t("profile.hintOf", {
                    challenge: hint.challenge_title,
                    number: hint.position,
                  })}
                </p>
                <p className="font-mono text-xs text-muted">
                  {hint.unlocked_at && <LocalTime iso={hint.unlocked_at} />}
                  {" / "}
                  {hint.cost === 0
                    ? t("common.free")
                    : `−${t("common.points", { points: hint.cost })}`}
                </p>
              </div>
              <p className="text-sm leading-6 whitespace-pre-wrap wrap-anywhere">
                {hint.content}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
