// The app's translations (i18n/<code>.json, English text → translation).
//   node scripts/i18n.mjs                 what each language is missing, no longer needs, or got wrong (exit 1 if any)
//   node --env-file=.env.local scripts/i18n.mjs --fill [de fr …]   translate what's missing with Gemini
// Texts come from tr("…") and trn(n, "…", "…"), the shared lists, and server-texts.json (messages the
// backend sends in English).
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "i18n");
const NAMES = { de: "German", fr: "French", es: "Spanish", pt: "Brazilian Portuguese", it: "Italian", nl: "Dutch" };
const STYLE = {
  de: "Use du, never Sie. The plural of Agent is Agenten.", fr: "Use tu, never vous.", es: "Use tú, neutral Spanish.", pt: "Use você.", it: "Use tu.", nl: "Use je.",
};
// Fields of the shared lists that people read.
const SHARED = {
  "components/landing/agents.ts": ["role", "pitch", "schedule"], "lib/agents/skills.ts": ["title", "summary", "examples"],
  "lib/pricing.ts": ["features", "tagline", "place"], "lib/agents/personalize.ts": ["label", "hint"], "lib/agents/voices.ts": ["hint", "pitch"],
};

// Short texts that mean little on their own: where they stand, for the translator.
const CONTEXT = {
  "{0} at {1}": "a football match away from home: day and time, then the opponent (like Sat 15:00 at Arsenal)",
  "{0} v {1}": "a home football match: day and time, then the opponent",
  "We're calling": "followed by the person's phone number, then: now. Pick up and type the code you hear.",
  "now. Pick up and type the code you hear.": "follows: We're calling +49 151 23456",
  "is calling you": "shown under the agent's name on an incoming call",
  "Up late": "greeting on the home screen at night, before the person's name",
  "Morning": "greeting on the home screen, before the person's name", "Afternoon": "greeting, before the person's name", "Evening": "greeting, before the person's name",
  "Talk to": "small label above the agent's name on a card",
  "Down": "a website is offline", "Up": "a website is online", "Slow": "a website is slow",
  "Look": "the agent's appearance (face, hair, colours)", "Flat": "a haircut", "Bun": "a haircut", "Bob": "a haircut", "Curls": "a haircut", "Puffs": "a haircut: two afro puffs", "Swoop": "a haircut with a side sweep",
  "Now: {0}": "the current state of a watched page", "Watching": "the agent is keeping an eye on it", "Fix": "button: repair the connection",
  "They": "pronoun choice: he / she / they", "He": "pronoun choice", "She": "pronoun choice",
  "Free": "name of a plan, keep", "higher": "a higher-pitched voice", "deeper": "a deeper voice", "Off": "agents never write first", "Up to {0} a day on the free plan.": "notifications",
  "By continuing you agree to the": "followed by: Terms and Privacy policy", "and": "between Terms and Privacy policy",
  "In Analytix, open": "followed by the link: your property", "your property": "a website's property in an analytics tool",
  "Stop one below, or": "followed by the link: upgrade for more", "upgrade for more": "follows: Stop one below, or",
  "when it's {0}": "completes: I'll tell you when it's under 80 euros", "when it changes": "completes: I'll tell you when it changes",
  "{0} running": "how many routines are switched on", "{0} thing": "one thing an agent remembers or can do", "{0} things": "things an agent remembers or can do",
  "Call me with a code": "button: we phone them and read out a code to type in", "Call me again": "button: phone them again with a new code",
  "start the day right": "completes: Laura knows you're Tolu, and wants to …",
  "get you ready for meetings": "completes: Laura knows you're Tolu, and wants to …",
  "keep you close to family": "completes: Laura knows you're Tolu, and wants to …",
  "get things done for you": "completes: Laura knows you're Tolu, and wants to …",
  "keep you on track": "completes: Laura knows you're Tolu, and wants to …",
  "practise a language with you": "completes: Laura knows you're Tolu, and wants to …",
  "help you wind down": "completes: Laura knows you're Tolu, and wants to …",
  "keep your inbox under control": "completes: Laura knows you're Tolu, and wants to …",
  "help with whatever comes up": "completes: Laura knows you're Tolu, and wants to …",
  "to": "between two times: 22:00 to 07:00", "Talk in": "choice under it: the app, or by phone", "this device": "a phone or computer", "Get it on": "above the Google Play logo name, as on the official badge", "Download on the": "above App Store, as on the official badge", "Coming soon to the": "above App Store",
  "Top": "the agent's clothing colour", "Ideas": "button on a call: things to say", "Work": "what kind of memory", "Moving {0}": "moving a calendar event", "Moved {0}": "moved a calendar event",
  "/ month": "after a price", "Top up": "buy more credits", "End": "end the call", "Keep": "button: don't delete", "now": "the call is happening now",
};

const keys = new Set(JSON.parse(readFileSync(join(dir, "server-texts.json"), "utf8")));
const parse = (file) => ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []));
for (const file of ["app", "components", "lib"].flatMap((d) => walk(join(root, d)))) {
  const visit = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const at = { tr: [0], trn: [1, 2] }[n.expression.text] ?? [];
      for (const i of at) if (n.arguments[i] && ts.isStringLiteralLike(n.arguments[i])) keys.add(n.arguments[i].text);
    }
    ts.forEachChild(n, visit);
  };
  visit(parse(file));
}
for (const [file, fields] of Object.entries(SHARED)) {
  const visit = (n) => {
    if (ts.isPropertyAssignment(n) && fields.includes(n.name.getText()))
      for (const v of ts.isArrayLiteralExpression(n.initializer) ? n.initializer.elements : [n.initializer]) if (ts.isStringLiteralLike(v)) keys.add(v.text);
    ts.forEachChild(n, visit);
  };
  visit(parse(join(root, file)));
}

