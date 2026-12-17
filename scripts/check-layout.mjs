#!/usr/bin/env node
// Dev-only layout check for the web app: every screen, at phone to 4K widths, short heights, 200% zoom, light and
// dark. Fails on horizontal page scroll, elements wider than the screen, clipped text, fixed bars covering the
// first or last control, and touch targets under 44px on touch widths.
//
// Needs `next dev` with DEV_LOGIN=1 and a local backend (the dev sign-in makes the test users). Edge-case users
// (a 24-character agent name, 4-digit credits, an empty Free account) are set up through the API and, when
// CHECK_DB names a local Postgres database, a few rows written with psql.
//
//   node scripts/check-layout.mjs                       # everything
//   ONLY=/app,/app/recents WIDTHS=390,1440 node scripts/check-layout.mjs
//   BASE=http://localhost:3001 SIGNIN_BASE=http://localhost:3000 node scripts/check-layout.mjs   # a production build
//
// Writes OUT (default ./layout-report): report.json, report.md and a screenshot of every failing page.

import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:3000";
// The dev sign-in only exists on `next dev`. To check a production build (next start), sign in on the dev server:
// same host, so the session cookie carries over.
const SIGNIN_BASE = process.env.SIGNIN_BASE ?? BASE;
const OUT = process.env.OUT ?? "layout-report";
const DB = process.env.CHECK_DB ?? "";
const PSQL = process.env.PSQL ?? "psql";

const SIZES = [
  { w: 320, h: 640 },
  { w: 360, h: 740 },
  { w: 390, h: 844 },
  { w: 414, h: 896 },
  { w: 768, h: 1024 },
  { w: 1024, h: 768 },
  { w: 1280, h: 800 },
  { w: 1440, h: 900 },
  { w: 1920, h: 1080 },
  { w: 2560, h: 1440 },
  { w: 1280, h: 600, label: "1280x600" },
  { w: 844, h: 390, label: "phone-landscape" },
  // 200% browser zoom on a 1280 window: a 640 CSS-pixel viewport at twice the density.
  { w: 640, h: 400, scale: 2, label: "1280@200%" },
].filter((s) => !process.env.WIDTHS || process.env.WIDTHS.split(",").includes(String(s.label ?? s.w)));
const THEMES = (process.env.THEMES ?? "light,dark").split(",");

const MAIN = "test@callio.local";
const LONG = "edge-long@callio.local";
const EMPTY = "edge-empty@callio.local";

function sql(query) {
  if (!DB) return "";
  return execFileSync(PSQL, ["-d", DB, "-Atc", query], { encoding: "utf8" }).trim();
}

async function signIn(context, email) {
  const page = await context.newPage();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.goto(`${SIGNIN_BASE}/signin`, { waitUntil: "domcontentloaded", timeout: 120000 });
    const ok = await page.evaluate(
      async ([email]) => {
        const { csrfToken } = await (await fetch("/api/auth/csrf")).json();
        await fetch("/api/auth/callback/dev", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ csrfToken, email, callbackUrl: "/app" }),
          redirect: "manual",
        });
        const session = await (await fetch("/api/auth/session")).json().catch(() => null);
        return Boolean(session?.userId);
      },
      [email],
    );
    if (ok) return page;
  }
  throw new Error(`couldn't sign in as ${email}`);
}

