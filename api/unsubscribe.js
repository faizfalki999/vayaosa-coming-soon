// /api/unsubscribe?t=<token>
//   GET  -> shows a confirm page (link scanners prefetch GET, so it never deletes anything)
//   POST -> removes the subscriber; also used by Gmail's one-click "Unsubscribe" (RFC 8058)
import { db, ensureTable } from './_db.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(res, status, title, body) {
  res.status(status).setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} — Vayaosa</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500&display=swap" rel="stylesheet">
<style>
  body{margin:0;min-height:100svh;display:flex;align-items:center;justify-content:center;background:#E4D3CC;color:#0E1011;
    font-family:Montserrat,system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
  main{max-width:420px}
  .mark{font-size:13px;font-weight:500;letter-spacing:.42em;padding-left:.42em;margin-bottom:34px}
  h1{font-weight:400;font-size:22px;margin:0 0 12px}
  p{font-size:13px;color:#5A5250;line-height:1.6;margin:0 0 26px}
  button,a.btn{display:inline-block;border:0;background:#0E1011;color:#F6F1EE;font:inherit;font-size:11px;font-weight:500;
    letter-spacing:.28em;text-transform:uppercase;padding:17px 30px;cursor:pointer;text-decoration:none}
</style></head><body><main><div class="mark">VAYAOSA</div>${body}</main></body></html>`);
}

const home = '<a class="btn" href="https://vayaosa.com">back to vayaosa</a>';

export default async function handler(req, res) {
  const token = String(req.query?.t ?? '');
  if (!UUID_RE.test(token)) {
    return page(res, 400, 'Invalid link', `<h1>This link isn't valid</h1><p>Please use the unsubscribe link from your Vayaosa email, or write to hello@vayaosa.com.</p>${home}`);
  }

  if (req.method === 'GET') {
    return page(res, 200, 'Unsubscribe', `<h1>Leave the list?</h1>
<p>You won't hear from us about the launch, early access or the launch offer.</p>
<form method="post"><button type="submit">unsubscribe</button></form>`);
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  }

  try {
    await ensureTable();
    await db()`DELETE FROM subscribers WHERE unsub_token = ${token}`;
    // Same answer whether or not the token matched, so the link can't be used to probe the list.
    return page(res, 200, 'Unsubscribed', `<h1>You've been unsubscribed</h1><p>Your email has been removed from the Vayaosa list. Changed your mind? You can sign up again anytime.</p>${home}`);
  } catch (err) {
    console.error('unsubscribe failed:', err);
    return page(res, 500, 'Error', `<h1>Something went wrong</h1><p>Please try again, or write to hello@vayaosa.com and we'll remove you.</p>${home}`);
  }
}
