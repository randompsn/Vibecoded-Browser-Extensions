/* Declutter - instagram/content.js
 *
 * Tags what CSS can't find by itself; instagram/content.css does the hiding
 * and follows the popup switches live.
 *  - <html data-sd-ig-page="home|explore|reels|other"> for the page shown
 *  - ads: posts with a "Sponsored" / "Ad" label
 *  - "Suggested for you" / "Suggested posts" blocks, and posts in the feed
 *    from accounts you don't follow (they carry a Follow button)
 *  - like, view and follower counts
 *  - the navigation entries for Explore, Reels, Threads, Meta AI, "Also
 *    from Meta", Notifications and Create (found by their label)
 * Only sets data-sd-* attributes (never adds or removes Instagram's
 * elements), so it can't upset Instagram's React code.
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const mark = (el, attr, value = '') => { if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value); };

  /* ---------------- page type ---------------- */

  function pageType() {
    const p = location.pathname;
    if (p === '/' || p === '') return 'home';
    if (/^\/explore\/?$/.test(p)) return 'explore';
    if (/^\/reels(\/|$)/.test(p)) return 'reels'; // the Reels feed; a single /reel/… stays
    return 'other';
  }

  /* ---------------- navigation ---------------- */

  const NAV = [
    ['explore', /^(explore|探索|発見)$/i, /^\/explore\/?$/],
    ['reels', /^(reels|リール)$/i, /^\/reels\/?/],
    ['threads', /^threads$/i, /threads\.(net|com)/],
    ['meta', /^(meta ai|also from meta|ai studio)$/i, /^\/ai\/|meta\.ai/],
    ['notifications', /^(notifications|通知|お知らせ)$/i, null],
    ['create', /^(create|new post|创建|作成)$/i, null]
  ];
  function nav() {
    const bars = document.querySelectorAll('nav, [role="navigation"], div:has(> div > a[href="/"] svg[aria-label="Instagram"])');
    for (const bar of bars) {
      mark(bar, 'data-sd-ig-nav');
      for (const item of bar.querySelectorAll('a, [role="button"], [role="link"]')) {
        if (item.hasAttribute('data-sd-ig-navitem')) continue;
        const label = (item.getAttribute('aria-label') || '') || textOf(item) ||
          ((item.querySelector('svg[aria-label]') || { getAttribute: () => '' }).getAttribute('aria-label'));
        const href = item.getAttribute('href') || '';
        for (const [name, re, hre] of NAV) {
          if (re.test(label.trim()) || (hre && hre.test(href))) {
            // the whole entry: climb while the parent holds only this entry
            let box = item;
            while (box.parentElement && box.parentElement !== bar &&
              box.parentElement.querySelectorAll('a, [role="button"], [role="link"]').length === 1) box = box.parentElement;
            mark(box, 'data-sd-ig-navitem', name);
            break;
          }
        }
      }
    }
  }

  /* ---------------- feed: ads and suggestions ---------------- */

  const AD = /^(sponsored|ad|paid partnership.*|赞助内容|広告)$/i;
  const SUGGESTED = /^(suggested for you|suggested posts|suggestions for you|suggested reels|you might like|more posts you might like|recommended for you|为你推荐|おすすめ)$/i;
  const COUNT = /^(?:[\d.,]+\s*[KMB万千]?\s*(likes?|views?|plays?|followers?|following|posts?|comments?|reposts?|shares?)|liked by .*|view all [\d.,]+\s*[KM]? comments?|[\d.,]+\s*[KMB万]?)$/i;

  // The smallest block around a heading that is a whole section: grows
  // while the parent adds nothing but more of the same section.
  function sectionOf(el) {
    const art = el.closest('article');
    if (art) return art;
    const tooBig = (p) => p.matches('main, body, [role="main"], nav') || !!p.querySelector('article, [data-sd-ig-feedpost], nav') ||
      p.querySelectorAll('svg[aria-label="Like"]').length > 1;
    let box = el;
    for (let i = 0; i < 10 && box.parentElement && !tooBig(box.parentElement); i++) {
      box = box.parentElement;
      // a row of suggested accounts / posts: pictures and Follow buttons
      if (box.querySelectorAll('img').length >= 2 && box.querySelector('button, [role="button"]')) break;
    }
    return box;
  }

  function feed() {
    for (const el of document.querySelectorAll('main span, main a, main div[dir], aside span, [role="dialog"] span')) {
      if (el.childElementCount > 2) continue;
      const t = textOf(el);
      if (!t || t.length > 50) continue;
      if (AD.test(t)) {
        const art = el.closest('article');
        if (art) mark(art, 'data-sd-ig-ad');
      } else if (SUGGESTED.test(t)) {
        mark(sectionOf(el), 'data-sd-ig-suggested');
      }
    }
  }

  // Home feed posts that aren't <article>: the item of the list whose
  // items each hold a Like button.
  function feedPosts() {
    if (pageType() !== 'home') return;
    for (const like of document.querySelectorAll('main svg[aria-label="Like"]')) {
      if (like.closest('article, [data-sd-ig-feedpost]')) continue;
      for (let e = like.parentElement; e && e.parentElement && !e.matches('main'); e = e.parentElement) {
        const sibs = [...e.parentElement.children].filter((c) => c !== e && c.querySelector('svg[aria-label="Like"]'));
        if (sibs.length) { mark(e, 'data-sd-ig-feedpost'); break; }
      }
    }
  }

  /* ---------------- counts ---------------- */

  function counts() {
    // profile header: "123 posts", "4.5M followers", "12 following"
    for (const li of document.querySelectorAll('header section ul li, header ul li')) {
      if (/\b(posts?|followers?|following)\b/i.test(textOf(li))) {
        for (const s of li.querySelectorAll('span, a > span')) {
          if (/^[\d.,]+\s*[KMB万]?$/.test(textOf(s))) mark(s, 'data-sd-ig-count');
        }
      }
    }
    for (const a of document.querySelectorAll('header a[href$="/followers/"] span, header a[href$="/following/"] span')) {
      if (/^[\d.,]+\s*[KMB万]?$/.test(textOf(a))) mark(a, 'data-sd-ig-count');
    }
    // under posts and in reels: likes, views, comment totals
    for (const el of document.querySelectorAll('article section span, article section a, article a[href*="/liked_by"], [role="dialog"] section span, main section span')) {
      if (el.hasAttribute('data-sd-ig-count') || el.childElementCount > 2) continue;
      const t = textOf(el);
      if (t && t.length <= 40 && COUNT.test(t) && /\d|liked by/i.test(t)) mark(el, 'data-sd-ig-count');
    }
    // the small numbers beside the like / comment buttons in reels
    for (const b of document.querySelectorAll('svg[aria-label="Like"], svg[aria-label="Comment"], svg[aria-label="Share"]')) {
      const btn = b.closest('[role="button"], button');
      const next = btn && btn.parentElement && btn.parentElement.nextElementSibling;
      if (next && /^[\d.,]+\s*[KMB万]?$/.test(textOf(next))) mark(next, 'data-sd-ig-count');
    }
  }

  // The stories tray: the smallest block holding several "Story by …" buttons or /stories/ links.
  function stories() {
    const items = [...document.querySelectorAll('main [role="button"][aria-label*="Story" i], main [aria-label*="story" i][role="button"], main a[href^="/stories/"], main canvas')]
      .filter((e) => !e.closest('article, [data-sd-ig-stories]'));
    if (items.length < 3) return;
    let box = items[0];
    while (box.parentElement && !box.parentElement.matches('main') && items.filter((i) => box.contains(i)).length < Math.min(3, items.length)) box = box.parentElement;
    // grow to the tray's own block, not the whole column
    while (box.parentElement && !box.parentElement.matches('main, section') && box.parentElement.children.length === 1) box = box.parentElement;
    if (!box.matches('main') && !box.querySelector('article')) mark(box, 'data-sd-ig-stories');
  }

  /* ---------------- comments (added in 2.8.0) ---------------- */

  // A comment is an item of a list with its own "Reply" button; the caption has none.
  function comments() {
    for (const b of document.querySelectorAll('article span, article div[role="button"], [role="dialog"] span, [role="dialog"] div[role="button"], main span')) {
      if (b.childElementCount || textOf(b) !== 'Reply') continue;
      const item = b.closest('ul > div, ul > li, ul > ul');
      if (item && !item.hasAttribute('data-sd-ig-comment')) mark(item, 'data-sd-ig-comment');
    }
    for (const a of document.querySelectorAll('a[href$="/comments/"], article [role="button"], [role="dialog"] [role="button"]')) {
      const t = textOf(a);
      if (t.length < 40 && /^(view all [\d.,]+\s*[KM]? comments?|view (more|all) comments|view replies \([\d.,]+\)|load more comments)$/i.test(t)) mark(a, 'data-sd-ig-comment');
    }
  }

  /* ---------------- autoplay (added in 2.8.0) ---------------- */

  // Videos play only after you click them.
  let clicked = 0;
  document.addEventListener('pointerdown', () => { clicked = Date.now(); }, true);
  document.addEventListener('keydown', () => { clicked = Date.now(); }, true);
  document.addEventListener('play', (e) => {
    const v = e.target;
    if (!(v instanceof HTMLVideoElement)) return;
    if ((root.getAttribute('data-sd-off') || '').split(' ').includes('igAutoplay')) return;
    if (Date.now() - clicked < 1500) { v.dataset.sdIgPlayed = '1'; return; }
    if (!v.dataset.sdIgPlayed) v.pause();
  }, true);

  /* ---------------- driver ---------------- */

  function sweep() {
    mark(root, 'data-sd-ig-page', pageType());
    nav();
    feed();
    feedPosts();
    counts();
    comments();
    if (pageType() === 'home') stories();
  }

  let timer = 0;
  const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 150); };

  function start() {
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true });
    // Instagram changes pages without loading them
    let last = location.href;
    setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 300);
  }
  mark(root, 'data-sd-ig-page', pageType());
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
