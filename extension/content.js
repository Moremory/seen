(() => {
  let cfg = { ...self.MT_DEFAULTS, defaultOn: true };
  let list = { mails: [] };
  const host = () => { try { return new URL(cfg.server).host; } catch { return '\u0000'; } };

  chrome.storage.sync.get(['server', 'token', 'defaultOn'], s => { Object.assign(cfg, Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined && v !== ''))); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch.mt_list) { list = ch.mt_list.newValue || { mails: [] }; refreshAll(); }
    if (area === 'sync') for (const k in ch) cfg[k] = ch[k].newValue ?? self.MT_DEFAULTS[k] ?? cfg[k];
  });
  const send = msg => { try { chrome.runtime.sendMessage(msg); } catch {} };

  // ---------- compose: add tracking when Send is pressed ----------
  const b64url = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('');

  function composeOf(el) {
    let n = el;
    while (n && n !== document.body) {
      if (n.querySelector && n.querySelector('[g_editable="true"]') && n.querySelector('.aoO, [data-tooltip^="Send"]')) return n;
      n = n.parentElement;
    }
    return null;
  }
  const bodyOf = c => c.querySelector('[g_editable="true"]');

  function trackOn(c) {
    const chip = c.querySelector('.mt-chip');
    return chip ? chip.dataset.on === '1' : cfg.defaultOn;
  }

  function prepare(c) {
    const body = bodyOf(c);
    if (!body || !trackOn(c) || !cfg.server || !cfg.token) return;
    if (body.querySelector('img[data-mt]')) return; // already prepared (e.g. undo send)
    // a reply quotes the earlier email; drop my old tracking image from the quote so
    // reading the reply doesn't count as another open of the earlier email
    for (const q of body.querySelectorAll('.gmail_quote img, blockquote img')) if (idFromImg(q)) q.remove();
    const id = newId();
    const links = [];
    let n = 0;
    for (const a of body.querySelectorAll('a[href]')) {
      if (a.closest('.gmail_quote, blockquote')) continue;
      const href = a.getAttribute('href');
      if (!/^https?:\/\//i.test(href) || href.includes(host())) continue;
      const u = b64url(href);
      const s = self.MT_hmacHex(cfg.token, `${id}.${n}.${u}`).slice(0, 20);
      a.setAttribute('href', `${cfg.server}/c/${id}/${n}?u=${u}&s=${s}`);
      links.push(href);
      n++;
    }
    const img = document.createElement('img');
    img.src = `${cfg.server}/o/${id}.gif`;
    img.width = 1; img.height = 1; img.alt = '';
    img.setAttribute('data-mt', id);
    img.style.cssText = 'border:0;width:1px;height:1px;';
    const quote = body.querySelector(':scope > .gmail_quote, :scope > div.gmail_extra');
    quote ? body.insertBefore(img, quote) : body.appendChild(img);
    body.dispatchEvent(new Event('input', { bubbles: true }));

    // the body+send block may not include the header, so climb to the whole compose window
    let full = c;
    while (full.parentElement && full !== document.body && !full.querySelector('input[name="subjectbox"]')) full = full.parentElement;
    if (full === document.body) full = c;
    const subj = ((full.querySelector('input[name="subjectbox"]') || {}).value || '').trim()
      || ((document.querySelector('h2.hP') || {}).textContent || '').trim() || '(no subject)';
    const emails = new Set();
    const addr = v => { for (const m of String(v || '').matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)) emails.add(m[0].toLowerCase()); };
    full.querySelectorAll('[email]').forEach(e => addr(e.getAttribute('email')));
    full.querySelectorAll('[data-hovercard-id]').forEach(e => addr(e.getAttribute('data-hovercard-id')));
    full.querySelectorAll('input[name="to"], input[name="cc"], input[name="bcc"], [aria-label^="To"] input, [aria-label^="To"]').forEach(e => addr(e.value || e.getAttribute('data-hovercard-id')));
    const me = (document.title.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/) || [])[0];
    if (me) emails.delete(me.toLowerCase());
    const rcpt = [...emails].join(', ');
    send({ type: 'sent', mail: { id, subject: subj.trim(), rcpt, links, sent: Date.now() } });
  }

  document.addEventListener('mousedown', e => {
    const b = e.target.closest && e.target.closest('.aoO, [data-tooltip^="Send"]');
    if (!b || b.closest('.mt-chip')) return;
    const c = composeOf(b); if (c) prepare(c);
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      const c = composeOf(e.target); if (c) prepare(c);
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.aoO')) {
      const c = composeOf(e.target); if (c) prepare(c);
    }
  }, true);

  // on/off chip next to every Send button
  function addChips() {
    for (const sb of document.querySelectorAll('.aoO')) {
      const wrap = sb.parentElement;
      if (!wrap || wrap.parentElement.querySelector('.mt-chip')) continue;
      const chip = document.createElement('div');
      chip.className = 'mt-chip';
      chip.dataset.on = cfg.defaultOn ? '1' : '0';
      chip.title = 'Track opens and link clicks for this email';
      const paint = () => { chip.textContent = chip.dataset.on === '1' ? '✓✓ Tracking' : 'Not tracked'; chip.classList.toggle('off', chip.dataset.on !== '1'); };
      paint();
      chip.addEventListener('click', ev => { ev.stopPropagation(); chip.dataset.on = chip.dataset.on === '1' ? '0' : '1'; paint(); });
      wrap.parentElement.insertBefore(chip, wrap.nextSibling);
    }
  }

  // ---------- reading: spot my own pixel, tell the server it was me, show status ----------
  function idFromImg(img) {
    const s = img.getAttribute('src') || '';
    const h = host().replace(/\./g, '\\.');
    const m = s.match(new RegExp(h + '/o/([a-z0-9]+)\\.gif', 'i'));
    return m ? m[1] : (img.dataset.mt || null);
  }
  function origFromLink(href) {
    try {
      let u = new URL(href);
      if (/google\.[a-z.]+$/.test(u.host) && u.pathname === '/url') u = new URL(u.searchParams.get('q') || u.searchParams.get('url'));
      if (u.host !== host() || !u.pathname.startsWith('/c/')) return null;
      let b = u.searchParams.get('u').replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      return { id: u.pathname.split('/')[2], url: new TextDecoder().decode(Uint8Array.from(atob(b), ch => ch.charCodeAt(0))) };
    } catch { return null; }
  }

  // Only touch emails *I* sent. Someone else on the same server (or anyone using Seen)
  // can email me: their pixel and links must stay untouched so their tracking works.
  const mine = id => list.mails.some(m => m.id === id);
  // Report "it's me looking" once per email per opened conversation, not on every Gmail re-render,
  // so a real open by the other person a few seconds later is never mistaken for mine.
  const reportedView = new Set();
  function scanMessages() {
    const selfIds = [];
    for (const img of document.querySelectorAll('img')) {
      if (img.closest('[g_editable="true"]')) continue;
      const id = idFromImg(img);
      if (!id || !mine(id)) continue;
      // tell the server once per time the message is shown, not on a timer
      const key = id + '|' + location.hash;
      if (!reportedView.has(key)) { reportedView.add(key); selfIds.push(id); }
      const msg = img.closest('.a3s');
      if (msg) badge(msg, id);
    }
    if (selfIds.length) send({ type: 'self', ids: [...new Set(selfIds)] });
    // my own copy of my tracked links: point straight at the real page so I don't count as a click
    for (const a of document.querySelectorAll('.a3s a[href]')) {
      if (a.dataset.mtFixed) continue;
      const o = origFromLink(a.href);
      if (o && mine(o.id)) { a.href = o.url; a.removeAttribute('data-saferedirecturl'); a.dataset.mtFixed = '1'; }
      else if (!o) a.dataset.mtFixed = '1';
    }
  }

  const ago = t => {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 86400 * 7) return Math.floor(s / 86400) + ' d ago';
    return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  const when = t => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function statusHtml(m) {
    if (!m) return '<span class="mt-tick">✓</span> Tracked · waiting for the server';
    const opens = m.events.filter(e => e.type === 'open'), clicks = m.events.filter(e => e.type === 'click');
    if (!opens.length && !clicks.length) return '<span class="mt-tick">✓</span> Not opened yet';
    let h = `<span class="mt-tick on">✓✓</span> Opened ${opens.length || 1}× · last ${ago((opens.at(-1) || clicks.at(-1)).ts)}`;
    if (clicks.length) {
      const per = {};
      for (const c of clicks) per[c.url] = (per[c.url] || 0) + 1;
      h += ' · <b>Clicked:</b> ' + Object.entries(per).map(([u, k]) => {
        let label = u; try { const x = new URL(u); label = x.host.replace(/^www\./, '') + (x.pathname.length > 1 ? x.pathname : ''); } catch {}
        return `<a href="${esc(u)}" target="_blank" title="${esc(u)}">${esc(label.slice(0, 40))}</a>${k > 1 ? ' ×' + k : ''}`;
      }).join(', ');
    }
    const first = (opens[0] || clicks[0]).ts;
    h += `<span class="mt-sub">first opened ${when(first)}</span>`;
    return h;
  }
  function badge(msg, id) {
    const m = list.mails.find(x => x.id === id);
    let b = msg.previousElementSibling && msg.previousElementSibling.classList.contains('mt-badge') ? msg.previousElementSibling : null;
    const html = statusHtml(m);
    if (!b) { b = document.createElement('div'); b.className = 'mt-badge'; msg.parentElement.insertBefore(b, msg); }
    if (b.dataset.h !== html) { b.innerHTML = html; b.dataset.h = html; }
  }

  // ticks in the Sent / inbox list, matched by subject
  function listTicks() {
    if (!list.mails.length) return;
    const bySubj = {};
    for (const m of list.mails) { const k = norm(m.subject); if (!bySubj[k] || bySubj[k].sent < m.sent) bySubj[k] = m; }
    for (const row of document.querySelectorAll('tr.zA')) {
      const s = row.querySelector('.bog');
      if (!s) continue;
      const m = bySubj[norm(s.textContent)];
      let t = row.querySelector('.mt-row');
      if (!m) { if (t) t.remove(); continue; }
      const opened = m.events.some(e => e.type === 'open' || e.type === 'click');
      const clicked = m.events.some(e => e.type === 'click');
      const txt = opened ? '✓✓' : '✓';
      const tip = opened ? `Opened ${m.events.filter(e => e.type === 'open').length || 1}×${clicked ? ', link clicked' : ''}` : 'Not opened yet';
      if (!t) { t = document.createElement('span'); t.className = 'mt-row'; s.parentElement.insertBefore(t, s); }
      if (t.textContent !== txt || t.title !== tip) { t.textContent = txt; t.title = tip; t.classList.toggle('on', opened); t.classList.toggle('clk', clicked); }
    }
  }
  const norm = s => String(s || '').trim().replace(/^((re|fwd?|aw)\s*:\s*)+/i, '').toLowerCase();

  function refreshAll() { try { scanMessages(); listTicks(); } catch (e) { console.debug('[mt]', e); } }

  let queued = false;
  new MutationObserver(() => {
    if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; addChips(); refreshAll(); });
  }).observe(document.body, { childList: true, subtree: true });
  setInterval(refreshAll, 30e3);
  chrome.storage.local.get('mt_list', s => { if (s.mt_list) list = s.mt_list; addChips(); refreshAll(); });
  send({ type: 'poll' });
})();
