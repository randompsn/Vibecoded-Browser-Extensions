/* Declutter - tiktok/content.js
 * Marks the page (For You / Explore are "feed") and "Suggested accounts"
 * blocks by their heading, and pauses feed videos that are hidden.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const off = (key) => (root.getAttribute('data-sd-off') || '').split(' ').includes(key);
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const mark = (el, attr, value = '') => { if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value); };
  // The block a short heading belongs to: grow while the parent still holds only this block's content.
  function blockOf(el, stop, maxUp = 8) {
    let box = el;
    for (let i = 0; i < maxUp && box.parentElement; i++) {
      const p = box.parentElement;
      if (p.matches(stop)) break;
      box = p;
    }
    return box;
  }
  function headings(sel, re, attr, stop, maxUp) {
    for (const h of document.querySelectorAll(sel)) {
      if (h.childElementCount > 2) continue;
      const t = textOf(h);
      if (t && t.length <= 60 && re.test(t)) mark(blockOf(h, stop, maxUp), attr);
    }
  }
  function drive(sweep) {
    let timer = 0;
    const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 200); };
    const start = () => {
      sweep();
      new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
      let last = location.href;
      setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 400);
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
  }

  const pageType = () => (/^\/(foryou|explore)?\/?$/.test(location.pathname) ? 'feed' : 'other');
  function sweep() {
    const page = pageType();
    mark(root, 'data-sd-tt-page', page);
    // A hidden feed must not keep playing sound
    if (page === 'feed' && !off('ttFeed')) for (const v of document.querySelectorAll('video')) if (!v.paused) v.pause();
    headings('h2, h3, p', /^(Suggested accounts|Suggested for you|You may like|推荐账号|你可能喜欢)$/i, 'data-sd-tt-suggested', 'body, main, [data-e2e="nav-container"]', 4);
  }
  drive(sweep);
  setInterval(() => { if (pageType() === 'feed' && !off('ttFeed')) for (const v of document.querySelectorAll('video')) if (!v.paused) v.pause(); }, 1000);
})();
