const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ago = t => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  if (s < 86400 * 7) return Math.floor(s / 86400) + 'd';
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const when = t => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const openIds = new Set();

function render({ mt_list, mt_error, mt_polled }) {
  $('#err').innerHTML = mt_error ? `<div class="err">Can't reach the server: ${esc(mt_error)}</div>` : '';
  $('#upd').textContent = mt_polled ? 'updated ' + ago(mt_polled) + (ago(mt_polled) === 'just now' ? '' : ' ago') : '';
  const mails = (mt_list && mt_list.mails) || [];
  if (!mails.length) { $('#list').innerHTML = '<div class="empty">No tracked emails yet.<br>Send an email from Gmail with “✓✓ Tracking” on.</div>'; return; }
  $('#list').innerHTML = mails.map(m => {
    const opens = m.events.filter(e => e.type === 'open'), clicks = m.events.filter(e => e.type === 'click');
    const opened = opens.length || clicks.length;
    const last = m.events.at(-1);
    const meta = opened
      ? `Opened ${opens.length || 1}×` + (clicks.length ? ` · ${clicks.length} click${clicks.length > 1 ? 's' : ''}` : '') + ` · last ${ago(last.ts)}`
      : 'Not opened yet';
    const evs = m.events.length
      ? m.events.slice().reverse().map(e => `<div>${e.type === 'open' ? '👁 Opened' : '🔗 Clicked <a href="' + esc(e.url) + '" target="_blank">' + esc(e.url) + '</a>'} · ${when(e.ts)}</div>`).join('')
      : '<div>No activity yet.</div>';
    return `<div class="m${openIds.has(m.id) ? ' open' : ''}" data-id="${m.id}">
      <div class="row"><span class="t${opened ? ' on' : ''}${clicks.length ? ' clk' : ''}">${opened ? '✓✓' : '✓'}</span><span class="s">${esc(m.subject || '(no subject)')}</span><span class="w">${ago(m.sent)}</span></div>
      <div class="meta">To ${esc(m.rcpt || 'unknown')} · ${meta}</div>
      <div class="ev">${evs}<div>✉ Sent · ${when(m.sent)}</div><button class="del" data-del="${m.id}">Stop tracking & delete</button></div>
    </div>`;
  }).join('');
}

const load = () => chrome.storage.sync.get(['server', 'token'], c => {
  if (!(c.server || self.MT_DEFAULTS.server) || !(c.token || self.MT_DEFAULTS.token)) {
    $('#list').innerHTML = '<div class="setup">Connect your tracking server to start.<br><button id="go">Set up</button></div>';
    $('#go').onclick = () => $('#gear').click();
    return;
  }
  chrome.storage.local.get(['mt_list', 'mt_error', 'mt_polled'], render);
});
load();
chrome.storage.onChanged.addListener((_c, a) => { if (a === 'local') load(); });
chrome.runtime.sendMessage({ type: 'seen' });
chrome.runtime.sendMessage({ type: 'poll' });

$('#list').addEventListener('click', e => {
  const d = e.target.closest('[data-del]');
  if (d) { chrome.runtime.sendMessage({ type: 'delete', id: d.dataset.del }); return; }
  if (e.target.closest('a')) return;
  const m = e.target.closest('.m'); if (!m) return;
  m.classList.toggle('open');
  m.classList.contains('open') ? openIds.add(m.dataset.id) : openIds.delete(m.dataset.id);
});
$('#ref').onclick = () => chrome.runtime.sendMessage({ type: 'poll' });
$('#gear').onclick = () => {
  $('#set').classList.toggle('show');
  chrome.storage.sync.get(['server', 'token', 'defaultOn', 'notify'], s => {
    $('#server').value = s.server || self.MT_DEFAULTS.server;
    $('#token').value = s.token || self.MT_DEFAULTS.token;
    $('#defOn').checked = s.defaultOn !== false;
    $('#notify').checked = s.notify !== false;
  });
};
$('#save').onclick = () => {
  chrome.storage.sync.set({ server: $('#server').value.trim().replace(/\/$/, ''), token: $('#token').value.trim(), defaultOn: $('#defOn').checked, notify: $('#notify').checked }, () => {
    $('#set').classList.remove('show');
    chrome.storage.local.remove('mt_seen'); chrome.storage.local.set({ mt_list: { mails: [] }, mt_error: '' });
    load();
    chrome.runtime.sendMessage({ type: 'poll' });
  });
};
