/* Declutter - pinterest/content.js
 * Marks the page (home / pin), promoted pins, and the "More to explore"
 * block by its heading.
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

  const pageType = () => (/^\/?(homefeed\/?)?$/.test(location.pathname) ? 'home' : /^\/pin\//.test(location.pathname) ? 'pin' : 'other');
  function sweep() {
    mark(root, 'data-sd-pin-page', pageType());
    for (const s of document.querySelectorAll('[data-grid-item] div, [data-grid-item] span, [data-test-id="pin"] div')) {
      if (s.childElementCount === 0 && /^(Promoted by|Promoted|Sponsored|推广)$/i.test(textOf(s))) mark(s.closest('[data-grid-item], [data-test-id="pin"]'), 'data-sd-pin-ad');
    }
    headings('h2, h3', /^(More to explore|More like this|更多探索|更多类似内容)$/i, 'data-sd-pin-related', '[role="main"], body', 4);
  }
  drive(sweep);
})();
