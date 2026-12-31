import { getI18n } from "@/i18n/server";

export async function LoadingText() {
  const { t } = await getI18n();
  return (
    <p className="py-8 font-mono text-sm text-muted">{t("common.loading")}</p>
  );
}
