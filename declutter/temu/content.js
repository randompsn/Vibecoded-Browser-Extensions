/* Declutter - temu/content.js
 *
 * Temu is a client-rendered app with hashed class names, so nothing here
 * depends on class names. It works from things that stay put: product link
 * format (...-g-<id>.html), "See more" controls, price text and computed
 * styles, plus the few stable hooks Temu does have (data-type, role, ids).
 * It only edits text-node contents and sets data-* attributes (never adds or
 * removes elements), so it can't conflict with React. content.css does the
 * hiding and graying, including everything that needs no script at all
 * (header bars, search suggestions, home-page sections, side-toolbar buttons).
 * The one exception: promotional pop-ups are also closed through their own
 * close button, so the page releases its scroll lock.
 */
self.SD_READY.then(() => {
  'use strict';

  // Switches in the toolbar popup (settings.js)
  const CONFIG = {
    roundPrices: sdOn('temuPrices'),     // >= $1 rounds up to whole dollars; < $1 keeps its cents
    grayPromos: sdOn('temuPromoGray'),   // gray promo badges, sale prices and promo pop-ups (campaign links: CSS)
    grayColors: sdOn('temuPromoGray'),   // only when grayAll is off: gray anything painted in a promo colour
    grayAll: sdOn('temuGray'),           // grayscale the whole page except product photos (and videos)
    removeFeed: sdOn('temuHome'),        // hide the product feed on the home (dashboard) page only
    trimHome: sdOn('temuHome'),          // home page: no "Shop now, pay later" section
    cleanCards: sdOn('temuCards'),       // item cards: hide ad items, original prices and discount/urgency labels
    trimFooter: sdOn('temuFooter'),      // footer: keep only the "Customer service" and "Help" columns
    blockPopups: sdOn('temuPopups'),     // hide and close promotional pop-ups (spin wheels, coupon bundles, app offers)
    accountMenu: sdOn('temuHeader'),     // Orders & Account menu: only Your orders, Your profile, Browsing history, Addresses
    smallCards: sdOn('temuSmallCards'),  // item cards in search and category lists: smaller (width in base.css)
    trimSearch: sdOn('temuSearch'),      // search: only the Filters button in the filter bar, no "Related searches"
    trimItemPage: sdOn('temuItemPage'),  // item pages: only tags, delivery date, pictures, title, price, options, add to cart, details
    trimCart: sdOn('temuCart')           // cart and checkout: only the items, the totals and the checkout button
  };

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION']);
  const NAV_SEL = 'nav, footer, [role="navigation"], [role="menu"], [role="menubar"]';
  const OVERLAY_SEL = 'header, footer, nav, aside, [role="dialog"], [aria-modal="true"]';

  /* ------------------------------------------------------------------ */
  /* Price rounding                                                      */
  /* ------------------------------------------------------------------ */

  const PRICE_G = /(\$\s*)(\d[\d,]*)(?:\.(\d+))?/g;
  const PRICE_ONE = /(\$\s*)(\d[\d,]*)(?:\.(\d+))?/;
  // One price (optionally with a short unit like "/pc"), possibly split across elements.
  const SINGLE_PRICE = /^\$\s*\d[\d,]*(?:\.\d+)?(?:\s*\/?\s*[^\d\s$]{1,6})?$/;
  const SINGLE_PRICE_WITH_CENTS = /^\$\s*\d[\d,]*\.\d+(?:\s*\/?\s*[^\d\s$]{1,6})?$/;

  // Returns the rounded number text, or null when nothing should change.
  function roundUp(intStr, fracStr) {
    const intVal = parseInt(intStr.replace(/,/g, ''), 10);
    if (Number.isNaN(intVal)) return null;
    const frac = fracStr || '';
    const original = intStr + (fracStr !== undefined ? '.' + fracStr : '');
    let out;
    if (intVal >= 1) {
      const v = intVal + (/[1-9]/.test(frac) ? 1 : 0);
      out = intStr.includes(',') ? v.toLocaleString('en-US') : String(v);
    } else {
      if (frac.length <= 2) return null; // ordinary cents price under $1: keep it
      const cents = parseInt(frac.slice(0, 2), 10) + (/[1-9]/.test(frac.slice(2)) ? 1 : 0);
      out = cents >= 100 ? '1' : '0.' + String(cents).padStart(2, '0');
    }
    return out === original ? null : out;
  }

  function roundText(str) {
    return str.replace(PRICE_G, (m, sym, i, f) => {
      const r = roundUp(i, f);
      return r === null ? m : sym + r;
    });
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

  // Price split over elements, e.g. <span>$</span><span>3</span><span>.99</span>
  function rewriteSplit(container) {
    const nodes = textNodesOf(container);
    const full = nodes.map((n) => n.data).join('');
    const m = PRICE_ONE.exec(full);
    if (!m) return;
    const r = roundUp(m[2], m[3]);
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
      const mid = placed ? '' : ((placed = true), r);
      const next = s.slice(0, from - a) + mid + s.slice(to - a);
      if (next !== s) n.data = next;
    }
  }

  function roundNode(t) {
    const s = t.data;
    const next = roundText(s);
    if (next !== s) t.data = next;
    // Node ends with "$" or "$3" and the cents may live in the next element.
    if (!/\.\d/.test(s) && (s.trim() === '$' || /\$\s*\d[\d,]*\.?\s*$/.test(s))) {
      const c = priceContainer(t, SINGLE_PRICE_WITH_CENTS);
      if (c) rewriteSplit(c);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Promotions (gray)                                                   */
  /* ------------------------------------------------------------------ */

  // English promo wording. (Sale-coloured and struck-through prices are
  // detected from styles, so those work in any language.)
  const PROMO_RE = new RegExp(
    [
      '\\bsale\\b', '\\bdeals?\\b', '\\boff\\b', '\\bsave\\b', 'coupon', 'promo', 'discount',
      'clearance', '\\bbogo\\b', 'lightning', 'flash', 'limited[- ]time', 'free (?:delivery|shipping|gift)',
      'bundle', 'rewards?\\b', 'credit', 'almost sold out', 'only \\d+ left', 'ends in',
      '\\bextra\\b', '[-−]\\s*\\d+\\s*%', '\\d+\\s*%\\s*off'
    ].join('|'),
    'i'
  );

  const checked = new WeakSet();
  const gray = (el) => el.setAttribute('data-td-gray', '');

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

  // Struck-through list prices (hidden) and orange/red sale prices (grayed).
  function grayPrice(t, el) {
    const c = priceContainer(t, SINGLE_PRICE) || el;
    if (checked.has(c)) return;
    checked.add(c);
    const isStruck = struck(c) || struck(el);
    if (isStruck && CONFIG.cleanCards) return hide(c); // an original ("was") price
    if (c.closest('[data-td-gray]') || c.closest(NAV_SEL)) return;
    if (isStruck || isPromoColor(parseRgb(getComputedStyle(c).color)) || isPromoColor(parseRgb(getComputedStyle(el).color))) gray(c);
  }

  // Short promo text ("-70%", "Free shipping", "Lightning deal"): gray the
  // badge/bar around it. A pop-up containing promo text is grayed whole.
  function grayBadge(t, el) {
    const dialog = el.closest('[role="dialog"], [aria-modal="true"]');
    if (dialog) gray(dialog);
    if (el.childElementCount) return;
    if (el.closest('[data-td-gray]') || el.closest(NAV_SEL)) return;
    const len = t.data.trim().length;
    let target = el;
    for (let i = 0; i < 3 && target.parentElement; i++) {
      const p = target.parentElement;
      if (p.matches('a, li, article, section, main') || p.textContent.trim().length > len + 12) break;
      target = p;
    }
    gray(target);
  }

  /* ------------------------------------------------------------------ */
  /* Item cards: ads, original prices, discount/urgency labels           */
  /* ------------------------------------------------------------------ */

  const hide = (el) => el.setAttribute('data-td-hide', '');

  const PRODUCT_HREF = /-g-\d{6,}\.html|goods\.html\?[^#]*goods_id=/i;
  const isProductLink = (a) => PRODUCT_HREF.test(a.getAttribute('href') || '');
  const goodsId = (a) => {
    const m = /-g-(\d{6,})\.html|goods_id=(\d+)/i.exec(a.getAttribute('href') || '');
    return m ? m[1] || m[2] : null;
  };
  const goodsIdCount = (el) => {
    const ids = new Set();
    for (const a of el.querySelectorAll('a[href]')) {
      const id = goodsId(a);
      if (id) ids.add(id);
    }
    return ids.size;
  };

  // The "Ad" tag on an advertised item's picture.
  const AD_RE = /^(?:ad|ads|sponsored|anuncio|anzeige|annonce|广告|広告)$/i;
  const ORIGINAL_RE = /^original price\b/i;
  // Discount / urgency / sale-event wording shown on item cards (English).
  const CARD_PROMO_RE = new RegExp(
    [
      '\\d+\\s*%\\s*off', '[-−]\\s*\\d+\\s*%', 'limited[- ]time', 'limited stock', 'last day',
      'last \\d+ (?:days?|hours?)', 'ends? (?:in|today|tonight|soon)', 'only \\d+ left', 'almost sold out',
      'selling fast', 'saved? \\$?\\s*\\d', 'extra \\$?\\s*\\d', 'lightning deal', 'flash (?:sale|deal)',
      'clearance', 'black friday', 'cyber monday', 'price drop', 'lowest price', '\\bdeals?\\b',
      '\\bsale\\b', 'coupon', '\\boffers?\\b'
    ].join('|'),
    'i'
  );

  // The item card an element sits in.
  function cardOf(el) {
    // Temu's cards are role="group" blocks with exactly one price inside.
    for (let g = el.closest('[role="group"]'); g; g = g.parentElement ? g.parentElement.closest('[role="group"]') : null) {
      const prices = g.querySelectorAll('[data-type="price"]').length;
      if (prices === 1 || (prices === 0 && goodsIdCount(g) === 1)) return g;
      if (prices > 1) return null;
    }
    // Other layouts: a product link around the element, or the smallest block
    // nearby that links to exactly one product and to nothing else.
    const wrap = el.closest('a[href]');
    if (wrap && isProductLink(wrap)) return wrap;
    let c = el.parentElement;
    for (let i = 0; i < 6 && c && c !== document.body; i++, c = c.parentElement) {
      const n = goodsIdCount(c);
      if (n > 1) return null;
      if (n === 1) return [...c.querySelectorAll('a[href]')].every(isProductLink) ? c : null;
    }
    return null;
  }

  // An advertised tile that isn't a regular card (e.g. in the home banner):
  // the smallest block around the "Ad" tag that also shows a price.
  function priceTile(el) {
    let c = el.parentElement;
    for (let i = 0; i < 8 && c && c !== document.body; i++, c = c.parentElement) {
      const txt = c.textContent.trim();
      if (txt.length > 60) return null;
      if (/\$\s*\d/.test(txt)) return c;
    }
    return null;
  }

  // Hide the whole grid cell of an advertised item.
  function hideAdCard(el) {
    let card = cardOf(el) || priceTile(el);
    if (!card) return;
    // Take the wrappers that hold nothing but this card, so no empty slot is left.
    while (card.parentElement && !card.parentElement.matches('body, main, [role="main"]') && isAlone(card)) {
      card = card.parentElement;
    }
    hide(card);
  }

  // True when every sibling of el is an empty placeholder.
  function isAlone(el) {
    for (const s of el.parentElement.children) {
      if (s !== el && (s.textContent.trim() || s.querySelector('img, picture, video, canvas, svg, input'))) return false;
    }
    return true;
  }

  // Hide one label inside an item card. Returns true when it was handled.
  function hideCardLabel(s, el) {
    const card = cardOf(el);
    if (!card) return false;
    if (ORIGINAL_RE.test(s)) {
      hide(el.closest('[data-type*="arketPrice"]') || el.parentElement);
      return true;
    }
    const h2 = el.closest('h2');
    if (h2) {
      const title = h2.getAttribute('aria-label');
      if (title ? title.includes(s) : s.length > 25) return false; // the product name itself
    }
    const timer = el.closest('[role="timer"]');
    if (timer && card.contains(timer)) {
      hide(timer);
      return true;
    }
    const ss = s.replace(/\s+/g, '');
    let target = el;
    for (let i = 0; i < 3; i++) {
      const p = target.parentElement;
      if (!p || p === card || p.matches('a, li, h2') || p.querySelector('[data-type="price"], h2')) break;
      const pt = p.textContent.replace(/\s+/g, '');
      if (pt.length > ss.length + 12 && pt !== ss + ss) break; // ss + ss: screen-reader duplicate
      target = p;
    }
    hide(target);
    return true;
  }

  // Sale-event badges in a card's title row ("Black Friday", "Lightning deal")
  // are pictures, not text: hide anything in the title drawn as a background image.
  const badgeChecked = new WeakSet();
  function hideImageBadges() {
    for (const e of document.querySelectorAll('[role="group"] h2 div, [role="group"] h2 i')) {
      if (badgeChecked.has(e)) continue;
      badgeChecked.add(e);
      if (getComputedStyle(e).backgroundImage !== 'none' && !e.querySelector('img')) hide(e);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Footer: keep only "Customer service" and "Help"                     */
  /* ------------------------------------------------------------------ */

  // Each column is found by a link it always contains, or by its heading.
  const FOOTER_KEEP = [
    { href: '/return-and-refund-policy', heading: /^customer service$/i },
    { href: '/support-center', heading: /^help$/i }
  ];

  function footerColumn(footer, spec) {
    const a = footer.querySelector('a[href*="' + spec.href + '"]');
    if (a) {
      for (let e = a; e.parentElement && e.parentElement !== footer; e = e.parentElement) {
        const prev = e.previousElementSibling; // the heading above the link list
        if (prev && !prev.querySelector('a') && prev.textContent.trim() && e.querySelectorAll('a').length > 1) {
          const col = e.parentElement;
          const lists = [...col.children].filter((ch) => ch.querySelectorAll('a').length > 1);
          return lists.length === 1 ? [col] : [prev, e];
        }
      }
    }
    const h = [...footer.querySelectorAll('div, span, p, h2, h3, h4')].find(
      (x) => !x.childElementCount && spec.heading.test(x.textContent.trim())
    );
    return h && h.parentElement !== footer ? [h.parentElement] : [];
  }

  function pruneFooter(el, keep) {
    for (const c of el.children) {
      if (keep.includes(c)) continue;
      if (keep.some((k) => c.contains(k))) pruneFooter(c, keep);
      else hide(c);
    }
  }

  function trimFooter() {
    for (const f of document.querySelectorAll('footer')) {
      const keep = FOOTER_KEEP.flatMap((spec) => footerColumn(f, spec));
      if (keep.length === 0) continue; // unfamiliar layout: leave the footer alone
      pruneFooter(f, keep);
      for (const k of keep) k.parentElement.setAttribute('data-td-keeprow', '');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Promo colours (gray)                                                */
  /* ------------------------------------------------------------------ */

  // Text-based detection misses whatever carries no promo wording of its own:
  // the coloured bar behind a badge, sale tags, icons, call-to-action buttons,
  // the seasonal header theme. This pass goes by paint instead: any element
  // whose own background, border, text or icon colour is a "hot" promo colour
  // is grayed. Photos (<img>, background pictures) are never looked at.

  const RGB_G = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/g;

  // Saturated red / orange / yellow / pink. Brand greens and blues are left alone.
  function isHot(r, g, b) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d < 70) return false;
    const l = (max + min) / 510;
    const s = d / (255 * (1 - Math.abs(2 * l - 1)) || 1);
    if (s < 0.45 || l < 0.15 || l > 0.85) return false;
    let h;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    return h <= 65 || h >= 295;
  }

  // True when any (sufficiently opaque) colour in a computed value is hot.
  function hasHot(value) {
    if (!value || value.indexOf('rgb') === -1) return false;
    RGB_G.lastIndex = 0;
    for (let m = RGB_G.exec(value); m; m = RGB_G.exec(value)) {
      const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      if (a >= 0.3 && isHot(+m[1], +m[2], +m[3])) return true;
    }
    return false;
  }

  const hasOwnText = (el) => {
    for (let n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === Node.TEXT_NODE && n.data.trim()) return true;
    }
    return false;
  };

  const PHOTO_TAGS = new Set(['IMG', 'PICTURE', 'VIDEO', 'CANVAS', 'IFRAME', 'SOURCE', 'BR', 'HR']);
  const swept = new WeakSet();

  function paintedHot(el, cs) {
    if (el instanceof SVGElement) {
      return hasHot(cs.fill) || hasHot(cs.stroke) || (el.tagName === 'svg' && hasHot(cs.color));
    }
    if (hasHot(cs.backgroundColor)) return true;
    if (cs.backgroundImage.indexOf('gradient') !== -1 && hasHot(cs.backgroundImage)) return true;
    if (parseFloat(cs.borderTopWidth) > 0 && hasHot(cs.borderTopColor)) return true;
    if (parseFloat(cs.borderLeftWidth) > 0 && hasHot(cs.borderLeftColor)) return true;
    return hasOwnText(el) && (hasHot(cs.color) || hasHot(cs.webkitTextFillColor));
  }

  // Graying a block grays everything in it, so never do it to a block that
  // holds product photos (or to the page shell).
  function colorTarget(el) {
    const t = el instanceof SVGElement ? el.ownerSVGElement || el : el;
    if (t.matches('html, body, #main, #main_scale, [role="main"]')) return null;
    for (const a of t.querySelectorAll('a[href]')) {
      if (isProductLink(a) && a.querySelector('img, picture, video')) return null;
    }
    return t;
  }

  function sweepColors(root) {
    if (!root || root.nodeType !== Node.ELEMENT_NODE || !root.isConnected) return;
    if (root.closest('[data-td-gray], [data-td-popup], [data-td-feed], [data-td-hide]')) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
      acceptNode(el) {
        // Already gray, or hidden by us: nothing below needs a look.
        if (el.hasAttribute('data-td-gray') || el.hasAttribute('data-td-popup') ||
          el.hasAttribute('data-td-feed') || el.hasAttribute('data-td-hide')) {
          return NodeFilter.FILTER_REJECT;
        }
        return SKIP_TAGS.has(el.tagName) || PHOTO_TAGS.has(el.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    // Collect first, tag after: tagging mid-walk would not stop the walker
    // from descending into a subtree that has just become gray.
    const hits = [];
    for (let el = w.currentNode; el; el = w.nextNode()) {
      if (swept.has(el)) continue;
      swept.add(el);
      if (paintedHot(el, getComputedStyle(el))) hits.push(el);
    }
    for (const el of hits) {
      if (el.closest('[data-td-gray]')) continue;
      const t = colorTarget(el);
      if (t) gray(t);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Whole page gray, product photos in colour                           */
  /* ------------------------------------------------------------------ */

  // Every block that holds no product photo gets [data-td-gray] (a CSS
  // grayscale filter). Blocks that do hold one can't take the filter (it
  // would gray the photo too), so their own text, background and border
  // colours are set to gray instead, and their children are handled the
  // same way. Badges like "Local Warehouse", green delivery lines, coloured
  // icons and banners all end up gray; product pictures and videos don't.

  const PHOTO_SEL = 'img[src*="kwcdn.com/product/"], img[src*="goods-image"], img[src*="/goods/"], video';
  const holdsPhoto = (el) => el.matches(PHOTO_SEL) || !!el.querySelector(PHOTO_SEL);

  function grayOf(rgbStr) {
    const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?/.exec(rgbStr || '');
    if (!m) return null;
    const r = +m[1];
    const g = +m[2];
    const b = +m[3];
    if (Math.max(r, g, b) - Math.min(r, g, b) < 12) return null; // already gray
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    return m[4] === undefined ? `rgb(${y}, ${y}, ${y})` : `rgba(${y}, ${y}, ${y}, ${m[4]})`;
  }

  // A block that holds a photo: gray its own colours one by one.
  const neutralDone = new WeakSet();
  function neutralize(el) {
    if (neutralDone.has(el) || el instanceof SVGElement) return;
    neutralDone.add(el);
    const cs = getComputedStyle(el);
    for (const [prop, css] of [['color', 'color'], ['backgroundColor', 'background-color'],
      ['borderTopColor', 'border-top-color'], ['borderRightColor', 'border-right-color'],
      ['borderBottomColor', 'border-bottom-color'], ['borderLeftColor', 'border-left-color']]) {
      const g = grayOf(cs[prop]);
      if (g) el.style.setProperty(css, g, 'important');
    }
    if (cs.backgroundImage.indexOf('gradient') !== -1 && /rgb/.test(cs.backgroundImage)) {
      el.style.setProperty('background-image', 'none', 'important');
    }
  }

  function grayWalk(el) {
    if (el.hasAttribute('data-td-gray') || el.hasAttribute('data-td-hide') || SKIP_TAGS.has(el.tagName)) return;
    if (el.matches(PHOTO_SEL)) return; // the photo itself stays in colour
    if (!el.querySelector(PHOTO_SEL)) {
      if (!el.matches('html, body')) gray(el);
      return;
    }
    neutralize(el);
    for (const c of el.children) grayWalk(c);
  }

  // A photo turned up inside a block that was grayed while it had none
  // (pictures load lazily): take the gray off that block and redo it.
  function regray(g) {
    let top = g;
    for (let p = g.parentElement; p; p = p.parentElement) if (p.hasAttribute('data-td-gray')) top = p;
    top.removeAttribute('data-td-gray');
    for (const d of top.querySelectorAll('[data-td-gray]')) d.removeAttribute('data-td-gray');
    grayWalk(top);
  }

  function grayTree(root) {
    if (!root || root.nodeType !== Node.ELEMENT_NODE || !root.isConnected) return;
    const g = root.closest('[data-td-gray]');
    if (g) {
      if (holdsPhoto(root)) regray(g);
      return;
    }
    // Climb past ancestors that hold photos, so their own colours are grayed too.
    for (let p = root.parentElement; p && !p.matches('html, body'); p = p.parentElement) neutralize(p);
    grayWalk(root);
  }

  /* ------------------------------------------------------------------ */
  /* Keep only some parts of a block                                     */
  /* ------------------------------------------------------------------ */

  // Hide every part of root that doesn't hold one of the kept elements.
  function keepOnly(root, keep) {
    for (const c of root.children) {
      if (keep.includes(c) || c.matches('script, style')) continue;
      if (keep.some((k) => c.contains(k))) keepOnly(c, keep);
      else hide(c);
    }
  }

  // The highest element whose whole text is this leaf's text (never one that
  // also holds a picture, e.g. an "Almost sold out" label on a photo).
  function wholeText(leaf, stop) {
    let e = leaf;
    const t = leaf.textContent.trim();
    while (e.parentElement && e.parentElement !== stop && e.parentElement.textContent.trim() === t &&
      !e.parentElement.querySelector('img, picture, video, canvas')) e = e.parentElement;
    return e;
  }

  // Elements whose own text (a label next to an icon counts) matches re.
  const leavesMatching = (root, re, max = 80) =>
    [...root.querySelectorAll('*')].filter((x) => {
      if (SKIP_TAGS.has(x.tagName) || !hasOwnText(x)) return false;
      const t = x.textContent.trim();
      return t.length <= max && re.test(t);
    });

  /* ------------------------------------------------------------------ */
  /* Orders & Account menu                                               */
  /* ------------------------------------------------------------------ */

  const ACCOUNT_KEEP = /^(your orders|your profile|browsing history|addresses)$/i;
  const ACCOUNT_ALL = /^(your orders|your reviews|your profile|coupons & offers|credit balance|followed stores|browsing history|addresses|account security|permissions|notifications|switch accounts|sign out|your messages|settings)$/i;

  function trimAccountMenu() {
    const header = document.getElementById('mainHeader');
    if (!header) return;
    for (const leaf of leavesMatching(header, ACCOUNT_ALL, 30)) {
      const item = leaf.closest('[role="button"], [role="menuitem"], li') || leaf.closest('a');
      if (!item || item.hasAttribute('data-td-seen')) continue;
      item.setAttribute('data-td-seen', '');
      if (!ACCOUNT_KEEP.test(leaf.textContent.trim())) hide(item);
    }
    // Lines between the groups of the menu
    const first = leavesMatching(header, /^your orders$/i, 20)[0];
    const panel = first && first.closest('[role="button"]') && first.closest('[role="button"]').parentElement.parentElement;
    if (panel) {
      for (const e of panel.querySelectorAll('div')) {
        if (!e.childElementCount && !e.textContent.trim() && e.offsetHeight > 0 && e.offsetHeight <= 2) hide(e);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Smaller item cards                                                  */
  /* ------------------------------------------------------------------ */

  function markCards() {
    for (const p of document.querySelectorAll('[role="main"] [data-type="price"]')) {
      const card = p.closest('[role="group"]');
      if (!card || card.hasAttribute('data-td-seen') || !card.querySelector('img')) continue;
      card.setAttribute('data-td-seen', '');
      if (card.querySelectorAll('[data-type="price"]').length !== 1) continue;
      let item = card;
      while (item.parentElement && item.parentElement.childElementCount === 1) item = item.parentElement;
      const list = item.parentElement;
      if (!list) continue;
      const cs = getComputedStyle(list);
      if ((cs.display === 'flex' && cs.flexWrap === 'wrap') || cs.display === 'grid') item.setAttribute('data-td-card', '');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Search results                                                      */
  /* ------------------------------------------------------------------ */

  function trimSearch() {
    // The filter bar is a slider whose first slide is the "Filters" button.
    for (const li of document.querySelectorAll('.splide__list > li:first-child:not([data-td-keep])')) {
      if (!/^filters/i.test(li.textContent.trim())) continue;
      li.setAttribute('data-td-keep', '');
      li.parentElement.setAttribute('data-td-filterbar', '');
    }
    // "Related searches" under the results
    for (const r of document.querySelectorAll('[role="region"]:not([data-td-seen])')) {
      const first = r.firstElementChild;
      if (!first || !r.textContent.trim()) continue;
      r.setAttribute('data-td-seen', '');
      if (/^(related searches|people also search(ed)? for)/i.test(first.textContent.trim())) hide(r);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Item pages                                                          */
  /* ------------------------------------------------------------------ */

  const DELIVERY_RE = /fastest delivery|estimated delivery|arrives? (in|by|on)|delivery (in|by|on|:)|deliver(ed)? (by|on|in)|get it by/i;
  const BUY_RE = /add to cart|add now|buy now/i;

  function trimItemPage() {
    const right = document.getElementById('rightContent');
    if (!right) return;
    for (const c of right.children) {
      if (c.hasAttribute('data-td-hide') || c.hasAttribute('data-td-keep') || c.matches('script, style')) continue;
      const text = c.textContent.trim();
      if (!text && !c.querySelector('img, input')) continue; // not drawn yet
      // Title (with its tags and the delivery date), price, options, quantity
      if (c.querySelector('h1, #goods_price, [role="radio"], [role="radiogroup"], input, [role="textbox"]')) {
        c.setAttribute('data-td-keep', '');
        continue;
      }
      // Add to cart
      if (BUY_RE.test(text) && c.querySelector('[role="button"], button')) {
        c.setAttribute('data-td-keep', '');
        continue;
      }
      // Anything else: only its delivery date and "Local Warehouse" tag
      const keep = leavesMatching(c, /local warehouse/i, 40).map((l) => wholeText(l, c));
      const d = leavesMatching(c, DELIVERY_RE, 80)[0];
      if (d) {
        const line = d.closest('[role="button"], [role="link"], h2, h3') || d.parentElement;
        keep.push(line && c.contains(line) && line !== c ? line : d);
        // "Fastest delivery in" and "5 BUSINESS DAYS" can be two pieces
        const row = keep[keep.length - 1].parentElement;
        if (row && row !== c && row.textContent.trim().length <= 80) keep[keep.length - 1] = row;
      }
      if (keep.length) {
        c.setAttribute('data-td-keep', '');
        keepOnly(c, keep);
      } else {
        hide(c);
      }
    }
    // Under "Product details": no store card or warnings
    const details = document.getElementById('goodsDetail');
    if (details) {
      for (const c of details.children) {
        if (/^(store information|warning|report)/i.test(c.textContent.trim())) hide(c);
        else if (c.querySelectorAll('img').length >= 2 && !c.hasAttribute('data-td-descimgs')) c.setAttribute('data-td-descimgs', '');
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Home page                                                           */
  /* ------------------------------------------------------------------ */

  function trimHome() {
    if (!isDashboard()) return;
    for (const leaf of leavesMatching(document, /shop now,? pay later/i, 40)) {
      let box = leaf;
      // Climb to the whole strip (it is short; the next level up holds other sections).
      while (box.parentElement && !box.parentElement.matches('[role="main"], #main, body') &&
        box.parentElement.getBoundingClientRect().height <= 160) {
        box = box.parentElement;
      }
      if (!box.matches('[role="main"], #main, body')) hide(box);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Cart and checkout                                                   */
  /* ------------------------------------------------------------------ */

  const TOTAL_RE = /^(item\(?s?\)? (total|subtotal|discount)|items? total|subtotal|discount|shipping|estimated total|order total|total|tax(es)?|sales tax|coupon)\b/i;
  const SOLD_OUT_RE = /^\d*\s*almost sold out!?$/i;

  function isCheckoutPage() {
    return /checkout|order_confirm|bgt_order(?!s)/i.test(location.pathname);
  }

  function trimCart() {
    document.documentElement.toggleAttribute('data-td-checkout', isCheckoutPage());
    const title = document.querySelector('[role="group"][aria-label="Order Summary"]');
    if (!title && !isCheckoutPage()) return;
    // "Almost sold out" on items and on the checkout button
    for (const leaf of leavesMatching(document.body, SOLD_OUT_RE, 30)) hide(wholeText(leaf));

    // Order summary: the title, the total rows and the checkout button
    if (title) {
      const summary = title.parentElement;
      const keep = [title];
      for (const d of summary.querySelectorAll('div')) {
        const t = d.textContent.replace(/\s+/g, ' ').trim();
        if (t.length > 50 || !TOTAL_RE.test(t)) continue;
        if (d.parentElement && d.parentElement !== summary && d.parentElement.textContent.replace(/\s+/g, ' ').trim() === t) continue;
        // A row whose amount is a struck-through "was" total: drop the whole row
        if ([...d.querySelectorAll('*')].some((x) => getComputedStyle(x).textDecorationLine.includes('line-through'))) continue;
        keep.push(d);
      }
      const buttons = [...summary.querySelectorAll('[role="button"], button')].filter((b) =>
        /checkout/i.test(b.textContent) && !/express|paypal/i.test(b.textContent + (b.getAttribute('aria-label') || '')));
      const top = buttons.filter((b) => !buttons.some((o) => o !== b && o.contains(b)));
      keep.push(...top);
      keepOnly(summary, keep);
    }

    // The item list: no "Free shipping" bar above it
    const rec = document.getElementById('sc_rec_title');
    const list = rec && rec.parentElement && rec.parentElement.firstElementChild;
    if (list) {
      for (const b of list.querySelectorAll('[role="button"]')) {
        if (/^free shipping/i.test(b.textContent.trim()) && !b.querySelector('img[src*="kwcdn.com/product/"]')) hide(b);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Promotional pop-ups (hide + close)                                  */
  /* ------------------------------------------------------------------ */

  const POPUP_RE = new RegExp(
    [
      'coupon', 'jackpot', '\\bspin\\b', 'lucky', '\\bprizes?\\b', '\\bbonus\\b', 'free gift', 'gift ?card',
      '\\brewards?\\b', '\\bcredits?\\b', 'discount', '\\d\\s*%\\s*off', '\\bdeals?\\b', '\\bsale\\b', 'congrat',
      'app users', 'temu app', 'download the app', 'get the app', 'new (?:user|customer|app user)', 'limited[- ]time',
      'claim', 'special offer', 'exclusive offer', 'subscribe', 'notifications?'
    ].join('|'),
    'i'
  );
  // Anything the user might actually need: sign-in, forms, product quick views, cart.
  const POPUP_KEEP_SEL = 'input, textarea, select, form, iframe';
  const POPUP_KEEP_RE = /add to cart|checkout|sign in|log in|continue with|ship(?:ping)? to|size guide|verif|security|captcha|puzzle/i;
  const CLOSE_SEL = '[aria-label="close" i], [aria-label^="close" i], [aria-label$="close" i]';

  const visibleDialogs = () =>
    [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].filter(
      (d) => !d.closest('[data-td-popup]') && d.getClientRects().length
    );

  function isPromoPopup(el) {
    if (el.querySelector(POPUP_KEEP_SEL)) return false;
    if ([...el.querySelectorAll('a[href]')].some(isProductLink)) return false;
    const text = el.textContent.replace(/\s+/g, ' ');
    return POPUP_RE.test(text) && !POPUP_KEEP_RE.test(text);
  }

  // The fixed, page-covering layer the pop-up lives in (backdrop included).
  function popupLayer(dialog) {
    let layer = dialog;
    for (let e = dialog; e && e !== document.body && e.id !== 'main'; e = e.parentElement) {
      if (e.querySelector('header, footer, nav, #mainToolbar')) break;
      if (getComputedStyle(e).position === 'fixed') layer = e;
    }
    return layer;
  }

  function blockPopup(dialog) {
    const layer = popupLayer(dialog);
    layer.setAttribute('data-td-popup', '');
    // Let the page close it itself, so it releases the scroll lock it put on <body>.
    const closer = layer.querySelector(CLOSE_SEL);
    if (closer) closer.click();
    setTimeout(() => {
      if (visibleDialogs().length) return; // a real dialog is open: leave its lock alone
      if (document.body.style.overflow === 'hidden') document.body.style.removeProperty('overflow');
    }, 800);
  }

  function updatePopups() {
    for (const d of visibleDialogs()) {
      if (isPromoPopup(d)) blockPopup(d);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Feed removal (home page only)                                       */
  /* ------------------------------------------------------------------ */

  // "/", "/home.html", or a bare locale such as "/us" or "/ca-fr".
  const isDashboard = () => /^\/(?:home\.html|[a-z]{2}(?:-[a-z]{2,4})?)?\/?$/i.test(location.pathname);

  const MORE_TEXT = /^(?:see|view|load|show)\s+(?:more|all)$|^more$/i;

  const isMore = (el) => MORE_TEXT.test(el.textContent.trim().replace(/\s*[>›»→]+$/, ''));
  const inContent = (el) => !el.closest(OVERLAY_SEL);

  const hideable = (el) =>
    !el.matches('html, body, header, footer, nav') && !el.querySelector('header, footer, nav, input, form');
  const markFeed = (el) => {
    if (hideable(el)) el.setAttribute('data-td-feed', '');
  };

  // Loader / sentinel / skeleton: nothing worth seeing.
  const isSubstantive = (el) => {
    if (el.matches('script, style, link, template, noscript') || el.hasAttribute('data-td-feed')) return false;
    const text = el.textContent.trim();
    if (MORE_TEXT.test(text)) return false;
    if (el.querySelector('a, button, img, picture, video, input')) return true;
    return text.length > 0;
  };
  // Short heading with no links/images: the feed's own title.
  const isTitleLike = (el) => !el.querySelector('a, button, img, picture, input') && el.textContent.trim().length <= 60;

  function updateFeed() {
    if (!isDashboard()) {
      document.querySelectorAll('[data-td-feed]').forEach((e) => e.removeAttribute('data-td-feed'));
      return;
    }

    // Everything that belongs to the feed: product cards and "See more" controls.
    const set = new Set();
    for (const a of document.querySelectorAll('a[href]')) {
      if (isProductLink(a) && inContent(a)) set.add(a);
    }
    for (const el of document.querySelectorAll('a, button, [role="button"]')) {
      if (isMore(el) && inContent(el)) set.add(el);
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
    if (tooHigh) {
      // Fallback: hide each item's own card/row (module titles may remain).
      for (const el of items) {
        if (el.closest('[data-td-feed]')) continue;
        let c = el;
        while (c.parentElement && items.filter((x) => c.parentElement.contains(x)).length === 1) {
          c = c.parentElement;
        }
        markFeed(c);
      }
      return;
    }

    for (const el of items) {
      if (el.closest('[data-td-feed]')) continue;
      let c = el;
      while (c.parentElement !== lca) c = c.parentElement;
      markFeed(c);
    }

    // Lazy loading is usually triggered by a sentinel/spinner next to the feed.
    // Hidden items would leave it permanently in view and fetch pages forever,
    // so hide the whole feed region, loaders and titles included.
    let node = lca;
    for (const ch of lca.children) {
      if (!ch.hasAttribute('data-td-feed') && !isSubstantive(ch)) markFeed(ch);
    }
    if ([...lca.children].every((ch) => ch.hasAttribute('data-td-feed'))) {
      for (let depth = 0; depth < 4; depth++) {
        const p = node.parentElement;
        if (!p || p === document.body || p === document.documentElement || p.querySelector('header, footer')) break;
        const sibs = [...p.children].filter((s) => s !== node);
        let real = false;
        for (const s of sibs) {
          if (s.hasAttribute('data-td-feed')) continue;
          if (!isSubstantive(s) || isTitleLike(s)) markFeed(s);
          else real = true;
        }
        if (real) break;
        node = p;
      }
      markFeed(node);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Driver                                                              */
  /* ------------------------------------------------------------------ */

  function handleText(t) {
    const el = t.parentElement;
    if (!el || SKIP_TAGS.has(el.tagName)) return;
    const raw = t.data;
    if (!raw.trim()) return;
    if (CONFIG.cleanCards) {
      const label = raw.trim();
      if (label.length <= 12 && AD_RE.test(label)) return hideAdCard(el);
      if (label.length <= 40 && (CARD_PROMO_RE.test(label) || ORIGINAL_RE.test(label)) && hideCardLabel(label, el)) return;
    }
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
    if (CONFIG.grayAll) {
      for (const r of roots) grayTree(r.nodeType === Node.TEXT_NODE ? r.parentElement : r);
    } else if (CONFIG.grayColors) {
      for (const r of roots) sweepColors(r.nodeType === Node.TEXT_NODE ? r.parentElement : r);
    }
  }

  // Page-level passes that don't depend on one text node.
  function sweep() {
    if (CONFIG.blockPopups) updatePopups();
    if (CONFIG.removeFeed) updateFeed();
    if (CONFIG.cleanCards) hideImageBadges();
    if (CONFIG.trimFooter) trimFooter();
    if (CONFIG.accountMenu) trimAccountMenu();
    if (CONFIG.smallCards) markCards();
    if (CONFIG.trimSearch) trimSearch();
    if (CONFIG.trimItemPage) trimItemPage();
    if (CONFIG.trimHome) trimHome();
    if (CONFIG.trimCart) trimCart();
  }

  function queue(node) {
    pending.add(node);
    if (!timer) timer = setTimeout(flush, 120);
  }

  function start() {
    scan(document.body);
    sweep();
    if (CONFIG.grayAll) grayTree(document.body);
    else if (CONFIG.grayColors) sweepColors(document.body);
    // Our own text edits re-trigger this once; the second pass changes nothing.
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') queue(m.target);
        else if (m.type === 'attributes') queue(m.target); // a lazy picture got its real address
        else for (const n of m.addedNodes) queue(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src'] });
  }

  // Give the page time to hydrate first, so our edits don't collide with it.
  if (document.readyState === 'complete') setTimeout(start, 500);
  else window.addEventListener('load', () => setTimeout(start, 500), { once: true });
});
