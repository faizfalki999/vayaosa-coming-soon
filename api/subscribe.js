// POST /api/subscribe  { name, email }  ->  saves the signup in the Neon "subscribers" table,
// then emails a notification to the inbox and a thank-you to the subscriber through Resend.
import { db, ensureTable } from './_db.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SITE = 'https://vayaosa.com';
const NOTIFY_TO = 'infovayaosa@gmail.com';
const FROM = 'Vayaosa <hello@vayaosa.com>';
const THANKS = [
  'Thank you for joining Vayaosa.',
  "You're on the list. You'll be the first to know when we launch, and you'll get early access and an exclusive launch offer before anyone else.",
  'See you soon,\nVayaosa\nhello@vayaosa.com',
];
const esc = t => t.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function sendEmail(msg) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, reply_to: 'hello@vayaosa.com', ...msg }),
  });
  if (!r.ok) throw new Error(`resend ${r.status}: ${await r.text()}`);
}

// Best effort: the signup is already saved, so email problems are only logged.
async function sendSignupEmails(name, email, unsubToken) {
  if (!process.env.RESEND_API_KEY) { console.warn('RESEND_API_KEY not set; skipping emails'); return; }
  const unsubUrl = `${SITE}/api/unsubscribe?t=${unsubToken}`;
  const results = await Promise.allSettled([
    sendEmail({ to: NOTIFY_TO, reply_to: email, subject: 'New Vayaosa signup',
      text: `New signup on vayaosa.com\n\nName: ${name}\nEmail: ${email}`,
      html: `<p>New signup on vayaosa.com</p><p><b>Name:</b> ${esc(name)}<br><b>Email:</b> ${esc(email)}</p>` }),
    sendEmail({ to: email, subject: "You're on the Vayaosa list",
      // Lets Gmail and other inboxes show their own "Unsubscribe" button (one-click, RFC 8058).
      headers: { 'List-Unsubscribe': `<${unsubUrl}>, <mailto:hello@vayaosa.com?subject=unsubscribe>`,
                 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      text: `${THANKS.join('\n\n')}\n\n--\nDon't want these emails? Unsubscribe: ${unsubUrl}`,
      html: THANKS.map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') +
        `<p style="margin-top:32px;font-size:12px;color:#8a8380">Don't want these emails? <a href="${unsubUrl}" style="color:#8a8380">Unsubscribe</a></p>` }),
  ]);
  for (const r of results) if (r.status === 'rejected') console.error('email failed:', r.reason);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  // Honeypot: real visitors never fill the hidden "company" field.
  if (body.company) return res.status(200).json({ ok: true, duplicate: false });

  const name = String(body.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 100);
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 254);
  if (!name) return res.status(400).json({ ok: false, error: 'please enter your name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ ok: false, error: 'please enter a valid email address.' });

  try {
    await ensureTable();
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 300);
    const rows = await db()`
      INSERT INTO subscribers (name, email, source, user_agent)
      VALUES (${name}, ${email}, 'coming-soon', ${ua})
      ON CONFLICT (email) DO NOTHING
      RETURNING unsub_token`;
    const duplicate = rows.length === 0;
    if (!duplicate) await sendSignupEmails(name, email, rows[0].unsub_token);
    return res.status(200).json({ ok: true, duplicate });
  } catch (err) {
    console.error('subscribe failed:', err);
    return res.status(500).json({ ok: false, error: 'could not save — please try again.' });
  }
}
