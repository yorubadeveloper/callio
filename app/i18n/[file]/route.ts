import { textsScript } from "@/lib/server/texts";

/** /i18n/de.js?v=…: the texts the browser needs, kept there until they change. */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const texts = textsScript((await params).file.replace(/\.js$/, ""));
  if (!texts) return new Response("Not found", { status: 404 });
  const current = new URL(request.url).searchParams.get("v") === texts.version;
  return new Response(texts.body, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": current ? "public, max-age=31536000, immutable" : "public, max-age=60",
    },
  });
}
