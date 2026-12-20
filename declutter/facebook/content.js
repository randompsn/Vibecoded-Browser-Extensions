/* Declutter - facebook/content.js
 * Marks, by their text: sponsored posts, "People you may know", suggested
 * groups / "Suggested for you" posts, the Reels row, and counts. Only sets
 * data-sd-* attributes.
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

  const pageType = () => (/^\/?(home\.php)?$/.test(location.pathname) ? 'home' : 'other');
  // A post in a feed: Facebook wraps each in [aria-posinset] or a direct child of [role=feed].
  const postOf = (el) => el.closest('[aria-posinset], [role="feed"] > div, [data-pagelet^="FeedUnit"]');

  function sweep() {
    mark(root, 'data-sd-fb-page', pageType());
    // Sponsored: the label is a link to the ad explanation, or reads "Sponsored"
    for (const a of document.querySelectorAll('[role="feed"] a[href*="/ads/about"], [role="feed"] a[aria-label="Sponsored"], [role="feed"] [aria-labelledby] a[href^="?__cft__"]')) {
      const p = postOf(a); if (p) mark(p, 'data-sd-fb-ad');
    }
    for (const s of document.querySelectorAll('[role="feed"] span, [role="feed"] a')) {
      if (s.childElementCount <= 1 && /^(Sponsored|赞助内容|広告)$/.test(textOf(s))) { const p = postOf(s); if (p) mark(p, 'data-sd-fb-ad'); }
    }
    for (const h of document.querySelectorAll('[data-pagelet="RightRail"] h3, [data-pagelet="RightRail"] span')) {
      if (/^(Sponsored|赞助内容)$/.test(textOf(h))) mark(blockOf(h, '[data-pagelet="RightRail"], [data-pagelet="RightRail"] > div', 6), 'data-sd-fb-railad');
    }
    // Blocks inside the feed, found by their heading
    for (const h of document.querySelectorAll('[role="main"] span, [role="main"] h2, [role="main"] h3')) {
      if (h.childElementCount > 1) continue;
      const t = textOf(h);
      if (!t || t.length > 40) continue;
      if (/^(People you may know|你可能认识的人)$/i.test(t)) mark(postOf(h) || blockOf(h, '[role="main"]', 8), 'data-sd-fb-pymk');
      else if (/^(Suggested groups|Suggested for you|Groups you might like|Suggested pages|推荐小组|为你推荐)$/i.test(t)) mark(postOf(h) || blockOf(h, '[role="main"]', 8), 'data-sd-fb-suggested');
      else if (/^(Reels( and short videos)?|Reels 和短视频)$/i.test(t)) mark(postOf(h) || blockOf(h, '[role="main"]', 8), 'data-sd-fb-reels');
      else if (/^(Stories)$/i.test(t) && h.closest('[role="main"]')) { const b = blockOf(h, '[role="main"]', 6); if (!b.querySelector('[role="feed"]')) mark(b, 'data-sd-fb-stories'); }
    }
    // "What's on your mind?" composer at the top of Home
    for (const el of document.querySelectorAll('[role="main"] [role="button"] span, [role="main"] [aria-label="Create a post"]')) {
      const t = textOf(el);
      if (el.matches('[aria-label="Create a post"]') || /^What's on your mind/i.test(t)) {
        const box = el.closest('[aria-label="Create a post"]') || blockOf(el, '[role="main"], [role="feed"]', 7);
        if (!box.querySelector('[role="feed"]')) mark(box, 'data-sd-fb-composer');
      }
    }
    // Memories, birthdays and "On this day" cards in the feed
    for (const h of document.querySelectorAll('[role="feed"] span, [role="feed"] h3')) {
      if (h.childElementCount > 1) continue;
      if (/^(Memories|On this day|Your memories on Facebook|Today's birthdays|Birthdays)$/i.test(textOf(h))) { const p = postOf(h); if (p) mark(p, 'data-sd-fb-memories'); }
    }
    // "View more comments" / "View all N replies" links, and comment boxes, when comments are hidden
    for (const el of document.querySelectorAll('[role="article"] [role="button"], [role="dialog"] [role="button"]')) {
      if (el.childElementCount > 2) continue;
      if (/^(View (more|all|previous) (comments|\d+ (replies|comments))|View \d+ (more )?(replies|reply)|See more comments|Most relevant|All comments)$/i.test(textOf(el))) mark(el, 'data-sd-fb-comments');
    }
    // Counts: "1.2K", "34 comments", "5 shares" beside the reactions of a post
    for (const el of document.querySelectorAll('[role="feed"] span, [role="article"] span')) {
      if (el.childElementCount) continue;
      const t = textOf(el);
      if (/^[\d.,]+\s*[KMk万]?$|^[\d.,]+\s*[KMk]?\s+(comments?|shares?|reactions?|条评论|次分享)$/i.test(t)) mark(el, 'data-sd-fb-count');
    }
  }
  drive(sweep);
})();
