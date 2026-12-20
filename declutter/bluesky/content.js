/* Declutter - bluesky/content.js
 *
 * Tags what CSS can't find by itself; bluesky/content.css does the hiding
 * and follows the popup switches live.
 *  - <html data-sd-bsky-page="home|other">
 *  - home: the feed tabs other than Following, and opens Following
 *  - right column: Trending, "Discover new feeds", suggested follows and
 *    starter packs (the search box stays); "Suggested for you" on profiles
 *  - the reply count beside the reply button and follower counts
 *  - navigation entries: Chat, Explore, Feeds, Lists
 * Only sets data-sd-* attributes, plus one click on the Following tab.
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const off = (key) => (root.getAttribute('data-sd-off') || '').split(' ').includes(key);
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const mark = (el, attr, value = '') => { if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value); };

  const pageType = () => (/^\/?$/.test(location.pathname) ? 'home' : 'other');

  /* ---------------- home feed tabs ---------------- */

  let clickedFor = '';
  function feedTabs() {
    const tabs = [...document.querySelectorAll('[data-testid^="homeScreenFeedTabs-selector-"]')];
    if (!tabs.length) return;
    const following = tabs.find((t) => /^following$/i.test(textOf(t)));
    for (const t of tabs) {
      if (t === following) t.removeAttribute('data-sd-bsky-feedtab');
      else if (following) mark(t, 'data-sd-bsky-feedtab'); // signed out there's no Following tab: leave the tabs
    }
    if (!following || off('bskyDiscover') || pageType() !== 'home') return;
    // The Following feed's list is the one on screen once it's open.
    const shown = [...document.querySelectorAll('[data-testid$="-flatlist"], [data-testid*="FeedPage"]')].find((e) => e.offsetParent);
    if (shown && /^following/i.test(shown.getAttribute('data-testid') || '')) return;
    const key = location.href + tabs.length;
    if (clickedFor === key) return;
    clickedFor = key;
    following.click();
  }

  /* ---------------- trending and suggestions ---------------- */

  const REC_HEAD = /^(trending|trending topics|discover new feeds|discover feeds|suggested follows|suggested for you|suggested accounts|similar accounts|explore more|popular feeds|recommended feeds|who to follow)$/i;
  function recs() {
    for (const el of document.querySelectorAll('[dir="auto"], h1, h2, h3')) {
      if (el.childElementCount > 1 || el.closest('[data-sd-bsky-rec], [data-testid^="feedItem-by-"], [role="tab"], [role="tablist"], [data-testid*="selector"], nav')) continue;
      const t = textOf(el);
      if (!t || t.length > 30 || !REC_HEAD.test(t)) continue;
      // Grow to the block: stop before the column (wide or holding the feed / profile header)
      let box = el;
      for (let i = 0; i < 8 && box.parentElement; i++) {
        const p = box.parentElement;
        if (p.matches('body, main, [role="main"], nav') || p.getBoundingClientRect().width > 640 ||
          p.querySelector('[data-testid^="feedItem-by-"], [data-testid="profileHeaderDisplayName"], [data-testid$="-flatlist"], input[type="search"], input[role="search"], [data-testid="searchTextInput"]')) break;
        box = p;
      }
      if (box !== el) mark(box, 'data-sd-bsky-rec');
    }
  }

  /* ---------------- counts ---------------- */

  function counts() {
    for (const b of document.querySelectorAll('[data-testid="replyBtn"]')) {
      for (const c of b.children) if (c.tagName !== 'svg' && !c.querySelector('svg') && /^[\d.,]+\s*[KM]?$/.test(textOf(c))) mark(c, 'data-sd-bsky-count');
    }
    for (const a of document.querySelectorAll('a[href$="/followers"], a[href$="/follows"], [data-testid="profileHeaderFollowersButton"], [data-testid="profileHeaderFollowsButton"]')) {
      for (const n of a.querySelectorAll('*')) {
        if (n.childElementCount === 0 && /^[\d.,]+\s*[KM]?$/.test(textOf(n))) mark(n, 'data-sd-bsky-count');
      }
    }
    // "123 posts" on profiles
    for (const n of document.querySelectorAll('[data-testid="profileView"] [dir="auto"]')) {
      if (n.childElementCount <= 1 && /^[\d.,]+\s*[KM]?\s+posts?$/i.test(textOf(n))) mark(n, 'data-sd-bsky-count');
    }
  }

  /* ---------------- verification badges ---------------- */

  // In posts the check beside a name is a small coloured icon with no label.
  function saturated(fill) {
    const m = /^#?([0-9a-f]{6})$/i.exec((fill || '').trim());
    if (!m) return false;
    const n = parseInt(m[1], 16);
    const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return Math.max(r, g, b) - Math.min(r, g, b) > 90;
  }
  function badges() {
    for (const svg of document.querySelectorAll('[data-testid^="feedItem-by-"] svg:not([data-sd-bsky-bseen]), [data-testid="postThreadItem"] svg:not([data-sd-bsky-bseen]), [data-testid^="postThreadItem-by-"] svg:not([data-sd-bsky-bseen]), [data-testid^="profileCard-"] svg:not([data-sd-bsky-bseen])')) {
      svg.setAttribute('data-sd-bsky-bseen', '');
      if (svg.closest('button, [role="button"], a[aria-label^="Reposted by"]')) continue;
      const w = parseFloat(svg.getAttribute('width')) || svg.getBoundingClientRect().width;
      if (!w || w > 16) continue;
      const path = svg.querySelector('path');
      if (!path || !saturated(path.getAttribute('fill'))) continue;
      const box = svg.parentElement && svg.parentElement.childElementCount === 1 && !textOf(svg.parentElement) ? svg.parentElement : svg;
      mark(box, 'data-sd-bsky-badge');
    }
  }

  /* ---------------- navigation ---------------- */

  const NAV = [
    ['chat', /^\/messages/, /^(chat|messages)$/i],
    ['explore', /^\/search/, /^(explore|search)$/i],
    ['feeds', /^\/feeds/, /^feeds$/i],
    ['lists', /^\/lists/, /^lists$/i]
  ];
  function nav() {
    for (const bar of document.querySelectorAll('nav, [role="navigation"]')) {
      for (const a of bar.querySelectorAll('a[href]')) {
        if (a.hasAttribute('data-sd-bsky-navitem')) continue;
        const href = a.getAttribute('href') || '';
        const label = a.getAttribute('aria-label') || textOf(a);
        for (const [name, hre, re] of NAV) {
          if (hre.test(href) || re.test(label)) { mark(a, 'data-sd-bsky-navitem', name); break; }
        }
      }
    }
  }

  /* ---------------- driver ---------------- */

  function sweep() {
    mark(root, 'data-sd-bsky-page', pageType());
    feedTabs();
    recs();
    counts();
    badges();
    nav();
  }

  let timer = 0;
  const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 150); };

  function start() {
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
    let last = location.href;
    setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 300);
  }
  mark(root, 'data-sd-bsky-page', pageType());
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
