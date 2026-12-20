/* Declutter - discord/newservers.js (switches: New servers)
 *
 * When you join a server, the first time you open it Declutter can:
 *   - mute every channel category ("Until I turn it back on")
 *   - collapse every category
 *   - unfollow its channels (community servers: Browse Channels, and
 *     "Show All Channels" off, so only the channels you follow show)
 * It does this once per server, through Discord's own menus, the same
 * clicks you would make. Servers you were already in are never touched.
 *
 * Telling new servers apart: the server ids seen so far are kept in
 * chrome.storage (discordKnownGuilds). The first time this runs it only
 * learns your current servers (opening each closed folder for a moment to
 * see inside). After that, a server that shows up outside a folder and was
 * never seen before is new. Servers seen inside a folder are only learned.
 */
(() => {
  'use strict';

  const KNOWN = 'discordKnownGuilds';
  const PENDING = 'discordPendingGuilds';
  const TREE = '[data-list-id="guildsnav"]';
  const ITEM = '[data-list-item-id^="guildsnav___"]';
  const GUILD_ID = /^\d{15,}$/;
  const CATEGORY = '[data-list-item-id^="channels___"][aria-expanded][role="button"]';

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const anyOn = () => ['discordNewMute', 'discordNewCollapse', 'discordNewUnfollow'].some((k) => sdOn(k));

  let known = null;            // Set of guild ids, null until loaded
  let pending = {};            // guild id -> tries so far
  let busy = false;

  function save() {
    try { chrome.storage.local.set({ [KNOWN]: [...known], [PENDING]: pending }); } catch (e) { /* extension reloaded */ }
  }

  function guildItems() {
    const tree = document.querySelector(TREE);
    if (!tree) return [];
    const out = [];
    for (const el of tree.querySelectorAll(ITEM)) {
      const id = el.getAttribute('data-list-item-id').slice('guildsnav___'.length);
      if (!GUILD_ID.test(id)) continue;
      out.push({ id, inFolder: !!el.closest('[id^="folder-items-"]') });
    }
    return out;
  }

  // First run: learn every server, including those in closed folders.
  async function learnAll() {
    const tree = document.querySelector(TREE);
    const ids = new Set(guildItems().map((g) => g.id));
    for (const folder of tree.querySelectorAll(ITEM + '[aria-expanded="false"]')) {
      folder.click();
      await sleep(350);
      guildItems().forEach((g) => ids.add(g.id));
      folder.click();
      await sleep(150);
    }
    return ids;
  }

  function scan() {
    if (!known) return;
    let changed = false;
    for (const g of guildItems()) {
      if (known.has(g.id)) continue;
      known.add(g.id);
      if (!g.inFolder && anyOn()) pending[g.id] = pending[g.id] || 0;
      changed = true;
    }
    if (changed) save();
    tidyIfHere();
  }

  /* ---------------- doing it ---------------- */

  const here = () => (location.pathname.match(/^\/channels\/(\d+)/) || [])[1];
  const serverNav = () => document.querySelector('nav[aria-label$="(server)"]');

  function closeMenus() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    const layer = document.querySelector('[role="menu"]');
    if (layer) {
      // Escape doesn't always reach Discord's menu layer: click outside it.
      const r = document.body.getBoundingClientRect();
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: r.width - 2, clientY: r.height - 2 }));
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.width - 2, clientY: r.height - 2 }));
    }
  }

  async function waitFor(fn, ms = 2500) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await sleep(100);
    }
    return null;
  }

  function hover(el) {
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, clientX: r.left + 20, clientY: r.top + r.height / 2 };
    for (const t of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove']) el.dispatchEvent(new MouseEvent(t, o));
    el.focus();
  }

  async function muteCategory(cat) {
    const r = cat.getBoundingClientRect();
    cat.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 10, clientY: r.top + 5 }));
    const item = await waitFor(() => document.getElementById('channel-context-mute-channel'));
    if (!item) { closeMenus(); return false; }
    if (/unmute/i.test(item.textContent)) { closeMenus(); return false; } // already muted
    hover(item);
    const forever = await waitFor(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"][id^="channel-context-mute-channel-"]')]
      .find((i) => /until i turn it back on|直到我/i.test(i.textContent)), 1500);
    (forever || item).click();
    await sleep(250);
    closeMenus();
    await sleep(150);
    return true;
  }

  function scrollerOf(el) {
    for (let p = el && el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p).overflowY;
      if ((s === 'auto' || s === 'scroll') && p.scrollHeight > p.clientHeight) return p;
    }
    return null;
  }

  async function categories(gid, stats) {
    const doMute = sdOn('discordNewMute'), doCollapse = sdOn('discordNewCollapse');
    if (!doMute && !doCollapse) return;
    const done = new Set();
    const nav = serverNav();
    const first = nav && nav.querySelector(CATEGORY);
    const scroller = scrollerOf(first);
    if (scroller) scroller.scrollTop = 0;
    for (let pass = 0; pass < 60; pass++) {
      if (here() !== gid) return;
      const cats = [...(serverNav() || document).querySelectorAll(CATEGORY)].filter((c) => /\(category\)/i.test(c.getAttribute('aria-label') || '') || c.closest('li'));
      let fresh = false;
      for (const cat of cats) {
        const id = cat.getAttribute('data-list-item-id');
        if (done.has(id)) continue;
        done.add(id);
        fresh = true;
        if (doMute && await muteCategory(cat)) stats.muted++;
        // The element may have been redrawn by the menu.
        const now = document.querySelector(`[data-list-item-id="${id}"][aria-expanded]`);
        if (doCollapse && now && now.getAttribute('aria-expanded') === 'true') {
          now.click();
          stats.collapsed++;
          await sleep(150);
        }
      }
      // Discord only draws the categories near the screen: scroll on.
      if (!scroller) break;
      const before = scroller.scrollTop;
      scroller.scrollTop = before + scroller.clientHeight * 0.8;
      await sleep(250);
      if (scroller.scrollTop === before && !fresh) break;
    }
    if (scroller) scroller.scrollTop = 0;
  }

  function go(path) {
    history.pushState(history.state, '', path);
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }

  async function unfollow(gid, stats) {
    if (!sdOn('discordNewUnfollow')) return;
    // Community servers only: their server menu has "Show All Channels".
    const dd = serverNav() && serverNav().querySelector('[aria-label$="server actions"][role="button"]');
    if (!dd) return;
    dd.click();
    const optIn = await waitFor(() => document.getElementById('guild-header-popout-opt-in'), 1500);
    if (!optIn) { closeMenus(); dd.getAttribute('aria-expanded') === 'true' && dd.click(); return; }
    const showAll = optIn.getAttribute('aria-checked') === 'true';
    dd.click(); // close
    await sleep(200);

    const back = location.pathname;
    go(`/channels/${gid}/channel-browser`);
    const page = await waitFor(() => document.querySelector('[class*="channelRow_"]'), 5000);
    if (page) {
      const scroller = scrollerOf(page);
      const tried = new Set(); // channels Discord won't let go of (rules, announcements)
      for (let pass = 0; pass < 40; pass++) {
        // "Follow Category" switches first, then each followed channel.
        for (const sw of document.querySelectorAll('input[role="switch"]')) {
          if (sw.checked && sw.closest('[class*="browser_"], [class*="pageBody_"]')) { sw.click(); stats.categories++; await sleep(250); }
        }
        for (const row of document.querySelectorAll('[class*="channelRow_"]')) {
          const box = row.querySelector('[class*="checkboxOption_"]');
          const name = (row.textContent || '').trim();
          if (box && box.getAttribute('data-selected') === 'true' && !tried.has(name)) {
            tried.add(name);
            row.click();
            stats.channels++;
            await sleep(250);
          }
        }
        if (!scroller) break;
        const before = scroller.scrollTop;
        scroller.scrollTop = before + scroller.clientHeight * 0.8;
        await sleep(300);
        if (scroller.scrollTop === before) break;
      }
    }
    // Show only followed channels.
    if (showAll) {
      const dd2 = serverNav() && serverNav().querySelector('[aria-label$="server actions"][role="button"]');
      if (dd2) {
        dd2.click();
        const o = await waitFor(() => document.getElementById('guild-header-popout-opt-in'), 1500);
        if (o && o.getAttribute('aria-checked') === 'true') { o.click(); stats.showAllOff = true; await sleep(300); }
        closeMenus();
        if (dd2.getAttribute('aria-expanded') === 'true') dd2.click();
      }
    }
    if (location.pathname !== back) go(back);
  }

  function toast(text) {
    const t = document.createElement('div');
    t.textContent = text;
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;z-index:2147483000;left:50%;bottom:24px;transform:translateX(-50%);' +
      'max-width:520px;padding:10px 16px;border-radius:10px;background:#1b1d22;color:#e8e8ea;border:1px solid #3a3d45;' +
      'font:13px/18px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45)';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 7000);
  }

  async function tidyIfHere() {
    const gid = here();
    if (busy || !gid || !(gid in pending) || !anyOn()) return;
    // Not while Discord's own join steps or settings pages are open.
    if (/\/(onboarding|channel-browser|customize-community|member-safety|role-subscriptions)/.test(location.pathname)) return;
    if (!serverNav() || !serverNav().querySelector(CATEGORY + ', a[data-list-item-id^="channels___"]')) return;
    busy = true;
    pending[gid]++;
    save();
    const stats = { muted: 0, collapsed: 0, channels: 0, categories: 0, showAllOff: false };
    try {
      await sleep(1200); // let Discord settle after joining
      await categories(gid, stats);
      await unfollow(gid, stats);
      delete pending[gid];
      const parts = [];
      if (stats.muted) parts.push(`muted ${stats.muted} categor${stats.muted === 1 ? 'y' : 'ies'}`);
      if (stats.collapsed) parts.push(`collapsed ${stats.collapsed}`);
      if (stats.channels || stats.categories) parts.push(`unfollowed ${stats.channels} channel${stats.channels === 1 ? '' : 's'}`);
      if (stats.showAllOff) parts.push('"Show All Channels" off');
      toast(parts.length ? `Declutter tidied this new server: ${parts.join(', ')}.` : 'Declutter: nothing to tidy in this new server.');
    } catch (e) {
      console.warn('Declutter new server:', e);
      if (pending[gid] >= 3) delete pending[gid]; // give up after three tries
    } finally {
      closeMenus();
      busy = false;
      save();
    }
  }

  /* ---------------- start ---------------- */

  async function start() {
    await SD_READY;
    const v = await new Promise((r) => chrome.storage.local.get({ [KNOWN]: null, [PENDING]: {} }, r));
    pending = v[PENDING] || {};
    if (Array.isArray(v[KNOWN])) {
      known = new Set(v[KNOWN]);
    } else {
      // First run: wait for the server list to fill, then learn it.
      await waitFor(() => guildItems().length, 30000);
      await sleep(2500);
      known = await learnAll();
      save();
    }
    scan();
    let t = 0;
    new MutationObserver(() => {
      if (!t) t = setTimeout(() => { t = 0; scan(); }, 500);
    }).observe(document.body, { childList: true, subtree: true });
  }

  start().catch((e) => console.warn('Declutter new servers:', e));
})();
