/* Declutter - reddit/content.js
 *
 * Tags what CSS can't find by itself; reddit/content.css does the hiding
 * and follows the popup switches live.
 *  - <html data-sd-rd-page="feed|other">: feed is Home, Popular, All and
 *    Explore (with their Best / Hot / New / Top tabs)
 *  - navigation entries by their link: Home, Popular, Explore, All,
 *    Answers, Games, Reddit Pro, Chat
 *  - blocks found by their heading: Recent posts, Popular communities,
 *    "More posts you may like", related answers, trending searches (rdRecs);
 *    the Resources and Games sections of the left sidebar (rdSidebar)
 *  - promoted posts marked only by a "Promoted" label
 *  - Reddit draws votes, comment counts, awards and icons inside shadow
 *    DOM, out of reach of the page's CSS: a copy of those rules goes into
 *    each shadow root, keyed to the same switches with :host-context()
 * Only sets data-sd-* attributes and adds <style> to shadow roots.
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const mark = (el, attr, value = '') => { if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value); };

  /* ---------------- page type ---------------- */

  const FEED = /^\/(?:(?:best|hot|new|top|rising|home)\/?)?$|^\/r\/(popular|all)(\/|$)|^\/explore(\/|$)/i;
  const pageType = () => {
    const p = location.pathname;
    if (FEED.test(p)) return 'feed';
    if (/^\/r\/[^/]+\/comments\//.test(p)) return 'post';
    if (/^\/r\/[^/]+\/?(hot|new|top|rising|best)?\/?$/.test(p)) return 'sub';
    return 'other';
  };

  /* ---------------- navigation ---------------- */

  const NAV = [
    ['home', /^(https:\/\/www\.reddit\.com)?\/(\?feed=home)?$|^\/home\/?$/],
    ['popular', /^(https:\/\/www\.reddit\.com)?\/r\/popular\/?/],
    ['all', /^(https:\/\/www\.reddit\.com)?\/r\/all\/?/],
    ['explore', /^(https:\/\/www\.reddit\.com)?\/explore\/?/],
    ['answers', /^(https:\/\/www\.reddit\.com)?\/answers\/?/],
    ['games', /^(https:\/\/www\.reddit\.com)?\/(games|r\/GamesOnReddit)\b/i],
    ['pro', /reddit\.com\/pro\b|^\/reddit-pro\b|business\.reddithelp|\/pro\/?$/i],
    ['chat', /chat\.reddit\.com|^\/chat\b/]
  ];
  function nav() {
    const bars = document.querySelectorAll('reddit-sidebar-nav, #left-sidebar, #left-sidebar-container, nav, flex-left-nav-container');
    for (const bar of bars) {
      if (bar.closest('header, reddit-header-large')) continue; // the logo links home too
      for (const a of bar.querySelectorAll('a[href]')) {
        if (a.hasAttribute('data-sd-rd-navitem')) continue;
        const href = a.getAttribute('href') || '';
        for (const [name, re] of NAV) {
          if (re.test(href)) {
            // the whole entry: climb while the parent holds only this link
            let box = a;
            while (box.parentElement && box.parentElement !== bar && box.parentElement.querySelectorAll('a[href]').length === 1) box = box.parentElement;
            mark(box, 'data-sd-rd-navitem', name);
            break;
          }
        }
      }
    }
    const chat = document.querySelector('#header-action-item-chat-button, [aria-label="Open chat"], [aria-label="Chat"]');
    if (chat) mark(chat.closest('span, li') || chat, 'data-sd-rd-navitem', 'chat');
  }

  /* ---------------- blocks by heading ---------------- */

  const REC_HEAD = /^(recent posts|popular communities|more posts you may like|related answers|related posts|similar posts|trending today|trending searches|trending|communities you may like|communities you might like|suggested communities|popular right now|people also search(ed)? for|related communities|you might also like|popular posts|top posts)$/i;
  const SIDE_HEAD = /^(resources|games on reddit|games|reddit pro|topics)$/i;

  function blockOf(el, stopSel) {
    let box = el;
    for (let i = 0; i < 8 && box.parentElement; i++) {
      const p = box.parentElement;
      if (p.matches('body, main, #main-content, #right-sidebar-container, #left-sidebar, #left-sidebar-container, reddit-sidebar-nav, shreddit-app, ' + stopSel)) break;
      box = p;
      if (box.matches('section, aside, details, faceplate-expandable-section-helper, faceplate-tracker[noun], recent-posts, [id$="-section"]')) break;
    }
    return box;
  }

  function headings() {
    for (const el of document.querySelectorAll('h2, h3, h4, summary, [slot="title"], span, div[role="heading"], faceplate-tracker > span')) {
      if (el.childElementCount > 2 || el.closest('shreddit-post, shreddit-comment, [data-sd-rd-rec], [data-sd-rd-side]')) continue;
      const t = textOf(el);
      if (!t || t.length > 40) continue;
      if (REC_HEAD.test(t)) {
        const box = blockOf(el, 'shreddit-feed');
        if (box !== el && !box.querySelector('shreddit-feed, #main-content')) mark(box, 'data-sd-rd-rec');
      } else if (SIDE_HEAD.test(t) && el.closest('reddit-sidebar-nav, #left-sidebar, #left-sidebar-container, flex-left-nav-container')) {
        const box = blockOf(el, 'nav');
        if (box !== el) mark(box, 'data-sd-rd-side');
      }
    }
    // the policy / copyright lines at the bottom of the left sidebar
    for (const a of document.querySelectorAll('reddit-sidebar-nav a[href*="redditinc.com/policies"], #left-sidebar a[href*="redditinc.com/policies"]')) {
      mark(a.closest('div, section, footer') || a, 'data-sd-rd-side');
    }
  }

  /* ---------------- promoted posts ---------------- */

  function promoted() {
    for (const p of document.querySelectorAll('shreddit-post:not([data-sd-rd-adseen]), article:not([data-sd-rd-adseen])')) {
      p.setAttribute('data-sd-rd-adseen', '');
      const labels = [...p.querySelectorAll('span, a')].filter((s) => s.childElementCount === 0 && /^(promoted|sponsored)$/i.test(textOf(s)));
      if (labels.length) mark(p.closest('article') || p, 'data-sd-rd-ad');
    }
  }

  /* ---------------- shadow DOM ---------------- */

  const ON = (key) => `:host-context(html:not([data-sd-off~="${key}"]))`;
  const SHADOW_CSS = `
${ON('rdCounts')} faceplate-number,
${ON('rdCounts')} [data-post-click-location="comments-button"] > :not(svg):not(:has(svg)) {
  visibility: hidden !important;
}
${ON('rdAwards')} :is(award-button, [data-post-click-location="awards"], [noun="award"]) {
  display: none !important;
}
${ON('rdGray')} :is(svg, button:not(:has(img, video)), a:not(:has(img, video)), span:not(:has(img, video)), faceplate-number) {
  filter: grayscale(1) !important;
}
${ON('rdAnimations')} *, ${ON('rdAnimations')} *::before, ${ON('rdAnimations')} *::after {
  transition-duration: 0s !important;
  transition-delay: 0s !important;
  animation-duration: 0s !important;
}`;

  const styled = new WeakSet();
  function styleShadow(host) {
    const sr = host.shadowRoot;
    if (!sr || styled.has(sr)) return;
    styled.add(sr);
    const st = document.createElement('style');
    st.setAttribute('data-sd-rd', '');
    st.textContent = SHADOW_CSS;
    sr.appendChild(st);
    // nested custom elements inside this shadow root
    for (const e of sr.querySelectorAll('*')) if (e.shadowRoot) styleShadow(e);
    new MutationObserver(() => {
      for (const e of sr.querySelectorAll('*')) if (e.shadowRoot && !styled.has(e.shadowRoot)) styleShadow(e);
    }).observe(sr, { childList: true, subtree: true });
  }
  const HOSTS = 'shreddit-post, shreddit-comment, shreddit-comment-action-row, shreddit-post-overflow-menu, shreddit-subreddit-header, shreddit-ad-post, award-button, faceplate-tracker, reddit-header-large, reddit-header-action-items, shreddit-comment-tree, shreddit-title, faceplate-number';
  function shadows() {
    for (const h of document.querySelectorAll(HOSTS)) if (h.shadowRoot) styleShadow(h);
  }

  /* ---------------- driver ---------------- */

  function sweep() {
    mark(root, 'data-sd-rd-page', pageType());
    nav();
    headings();
    promoted();
    shadows();
  }

  let timer = 0;
  const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 150); };

  function start() {
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
    let last = location.href;
    setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 300);
  }
  mark(root, 'data-sd-rd-page', pageType());
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
