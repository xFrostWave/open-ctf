import type { Locale, LocalizedText } from "../i18n/locale.ts";

/**
 * White-label settings. This is the only file to edit when rebranding.
 * It is bundled into client code, so never put secrets here.
 *
 * A LocalizedText is one string for every language, or `{ tr: "…", en: "…" }`.
 */
export interface BrandAsset {
  /** Path under `public/`, e.g. "/brand/logo.svg". */
  src: string;
  /** Native pixel size of the file. */
  width: number;
  height: number;
  /** Set to true for pixel art, so that it stays sharp when enlarged. */
  pixelated?: boolean;
}

export interface BrandConfig {
  clubName: string;
  /** Language of visitors who have not chosen one: "tr" or "en". */
  defaultLocale: Locale;
  tagline: LocalizedText;
  /** One short paragraph for the landing page. */
  description: LocalizedText;
  /** Any asset can be `null`. The layout adapts. */
  assets: {
    /** Navbar and favicon. Use a square image. */
    logo: BrandAsset | null;
    /** Landing page. */
    hero: BrandAsset | null;
    /** 404 page and empty states. */
    notFound: BrandAsset | null;
  };
  /** Extra footer links, e.g. { label: "Discord", href: "https://..." }. */
  links: readonly { label: LocalizedText; href: string }[];
  /** Last line of every page. */
  footerNotice: LocalizedText;
  /** Flags look like `PREFIX{...}`. */
  flagPrefix: string;
  palette: Record<PaletteToken, string>;
  rules: {
    /** Stored with each registration. Bump it whenever the text changes. */
    version: string;
    title: LocalizedText;
    outOfScope: readonly LocalizedText[];
    acceptanceLabel: LocalizedText;
  };
}

export type PaletteToken =
  | "background"
  | "surface"
  | "border"
  | "foreground"
  | "muted"
  | "accent"
  /** Error text only. */
  | "danger";

export const brandConfig: BrandConfig = {
  clubName: "Open CTF",
  defaultLocale: "tr",
  tagline: {
    tr: "Jeopardy tarzı capture the flag",
    en: "Jeopardy-style capture the flag",
  },
  description: {
    tr: "Bir challenge seçin, flag'i bulun ve gönderin. Her flag sunucuda doğrulanır ve oyuncu başına bir kez puan verir.",
    en: "Pick a challenge, find the flag, submit it. Each flag is checked on the server and scored once per player.",
  },
  assets: {
    logo: { src: "/brand/logo.svg", width: 128, height: 128 },
    hero: { src: "/brand/hero.svg", width: 512, height: 256 },
    notFound: { src: "/brand/not-found.svg", width: 207, height: 128 },
  },
  links: [],
  footerNotice: {
    tr: "Yalnızca challenge'lar kapsam dahilindedir. Platform altyapısına saldırmak yasaktır.",
    en: "Only the challenges are in scope. Attacking the platform infrastructure is prohibited.",
  },
  flagPrefix: "CTF",
  palette: {
    background: "#0b0d10",
    surface: "#12161b",
    border: "#262d36",
    foreground: "#e6edf3",
    muted: "#8b98a5",
    accent: "#58a6ff",
    danger: "#f85149",
  },
  rules: {
    version: "1",
    title: { tr: "Kapsam dışı", en: "Out of scope" },
    outOfScope: [
      {
        tr: "Platformun kendisine saldırmak: web sitesi, API, veritabanı veya barındırma altyapısı.",
        en: "Attacking the platform itself: its website, API, database, or hosting infrastructure.",
      },
      {
        tr: "Hizmet engelleme (DoS), trafik yığma veya otomatik flag denemesi.",
        en: "Denial of service, traffic flooding, or automated flag guessing.",
      },
      {
        tr: "Diğer katılımcılara, hesaplarına veya cihazlarına saldırmak.",
        en: "Attacking other participants or their accounts and devices.",
      },
      {
        tr: "Etkinlik sürerken flag veya çözüm paylaşmak.",
        en: "Sharing flags or solutions while the event is running.",
      },
    ],
    acceptanceLabel: {
      tr: "Platform altyapısına saldırmanın yasak olduğunu biliyor ve yukarıdaki kuralları kabul ediyorum.",
      en: "I understand that attacking the platform infrastructure is prohibited, and I accept the rules above.",
    },
  },
};
