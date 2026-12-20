/* Declutter - x/content.js
 *
 * Tags what CSS can't tell apart by itself; x/content.css does the hiding.
 *  - home page: hides the For you tab and opens Following; when the home
 *    timeline is hidden (popup switch) the tab bar goes too
 *  - reposts ("… reposted"), ads ("Ad" label), "Who to follow" / "Discover
 *    more" blocks and Premium promos in timelines
 *  - the views / likes line on an opened post
 *  - right sidebar: every block except the search box
 *  - unread counts in the tab title ("(3) Home / X" -> "Home / X")
 * Only sets data-sd-* attributes (never adds or removes X's elements), so it
 * can't upset X's React code.
 */
(() => {
  'use strict';

  const off = (key) => (document.documentElement.getAttribute('data-sd-off') || '').split(' ').includes(key);
  const text = (el) => (el ? el.textContent.trim() : '');
  const cellOf = (el) => el.closest('[data-testid="cellInnerDiv"]') || el.closest('article');

  const REPOST = /\b(reposted|retweeted)\b|转帖|转推|已转发|リポスト/i;
  const AD = /^(Ad|Promoted|广告|推广|プロモーション)$/;
  const REC_HEAD = /^(Who to follow|Suggested for you|Trending now|Live on X|Creators for you|Discover more|You might like|Relevant people|Subscribe to Premium|Get verified|推荐关注|发现更多|你可能会喜欢|おすすめユーザー)/i;

  /* ---------------- home page tabs ---------------- */

  let followingClicked = '';
  function homeTabs() {
    if (location.pathname !== '/home') return;
    const col = document.querySelector('[data-testid="primaryColumn"]');
    const list = col && col.querySelector('[role="tablist"]');
    if (!list) return;
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    if (tabs.length < 2) return;
    const box = list.closest('nav') || list;
    if (!box.hasAttribute('data-sd-x-hometabs')) box.setAttribute('data-sd-x-hometabs', '');
    // First tab is For you, second is Following (any further tabs are pinned lists).
    const forYou = tabs[0].closest('[role="presentation"]') || tabs[0];
    if (!forYou.hasAttribute('data-sd-x-foryou')) forYou.setAttribute('data-sd-x-foryou', '');
    if (tabs[0].getAttribute('aria-selected') === 'true' && followingClicked !== location.href + list.childElementCount) {
      followingClicked = location.href + list.childElementCount;
      tabs[1].click();
    }
  }

  /* ---------------- timelines ---------------- */

  // Never tag a box that holds the page itself (a too-eager climb once hid
  // all of X on an opened post).
  const PAGE = '[data-testid="primaryColumn"], main, header[role="banner"], #react-root';
  function mark(el, attr) {
    if (!el || el.hasAttribute(attr)) return;
    if (el.matches(PAGE) || el.querySelector(PAGE)) return;
    // Only a timeline cell (or the article itself) may hold a whole post.
    if (attr !== 'data-sd-x-side' && el.querySelector('article') && !el.matches('[data-testid="cellInnerDiv"], article')) return;
    el.setAttribute(attr, '');
  }

  function reposts() {
    for (const s of document.querySelectorAll('[data-testid="socialContext"]:not([data-sd-seen])')) {
      s.setAttribute('data-sd-seen', '');
      if (REPOST.test(text(s))) mark(cellOf(s), 'data-sd-x-repost');
    }
  }

  function ads() {
    for (const a of document.querySelectorAll('article[data-testid="tweet"]:not([data-sd-ad-checked])')) {
      if (!a.querySelector('[data-testid="User-Name"]')) continue; // not drawn yet
      a.setAttribute('data-sd-ad-checked', '');
      const label = [...a.querySelectorAll('span')].find((s) =>
        !s.closest('[data-testid="tweetText"]') && s.childElementCount === 0 && AD.test(s.textContent.trim()));
      if (label) mark(cellOf(a), 'data-sd-x-ad');
    }
  }

  // A timeline cell's place in the list (cells are positioned with translateY).
  const cellY = (c) => {
    const m = /translateY\(([-\d.]+)px\)/.exec(c.style.transform || '');
    return m ? parseFloat(m[1]) : NaN;
  };
  let discover = null; // { href, y }: "Discover more" heading on this page

  // "Who to follow" (heading, people, "Show more"), "Discover more" (heading
  // and every post after it) and Premium promos.
  function recommendations() {
    for (const h of document.querySelectorAll('[data-testid="cellInnerDiv"] h2:not([data-sd-seen])')) {
      h.setAttribute('data-sd-seen', '');
      const t = text(h);
      if (!REC_HEAD.test(t)) continue;
      const head = h.closest('[data-testid="cellInnerDiv"]');
      mark(head, 'data-sd-x-rec');
      if (/^(Discover more|You might like|发现更多|你可能会喜欢)/i.test(t)) {
        discover = { href: location.href, head, y: cellY(head) };
        continue;
      }
      // People cells right after the heading, then "Show more".
      for (let n = head.nextElementSibling; n; n = n.nextElementSibling) {
        if (!n.querySelector('[data-testid="UserCell"], a[href^="/i/connect_people"]')) break;
        mark(n, 'data-sd-x-rec');
      }
    }
    // Everything below "Discover more" is cut off by clip() rather than
    // hidden one cell at a time: hidden cells have no height, so X kept
    // loading more of them for ever. The heading moves down as replies
    // load, so its position is read again whenever it is on the page.
    if (discover && discover.href === location.href && discover.head.isConnected) {
      const y = cellY(discover.head);
      if (!Number.isNaN(y)) discover.y = y;
    }
    for (const p of document.querySelectorAll('[data-testid="cellInnerDiv"]:not([data-sd-x-rec]) :is(a[href^="/i/premium_sign_up"], a[href^="/i/verified-choose"], [data-testid*="upsell" i])')) {
      const cell = p.closest('[data-testid="cellInnerDiv"]');
      if (!cell.querySelector('article[data-testid="tweet"]')) mark(cell, 'data-sd-x-rec');
    }
  }

  // An opened post: "1.2M Views" and the reposts / quotes / likes links under it.
  function postStats() {
    if (!/\/status\/\d+/.test(location.pathname)) return;
    for (const a of document.querySelectorAll('article a[href*="/status/"]:is([href$="/analytics"], [href$="/retweets"], [href$="/quotes"], [href$="/likes"], [href$="/reposts"]):not([data-sd-x-stats])')) {
      if (!a.closest('[role="group"]')) mark(a, 'data-sd-x-stats');
    }
    // "· 1.2M Views" beside the date: the smallest box in the date's row
    // holding the word, never the row or anything above it.
    for (const t of document.querySelectorAll('article a[href*="/status/"] time:not([data-sd-seen])')) {
      const link = t.closest('a');
      const row = link.parentElement && link.parentElement.parentElement;
      if (!row || !row.closest('article')) continue;
      let found = false;
      for (const el of row.querySelectorAll('span')) {
        if (el.childElementCount !== 0 || !/^(Views?|查看|次查看|件の表示)$/i.test(el.textContent.trim())) continue;
        let box = el;
        while (box.parentElement && box.parentElement !== row && !box.parentElement.contains(link)) box = box.parentElement;
        if (box !== row && !box.contains(link)) mark(box, 'data-sd-x-stats');
        found = true;
      }
      if (found) t.setAttribute('data-sd-seen', '');
    }
  }

  // "Show 35 posts" bar on top of a timeline, and "1,234 posts" under a
  // profile's name in the top bar.
  function bars() {
    for (const b of document.querySelectorAll('[data-testid="cellInnerDiv"] button:not([data-sd-seen])')) {
      b.setAttribute('data-sd-seen', '');
      if (/^Show [\d,]+ posts?$|^显示 [\d,]+ 帖子$/i.test(text(b))) mark(b.closest('[data-testid="cellInnerDiv"]'), 'data-sd-x-newposts');
    }
    const back = document.querySelector('[data-testid="primaryColumn"] [data-testid="app-bar-back"]');
    const h = back && back.closest('div[class]') && document.querySelector('[data-testid="primaryColumn"] h2[role="heading"]');
    const sub = h && h.nextElementSibling;
    if (sub && /^[\d.,]+[KMB万亿]?\s*(posts?|帖子|photos? & videos?|likes?)$/i.test(text(sub))) mark(sub, 'data-sd-x-count');
  }

  /* ---------------- right sidebar ---------------- */

  const KEEP = 'form[role="search"], [data-testid="SearchBox_Search_Input"], [id^="typeaheadDropdown"], [role="listbox"]';
  function sidebar() {
    const side = document.querySelector('[data-testid="sidebarColumn"]');
    if (!side) return;
    const blocks = side.querySelectorAll(
      'aside[aria-label], section[aria-labelledby], [aria-label^="Timeline: Trending"], [aria-label^="Timeline: Explore"], ' +
      'nav[aria-label="Footer"], [data-testid="trend"], a[href^="/i/premium_sign_up"], a[href^="/i/grok"]'
    );
    for (let el of blocks) {
      if (el.hasAttribute('data-sd-seen')) continue;
      el.setAttribute('data-sd-seen', '');
      if (/filter/i.test(el.getAttribute('aria-label') || '')) continue; // search filters stay
      // Climb to the block's outer box, but never over the search box.
      while (el.parentElement && el.parentElement !== side && !el.parentElement.querySelector(KEEP)) el = el.parentElement;
      if (el.querySelector(KEEP)) continue;
      mark(el, 'data-sd-x-side');
    }
  }

  /* ---------------- tab title ---------------- */

  function title() {
    const t = document.title;
    const clean = t.replace(/^\(\d+\+?\)\s*/, '');
    if (clean !== t) document.title = clean;
  }

  /* ---------------- driver ---------------- */

  // The compose box at the top of Home ("What's happening?"), outside any
  // dialog: the box holding both the text field and its toolbar, widened
  // up to just below the column's own wrapper.
  function composer() {
    const col = document.querySelector('[data-testid="primaryColumn"]');
    const box = col && col.querySelector('[data-testid="tweetTextarea_0"]');
    if (!box || box.closest('[role="dialog"]')) return;
    const bar = col.querySelector('[data-testid="toolBar"]');
    let e = box;
    while (e.parentElement && e.parentElement !== col && !(bar && e.contains(bar))) e = e.parentElement;
    // The composer has tab lists of its own; only another one (For you /
    // Following) means the climb went too far.
    const stop = (p) => p === col || p.getAttribute('aria-label') === 'Home timeline' ||
      p.querySelector('[aria-label^="Timeline"], [data-testid="cellInnerDiv"]') ||
      [...p.querySelectorAll('[role="tablist"]')].some((t) => !e.contains(t));
    for (let i = 0; i < 60 && e.parentElement && !stop(e.parentElement); i++) e = e.parentElement;
    if (e !== box && e !== col) mark(e, 'data-sd-x-composer');
  }

  /* ---------------- end of a feed ---------------- */

  // Cuts a timeline off below the first page (No infinite scrolling) or at
  // "Discover more". The cells past the end stay in place, just out of
  // sight, so X sees a full list and stops loading; hiding them one by one
  // left an empty list that X filled for ever (the slowdown).
  const clipCSS = document.createElement('style');
  let clipRules = '', clipAt = { href: '', bottoms: {} };
  function clip() {
    if (clipAt.href !== location.href) clipAt = { href: location.href, bottoms: {} };
    const rules = [];
    const lists = document.querySelectorAll('[data-testid="primaryColumn"] [aria-label^="Timeline:"]');
    lists.forEach((tl, i) => {
      const name = (tl.getAttribute('aria-label') || '') + '#' + i;
      const cells = tl.querySelectorAll('[data-testid="cellInnerDiv"]');
      if (!cells.length) return;
      const top = tl.getBoundingClientRect().top;
      const inner = cells[0].parentElement.getBoundingClientRect().top - top;
      // No infinite scrolling: the end of the last first-page cell. Only
      // ever grows on one page (cells scrolled away are taken out by X).
      let later = false, bottom = clipAt.bottoms[name] || 0;
      for (const c of cells) {
        if (c.hasAttribute('data-sd-c-later')) { later = true; continue; }
        if (!c.hasAttribute('data-sd-c-first')) continue; // not checked yet
        const y = cellY(c);
        if (!Number.isNaN(y)) bottom = Math.max(bottom, inner + y + c.offsetHeight);
      }
      const limit = parseFloat(cells[0].parentElement.getAttribute('data-sd-c-limit'));
      if (later && !Number.isNaN(limit)) bottom = Math.max(bottom, inner + limit);
      clipAt.bottoms[name] = bottom;
      let disc = Infinity;
      if (discover && discover.href === location.href && tl.contains(discover.head) && !Number.isNaN(discover.y)) disc = inner + discover.y;
      const id = String(i);
      if (tl.getAttribute('data-sd-x-clip') !== id) tl.setAttribute('data-sd-x-clip', id);
      if (disc !== Infinity) rules.push(`[data-sd-x-clip="${id}"] { max-height: ${Math.round(disc)}px !important; overflow: hidden !important; }`);
      if (later && bottom > 0) {
        rules.push(`html:not([data-sd-off~="xNoInfinite"]) [data-testid="primaryColumn"] [data-sd-x-clip="${id}"] { max-height: ${Math.round(Math.min(bottom, disc))}px !important; overflow: hidden !important; }`);
      }
    });
    const css = rules.join('\n');
    if (css !== clipRules) {
      clipRules = css;
      clipCSS.textContent = css;
    }
    if (!clipCSS.isConnected) document.documentElement.appendChild(clipCSS);
  }

  function run() {
    composer();
    homeTabs();
    if (!off('xReposts')) reposts();
    ads();
    recommendations();
    postStats();
    bars();
    sidebar();
    title();
    clip();
  }

  let timer = 0;
  const queue = (muts) => {
    if (muts && muts.every((m) => m.target === clipCSS)) return;
    if (!timer) timer = setTimeout(() => { timer = 0; run(); }, 250);
  };
  function start() {
    run();
    new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
    // Scrolling moves the end of the first page into view without new cells.
    addEventListener('scroll', () => queue(), { passive: true });
    const t = document.querySelector('title');
    if (t) new MutationObserver(title).observe(t, { childList: true, characterData: true, subtree: true });
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
