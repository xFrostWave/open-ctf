import { brandConfig } from "@/config/brand.config";
import { localize, type Locale } from "@/i18n/locale";

export function RulesList({ locale }: { locale: Locale }) {
  return (
    <ol className="flex flex-col text-sm leading-6">
      {brandConfig.rules.outOfScope.map((rule, index) => (
        <li
          key={index}
          className="grid grid-cols-[2rem_1fr] border-b border-border py-3 last:border-b-0"
        >
          <span className="font-mono text-accent">{index + 1}</span>
          {localize(rule, locale)}
        </li>
      ))}
    </ol>
  );
}
