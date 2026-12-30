import "server-only";
import { createHash } from "node:crypto";
import type { AppLanguage } from "@/lib/i18n";

const scripts = new Map<string, { body: string; version: string }>();

/** One language's texts as a script for the page, or null when there's no such language. */
export function textsScript(code: string) {
  const known = scripts.get(code);
  if (known) return known;
  const texts = globalThis.__callioLanguages?.[code as AppLanguage];
  if (!texts) return null;
  const body = `globalThis.__callioTexts=${JSON.stringify(texts)};`;
  const made = { body, version: createHash("sha256").update(body).digest("hex").slice(0, 10) };
  scripts.set(code, made);
  return made;
}

/** Changes with the texts, so browsers can keep a version for good. */
export const textsVersion = (code: AppLanguage) => textsScript(code)?.version ?? "0";
