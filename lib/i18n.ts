import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external";

// The language the website is written in. English text is the key: tr("Sign out") looks it up in i18n/<code>.json and
// falls back to the English. What agents speak is separate (Languages on the profile).
// It follows the browser unless they pick one on the You page or in the footer; the choice is a cookie on this device.
//
// tr() works the same everywhere, without hooks:
//   in the browser it reads the texts /i18n/<code>.js put on the page before anything else ran;
//   on the server it reads the language of the request being answered (one server answers many languages at once, so it
//   can't be kept in a variable). That's why texts must never be read while a file loads: in lists at the top of a file
//   use a getter, { get label() { return tr("…"); } }.
//
// After adding or changing a text: node scripts/i18n.mjs lists what's missing from each language.

export const APP_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "pt", label: "Português" },
  { code: "it", label: "Italiano" },
  { code: "nl", label: "Nederlands" },
] as const;

export type AppLanguage = (typeof APP_LANGUAGES)[number]["code"];
export type LanguageChoice = "system" | AppLanguage;
type Texts = Record<string, string>;

declare global {
  /** Browser: the page's texts, set by /i18n/<code>.js (app/i18n). */
  var __callioTexts: Texts | undefined;
  /** Server: every language, set by instrumentation.ts. */
  var __callioLanguages: Partial<Record<AppLanguage, Texts>> | undefined;
}

export const LANGUAGE_COOKIE = "callio_language";
const known = (code: string | null | undefined): AppLanguage | null => APP_LANGUAGES.find((l) => l.code === code)?.code ?? null;

/** The first language we have among the browser's own, in its order: "de-AT,de;q=0.9,en;q=0.8" gives de. */
export function bestLanguage(accept: string | null | undefined): AppLanguage {
  const wanted = (accept ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(/;\s*q=/);
      return { code: tag.split("-")[0].toLowerCase(), q: q === undefined ? 1 : Number(q) || 0 };
    })
    .filter((l) => l.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const l of wanted) if (known(l.code)) return known(l.code)!;
  return "en";
}

/** The language of this page (browser) or of the request being answered (server). */
export function appLanguage(): AppLanguage {
  if (typeof window !== "undefined") return known(document.documentElement.lang) ?? "en";
  const store = workUnitAsyncStorage.getStore();
  if (store?.type !== "request") return "en";
  return known(store.cookies.get(LANGUAGE_COOKIE)?.value) ?? bestLanguage(store.headers.get("accept-language"));
}

function texts(): Texts | undefined {
  return typeof window !== "undefined" ? globalThis.__callioTexts : globalThis.__callioLanguages?.[appLanguage()];
}

type Arg = string | number | null | undefined;

/** `text` in the page's language, with {0}, {1}… filled in. */
export function tr(text: string, ...args: Arg[]): string {
  const found = texts()?.[text] ?? text;
  return args.length ? found.replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)] ?? "")) : found;
}

/** One or many: trn(3, "{0} thing", "{0} things"). {0} is the number; more values follow as {1}… */
export function trn(n: number, one: string, many: string, ...args: Arg[]): string {
  const single = n === 1 || (n === 0 && appLanguage() === "fr");
  return tr(single ? one : many, n, ...args);
}

/** The locale for dates and times: the account's own when it's in the page's language (en-GB, de-AT), else the language. */
export function dateLocale(locale: string | null | undefined): string {
  const own = locale || "en-GB";
  const language = appLanguage();
  if (own.split("-")[0].toLowerCase() === language) return own;
  return language === "en" ? "en-GB" : language;
}

/** What they picked, or "system" when the site follows the browser. Browser only. */
export function languageChoice(): LanguageChoice {
  return known(document.cookie.match(new RegExp(`(?:^|; )${LANGUAGE_COOKIE}=(\\w+)`))?.[1]) ?? "system";
}

/** Save the choice and load the page again in it. */
export function setLanguage(next: LanguageChoice) {
  if (next === languageChoice()) return;
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie =
    next === "system"
      ? `${LANGUAGE_COOKIE}=; path=/; max-age=0; samesite=lax${secure}`
      : `${LANGUAGE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
  location.reload();
}
