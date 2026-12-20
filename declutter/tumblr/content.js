/* Declutter - tumblr/content.js
 *
 * Runs in the page's own JavaScript world (see "world": "MAIN" in the
 * manifest) because it relies on two things only the page can see:
 *
 *   window.tumblr.getCssMap()  Tumblr's map from readable class names
 *                              ("sidebarItem", "instreamAd") to the generated
 *                              ones in the HTML, so nothing here hard-codes a
 *                              generated class name.
 *   React's data on each timeline cell (its "timelineObject"), which says
 *                              what the cell is: a post, a reblog, an ad, a
 *                              carousel, a recommendation.
 *
 * It sets data-td-* attributes, writes two <style> elements, and adds one
 * button to each reblog on blog pages. content.css does the rest.
 */
(() => {
  'use strict';
  if (window.__tumblrDeclutter) return;
  window.__tumblrDeclutter = true;

  // Switches in the toolbar popup. This script runs in the page's own world,
  // so it reads them from <html data-sd-off> (set by settings.js) in start().
  let off = () => false;
  const CONFIG = {
    hideAds: true,          // third-party ads, Blaze-sponsored posts, Premium promos
    hideRecommended: true,  // recommended posts, carousels, Radar, "Check out these blogs"...
    hideMoreFromBlog: true, // "More from @blog" under a single post
    hideBadges: true,       // badges next to blog names and on avatars
    grayscaleUI: true,      // Tumblr's interface colours (not pictures in posts)
    // What happens to reblogs: 'fold' (header plus a "Show reblog" button),
    // 'hide' (gone, no button) or 'show'. A single post opened on its own page
    // is never touched.
    reblogsOnBlogs: 'fold',    // on a blog's own page
    reblogsElsewhere: 'fold',  // dashboard, tag pages, search
    // Several reblogs in a row from one blog (dashboard, tags, search) are
    // stacked under the first one, with a button to show the rest.
    stackReblogs: true,
    // A button in the corner that hides every reblog, or brings them back.
    // Remembered on this browser between visits.
    reblogToggle: true,
    hiddenTabs: ['stuff_for_you', 'trending', 'staff_picks', 'what_you_missed'],
    homeTab: '/dashboard/following' // where to go when a hidden tab is opened
  };

  /* ------------------------------------------------------------------ */
  /* Tumblr's class map                                                  */
  /* ------------------------------------------------------------------ */

  let cssMap = {};

  // Selector for any of the generated classes behind the given readable names.
  function S(...keys) {
    const classes = keys.flatMap((k) => cssMap[k] || []);
    return classes.length ? ':is(' + classes.map((c) => '.' + CSS.escape(c)).join(', ') + ')' : ':not(*)';
  }

  function styleElement(id) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      document.documentElement.appendChild(el);
    }
    return el;
  }

  function buildHideRules() {
    const hide = [];
    if (CONFIG.hideAds) {
      hide.push(
        S('instreamAd', 'adTimelineObject', 'mrecContainer', 'takeoverBanner', 'adFreeCtaBanner'),
        `${S('listTimelineObject')}:has(${S('instreamAd', 'adTimelineObject')})`,
        `${S('sidebarContent')}:has(${S('mrecContainer')})`,
        `${S('sidebarItem')}:has(${S('arrowCTA')})`,      // "Get ad-free ... with Premium"
        `${S('navFooter')} ${S('premiumTooltip')}`         // "Go Premium"
      );
    }
    if (CONFIG.hideRecommended) {
      hide.push(
        `${S('sidebarItem')}:has(${S('recommendedBlogs', 'radar', 'relatedPosts')})`,
        `${S('sidebarTopContainer')} > div:has(${S('recommendedBlogs')})`
      );
    }
    if (CONFIG.hideMoreFromBlog) hide.push(S('moreContent'));
    if (CONFIG.hideBadges) {
      hide.push(
        S('badgesContainer', 'badges', 'peeprHeaderBadgesWrapper', 'avatarBadge'), // next to names, on blog headers, on avatars
        `${S('avatarWrapper')} > ${S('badge')}`
      );
    }
    styleElement('td-hide-rules').textContent = hide.length ? hide.join(',\n') + ' { display: none !important; }' : '';

    // The row of post-type buttons above the dashboard (Text, Photo, Quote ...):
    // everything after the first two is shrunk (size: --td-type-button-scale).
    const button = S('postTypeButton');
    styleElement('td-layout-rules').textContent =
      `ul:has(> li > ${button}) > li:nth-child(n+3) { align-self: center; }\n` +
      `ul:has(> li > ${button}) > li:nth-child(n+3) > ${button} { zoom: var(--td-type-button-scale); }`;
  }

  /* ------------------------------------------------------------------ */
  /* Timeline cells: ads, recommendations, reblogs                       */
  /* ------------------------------------------------------------------ */

  let reactKey = null;

  // What React knows about the timeline cell this element belongs to.
  function timelineObject(el) {
    if (!reactKey || !(reactKey in el)) {
      reactKey = Object.keys(el).find((k) => k.startsWith('__reactFiber')) || reactKey;
    }
    let fiber = reactKey ? el[reactKey] : null;
    for (let i = 0; fiber && i < 15; i++, fiber = fiber.return) {
      const props = fiber.memoizedProps;
      if (props && props.timelineObject) return props.timelineObject;
    }
    return null;
  }

  const AD_TYPE = /(^|_)ads?(_|$)|sponsor|takeover/i;
  const PERMALINK = /^\/[^/]+\/\d+(\/|$)/;

  const isReblog = (t) => !!t && t.objectType === 'post' && !!(t.rebloggedFromId || t.rebloggedRootId);

  // Your own blogs: the names tumblr/postonly.js learned, plus any blog whose
  // posts you can edit.
  const myBlogs = new Set();
  try { for (const b of JSON.parse(localStorage.getItem('td-my-blogs') || '[]') || []) if (b && b.name) myBlogs.add(String(b.name).toLowerCase()); } catch (e) { /* storage off */ }
  function isMine(t) {
    if (!t || t.objectType !== 'post') return false;
    const name = String(t.blogName || (t.blog && t.blog.name) || '').toLowerCase();
    if (t.canEdit && name) myBlogs.add(name);
    return !!t.canEdit || myBlogs.has(name);
  }

  // '' keeps the cell; anything else hides it and says why. `reblogs` is what
  // to do with reblogs on this timeline ('fold', 'hide' or 'show'); `own` is
  // true on your own blog's page.
  function verdict(t, strict, reblogs, own) {
    if (!t) return '';
    const type = String(t.objectType || '');
    const isPost = type === 'post';
    if (CONFIG.hideAds) {
      if (AD_TYPE.test(type) || (t.display && t.display.sponsored)) return 'ad';
      if (isPost && t.isBlazed && !t.followed && !t.canEdit) return 'ad'; // Blaze: a paid placement
    }
    if (reblogs === 'hide' && isReblog(t)) return 'reblog';
    // post only mode (tumblr/postonly.js): reblogs are other people's posts
    if (isReblog(t) && document.documentElement.hasAttribute('data-sd-postonly')) return 'reblog';
    // Post types (switches, off at first): reblogs that add nothing, polls, asks
    if (isPost && !PERMALINK.test(location.pathname)) {
      // (on your own blog they are what you chose to post: they stay)
      if (!own && !off('tumblrEmptyReblogs') && isReblog(t) && !(t.content && t.content.length)) return 'emptyreblog';
      const blocks = [...(t.content || []), ...(t.trail || []).flatMap((x) => x.content || [])];
      if (!off('tumblrPolls') && blocks.some((b) => b && b.type === 'poll')) return 'poll';
      const layouts = [...(t.layout || []), ...(t.trail || []).flatMap((x) => x.layout || [])];
      if (!off('tumblrAsks') && layouts.some((l) => l && l.type === 'ask')) return 'ask';
    }
    if (CONFIG.hideRecommended && /communit/i.test(type)) return 'recommended'; // suggested communities
    if (!strict || !CONFIG.hideRecommended) return '';
    if (isPost) return t.recommendationReason || t.recommendedSource ? 'recommended' : '';
    if (type === 'carousel') {
      // The only carousel kept is the row of tags you follow ("Your tags").
      // The look-alike on "Following" mixes in Staff Picks and Trending.
      const items = t.elements || [];
      const followedTag = (e) => e.objectType === 'followed_tag_carousel_card' && String(e.tagName || '').startsWith('#');
      return items.length && items.every(followedTag) ? '' : 'recommended';
    }
    if (type === 'title') return 'title'; // decided by the cell after it
    return 'recommended';
  }

  function outerCells(timeline) {
    const sel = S('listTimelineObject');
    return [...timeline.querySelectorAll(sel)].filter((c) => !c.parentElement.closest(sel));
  }

  function mark(cell, why) {
    if (why) cell.setAttribute('data-td-hide', why);
    else cell.removeAttribute('data-td-hide');
  }

  /* ------------------------------------------------------------------ */
  /* Posts you've seen before (the same post reblogged again)            */
  /* ------------------------------------------------------------------ */

  // A post's original (its root) is remembered for 3 days once it has been on
  // screen; when
  // the same original comes round again, the cell is marked data-td-seen and
  // dimmed, with a "Seen before" note (tumblrSeen switch).
  const SEEN_KEY = 'td-seen';
  const SEEN_DAYS = 3 * 86400000;
  let seen = null;
  let seenTimer = 0;
  function seenStore() {
    if (!seen) {
      try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch (e) { seen = {}; }
      const now = Date.now();
      for (const k of Object.keys(seen)) if (now - seen[k] > SEEN_DAYS) delete seen[k];
    }
    return seen;
  }
  function saveSeen() {
    clearTimeout(seenTimer);
    seenTimer = setTimeout(() => {
      const entries = Object.entries(seenStore()).sort((a, b) => b[1] - a[1]).slice(0, 5000);
      seen = Object.fromEntries(entries);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (e) { /* full */ }
    }, 1000);
  }
  const cellRoot = new WeakMap();
  // Posts first shown in this page view: Tumblr redraws cells as the page
  // settles, and a redrawn cell is not a post seen before.
  const thisPage = new Set();
  function seenBefore(cell, t) {
    if (off('tumblrSeen') || !t || t.objectType !== 'post' || PERMALINK.test(location.pathname)) {
      if (cell.hasAttribute('data-td-seen')) cell.removeAttribute('data-td-seen');
      return;
    }
    const rootId = String(t.rebloggedRootId || t.id || '');
    if (!rootId || cellRoot.get(cell) === rootId) return; // already decided for this cell
    cellRoot.set(cell, rootId);
    const store = seenStore();
    // seen on an earlier page view, or shown right now in another cell
    const other = [...document.querySelectorAll('[data-td-root="' + rootId + '"]')].some((c) => c !== cell && c.isConnected);
    const was = (!!store[rootId] && !thisPage.has(rootId)) || other;
    thisPage.add(rootId);
    cell.setAttribute('data-td-root', rootId);
    if (was) cell.setAttribute('data-td-seen', '1'); else cell.removeAttribute('data-td-seen');
    watchSeen(cell);
  }
  // A post counts as seen once half of it (or half the window, for tall posts)
  // has been on screen for a second.
  const onScreen = new WeakMap();
  const seenWatcher = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const e of entries) {
      const cell = e.target;
      clearTimeout(onScreen.get(cell));
      const visible = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= window.innerHeight * 0.5);
      if (!visible) continue;
      onScreen.set(cell, setTimeout(() => {
        const id = cell.getAttribute('data-td-root');
        if (!id || !cell.isConnected) return;
        seenStore()[id] = Date.now();
        saveSeen();
        seenWatcher.unobserve(cell);
      }, 1000));
    }
  }, { threshold: [0, 0.25, 0.5, 0.75] }) : null;
  function watchSeen(cell) {
    if (seenWatcher) seenWatcher.observe(cell);
    else { seenStore()[cell.getAttribute('data-td-root')] = Date.now(); saveSeen(); }
  }

  function sweepTimelines() {
    for (const timeline of document.querySelectorAll('[data-timeline-id]')) {
      const id = timeline.getAttribute('data-timeline-id') || '';
      // Feeds Tumblr assembles for you (dashboard tabs, blog pages). Search
      // and tag pages are things you asked for, so only ads go there.
      const strict = id.startsWith('/dashboard') || id.startsWith('peepr-');
      let reblogs = id.startsWith('peepr-posts-') ? CONFIG.reblogsOnBlogs : CONFIG.reblogsElsewhere;
      const cells = outerCells(timeline);
      const objects = cells.map((c) => timelineObject(c) || timelineObject(c.querySelector('article') || c));
      const own = id.startsWith('peepr-posts-') && objects.some(isMine);
      if (CONFIG.reblogToggle && (own ? ownReblogsHidden : reblogsHidden)) reblogs = 'hide';
      if (PERMALINK.test(location.pathname)) reblogs = 'show'; // a single post opened on its own

      const verdicts = objects.map((t) => verdict(t, strict, reblogs, own));
      verdicts.forEach((v, i) => {
        if (v !== 'title') return;
        // A title stays only when it heads a carousel that stays.
        const next = objects[i + 1];
        verdicts[i] = next && next.objectType === 'carousel' && verdicts[i + 1] === '' ? '' : 'recommended';
      });
      cells.forEach((cell, i) => {
        mark(cell, verdicts[i]);
        if (!verdicts[i]) seenBefore(cell, objects[i]);
        foldReblog(cell, objects[i], reblogs === 'fold' && !verdicts[i]);
      });
      // A blog's own page is all one blog, so stacking there would fold the
      // whole page; a single post opened on its own is never touched.
      const stack = CONFIG.stackReblogs && !id.startsWith('peepr-') && !PERMALINK.test(location.pathname);
      stackReblogs(cells, objects, verdicts, stack);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Reblogs on/off button                                               */
  /* ------------------------------------------------------------------ */

  const HIDE_KEY = 'td-reblogs-hidden';
  let reblogsHidden = false;
  try { reblogsHidden = localStorage.getItem(HIDE_KEY) === '1'; } catch (e) { /* storage off */ }
  // Your own blog has its own choice, so hiding reblogs on the dashboard
  // doesn't make yours disappear from your blog.
  const OWN_HIDE_KEY = 'td-reblogs-hidden-own';
  let ownReblogsHidden = false;
  try { ownReblogsHidden = localStorage.getItem(OWN_HIDE_KEY) === '1'; } catch (e) { /* storage off */ }
  // /name, or /blog/view/name
  function onOwnBlog() {
    const seg = location.pathname.split('/').filter(Boolean);
    const name = seg[0] === 'blog' ? (seg[1] === 'view' ? seg[2] : seg[1]) : seg[0];
    return !!name && myBlogs.has(name.toLowerCase());
  }

  function reblogButton() {
    let button = document.getElementById('td-reblog-toggle');
    if (!CONFIG.reblogToggle || PERMALINK.test(location.pathname)) {
      if (button) button.remove();
      return;
    }
    if (!button) {
      button = document.createElement('button');
      button.id = 'td-reblog-toggle';
      button.type = 'button';
      button.addEventListener('click', (e) => {
        e.preventDefault();
        if (onOwnBlog()) {
          ownReblogsHidden = !ownReblogsHidden;
          try { localStorage.setItem(OWN_HIDE_KEY, ownReblogsHidden ? '1' : '0'); } catch (err) { /* storage off */ }
          sweep();
          return;
        }
        reblogsHidden = !reblogsHidden;
        try { localStorage.setItem(HIDE_KEY, reblogsHidden ? '1' : '0'); } catch (err) { /* storage off */ }
        // With "don't load reblogs at all" (tumblr/feed.js) the dashboard has to
        // load again: reblogs that were left out can't be shown, and ones
        // already loaded should go.
        if (!off('tumblrUnloadReblogs') && /^\/dashboard(\/|$)/.test(location.pathname)) { location.reload(); return; }
        sweep();
      });
      document.body.appendChild(button);
    }
    const own = onOwnBlog();
    const hidden = own ? ownReblogsHidden : reblogsHidden;
    const label = hidden ? 'Reblogs hidden · show' : 'Reblogs shown · hide';
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute('aria-pressed', String(hidden));
    button.title = hidden ? 'Show reblogs again' : own ? 'Hide reblogs on your own blog' : 'Hide every reblog';
  }

  /* ------------------------------------------------------------------ */
  /* Stacked reblogs: one blog's reblogs in a row                        */
  /* ------------------------------------------------------------------ */

  const openStacks = new Set(); // ids of stack heads opened during this visit
  const reblogger = (t) => String((t && t.blog && t.blog.name) || (t && t.blogName) || '');

  function stackReblogs(cells, objects, verdicts, on) {
    // Runs of reblogs by the same blog. Hidden cells (ads, suggestions)
    // between them don't break a run; anything else shown does.
    const runs = [];
    let run = null;
    cells.forEach((cell, i) => {
      if (verdicts[i]) return;
      const t = objects[i];
      const who = on && isReblog(t) ? reblogger(t) : '';
      if (who && run && run.who === who) run.cells.push(cell);
      else {
        run = who ? { who, cells: [cell], head: String(t.idString || t.id) } : null;
        if (run) runs.push(run);
      }
    });
    const heads = new Set();
    const tucked = new Set();
    for (const r of runs) {
      if (r.cells.length < 2) continue;
      const head = r.cells[0];
      heads.add(head);
      const open = openStacks.has(r.head);
      r.cells.slice(1).forEach((c) => { if (!open) tucked.add(c); });
      stackButton(head, r, open);
    }
    for (const cell of cells) {
      const want = tucked.has(cell) ? '1' : null;
      if (cell.getAttribute('data-td-stacked') !== want) {
        if (want) cell.setAttribute('data-td-stacked', want);
        else cell.removeAttribute('data-td-stacked');
      }
      if (!heads.has(cell)) {
        const old = cell.querySelector('.td-stack-btn');
        if (old) old.remove();
      }
    }
  }

  function stackButton(head, r, open) {
    const article = head.querySelector('article');
    if (!article) return;
    let button = article.querySelector(':scope > .td-stack-btn');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'td-stack-btn';
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const key = button.dataset.head;
        if (openStacks.has(key)) openStacks.delete(key);
        else openStacks.add(key);
        sweepTimelines();
      });
      article.append(button);
    }
    button.dataset.head = r.head;
    const more = r.cells.length - 1;
    const label = open
      ? 'Stack ' + r.who + "'s reblogs again"
      : 'Show ' + more + ' more reblog' + (more === 1 ? '' : 's') + ' from ' + r.who;
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute('aria-expanded', String(open));
  }

  // Suggested communities in the sidebar (the "Related Communities" card on
  // search pages): the largest block in a sidebar whose links all lead to
  // communities.
  const toCommunity = (a) => /(^|\/)communities(\/|$)/.test(a.pathname);
  // The card's "Explore all communities" link points at a search, so a search
  // link doesn't count against a card either.
  const communityOrSearch = (a) => toCommunity(a) || /^\/search\//.test(a.pathname);

  function sweepSidebars() {
    const cards = new Set();
    if (CONFIG.hideRecommended) {
      for (const aside of document.querySelectorAll('aside')) {
        for (const link of aside.querySelectorAll('a[href]')) {
          if (!toCommunity(link)) continue;
          let card = link;
          while (card.parentElement && card.parentElement !== aside) {
            if (![...card.parentElement.querySelectorAll('a[href]')].every(communityOrSearch)) break;
            card = card.parentElement;
          }
          cards.add(card);
        }
      }
    }
    for (const old of document.querySelectorAll('aside [data-td-hide="communities"]')) {
      if (!cards.has(old)) old.removeAttribute('data-td-hide');
    }
    for (const card of cards) {
      if (card.getAttribute('data-td-hide') !== 'communities') card.setAttribute('data-td-hide', 'communities');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Folded reblogs                                                      */
  /* ------------------------------------------------------------------ */

  const unfolded = new Set(); // ids of reblogs opened during this visit

  function foldReblog(cell, t, fold) {
    const article = cell.querySelector('article');
    if (!article) return;
    let button = article.querySelector(':scope > .td-fold-btn');
    if (!(fold && isReblog(t))) {
      article.removeAttribute('data-td-fold');
      if (button) button.remove();
      return;
    }
    const id = String(t.idString || t.id);
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'td-fold-btn';
      button.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const postId = button.dataset.post;
        if (unfolded.has(postId)) unfolded.delete(postId);
        else unfolded.add(postId);
        paintFold(article, button);
      });
      const header = article.querySelector(':scope > header');
      if (header) header.after(button);
      else article.prepend(button);
    }
    button.dataset.post = id;
    button.dataset.from = t.rebloggedRootName || t.rebloggedFromName || '';
    paintFold(article, button);
  }

  function paintFold(article, button) {
    const folded = !unfolded.has(button.dataset.post);
    const from = button.dataset.from;
    const state = folded ? '1' : '0';
    if (article.getAttribute('data-td-fold') !== state) article.setAttribute('data-td-fold', state);
    const label = folded ? 'Show reblog' + (from ? ' from ' + from : '') : 'Hide reblog';
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute('aria-expanded', String(!folded));
  }

  /* ------------------------------------------------------------------ */
  /* Hidden dashboard tabs                                               */
  /* ------------------------------------------------------------------ */

  let lastRedirect = 0;
  function leaveHiddenTab() {
    const fromPath = /^\/dashboard\/([^/?#]+)/.exec(location.pathname);
    const feed = document.querySelector('[data-timeline-id^="/dashboard/"]');
    const fromFeed = feed && location.pathname.startsWith('/dashboard')
      ? /^\/dashboard\/([^/?#]+)/.exec(feed.getAttribute('data-timeline-id'))
      : null;
    const tab = (fromPath && fromPath[1]) || (fromFeed && fromFeed[1]);
    if (!tab || !CONFIG.hiddenTabs.includes(tab)) return;
    if (Date.now() - lastRedirect < 3000) return;
    lastRedirect = Date.now();
    if (window.tumblr && typeof window.tumblr.navigate === 'function') window.tumblr.navigate(CONFIG.homeTab);
    else location.assign(CONFIG.homeTab);
  }

  /* ------------------------------------------------------------------ */
  /* Grayscale interface                                                 */
  /* ------------------------------------------------------------------ */

  // Tumblr colours its interface through CSS variables (--accent, --blue,
  // --red ...). This writes a gray version of every variable that holds a
  // colour, so buttons, links, icons and highlights lose their colour while
  // pictures and videos in posts keep theirs.

  const luma = (r, g, b) => Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  const TRIPLE = /^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/; // "0, 184, 255"

  function grayValue(value) {
    const triple = TRIPLE.exec(value);
    if (triple) {
      const y = luma(+triple[1], +triple[2], +triple[3]);
      return `${y}, ${y}, ${y}`;
    }
    return value
      .replace(/(rgba?\(\s*)(\d{1,3})(\s*[, ]\s*)(\d{1,3})(\s*[, ]\s*)(\d{1,3})/gi, (m, open, r, s1, g, s2, b) => {
        const y = luma(+r, +g, +b);
        return open + y + s1 + y + s2 + y;
      })
      .replace(/(hsla?\(\s*[\d.]+(?:deg)?\s*[, ]\s*)[\d.]+%/gi, '$10%')
      .replace(/#([0-9a-f]{3,8})\b/gi, (m, hex) => {
        if (![3, 4, 6, 8].includes(hex.length)) return m;
        const short = hex.length <= 4;
        const part = (i) => parseInt(short ? hex[i] + hex[i] : hex.slice(i * 2, i * 2 + 2), 16);
        const y = luma(part(0), part(1), part(2)).toString(16).padStart(2, '0');
        const alpha = hex.length === 4 ? hex[3] + hex[3] : hex.length === 8 ? hex.slice(6) : '';
        return '#' + y + y + y + alpha;
      });
  }

  function styleRules(sheet, visit, wrap = []) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch (e) {
      return; // a stylesheet the page isn't allowed to read
    }
    for (const rule of rules) {
      if (rule.style && rule.selectorText) visit(rule, wrap);
      else if (rule.cssRules && rule.conditionText !== undefined) {
        const kind = rule instanceof CSSMediaRule ? '@media' : rule instanceof CSSSupportsRule ? '@supports' : null;
        if (kind) styleRules(rule, visit, [...wrap, `${kind} ${rule.conditionText}`]);
      }
    }
  }

  let graySignature = '';

  function buildGrayVariables() {
    const own = new Set(['td-gray-vars', 'td-hide-rules', 'td-layout-rules']);
    const sheets = [...document.styleSheets].filter((s) => !(s.ownerNode && own.has(s.ownerNode.id)));
    // Rebuild only when a stylesheet was added, removed or grew.
    const signature = sheets
      .map((s) => {
        try {
          return s.cssRules.length;
        } catch (e) {
          return 'x';
        }
      })
      .join(',');
    if (signature === graySignature) return;
    graySignature = signature;

    // Pass 1: which variables hold a literal colour anywhere.
    const coloured = new Set();
    for (const sheet of sheets) {
      styleRules(sheet, (rule) => {
        for (const name of rule.style) {
          if (!name.startsWith('--')) continue;
          const value = rule.style.getPropertyValue(name);
          if (grayValue(value) !== value) coloured.add(name);
        }
      });
    }

    // Pass 2: restate every declaration of those variables, in the same
    // order and under the same selectors, with gray values. Restating all of
    // them (not only the changed ones) keeps Tumblr's own cascade intact.
    const out = [];
    for (const sheet of sheets) {
      styleRules(sheet, (rule, wrap) => {
        const decls = [];
        for (const name of rule.style) {
          if (!coloured.has(name)) continue;
          decls.push(`${name}: ${grayValue(rule.style.getPropertyValue(name))} !important;`);
        }
        if (!decls.length) return;
        const body = `${rule.selectorText} { ${decls.join(' ')} }`;
        out.push(wrap.reduceRight((inner, w) => `${w} { ${inner} }`, body));
      });
    }
    styleElement('td-gray-vars').textContent = out.join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* Driver                                                              */
  /* ------------------------------------------------------------------ */

  function sweep() {
    leaveHiddenTab();
    sweepTimelines(); // before the button: it finds out which blogs are yours
    reblogButton();
    sweepSidebars();
    if (CONFIG.grayscaleUI) buildGrayVariables();
  }

  let timer = 0;
  function queue() {
    if (!timer) {
      timer = setTimeout(() => {
        timer = 0;
        sweep();
      }, 150);
    }
  }

  // Wait for settings.js to put the switches on <html>, then apply them.
  async function readSwitches() {
    const root = document.documentElement;
    for (let i = 0; i < 50 && !root.hasAttribute('data-sd-ready'); i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const list = (root.getAttribute('data-sd-off') || '').split(' ');
    off = (k) => list.includes(k);
    CONFIG.hideAds = !off('tumblrAds');
    CONFIG.hideRecommended = !off('tumblrRecommended');
    CONFIG.hideMoreFromBlog = !off('tumblrMoreFromBlog');
    CONFIG.hideBadges = !off('tumblrBadges');
    CONFIG.grayscaleUI = !off('tumblrGray');
    CONFIG.stackReblogs = !off('tumblrStackReblogs');
    CONFIG.reblogToggle = !off('tumblrReblogToggle');
    if (off('tumblrFoldReblogs')) CONFIG.reblogsOnBlogs = CONFIG.reblogsElsewhere = 'show';
    if (off('tumblrTabs')) CONFIG.hiddenTabs = [];
  }

  async function start() {
    await readSwitches();
    // window.tumblr appears once Tumblr's own code has started.
    for (let i = 0; i < 100 && !(window.tumblr && window.tumblr.getCssMap); i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    try {
      cssMap = (await window.tumblr.getCssMap()) || {};
    } catch (e) {
      cssMap = {};
    }
    buildHideRules();
    sweep();
    new MutationObserver((mutations) => {
      // Our own button and style edits don't need another pass.
      const ours = ['td-gray-vars', 'td-hide-rules', 'td-layout-rules'];
      if (mutations.every((m) => ours.includes(m.target.id) || m.target.id === 'td-reblog-toggle' || (m.target.classList && (m.target.classList.contains('td-fold-btn') || m.target.classList.contains('td-stack-btn'))))) return;
      queue();
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  start();
})();
