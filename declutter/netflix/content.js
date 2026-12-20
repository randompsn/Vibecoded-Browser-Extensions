/* Declutter - netflix/content.js
 * Pauses hover previews and the top trailer, and marks Top 10 / Trending
 * rows found by their title.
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

  function sweep() {
    for (const h of document.querySelectorAll('.lolomoRow .row-header-title, .lolomoRow h2')) {
      if (/^(Top 10|Trending Now|Popular on Netflix|New on Netflix|Mobile Games|We Think You’ll Love These|Your Next Watch)/i.test(textOf(h))) mark(h.closest('.lolomoRow'), 'data-sd-nf-row');
    }
  }
  drive(sweep);
  // Hidden previews must not play sound
  setInterval(() => {
    const stop = (sel, key) => { if (off(key)) return; for (const v of document.querySelectorAll(sel)) if (!v.paused) v.pause(); };
    stop('.billboard video, .billboard-motion video', 'nfBillboard');
    stop('.previewModal--player_container video, .mini-modal video, .bob-card video, [data-uia="preview-modal-container"] video', 'nfPreviews');
  }, 700);
})();
