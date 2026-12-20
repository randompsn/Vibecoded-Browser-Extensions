/* Declutter - discord/servers.js (2.20.0): the server list on the left.
 *   discordHideServers  hide the servers named in discordServerNames (storage)
 *   discordStale        hide servers you haven't opened in 30 days. Declutter
 *                       starts counting when this version is installed, so
 *                       nothing is hidden in the first 30 days.
 * A server with a mention badge always shows, and so does the one
 * you are in.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = (k) => !(root.getAttribute('data-sd-off') || '').split(' ').includes(k);
  const DAYS30 = 30 * 86400000;
  let names = [];
  let visits = {};
  let since = 0;

  const guildIdOf = (el) => ((el.getAttribute('data-list-item-id') || '').match(/^guildsnav___(\d+)$/) || [])[1] || '';
  // The server's name: data-dnd-name, or its label without "2 mentions, "
  const nameOf = (el) => {
    const dnd = el.closest('[data-dnd-name]');
    const raw = (dnd && dnd.getAttribute('data-dnd-name')) || el.getAttribute('aria-label') || '';
    return raw.replace(/^\s*\d+\s+mentions?,\s*/i, '').replace(/^\s*unread,?\s*/i, '').trim();
  };
  const current = () => (location.pathname.match(/^\/channels\/(\d+)/) || [])[1] || '';

  // Remember when each server was last opened (at most once a minute per server).
  let saveTimer = 0;
  function recordVisit() {
    const g = current();
    if (!g || Date.now() - (visits[g] || 0) < 60000) return;
    visits[g] = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { chrome.storage.local.set({ discordVisits: visits }); } catch (e) { /* reloaded */ } }, 2000);
  }

  function sweep() {
    recordVisit();
    const byName = on('discordHideServers') && names.length;
    const stale = on('discordStale') && since && Date.now() - since > DAYS30;
    const here = current();
    for (const el of document.querySelectorAll('[data-list-item-id^="guildsnav___"]')) {
      const id = guildIdOf(el);
      if (!id) continue; // home, add server, discover
      const item = el.closest('[class*="listItem"]') || el.parentElement;
      if (!item) continue;
      const badge = !!item.querySelector('[class*="numberBadge"], [class*="lowerBadge"]'); // mentions
      const name = nameOf(el).toLowerCase();
      let hide = false;
      if (id !== here && !badge) {
        if (byName && names.includes(name)) hide = true;
        if (stale && Date.now() - (visits[id] || since) > DAYS30) hide = true;
      }
      if (hide !== item.hasAttribute('data-sd-server-hidden')) item.toggleAttribute('data-sd-server-hidden', hide);
    }
  }

  let timer = 0;
  let kick = null;
  const queue = () => { if (kick) { kick(); return; } if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 500); };
  try {
    chrome.storage.local.get({ discordServerNames: [], discordVisits: {}, discordVisitsSince: 0 }, (v) => {
      names = v.discordServerNames.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
      visits = v.discordVisits || {};
      since = v.discordVisitsSince;
      if (!since) { since = Date.now(); chrome.storage.local.set({ discordVisitsSince: since }); }
      queue();
    });
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.discordServerNames) names = (c.discordServerNames.newValue || []).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
      if (c.discordServerNames || c.sdOff) setTimeout(sweep, 0);
    });
  } catch (e) { /* extension reloaded */ }
  let last = location.href;
  const start = () => {
    // Discord changes the page with every message: the server list is looked
    // at no more than once a second
    if (self.sdWatch) { kick = self.sdWatch(() => sweep(), { min: 1000 }); return; }
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
    setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 1000);
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
