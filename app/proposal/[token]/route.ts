import { resolveProposal } from "@/lib/db/queries/proposals";

type Context = { params: Promise<{ token: string }> };
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  "Content-Type": "text/html; charset=utf-8",
};
function unavailable() {
  return new Response(
    "This proposal link is unavailable. Ask the event team for a new link.",
    { status: 404, headers },
  );
}
export async function GET(_req: Request, { params }: Context) {
  const url = await resolveProposal((await params).token, false);
  if (!url) return unavailable();
  const host = url.hostname.replace(/[^a-z0-9.:-]/gi, "");
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sponsorship proposal</title>
 <style>body{font:16px/1.55 system-ui;background:#f4f7fa;color:#19334b;margin:0;padding:1rem}main{margin:12vh auto;max-width:28rem;background:white;padding:2rem;border-radius:16px;box-shadow:0 6px 32px #163b6010}h1{font-size:1.6rem}strong{overflow-wrap:anywhere}button{font:inherit;background:#075da9;color:white;border:none;border-radius:8px;padding:.75rem 1.5rem;cursor:pointer}p{margin:1.4rem 0}</style>
 <main><h1>Sponsorship proposal</h1><p>The document is hosted on <strong>${host}</strong>.</p><p>Opening it records a click and the time for the event team.</p>
 <form method="post"><button name="open" value="yes">Open proposal ↗</button></form></main></html>`,
    { headers },
  );
}
export async function POST(req: Request, { params }: Context) {
  if (
    !req.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded") ||
    (await req.text()) !== "open=yes"
  )
    return unavailable();
  const url = await resolveProposal((await params).token, true);
  if (!url) return unavailable();
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: url.href },
  });
}