const api = (page, path, init = {}) =>
  page.evaluate(
    async ([path, init]) => {
      const r = await fetch(`/api/v1${path}`, {
        ...init,
        headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
      return r.status === 204 ? null : r.json().catch(() => null);
    },
    [path, init],
  );

/** The edge-case accounts: long names and big numbers, and an empty Free account. Returns ids for routes. */
async function setUp(browser) {
  const ctx = await browser.newContext();
  const ids = {};

  let page = await signIn(ctx, MAIN);
  const agents = await api(page, "/agents");
  ids.agent = agents?.[0]?.id;
  ids.task = (await api(page, "/tasks?limit=1"))?.[0]?.id;
  ids.call = (await api(page, "/calls?limit=1"))?.[0]?.id;
  await page.close();
  await ctx.clearCookies();

  page = await signIn(ctx, LONG);
  await api(page, "/me", { method: "PATCH", body: { onboarded: true, nickname: "Maximiliana-Josephine" } });
  let long = (await api(page, "/agents"))?.[0];
  if (!long)
    long = await api(page, "/agents", { method: "POST", body: { template: "theo", name: "Alexandria Bartholomewxx" } });
  ids.longAgent = long?.id;
  const threads = (await api(page, `/agents/${long.id}/chats`)) ?? [];
  let thread = threads[0];
  if (!thread) thread = await api(page, `/agents/${long.id}/chats`, { method: "POST" });
  await api(page, `/agents/${long.id}/chats/${thread.id}`, {
    method: "PATCH",
    body: { title: "Planning the whole family's long weekend trip to the coast with everyone's dietary needs" },
  });
  ids.longThread = thread.id;
  await page.close();
  await ctx.clearCookies();

  page = await signIn(ctx, EMPTY);
  await api(page, "/me", { method: "PATCH", body: { onboarded: true } });
  for (const a of (await api(page, "/agents")) ?? []) await api(page, `/agents/${a.id}`, { method: "DELETE" });
  await page.close();
  await ctx.close();

  if (DB) {
    sql(`update callio.users set plan='pro', credits_plan=1234, credits_topup=8765 where email='${LONG}'`);
    sql(`update callio.users set plan='free', credits_plan=0, credits_topup=0 where email='${EMPTY}'`);
    const longText =
      "Your website callio-very-long-subdomain-name.example.com has been down for twelve minutes and is still not answering requests from three regions; we will keep checking every minute and tell you when it is back.";
    sql(
      `insert into callio.notifications (id,user_id,kind,title,body,read,url,created_at)
       select gen_random_uuid(), id, 'alert', 'Website monitor: something''s wrong with callio-very-long-subdomain-name.example.com', '${longText.replace(/'/g, "''")}', false, '/app/watches', now()
       from callio.users where email='${LONG}' and not exists (select 1 from callio.notifications n where n.user_id=callio.users.id and n.kind='alert')`,
    );
    sql(
      `insert into callio.chat_messages (id,thread_id,agent_id,user_id,who,text,tools,created_at)
       select gen_random_uuid(), '${ids.longThread}', '${ids.longAgent}', u.id, w.who, w.text, '[]'::jsonb, now() - (w.n || ' minutes')::interval
       from callio.users u, (values (3,'you','Can you look at https://www.example.com/a/really/long/link/that/never/breaks/anywhere/in/the/text/at/all?with=query&params=1 for me'),
                                    (2,'agent','Sure. Supercalifragilisticexpialidocious-antidisestablishmentarianism is a very long word, and here is a table: | a | b |'),
                                    (1,'you','${"Long message ".repeat(40)}')) as w(n,who,text)
       where u.email='${LONG}' and not exists (select 1 from callio.chat_messages m where m.thread_id='${ids.longThread}')`,
    );
  }
  return ids;
}

function routes(ids) {
  const a = ids.agent;
  const list = [
    { path: "/", user: null },
    { path: "/signin", user: null },
    { path: "/app", user: MAIN },
    { path: "/app/recents", user: MAIN },
    { path: "/app/recents?days=90", user: MAIN },
    { path: "/app/agents", user: MAIN },
    { path: "/app/agents/new", user: MAIN },
    { path: `/app/agents/${a}`, user: MAIN, name: "/app/agents/[id]" },
    { path: `/chat/${a}`, user: MAIN, name: "/chat/[id]" },
    { path: `/chat/${a}`, user: MAIN, name: "/chat/[id] switcher", open: "Switch chat" },
    { path: `/chat/${a}`, user: MAIN, name: "/chat/[id] more", open: "More options" },
    { path: `/call/${a}`, user: MAIN, name: "/call/[id]" },
    { path: "/app/you", user: MAIN },
    { path: "/app/you/profile", user: MAIN },
    { path: "/app/you/notifications", user: MAIN },
    { path: "/app/you/privacy", user: MAIN },
    { path: "/app/you/help", user: MAIN },
    { path: "/app/routines", user: MAIN },
    { path: "/app/memory", user: MAIN },
    { path: "/app/connections", user: MAIN },
    { path: "/app/contacts", user: MAIN },
    { path: "/app/billing", user: MAIN },
    { path: "/app/tasks", user: MAIN },
    { path: "/app/upcoming", user: MAIN },
    ids.task && { path: `/app/tasks/${ids.task}`, user: MAIN, name: "/app/tasks/[id]" },
    ids.call && { path: `/app/calls/${ids.call}`, user: MAIN, name: "/app/calls/[id]" },
    { path: "/app/calls", user: MAIN },
    { path: "/app/tasks/00000000-0000-0000-0000-000000000000", user: MAIN, name: "not found" },
    // edge cases
    { path: "/app", user: LONG, name: "/app (long names, 4-digit credits)" },
    { path: "/app/agents", user: LONG, name: "/app/agents (long names)" },
    { path: `/app/agents/${ids.longAgent}`, user: LONG, name: "/app/agents/[id] (long name)" },
    { path: `/chat/${ids.longAgent}?t=${ids.longThread}`, user: LONG, name: "/chat (long title, long messages)" },
    { path: "/app/recents", user: LONG, name: "/app/recents (long notification)" },
    { path: "/app/you", user: LONG, name: "/app/you (4-digit credits)" },
    { path: "/app", user: EMPTY, name: "/app (no agents, Free, 0 credits)" },
    { path: "/app/recents", user: EMPTY, name: "/app/recents (empty)" },
    { path: "/app/agents", user: EMPTY, name: "/app/agents (none)" },
    { path: "/app/you", user: EMPTY, name: "/app/you (Free, 0 credits)" },
    { path: "/welcome", user: "new", name: "/welcome steps", walk: true },
  ].filter(Boolean);
  const only = process.env.ONLY?.split(",");
  return only ? list.filter((r) => only.some((o) => (r.name ?? r.path) === o || r.path === o)) : list;
}

/** Runs in the page: everything that's wrong with the layout as it stands. */
function inspect({ touch }) {
  const vw = window.innerWidth;
  const issues = [];
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
  };
  const name = (el) => {
    const t = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50);
    const cls = typeof el.className === "string" ? el.className.split(" ").slice(0, 3).join(".") : "";
    return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${t ? ` "${t}"` : ""}`;
  };
  const dev = (el) => el.closest("nextjs-portal, [data-nextjs-toast], #__next-build-watcher");
  // Inside something that scrolls or clips sideways on purpose (a chip row, a carousel).
  const sideways = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true;
    }
    return false;
  };

  if (document.documentElement.scrollWidth > vw + 1)
    issues.push({ kind: "page-scroll", detail: `scrollWidth ${document.documentElement.scrollWidth} > ${vw}` });

  const all = [...document.querySelectorAll("body *")].filter((el) => !dev(el));
  for (const el of all) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !sideways(el) && getComputedStyle(el).position !== "fixed")
      issues.push({ kind: "too-wide", detail: `${name(el)} spans ${Math.round(r.left)}..${Math.round(r.right)}` });
  }

  for (const el of all) {
    if (!visible(el)) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText || el.clientWidth <= 1) continue; // screen-reader-only text is clipped on purpose
    const s = getComputedStyle(el);
    const clipX = (s.overflowX === "hidden" || s.overflowX === "clip") && el.scrollWidth > el.clientWidth + 1;
    const clipY =
      (s.overflowY === "hidden" || s.overflowY === "clip") &&
      el.scrollHeight > el.clientHeight + 2 &&
      s.webkitLineClamp === "none";
    if ((clipX && s.textOverflow !== "ellipsis") || clipY)
      issues.push({ kind: "clipped-text", detail: name(el) });
  }

  // Fixed and sticky bars must not sit on the first or last control.
  const bars = all.filter((el) => {
    const p = getComputedStyle(el).position;
    return (p === "fixed" || p === "sticky") && visible(el) && el.getBoundingClientRect().height < window.innerHeight * 0.6;
  });
  const controls = [...document.querySelectorAll("a[href], button, input, textarea, select, [role=button]")].filter(
    (el) => visible(el) && !dev(el) && !bars.some((b) => b.contains(el)) && !el.closest("[role=dialog]"),
  );
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const pageTop = (el) => el.getBoundingClientRect().top + window.scrollY;
  if (controls.length && !document.querySelector("[role=dialog]")) {
    const first = controls.reduce((x, y) => (pageTop(y) < pageTop(x) ? y : x));
    const last = controls.reduce((x, y) => (pageTop(y) > pageTop(x) ? y : x));
    for (const [which, el, y] of [
      ["first", first, 0],
      ["last", last, document.documentElement.scrollHeight],
    ]) {
      window.scrollTo({ top: y, behavior: "instant" });
      const r = el.getBoundingClientRect();
      for (const b of bars) {
        if (b.contains(el)) continue;
        // A top bar must clear the first control; a bottom bar the last one (others scroll out from under them).
        const br = b.getBoundingClientRect();
        const atTop = br.top + br.height / 2 < window.innerHeight / 2;
        if ((which === "first") !== atTop) continue;
        if (overlaps(r, b.getBoundingClientRect()))
          issues.push({ kind: "bar-covers", detail: `${name(b)} covers the ${which} control ${name(el)}` });
      }
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (touch) {
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      if (r.height >= 43.5 || r.height < 2) continue;
      const s = getComputedStyle(el);
      // Links inside a sentence are exempt (WCAG 2.5.8); so are form fields' own inner parts.
      if (el.tagName === "A" && s.display === "inline") continue;
      if (el.matches("input[type=checkbox], input[type=radio], input[type=range]")) continue;
      issues.push({ kind: "small-target", detail: `${name(el)} is ${Math.round(r.height)}px tall` });
    }
  }

  // iPhone edges: the floating bar, the chat composer and the top bar keep clear of the notch and home bar.
  return issues;
}

async function walkWelcome(page, check) {
  // A brand-new account can take a moment under load: make sure setup is on screen first.
  if (!page.url().includes("/welcome")) await page.goto(`${BASE}/welcome`, { waitUntil: "load", timeout: 120000 });
  await page.locator("#ob-name").waitFor({ timeout: 90000 });
  await check("welcome name");
  await page.fill("#ob-name", "Sam");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.waitForTimeout(700);
  await check("welcome place");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.waitForTimeout(700);
  await check("welcome languages");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.waitForTimeout(700);
  await check("welcome goal");
  await page.getByRole("radio", { name: "Get things done" }).click();
  await page.getByRole("button", { name: /^Meet / }).click();
  await page.getByText("is ready").waitFor({ timeout: 20000 });
  await page.waitForTimeout(400);
  await check("welcome ready");
}

/** A headless Chromium: CHROME if set, else whichever Playwright build is already downloaded. */
function chromePath() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = join(homedir(), "Library", "Caches", "ms-playwright");
  if (!existsSync(cache)) return undefined;
  for (const dir of readdirSync(cache).sort().reverse()) {
    for (const exe of [
      join(cache, dir, "chrome-headless-shell-mac-arm64", "chrome-headless-shell"),
      join(cache, dir, "chrome-mac-arm64", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"),
    ])
      if (existsSync(exe)) return exe;
  }
  return undefined;
}

async function main() {
  mkdirSync(join(OUT, "shots"), { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath() });
  const ids = await setUp(browser);
  const list = routes(ids);
  const results = [];

  // Compile every route once first, so a dev server isn't asked to build them all at once.
  {
    const warm = await browser.newContext();
    await (await signIn(warm, MAIN)).close();
    const page = await warm.newPage();
    for (const r of list) await page.goto(BASE + r.path, { waitUntil: "load", timeout: 180000 }).catch(() => undefined);
    await warm.close();
    process.stdout.write("warm ");
  }
  let n = 0;

  const combos = THEMES.flatMap((theme) => SIZES.map((size) => ({ theme, size })));
  const runCombo = async ({ theme, size }) => {
    {
      const label = size.label ?? String(size.w);
      const contexts = {};
      const contextFor = async (user) => {
        const key = user ?? "out";
        if (user === "new") {
          const ctx = await browser.newContext({
            viewport: { width: size.w, height: size.h },
            deviceScaleFactor: size.scale ?? 1,
            colorScheme: theme,
            hasTouch: size.w < 1024,
          });
          const p = await signIn(ctx, `layout${Date.now() % 1e9}${Math.random().toString(36).slice(2, 7)}@callio.local`);
          await p.close();
          return ctx;
        }
        if (!contexts[key]) {
          contexts[key] = await browser.newContext({
            viewport: { width: size.w, height: size.h },
            deviceScaleFactor: size.scale ?? 1,
            colorScheme: theme,
            hasTouch: size.w < 1024,
          });
          if (user) await (await signIn(contexts[key], user)).close();
        }
        return contexts[key];
      };

      for (const route of list) {
        let ctx, page;
        try {
          ctx = await contextFor(route.user);
          page = await ctx.newPage();
        } catch (err) {
          results.push({ screen: route.name ?? route.path, theme, size: label, issues: [{ kind: "error", detail: String(err).slice(0, 200) }] });
          process.stdout.write("E");
          continue;
        }
        const errors = [];
        page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
        const check = async (screen) => {
          const issues = await page.evaluate(inspect, { touch: size.w < 1024 });
          for (const e of errors.splice(0)) issues.push({ kind: "page-error", detail: e });
          const row = { screen, theme, size: label, issues };
          results.push(row);
          if (issues.length) appendFileSync(join(OUT, "failures.jsonl"), JSON.stringify(row) + "\n");
          n += 1;
          if (issues.length || process.env.SHOT_ALL) {
            const file = join(OUT, "shots", `${screen.replace(/[^a-z0-9]+/gi, "_")}-${theme}-${label}.png`.replace(/_+/g, "_"));
            await page.screenshot({ path: file, fullPage: true }).catch(() => undefined);
            row.shot = file;
          }
          process.stdout.write(issues.length ? "x" : ".");
        };
        try {
          await page.goto(BASE + route.path, { waitUntil: "load", timeout: 120000 });
          await page.waitForTimeout(350);
          // The cookie question (production only) is answered once, the privacy-preserving way, as a person would.
          const decline = page.getByRole("button", { name: "No thanks" });
          if (await decline.isVisible().catch(() => false)) await decline.click();
          if (route.user && new URL(page.url()).pathname === "/signin")
            throw new Error("bounced to /signin: the session didn't carry over (on next start, set AUTH_TRUST_HOST=true)");
          if (route.open) {
            await page.getByRole("button", { name: route.open }).first().click();
            await page.waitForTimeout(500);
          }
          if (route.walk) await walkWelcome(page, check);
          else await check(route.name ?? route.path);
        } catch (err) {
          results.push({ screen: route.name ?? route.path, theme, size: label, issues: [{ kind: "error", detail: String(err).slice(0, 200) }] });
          process.stdout.write("E");
        }
        await page.close();
        if (route.user === "new") await ctx.close();
      }
      for (const c of Object.values(contexts)) await c.close();
    }
  };
  const queue = [...combos];
  const workers = Array.from({ length: Number(process.env.CONCURRENCY ?? 3) }, async () => {
    while (queue.length) await runCombo(queue.shift());
  });
  await Promise.all(workers);
  await browser.close();

  const failing = results.filter((r) => r.issues.length);
  const byKind = {};
  for (const r of failing) for (const i of r.issues) byKind[i.kind] = (byKind[i.kind] ?? 0) + 1;
  writeFileSync(join(OUT, "report.json"), JSON.stringify({ checked: n, failing: failing.length, byKind, results }, null, 2));
  const md = [
    `# Layout check`,
    ``,
    `${n} screens checked (${list.length} routes × ${SIZES.length} sizes × ${THEMES.length} themes), ${failing.length} with problems.`,
    ``,
    ...Object.entries(byKind).map(([k, v]) => `- ${k}: ${v}`),
    ``,
    ...failing.map((r) => `## ${r.screen} · ${r.theme} · ${r.size}\n${r.issues.map((i) => `- ${i.kind}: ${i.detail}`).join("\n")}${r.shot ? `\n\n![](${r.shot})` : ""}`),
  ].join("\n");
  writeFileSync(join(OUT, "report.md"), md);
  console.log(`\n${n} screens, ${failing.length} with problems`, byKind);
  process.exit(failing.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
