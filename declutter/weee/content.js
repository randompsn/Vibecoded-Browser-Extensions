/* Declutter - weee/content.js
 *
 * Weee is a React/Next.js app with generated class names, so nothing here
 * depends on them. It works from things that stay put: data-testid attributes,
 * link targets, "更多"/"More" links, price text and computed styles. It only
 * edits text-node contents and sets data-* attributes (never adds or removes
 * elements), so it can't conflict with React. content.css does the hiding,
 * graying, layout changes and the original-price tag.
 */
self.SD_READY.then(() => {
  'use strict';

  const CONFIG = {
    // Switches in the toolbar popup (settings.js)
    roundPrices: sdOn('weeePrices'), // >= $1 rounds up to the next $0.25; < $1 keeps its cents.
                                     // A round-up of more than one cent gets an original-price tag.
    grayPromos: sdOn('weeePromos'),  // gray promo badges and sale prices (banners/ads are handled in CSS)
    removeFeed: sdOn('weeeFeed')     // hide the feed on the home (dashboard) page only
  };

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION']);
  const NAV_SEL = 'nav, footer, [role="navigation"], [role="menu"], [role="menubar"]';
  const OVERLAY_SEL = 'header, footer, nav, aside, [role="dialog"], [aria-modal="true"]';
  const FOOTER_SEL = 'footer, [data-testid^="wid-footer"]';
  // The single-item price on a card with a 2+ buy discount ("$2.99/件").
  const FOR_ONE_SEL = '[data-testid="wid-product-card-volume-pricing-for-one"]';
  // Item-page price drawn as "$" + dollars + small cents, with no decimal point.
  const SPLIT_PRICE_SEL = '[data-testid$="price-left-part"]';

  /* ------------------------------------------------------------------ */
  /* Price rounding                                                      */
  /* ------------------------------------------------------------------ */

  const PRICE_G = /(\$\s*)(\d[\d,]*)(?:\.(\d+))?/g;
  const PRICE_ONE = /(\$\s*)(\d[\d,]*)(?:\.(\d+))?/;
  // One price (optionally with a short unit like "/lb"), possibly split across elements.
  const SINGLE_PRICE = /^\$\s*\d[\d,]*(?:\.\d+)?(?:\s*\/?\s*[^\d\s$]{1,6})?$/;
  const SINGLE_PRICE_WITH_CENTS = /^\$\s*\d[\d,]*\.\d+(?:\s*\/?\s*[^\d\s$]{1,6})?$/;

  const STEP_CENTS = 25; // prices of $1 and up round UP to the next multiple of this

  const TAG_MIN_JUMP = 2;  // cents; a round-up of at least this much gets the tag
  const ORIG = 'data-wd-orig';
  const UNIT_TAIL = /\s*\/\s*\S+\s*$/; // "/件", "/ea"

  // Rounds one price up. Returns null when it stays as it is, otherwise
  // { text: "6" | "5.50" | "5.25", jump: cents added }. Never rounds down.
  function roundPrice(intStr, fracStr) {
    const intVal = parseInt(intStr.replace(/,/g, ''), 10);
    if (Number.isNaN(intVal)) return null;
    const frac = fracStr || '';
    const original = intStr + (fracStr !== undefined ? '.' + fracStr : '');
    // Whole cents, rounding any third decimal up.
    const exact = parseInt((frac + '00').slice(0, 2), 10) + (/[1-9]/.test(frac.slice(2)) ? 1 : 0);
    let cents = exact;
    let whole = intVal;
    if (intVal >= 1) cents = Math.ceil(cents / STEP_CENTS) * STEP_CENTS;
    else if (frac.length <= 2) return null; // ordinary cents price under $1: keep it
    if (cents >= 100) {
      whole += 1;
      cents = 0;
    }
    const wholeStr = intStr.includes(',') ? whole.toLocaleString('en-US') : String(whole);
    const out = cents === 0 && whole >= 1 && fracStr === undefined ? wholeStr : wholeStr + '.' + String(cents).padStart(2, '0');
    if (out === original) return null;
    return { text: out, jump: whole * 100 + cents - (intVal * 100 + exact) };
  }

  // What we wrote into each text node, and which element carries its tag, so
  // a price the page rewrites later is noticed and its old tag dropped.
  const roundedTo = new WeakMap();
  const tagOwner = new WeakMap();

  function write(t, next, owner) {
    if (owner) tagOwner.set(t, owner);
    if (t.data === next) return;
    roundedTo.set(t, next);
    t.data = next;
  }

  // Put the original price(s) on the element whose ::after draws the tag.
  function tag(el, originals) {
    if (!el) return;
    if (originals.length) el.setAttribute(ORIG, originals.join(' · '));
    else el.removeAttribute(ORIG);
  }

  function textNodesOf(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const out = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) out.push(n);
    return out;
  }

  // Highest ancestor (max 3 levels, short text) whose whole text is one price.
  function priceContainer(t, re) {
    let best = null;
    let c = t.parentElement;
    for (let i = 0; i < 4 && c; i++, c = c.parentElement) {
      const txt = c.textContent.trim();
      if (txt.length > 24) break;
      if (re.test(txt)) best = c;
      else if (best) break;
    }
    return best;
  }

  // Price split over elements, e.g. <span>$</span><span>3</span><span>.49</span>
  function rewriteSplit(container) {
    const nodes = textNodesOf(container);
    const full = nodes.map((n) => n.data).join('');
    const m = PRICE_ONE.exec(full);
    if (!m) return;
    const r = roundPrice(m[2], m[3]);
    if (r === null) return;
    const start = m.index + m[1].length;
    const end = m.index + m[0].length;
    let pos = 0;
    let placed = false;
    for (const n of nodes) {
      const s = n.data;
      const a = pos;
      pos += s.length;
      const from = Math.max(a, start);
      const to = Math.min(pos, end);
      if (from >= to) continue;
      const mid = placed ? '' : ((placed = true), r.text);
      write(n, s.slice(0, from - a) + mid + s.slice(to - a), container);
    }
    tag(container, r.jump >= TAG_MIN_JUMP ? [m[0].replace(/\s+/g, '')] : []);
  }

  function roundNode(t) {
    const s = t.data;
    const el = t.parentElement;
    const originals = [];
    let next = s.replace(PRICE_G, (m, sym, i, f) => {
      const r = roundPrice(i, f);
      if (r === null) return m;
      if (r.jump >= TAG_MIN_JUMP) originals.push(m.replace(/\s+/g, ''));
      return sym + r.text;
    });
    // The single-item price of a 2+ buy discount is shown without its "/件".
    if (el.matches(FOR_ONE_SEL)) next = next.replace(UNIT_TAIL, '');
    if (next !== s) {
      write(t, next, el);
      tag(el, originals);
    }
    // Node ends with "$" or "$3" and the cents may live in the next element.
    if (!/\.\d/.test(s) && (s.trim() === '$' || /\$\s*\d[\d,]*\.?\s*$/.test(s))) {
      const c = priceContainer(t, SINGLE_PRICE_WITH_CENTS);
      if (c) rewriteSplit(c);
    }
  }

  // Item pages: "$" + "15" + "98" in separate elements, no decimal point.
  function roundSplitCents() {
    for (const el of document.querySelectorAll(SPLIT_PRICE_SEL)) {
      const nodes = textNodesOf(el).filter((n) => n.data.trim());
      for (let i = 0; i + 2 < nodes.length; i++) {
        const whole = nodes[i + 1];
        const cents = nodes[i + 2];
        if (nodes[i].data.trim() !== '$') continue;
        if (!/^\d[\d,]*$/.test(whole.data.trim()) || !/^\d{2}$/.test(cents.data.trim())) continue;
        const r = roundPrice(whole.data.trim(), cents.data.trim());
        if (r === null) continue;
        const original = '$' + whole.data.trim() + '.' + cents.data.trim();
        const owner = cents.parentElement; // the tag goes right after the cents
        const [w, c = ''] = r.text.split('.');
        write(whole, w, owner);
        write(cents, c, owner);
        tag(owner, r.jump >= TAG_MIN_JUMP ? [original] : []);
      }
    }
  }

  // "xx榜 TOPx" rows in an item page's details table (the tags themselves
  // are hidden by content.css).
  const RANK_RE = /榜\s*TOP\s*\d+/i;
  function hideRankingRows() {
    for (const row of document.querySelectorAll('[data-testid="wid-pdp-product-detail-content-details-info-item"]')) {
      const titles = [...row.querySelectorAll('[data-testid="wid-rich-text-item-title"]')];
      if (titles.length && titles.every((t) => RANK_RE.test(t.textContent))) row.setAttribute('data-wd-hide', '');
    }
  }

  // The "待晒单" (to review) tab in the order status bar.
  const REVIEW_TAB_RE = /^\s*(?:待晒单|待晒單|to review)\s*$/i;
  function hideReviewTab() {
    for (const t of document.querySelectorAll('[data-testid="wid-filter-tab-link-text"]')) {
      if (!REVIEW_TAB_RE.test(t.textContent)) continue;
      const item = t.closest('[data-testid="wid-filter-tab-item"]') || t.closest('a') || t;
      if (!item.hasAttribute('data-wd-hide')) item.setAttribute('data-wd-hide', '');
    }
  }

  // content.css lays search result cards out differently while this is set
  // (early.js sets it first, before the page is drawn).
  function markSearchPage() {
    const on = /\/search(?:\/|$)/.test(location.pathname);
    if (document.documentElement.hasAttribute('data-wd-search') !== on) {
      document.documentElement.toggleAttribute('data-wd-search', on);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Promotions (gray)                                                   */
  /* ------------------------------------------------------------------ */

  const PROMO_RE = new RegExp(
    [
      '特价', '限时', '秒杀', '折扣', '立减', '满减', '优惠', '促销', '新人',
      '买[一二两]送[一二]', '领券', '返现', '免运费', '疯狂\\s*8', '闪购', '\\d+\\s*折', '省\\s*\\$?\\s*\\d',
      '\\bsale\\b', '\\bdeals?\\b', '\\boff\\b', '\\bsave\\b', 'coupon', 'promo', 'discount',
      'clearance', '\\bbogo\\b', 'crazy\\s*8', 'lightning', 'free (?:delivery|shipping)',
      '[-−]\\s*\\d+\\s*%'
    ].join('|'),
    'i'
  );

  const checked = new WeakSet();
  const gray = (el) => el.setAttribute('data-wd-gray', '');

  function parseRgb(str) {
    const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(str || '');
    return m ? [+m[1], +m[2], +m[3]] : null;
  }

  // Saturated red/orange: the colour sale prices and promo tags use.
  function isPromoColor(rgb) {
    if (!rgb) return false;
    const [r, g, b] = rgb;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d < 80) return false;
    const l = (max + min) / 510;
    const s = d / (255 * (1 - Math.abs(2 * l - 1)));
    if (s < 0.5 || l < 0.2 || l > 0.75) return false;
    let h;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    return h <= 45 || h >= 335;
  }

  function struck(el) {
    for (let i = 0, e = el; i < 3 && e; i++, e = e.parentElement) {
      const d = getComputedStyle(e).textDecorationLine;
      if (d && d.includes('line-through')) return true;
    }
    return false;
  }

  // Struck-through "was" prices and red sale prices.
  function grayPrice(t, el) {
    const c = priceContainer(t, SINGLE_PRICE) || el;
    if (checked.has(c)) return;
    checked.add(c);
    if (c.closest('[data-wd-gray]') || c.closest(NAV_SEL)) return;
    const red = isPromoColor(parseRgb(getComputedStyle(c).color)) || isPromoColor(parseRgb(getComputedStyle(el).color));
    if (red || struck(c) || struck(el)) gray(c);
  }

  // Short promo text ("特价", "-20%", "Save $2"): gray the badge/bar around it.
  function grayBadge(t, el) {
    if (el.childElementCount) return;
    if (el.closest('[data-wd-gray]') || el.closest('button, [role="button"], ' + NAV_SEL)) return;
    const len = t.data.trim().length;
    let target = el;
    for (let i = 0; i < 3 && target.parentElement; i++) {
      const p = target.parentElement;
      if (p.matches('a, li, article, section, main') || p.textContent.trim().length > len + 12) break;
      if (p.querySelector('img, picture, video, canvas')) break; // a label on a photo: leave the photo alone
      target = p;
    }
    gray(target);
  }

  /* ------------------------------------------------------------------ */
  /* Feed removal (home page only)                                       */
  /* ------------------------------------------------------------------ */

  const isDashboard = () => /^\/(?:zh|zht|en|es|ja|ko|vi|pt)?\/?$/i.test(location.pathname);

  const MORE_TEXT = new Set(['更多', '查看更多', '查看全部', '全部', 'more', 'see all', 'view all', 'see more']);
  const isMore = (a) => MORE_TEXT.has(a.textContent.trim().replace(/\s*[>›»→]+$/, '').toLowerCase());

  // Banner/ad links that happen to point at a product are promotions, not feed.
  const isBanner = (a) =>
    /click\.weee\.com\/api\/ssp|utm_source=In_App_(?:Events|Ads)|utm_medium=[^&]*Banner/i.test(a.href);

  const KEEP_SEL = FOOTER_SEL + ', [data-testid="mod-main-banner"], [data-testid="mod-notice-banner"]';
  const inContent = (el) => !el.closest(OVERLAY_SEL) && !el.closest(KEEP_SEL);
  const markFeed = (el) => {
    if (!el.matches(KEEP_SEL) && !el.querySelector(KEEP_SEL)) el.setAttribute('data-wd-feed', '');
  };

  function updateFeed() {
    if (!isDashboard()) {
      document.querySelectorAll('[data-wd-feed]').forEach((e) => e.removeAttribute('data-wd-feed'));
      return;
    }
    document.querySelectorAll(KEEP_SEL).forEach((e) => e.removeAttribute('data-wd-feed'));

    // Everything that belongs to the feed: product cards, "更多" links, social posts.
    const set = new Set();
    for (const a of document.querySelectorAll('a[href*="/product/"]')) {
      if (!isBanner(a) && inContent(a)) set.add(a);
    }
    for (const a of document.querySelectorAll('a[href*="/social"]')) {
      if (inContent(a)) set.add(a);
    }
    for (const a of document.querySelectorAll('a')) {
      if (isMore(a) && inContent(a)) set.add(a);
    }
    const items = [...set];
    if (items.length === 0) return;

    // The container that holds the feed modules; each of its children that
    // contains feed items is one module.
    let lca = items[0];
    for (const el of items) {
      while (!lca.contains(el)) lca = lca.parentElement;
    }
    if (set.has(lca)) lca = lca.parentElement;

    const tooHigh = !lca || lca.matches('html, body, #__next, #root') || lca.querySelector('header, footer');
    if (!tooHigh) {
      for (const el of items) {
        let c = el;
        while (c.parentElement !== lca) c = c.parentElement;
        markFeed(c);
      }
      return;
    }

    // Fallback: hide each item's own card/row (module titles may remain).
    for (const el of items) {
      let c = el;
      while (c.parentElement && items.filter((x) => c.parentElement.contains(x)).length === 1) {
        c = c.parentElement;
      }
      markFeed(c);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Driver                                                              */
  /* ------------------------------------------------------------------ */

  function handleText(t) {
    const el = t.parentElement;
    if (!el || SKIP_TAGS.has(el.tagName)) return;
    const raw = t.data;
    if (roundedTo.has(t) && roundedTo.get(t) !== raw) {
      // The page rewrote this node since we rounded it: drop the old tag.
      roundedTo.delete(t);
      (tagOwner.get(t) || el).removeAttribute(ORIG);
    }
    if (!raw.trim()) return;
    if (CONFIG.roundPrices && raw.indexOf('$') !== -1) roundNode(t);
    if (CONFIG.grayPromos) {
      const s = t.data.trim();
      if (s.indexOf('$') !== -1) grayPrice(t, el);
      if (s.length <= 30 && PROMO_RE.test(s)) grayBadge(t, el);
    }
  }

  function scan(root) {
    if (!root || !root.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) return handleText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || SKIP_TAGS.has(root.tagName)) return;
    for (const t of textNodesOf(root)) handleText(t);
  }

  const pending = new Set();
  let timer = 0;

  function flush() {
    timer = 0;
    const roots = [...pending];
    pending.clear();
    for (const r of roots) scan(r);
    sweep();
  }

  // Page-level passes that don't depend on one text node.
  function sweep() {
    if (CONFIG.roundPrices) roundSplitCents();
    if (CONFIG.removeFeed) updateFeed();
    if (sdOn('weeeCards')) hideRankingRows();
    if (sdOn('weeeAccount')) hideReviewTab();
    markSearchPage();
  }

  function queue(node) {
    pending.add(node);
    if (!timer) timer = setTimeout(flush, 120);
  }

  function start() {
    scan(document.body);
    sweep();
    // Our own text edits re-trigger this once; the second pass changes nothing.
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') queue(m.target);
        else for (const n of m.addedNodes) queue(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  // Give Next.js time to hydrate first, so our edits don't collide with it.
  if (document.readyState === 'complete') setTimeout(start, 500);
  else window.addEventListener('load', () => setTimeout(start, 500), { once: true });
});