const slots = (s) => [...new Set(s.match(/\{\d\}|<\/?\w+>/g))].sort().join();
const edges = (s) => `${s.match(/^ */)[0].length},${s.match(/ *$/)[0].length}`;
/** What's wrong with a translation, or null. */
const wrong = (en, t) =>
  typeof t !== "string" || !t.trim() ? "empty" : slots(en) !== slots(t) ? "placeholders differ" : edges(en) !== edges(t) ? "spaces at the ends differ" : /—/.test(t) && !/—/.test(en) ? "em dash" : null;

// Thinking is billed as output, and these models think a lot unless told not to: it once made one evening of
// translating cost about 15 euros. So: a cheap model, little thinking, and a hard stop. USD per 1M tokens (in, out).
const MODEL = process.env.I18N_MODEL ?? "gemini-3.5-flash-lite";
const [PRICE_IN, PRICE_OUT] = MODEL === "gemini-3.5-flash-lite" ? [0.3, 2.5] : [1.5, 7.5];
const MAX_USD = Number(process.env.I18N_MAX_USD ?? 0.5);
let spent = 0;
process.on("exit", () => spent && console.log(`Gemini: about $${spent.toFixed(3)}`));

async function translate(code, texts) {
  const system = `You translate the interface of Callio, an app and website where people talk by voice and chat with their own AI agents (named companions who call them, remember things, run errands). Translate from English into ${NAMES[code]}. ${STYLE[code] ?? ""}
Sound like a well-made app written by a native speaker: warm, plain, short. Buttons, tabs and labels must stay about as short as the English. Never translate word for word when it sounds odd.
Keep {0}, {1}… exactly, moving them where the grammar needs. Keep tags like <b>…</b> around the same words. Keep any space at the very start or end. Keep names (Callio, Composio, Gmail, Notion, Google Calendar, Analytix, Plus, Pro, MCP, API) and settings paths' real names in that language. "Free" and "Personal" as plan names stay as they are. "Agent" is the person's AI agent. "Credits" are the app's currency. "Top up" is buying more credits. "Nudge/note" is a message from an agent. No em dashes. Use gender-neutral wording for the reader where the language allows.
Input is a JSON object of id → English; an entry with a note is {text, note}: translate the text only, the note says where it stands. Answer with a JSON object with the same ids → translation, nothing else.`;
  if (spent >= MAX_USD) throw new Error(`stopped at $${MAX_USD}; raise I18N_MAX_USD to go on`);
  const input = Object.fromEntries(texts.map((t, i) => [`t${i}`, CONTEXT[t] ? { text: t, note: CONTEXT[t] } : t]));
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: JSON.stringify(input) }] }], generationConfig: { responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "low" } } }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = await res.json();
  const u = body.usageMetadata ?? {};
  spent += ((u.promptTokenCount ?? 0) * PRICE_IN + ((u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0)) * PRICE_OUT) / 1e6;
  const parts = body.candidates?.[0]?.content?.parts ?? [];
  const out = JSON.parse(parts.filter((p) => !p.thought).map((p) => p.text ?? "").join(""));
  return texts.map((t, i) => [t, out[`t${i}`]]);
}

const args = process.argv.slice(2);
const only = args.filter((a) => a in NAMES);
let bad = 0;
await Promise.all(
  (only.length ? only : Object.keys(NAMES)).map(async (code) => {
    const file = join(dir, `${code}.json`);
    const have = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
    const todo = () => [...keys].filter((k) => wrong(k, have[k]));
    const save = () => writeFileSync(file, `${JSON.stringify(Object.fromEntries([...keys].sort().filter((k) => have[k]).map((k) => [k, have[k]])), null, 1)}\n`);
    if (args.includes("--fill"))
      for (let round = 0; round < 3 && todo().length; round++) {
        const left = todo();
        const batches = Array.from({ length: Math.ceil(left.length / 45) }, (_, i) => left.slice(i * 45, i * 45 + 45));
        for (let i = 0; i < batches.length; i += 4)
          for (const r of await Promise.allSettled(batches.slice(i, i + 4).map((b) => translate(code, b))))
            if (r.status === "fulfilled") for (const [k, v] of r.value) { if (!wrong(k, v)) have[k] = v; }
            else console.error(code, r.reason.message);
        save();
      }
    if (args.includes("--fill")) {
      for (const k of Object.keys(have)) if (!keys.has(k)) delete have[k];
      save();
    }
    const missing = todo();
    const old = Object.keys(have).filter((k) => !keys.has(k));
    bad += missing.length + old.length;
    console.log(`${code}: ${keys.size - missing.length}/${keys.size}${old.length ? `, ${old.length} no longer used` : ""}`);
    for (const k of missing.slice(0, 8)) console.log(`   ${wrong(k, have[k])}: ${k.slice(0, 90)}`);
  }),
);
process.exitCode = bad ? 1 : 0;
