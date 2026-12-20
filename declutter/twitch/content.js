/* Declutter - twitch/content.js
 * Marks the front page, and side-column sections that recommend channels.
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

  const pageType = () => (/^\/?$/.test(location.pathname) ? 'home' : 'other');
  function sweep() {
    mark(root, 'data-sd-tw-page', pageType());
    for (const sec of document.querySelectorAll('.side-nav-section, [role="group"][aria-label]')) {
      const label = sec.getAttribute('aria-label') || textOf(sec.querySelector('h2, h3, h5, [class*="Title"]'));
      if (/recommended|live channels|viewers also watch|推荐频道|直播频道/i.test(label) && !/followed|已关注/i.test(label)) mark(sec, 'data-sd-tw-siderec');
    }
    for (const el of document.querySelectorAll('[data-a-target="followers-count"], .channel-info-content p, .channel-info-content span, .about-section p')) {
      if (el.childElementCount === 0 && /^[\d.,]+\s*[KM]?\s+(followers|viewers)$/i.test(textOf(el))) mark(el, 'data-sd-tw-count');
    }
  }
  drive(sweep);
})();
