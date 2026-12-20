/* Declutter - common/engine.js
 *
 * The switches every site shares with YouTube (2.10.0). Each site's
 * common/<site>.js calls sdCommon({ prefix, … }) with its selectors; this tags elements, and common/<site>.css hides them, keyed
 * to the popup switches (they follow the popup without a reload):
 *   data-sd-c-blocked  an item with a blocked word or account (lists are
 *                      set at the top of the popup and shared by all sites)
 *   data-sd-c-later    an item loaded after the first page (no infinite
 *                      scrolling); data-sd-c-first on the ones before
 * and stops videos that start without a click (Autoplay switch).
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const textOf = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');

  self.sdCommon = function (cfg) {
    const on = (name) => !(root.getAttribute('data-sd-off') || '').split(' ').includes(cfg.prefix + name);
    /* ---------- blocked words and accounts ---------- */
    let words = [], users = [];
    const lower = (a) => (Array.isArray(a) ? a : []).map((x) => String(x).trim().toLowerCase()).filter(Boolean);
    try {
      chrome.storage.local.get({ sdBlockWords: [], sdBlockUsers: [] }, (v) => { words = lower(v.sdBlockWords); users = lower(v.sdBlockUsers).map((u) => u.replace(/^@/, '')); sweep(); });
      chrome.storage.onChanged.addListener((c) => {
        if (c.sdBlockWords) words = lower(c.sdBlockWords.newValue);
        if (c.sdBlockUsers) users = lower(c.sdBlockUsers.newValue).map((u) => u.replace(/^@/, ''));
        if (c.sdBlockWords || c.sdBlockUsers) sweep();
      });
    } catch (e) { /* extension reloaded */ }

    function userOf(item) {
      const out = [];
      if (cfg.userAttr) for (const a of cfg.userAttr) { const v = item.getAttribute(a); if (v) out.push(v); }
      if (cfg.userTestid) { const m = (item.getAttribute('data-testid') || '').match(cfg.userTestid); if (m) out.push(m[1]); }
      const scopes = cfg.userInNext && item.nextElementSibling ? [item, item.nextElementSibling] : [item];
      if (cfg.user) for (const sc of scopes) for (const el of sc.querySelectorAll(cfg.user)) { out.push(textOf(el)); const h = el.getAttribute('href'); if (h) out.push(h); }
      return out.map((u) => u.toLowerCase().replace(/^@/, '').replace(/^\/(user\/|u\/|@)?/, '').replace(/\/$/, '')).filter(Boolean);
    }
    function textOfItem(item) {
      const parts = [];
      if (cfg.text) for (const el of item.querySelectorAll(cfg.text)) parts.push(textOf(el), el.getAttribute('title') || '');
      else parts.push(textOf(item));
      for (const img of item.querySelectorAll('img[alt]')) if (cfg.altText) parts.push(img.getAttribute('alt'));
      return parts.join(' ').toLowerCase();
    }
    function block() {
      if (!cfg.items) return;
      for (const item of document.querySelectorAll(cfg.items)) {
        let hit = false;
        if (words.length || users.length) {
          if (words.length) { const t = textOfItem(item); hit = words.some((w) => t.includes(w)); }
          if (!hit && users.length) { const us = userOf(item); hit = us.some((u) => users.some((b) => u === b || u.endsWith('/' + b) || u.split(/\s+/).includes(b))); }
        }
        if (hit !== item.hasAttribute('data-sd-c-blocked')) item.toggleAttribute('data-sd-c-blocked', hit);
      }
    }

    /* ---------- no infinite scrolling ---------- */
    let firstPage = null, firstAt = location.href, notice = null;
    // Sites that rebuild list items as you scroll (X) give each item a key
    // (cfg.key) and a position (cfg.pos), so an item scrolled away and back
    // still counts as the first page. Without them, items are remembered as
    // elements.
    let firstKeys = new Set(), firstMaxPos = -Infinity, firstLimit = NaN;
    const keyOf = (it) => (cfg.key ? cfg.key(it) || '' : '');
    const posOf = (it) => (cfg.pos ? cfg.pos(it) : NaN);
    function remember(it) {
      firstPage.add(it);
      const k = keyOf(it);
      if (k) firstKeys.add(k);
      const p = posOf(it);
      if (!Number.isNaN(p) && p > firstMaxPos) firstMaxPos = p;
    }
    // cfg.limit: where the first page ends in the list (X draws only the
    // posts near the screen, so the first page holds more than it shows).
    function isFirst(it) {
      const k = keyOf(it);
      if (firstPage.has(it) || (k && firstKeys.has(k))) {
        if (k) firstKeys.add(k); // drawn after it was first seen
        return true;
      }
      const p = posOf(it);
      if (!Number.isNaN(p)) {
        const end = Number.isNaN(firstLimit) ? firstMaxPos : firstLimit;
        if (p < end || (Number.isNaN(firstLimit) && p === end)) {
          if (k) firstKeys.add(k);
          return true;
        }
        return false;
      }
      return false;
    }
    // A "See more" / "Load more" button you click is a page you asked for:
    // what it loads stays (2.13.0). Only loading on its own is stopped.
    const MORE = /^(see|view|load|show)\s+(more|all)(\s+(results|items|products|posts|videos))?$|^more( results)?$|^next page$/i;
    let askedAt = 0;
    document.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      for (let el = e.target, i = 0; el && el !== document.body && i < 5; el = el.parentElement, i++) {
        const t = (el.textContent || '').replace(/\s+/g, ' ').replace(/[\s>›»→+⌄∨▾▼]+$/, '').trim();
        if (t.length > 40) break;
        if (MORE.test(t)) { askedAt = Date.now(); setTimeout(sweep, 400); return; }
      }
    }, true);
    function infinite() {
      if (!cfg.feed) return;
      const items = [...document.querySelectorAll(cfg.feed)];
      if (location.href !== firstAt) { firstAt = location.href; firstPage = null; firstKeys = new Set(); firstMaxPos = -Infinity; firstLimit = NaN; }
      if (!firstPage) {
        if (!items.length) return;
        if (!infinite.since) infinite.since = Date.now();
        if (Date.now() - infinite.since < 2500) { setTimeout(sweep, 2600); return; }
        firstPage = new WeakSet();
        items.forEach(remember);
        if (cfg.limit) firstLimit = cfg.limit(items);
        infinite.since = 0;
      }
      // keep accepting what the click brings in while it keeps arriving
      if (askedAt && Date.now() - askedAt < 10000) {
        let fresh = false;
        for (const it of items) if (!isFirst(it) && !it.hasAttribute('data-sd-c-later')) { remember(it); fresh = true; }
        if (fresh) askedAt = Date.now();
        setTimeout(sweep, 1000);
      }
      let later = 0;
      for (const it of items) {
        const isLater = !isFirst(it);
        if (isLater) later++;
        if (isLater !== it.hasAttribute('data-sd-c-later')) it.toggleAttribute('data-sd-c-later', isLater);
        // data-sd-c-first: checked and on the first page (x/content.js cuts
        // the list off after the last of these)
        if (isLater === it.hasAttribute('data-sd-c-first')) it.toggleAttribute('data-sd-c-first', !isLater);
      }
      const show = later > 0 && on('NoInfinite');
      if (show && !notice) {
        notice = document.createElement('div');
        notice.setAttribute('data-sd-c-notice', '');
        notice.textContent = 'Declutter stopped loading more here. Reload the page for new ones.';
        document.body.appendChild(notice);
      }
      if (notice) notice.hidden = !show;
    }

    /* ---------- videos play only when clicked ---------- */
    if (cfg.autoplay) {
      let clicked = 0;
      const touch = () => { clicked = Date.now(); };
      document.addEventListener('pointerdown', touch, true);
      document.addEventListener('keydown', touch, true);
      document.addEventListener('play', (e) => {
        const v = e.target;
        if (!(v instanceof HTMLVideoElement) || !on('Autoplay')) return;
        if (Date.now() - clicked < 1500) { v.dataset.sdPlayed = '1'; return; }
        if (!v.dataset.sdPlayed) v.pause();
      }, true);
    }

    function sweep() { block(); infinite(); if (cfg.sweep) cfg.sweep(); }
    let timer = 0;
    const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 250); };
    const start = () => {
      // common/watch.js (2.22.0): one shared, idle-time watcher for the page
      if (self.sdWatch) { self.sdWatch(() => sweep(), { min: 300 }); return; }
      sweep();
      new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
      let last = location.href;
      setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 500);
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
  };
})();
