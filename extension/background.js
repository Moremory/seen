importScripts('config.js');

async function cfg() {
  const s = await chrome.storage.sync.get(['server', 'token', 'notify']);
  return { server: s.server || self.MT_DEFAULTS.server, token: s.token || self.MT_DEFAULTS.token, notify: s.notify !== false };
}
async function api(path, body) {
  const c = await cfg();
  const r = await fetch(c.server + path, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + c.token, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}

// queue so a "sent" registration is never lost if the network blips
async function flushQueue() {
  const { mt_queue = [] } = await chrome.storage.local.get('mt_queue');
  const left = [];
  for (const m of mt_queue) { try { await api('/api/sent', m); } catch { left.push(m); } }
  await chrome.storage.local.set({ mt_queue: left });
}

async function poll() {
  const c0 = await cfg(); if (!c0.server || !c0.token) return;
  await flushQueue();
  let data;
  try { data = await api('/api/list'); } catch (e) { await chrome.storage.local.set({ mt_error: String(e.message || e) }); return; }
  const { mt_seen, mt_list } = await chrome.storage.local.get(['mt_seen', 'mt_list']);
  const first = mt_seen === undefined;
  const seen = new Set(mt_seen || []);
  const c = await cfg();
  const fresh = [];
  for (const m of data.mails) for (const e of m.events) if (!seen.has(e.id)) { seen.add(e.id); fresh.push({ m, e }); }
  if (!first && c.notify) {
    const groups = {};
    for (const { m, e } of fresh) (groups[m.id + e.type] ||= { m, type: e.type, list: [] }).list.push(e);
    for (const g of Object.values(groups).slice(0, 5)) {
      const who = (g.m.rcpt || '').split(',')[0] || 'Someone';
      const title = g.type === 'open' ? `${who} opened your email` : `${who} clicked a link`;
      let message = g.m.subject || '(no subject)';
      if (g.type === 'click') message += '\n' + g.list.map(e => e.url).join('\n');
      chrome.notifications.create('mt-' + g.m.id + '-' + Date.now(), { type: 'basic', iconUrl: 'icons/128.png', title, message, priority: 1 });
    }
  }
  await chrome.storage.local.set({ mt_list: data, mt_seen: [...seen].slice(-5000), mt_error: '', mt_polled: Date.now() });
  const unread = fresh.length && !first ? (await chrome.storage.local.get('mt_unread')).mt_unread + fresh.length || fresh.length : null;
  if (unread) { await chrome.storage.local.set({ mt_unread: unread }); chrome.action.setBadgeText({ text: String(unread) }); chrome.action.setBadgeBackgroundColor({ color: '#1a73e8' }); }
}

chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  (async () => {
    if (msg.type === 'sent') {
      const m = msg.mail;
      // optimistic: show it in the list right away
      const { mt_list = { mails: [] } } = await chrome.storage.local.get('mt_list');
      mt_list.mails = [{ ...m, events: [] }, ...mt_list.mails.filter(x => x.id !== m.id)];
      await chrome.storage.local.set({ mt_list });
      try { await api('/api/sent', m); }
      catch { const { mt_queue = [] } = await chrome.storage.local.get('mt_queue'); mt_queue.push(m); await chrome.storage.local.set({ mt_queue }); }
    } else if (msg.type === 'self') {
      try { await api('/api/self', { ids: msg.ids }); } catch {}
    } else if (msg.type === 'poll') {
      await poll();
    } else if (msg.type === 'seen') {
      await chrome.storage.local.set({ mt_unread: 0 }); chrome.action.setBadgeText({ text: '' });
    } else if (msg.type === 'delete') {
      try { await api('/api/delete', { id: msg.id }); } catch {}
      await poll();
    }
    reply({ ok: true });
  })();
  return true;
});

chrome.runtime.onInstalled.addListener(() => chrome.alarms.create('poll', { periodInMinutes: 1 }));
chrome.runtime.onStartup.addListener(() => chrome.alarms.create('poll', { periodInMinutes: 1 }));
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'poll') poll(); });
chrome.notifications.onClicked.addListener(id => {
  chrome.tabs.create({ url: 'https://mail.google.com/mail/u/0/#sent' });
  chrome.notifications.clear(id);
});
