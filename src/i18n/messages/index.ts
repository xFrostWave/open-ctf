import type { Messages } from "../create-i18n.ts";
import type { Locale } from "../locale.ts";
import { en } from "./en.ts";
import { tr } from "./tr.ts";

export const dictionaries: Record<Locale, Messages> = { tr, en };
