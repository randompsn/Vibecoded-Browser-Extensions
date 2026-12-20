/* Declutter - linkedin/content.js
 * Marks promoted posts ("Promoted" under the author) and side-column blocks
 * found by their heading. Only sets data-sd-* attributes.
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

  const pageType = () => (/^\/feed\/?$/.test(location.pathname) ? 'feed' : 'other');
  function sweep() {
    mark(root, 'data-sd-li-page', pageType());
    for (const s of document.querySelectorAll('.update-components-actor__sub-description, .update-components-actor__description, .feed-shared-actor__sub-description, span[aria-hidden="true"]')) {
      if (/^(Promoted|推广|プロモーション)( by .*)?$/i.test(textOf(s))) mark(s.closest('.feed-shared-update-v2, [data-id^="urn:li:activity"], .occludable-update, article'), 'data-sd-li-ad');
    }
    headings('aside h2, aside h3, aside .t-16, aside span', /^(LinkedIn News|Today’s puzzles|Today's puzzles|Add to your feed|Trending now|People you may know|More profiles for you|Who your network is following)$/i,
      'data-sd-li-side', 'aside, .scaffold-layout__aside', 6);
  }
  drive(sweep);
})();
