// POST /api/subscribe  { name, email }  ->  saves the signup in the Neon "subscribers" table.
import { neon } from '@neondatabase/serverless';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
let sql, tableReady;

// Creates the table the first time a fresh server instance handles a signup (no-op afterwards).
function ensureTable() {
  tableReady ??= sql`
    CREATE TABLE IF NOT EXISTS subscribers (
      id          bigserial PRIMARY KEY,
      name        text        NOT NULL,
      email       text        NOT NULL UNIQUE,
      source      text,
      user_agent  text,
      created_at  timestamptz NOT NULL DEFAULT now()
    )`.catch(err => { tableReady = undefined; throw err; });
  return tableReady;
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
    sql ??= neon(process.env.DATABASE_URL);
    await ensureTable();
    const ua = String(req.headers['user-agent'] ?? '').slice(0, 300);
    const rows = await sql`
      INSERT INTO subscribers (name, email, source, user_agent)
      VALUES (${name}, ${email}, 'coming-soon', ${ua})
      ON CONFLICT (email) DO NOTHING
      RETURNING id`;
    return res.status(200).json({ ok: true, duplicate: rows.length === 0 });
  } catch (err) {
    console.error('subscribe failed:', err);
    return res.status(500).json({ ok: false, error: 'could not save — please try again.' });
  }
}
