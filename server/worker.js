// Mail Tracker server: open + click tracking for Gmail
// by Mory (Alireza Moradpour) · https://moremory.com
//
// Secrets: KEYS = "name1:key1,name2:key2" (one key per person). A single TOKEN secret also works (owner "me").
const GIF = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c => c.charCodeAt(0));
const SELF_WINDOW = 4e3;     // opens within 4s of the sender viewing it = his own view
const FRESH_WINDOW = 15e3;   // opens within 15s of sending = Gmail showing the sent copy
const SESSION_GAP = 5 * 60e3; // image loads closer than this = one view

let ready = null;
function init(db) {
  if (!ready) ready = db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS mails(id TEXT PRIMARY KEY, owner TEXT, subject TEXT, rcpt TEXT, links TEXT, sent INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS m_owner ON mails(owner, sent)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS mail_events(id INTEGER PRIMARY KEY AUTOINCREMENT, mail_id TEXT, type TEXT, n INTEGER, url TEXT, ts INTEGER, ua TEXT, loc TEXT, self INTEGER DEFAULT 0)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS mail_self(mail_id TEXT, ts INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS me_mail ON mail_events(mail_id, ts)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS ms_mail ON mail_self(mail_id, ts)`),
  ]).catch(e => { ready = null; throw e; });
  return ready;
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } });
const NOCACHE = { 'cache-control': 'no-store, no-cache, must-revalidate, max-age=0', pragma: 'no-cache', expires: '0' };

function b64urlDecode(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}
async function sign(key, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
  return [...sig].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 20);
}
function keys(env) {
  const out = {};
  for (const part of String(env.KEYS || '').split(',')) {
    const i = part.indexOf(':');
    if (i > 0 && part.slice(i + 1).trim().length >= 16) out[part.slice(i + 1).trim()] = part.slice(0, i).trim();
  }
  if (env.TOKEN && env.TOKEN.length >= 16) out[env.TOKEN] = out[env.TOKEN] || 'me';
  return out;
}
const loc = req => { const c = req.cf || {}; return [c.city, c.country].filter(Boolean).join(', '); };
const validId = id => /^[a-z0-9]{8,40}$/i.test(id || '');

async function isSelf(db, id, now) {
  const m = await db.prepare(`SELECT sent FROM mails WHERE id=?`).bind(id).first();
  if (m && now - m.sent < FRESH_WINDOW) return 1;
  const s = await db.prepare(`SELECT 1 FROM mail_self WHERE mail_id=? AND ts>? LIMIT 1`).bind(id, now - SELF_WINDOW).first();
  return s ? 1 : 0;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const db = env.DB;
    await init(db);
    const now = Date.now();

    // open pixel
    let m = p.match(/^\/o\/([a-z0-9]+)\.gif$/i);
    if (m) {
      const id = m[1];
      if (validId(id)) ctx.waitUntil((async () => {
        const self = await isSelf(db, id, now);
        await db.prepare(`INSERT INTO mail_events(mail_id,type,ts,ua,loc,self) VALUES(?,?,?,?,?,?)`)
          .bind(id, 'open', now, (req.headers.get('user-agent') || '').slice(0, 200), loc(req), self).run();
      })());
      return new Response(GIF, { headers: { 'content-type': 'image/gif', ...NOCACHE } });
    }

    // tracked link
    m = p.match(/^\/c\/([a-z0-9]+)\/(\d+)$/i);
    if (m) {
      const [, id, n] = m;
      const u = url.searchParams.get('u') || '', s = url.searchParams.get('s') || '';
      let dest = null;
      try { dest = b64urlDecode(u); } catch {}
      let ok = false;
      if (dest && /^https?:\/\//i.test(dest) && validId(id))
        for (const k of Object.keys(keys(env))) if (s === await sign(k, `${id}.${n}.${u}`)) { ok = true; break; }
      if (!ok) return new Response('Link not found', { status: 404 });
      ctx.waitUntil((async () => {
        const self = await db.prepare(`SELECT 1 FROM mail_self WHERE mail_id=? AND ts>? LIMIT 1`).bind(id, now - 20e3).first();
        await db.prepare(`INSERT INTO mail_events(mail_id,type,n,url,ts,ua,loc,self) VALUES(?,?,?,?,?,?,?,?)`)
          .bind(id, 'click', +n, dest.slice(0, 1000), now, (req.headers.get('user-agent') || '').slice(0, 200), loc(req), self ? 1 : 0).run();
      })());
      return new Response(null, { status: 302, headers: { location: dest, ...NOCACHE } });
    }

    if (p === '/favicon.ico') return new Response(null, { status: 204 });
    if (p === '/') {
      const n = Object.keys(keys(env)).length;
      const ok = n > 0;
      return new Response(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=robots content=noindex><title>Seen server</title>
<body style="font:15px/1.5 system-ui,sans-serif;max-width:520px;margin:60px auto;padding:0 20px;color:#202124">
<h1 style="font-size:22px">${ok ? '✓✓ Your Seen server is running' : '⚠ Almost there'}</h1>
<p>${ok ? `${n} key${n > 1 ? 's' : ''} set up. Paste this page's address and your key into the Seen extension (⚙ settings).` : 'Add a secret named <b>KEYS</b> to this worker, like <code>me:your-long-random-key</code>, then reload this page.'}</p>
<p style="color:#5f6368;font-size:13px">Seen, free read receipts for Gmail · made by <a href="https://moremory.com">Mory</a></p>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' } });
    }

    // ---- private API ----
    if (!p.startsWith('/api/')) return new Response('Not found', { status: 404 });
    const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const owner = keys(env)[auth];
    if (!auth || !owner) return json({ error: 'unauthorized' }, 401);
    const mine = id => db.prepare(`SELECT 1 FROM mails WHERE id=? AND owner=?`).bind(id, owner).first();

    if (p === '/api/me') return json({ owner });

    if (p === '/api/sent' && req.method === 'POST') {
      const b = await req.json();
      if (!validId(b.id)) return json({ error: 'bad id' }, 400);
      const ex = await db.prepare(`SELECT owner FROM mails WHERE id=?`).bind(b.id).first();
      if (ex && ex.owner !== owner) return json({ error: 'taken' }, 409);
      await db.prepare(`INSERT OR REPLACE INTO mails(id,owner,subject,rcpt,links,sent) VALUES(?,?,?,?,?,?)`)
        .bind(b.id, owner, String(b.subject || '').slice(0, 300), String(b.rcpt || '').slice(0, 500), JSON.stringify(b.links || []).slice(0, 5000), b.sent || now).run();
      // anything logged before registration within the fresh window is the sent copy
      await db.prepare(`UPDATE mail_events SET self=1 WHERE mail_id=? AND ts<?`).bind(b.id, (b.sent || now) + FRESH_WINDOW).run();
      return json({ ok: true });
    }

    if (p === '/api/self' && req.method === 'POST') {
      const b = await req.json();
      const ids = [];
      for (const id of (Array.isArray(b.ids) ? b.ids : [b.id]).filter(validId).slice(0, 50)) if (await mine(id)) ids.push(id);
      if (!ids.length) return json({ ok: true });
      await db.batch(ids.flatMap(id => [
        db.prepare(`INSERT INTO mail_self(mail_id,ts) VALUES(?,?)`).bind(id, now),
        db.prepare(`UPDATE mail_events SET self=1 WHERE mail_id=? AND type='open' AND ts>?`).bind(id, now - SELF_WINDOW),
      ]));
      return json({ ok: true });
    }

    if (p === '/api/list') {
      const mails = (await db.prepare(`SELECT * FROM mails WHERE owner=? ORDER BY sent DESC LIMIT 300`).bind(owner).all()).results;
      const ids = mails.map(x => x.id);
      const evs = ids.length ? (await db.prepare(
        `SELECT id,mail_id,type,n,url,ts,loc FROM mail_events WHERE self=0 AND mail_id IN (SELECT id FROM mails WHERE owner=? ORDER BY sent DESC LIMIT 300) ORDER BY ts`).bind(owner).all()).results : [];
      const by = {};
      for (const e of evs) (by[e.mail_id] ||= []).push(e);
      // Clean up opens so the count means "times they looked", not "times the image loaded".
      // 1) drop loads right after sending (the sender's own compose window / sent copy)
      // 2) a reply quotes the earlier email, so its old pixel loads again when the reply is read:
      //    if a newer email to the same people loaded within 5s, that load belongs to the newer one
      // 3) Gmail reloads images as messages in a thread are expanded: loads less than
      //    SESSION_GAP apart count as one view
      const opensByRcpt = {};
      for (const x of mails) for (const e of by[x.id] || []) if (e.type === 'open') (opensByRcpt[x.rcpt] ||= []).push({ ts: e.ts, sent: x.sent });
      for (const x of mails) {
        const list = by[x.id];
        if (!list) continue;
        const peers = opensByRcpt[x.rcpt] || [];
        let last = -Infinity;
        by[x.id] = list.filter(e => {
          if (e.type !== 'open') return true;
          if (e.ts < x.sent + FRESH_WINDOW) return false;
          if (x.rcpt && peers.some(o => o.sent > x.sent && Math.abs(o.ts - e.ts) <= 5e3)) return false;
          const keep = e.ts - last > SESSION_GAP;
          last = e.ts;
          return keep;
        });
      }
      return json({
        now,
        mails: mails.map(x => ({ id: x.id, subject: x.subject, rcpt: x.rcpt, sent: x.sent, links: JSON.parse(x.links || '[]'), events: by[x.id] || [] })),
      });
    }

    if (p === '/api/delete' && req.method === 'POST') {
      const b = await req.json();
      if (!validId(b.id) || !(await mine(b.id))) return json({ error: 'not found' }, 404);
      await db.batch([
        db.prepare(`DELETE FROM mails WHERE id=?`).bind(b.id),
        db.prepare(`DELETE FROM mail_events WHERE mail_id=?`).bind(b.id),
        db.prepare(`DELETE FROM mail_self WHERE mail_id=?`).bind(b.id),
      ]);
      return json({ ok: true });
    }

    return json({ error: 'not found' }, 404);
  },
};
