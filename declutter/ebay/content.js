/* Declutter - ebay/content.js
 *
 * Runs from the start of the page and keeps up as eBay changes it. It only
 * edits the text of prices and sets data-sd-eb-* attributes; the CSS files
 * do the hiding, graying and the original-price tag.
 *
 *  - the whole page gray except product photos (like Temu and Amazon)
 *  - prices of $1 and up round UP to the next $0.25, with a "≈" tag that
 *    shows the real price on hover (the cart and checkout keep exact prices)
 *  - sponsored results: eBay draws the "Sponsored" label as a picture and
 *    puts an invisible one on every other result, so the label's picture is
 *    read to tell them apart
 *  - "132 sold", "4+ watchers", "In 25 carts", coupon lines
 *  - "was" prices and "% off"
 *  - the home page: marked so home.css can empty it
 *  - item pages: the leftover lines (Watchlist button, extra services)
 *  - cart: only the items and the summary
 *  - footer: only Help & Contact
 */
self.SD_READY.then(() => {
  'use strict';

  const host = location.hostname;
  const IS_CART = host === 'cart.ebay.com' || host === 'pay.ebay.com' || /^\/(cart|chk|checkout)\b/.test(location.pathname);

  const CONFIG = {
    grayAll: sdOn('ebayGray'),
    roundPrices: !IS_CART && sdOn('ebayPrices'),
    sponsored: sdOn('ebaySponsored'),
    badges: sdOn('ebayBadges'),
    listPrices: sdOn('ebayListPrices'),
    home: sdOn('ebayHome'),
    itemPage: sdOn('ebayItemPage'),
    cart: sdOn('ebayCart'),
    footer: sdOn('ebayFooter')
  };

  const mark = (el, attr) => { if (el && !el.hasAttribute(attr)) el.setAttribute(attr, ''); };
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'svg', 'IFRAME']);

  /* ---------------- home page ---------------- */

  const isHome = () => host === 'www.ebay.com' && /^\/?$/.test(location.pathname);
  if (CONFIG.home && isHome()) document.documentElement.setAttribute('data-sd-eb-home', '');
  if (CONFIG.cart && IS_CART) document.documentElement.setAttribute('data-sd-eb-cart', '');

  /* ---------------- price rounding ---------------- */

  const STEP_CENTS = 25;
  const TAG_MIN_JUMP = 2;
  const ORIG = 'data-sd-eb-orig';
  // "$9.49", "US $9.49", "$9.49/ea"; a range "$9.49 to $12.10" is done per part
  const PRICE_IN = /(US\s*)?\$\s?(\d[\d,]*)(?:\.(\d{1,2}))?/g;
  const PRICE_TEXT = /^(?:US\s*)?\$\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*to\s*(?:US\s*)?\$\s?\d[\d,]*(?:\.\d{1,2})?)?(?:\/ea)?$/;

  function roundPrice(intStr, fracStr) {
    const intVal = parseInt(intStr.replace(/,/g, ''), 10);
    if (Number.isNaN(intVal) || intVal < 1) return null; // under $1 keeps its cents
    const exact = parseInt(((fracStr || '') + '00').slice(0, 2), 10);
    let cents = Math.ceil(exact / STEP_CENTS) * STEP_CENTS;
    let whole = intVal;
    if (cents >= 100) { whole += 1; cents = 0; }
    const jump = whole * 100 + cents - (intVal * 100 + exact);
    if (jump === 0) return null;
    const w = intStr.includes(',') ? whole.toLocaleString('en-US') : String(whole);
    // keep the cents when the price had them: "$21.99" -> "$22.00", not "$22"
    return { text: cents === 0 && fracStr === undefined ? w : w + '.' + String(cents).padStart(2, '0'), jump };
  }

  const priceDone = new WeakMap();
  function roundText(t) {
    const el = t.parentElement;
    if (!el || el.closest('script, style, input, textarea, select, option, .gh-header, [data-sd-eb-was]')) return;
    if (priceDone.get(t) === t.data) return;
    const raw = t.data.trim();
    if (!PRICE_TEXT.test(raw)) return;
    let maxJump = 0;
    const out = t.data.replace(PRICE_IN, (all, us, i, f) => {
      const r = roundPrice(i, f);
      if (!r) return all;
      maxJump = Math.max(maxJump, r.jump);
      return (us || '') + '$' + r.text;
    });
    if (out !== t.data) t.data = out;
    priceDone.set(t, t.data);
    if (maxJump >= TAG_MIN_JUMP) el.setAttribute(ORIG, raw);
  }

  /* ---------------- badges, was prices ---------------- */

  const SOCIAL = /^(\d[\d,.]*K?\+? (sold|watchers?|watching)|in \d[\d,]* carts?|people want this\.?|almost gone|last one|only \d+ left!?|\d[\d,]* (available|left)|\d[\d,]* people (are watching|bought|have added).*|popular|trending|hot item|top rated plus|extra \d+% off.*|.*\boff \d+\+? with coupon|.*with coupon|save up to .*)$/i;
  const WAS = /^(was:?|list price:?|\d+% off|\$[\d.,]+ off|\(\d+% off\)|you save:?.*)$/i;

  // Grow from a short text to the biggest block that holds that text alone.
  function lineOf(el, len) {
    let e = el;
    while (e.parentElement && textOf(e.parentElement).length <= len + 4 &&
      !e.parentElement.matches('li.s-card, .su-card-container__attributes__primary, .su-card-container__attributes__secondary, .x-price-section, .vi-evo-row-gap, body') &&
      !e.parentElement.querySelector('img, button, input') &&
      !(e.parentElement.querySelector('.s-card__price:not(.strikethrough), .x-price-primary') && !e.querySelector('.s-card__price:not(.strikethrough), .x-price-primary'))) e = e.parentElement;
    return e;
  }

  // The result-card row around a text, when that text is all the row says
  // (a row can also hold the current price next to the struck-through one).
  function rowOf(el, full) {
    const row = el.closest('.s-card__attribute-row');
    return row && textOf(row).length <= full.length + 4 ? row : null;
  }

  function handleText(t) {
    const el = t.parentElement;
    if (!el) return;
    const s = t.data.trim();
    if (!s || s.length > 80) return;
    if (CONFIG.roundPrices && s.indexOf('$') !== -1) roundText(t);
    const full = textOf(el);
    if (full.length > 80) return;
    if (CONFIG.badges && SOCIAL.test(full) && !el.closest('.gh-header, button, a.s-card__link .s-card__title')) {
      mark(rowOf(el, full) || lineOf(el, full.length), 'data-sd-eb-social');
    }
    if (CONFIG.listPrices && (WAS.test(full) || el.matches('.strikethrough, s, del, [class*="strikethrough"]'))) {
      mark(rowOf(el, full) || lineOf(el, full.length), 'data-sd-eb-was');
    }
  }

  function scan(root) {
    if (!root || !root.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) return handleText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || SKIP.has(root.tagName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && SKIP.has(n.parentElement.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) handleText(n);
  }

  /* ---------------- sponsored results ---------------- */

  // The label is an SVG background picture with one <text>. The real one is
  // placed inside the label's box; the fake ones (on every result that isn't
  // sponsored) are pushed far outside it with x / dx / translate.
  const labelCache = new Map();
  function labelShows(url) {
    if (labelCache.has(url)) return labelCache.get(url);
    let shows = false;
    try {
      const m = /base64,([^")]+)/.exec(url);
      const svgText = m ? atob(m[1]) : decodeURIComponent((/utf8,([^")]+)/.exec(url) || [])[1] || '');
      const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
      const tx = doc.querySelector('text');
      if (tx) {
        const n = (a) => parseFloat(tx.getAttribute(a)) || 0;
        let x = n('x') + n('dx');
        let y = n('y') + n('dy');
        const tr = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/.exec(tx.getAttribute('transform') || '');
        if (tr) { x += parseFloat(tr[1]); y += parseFloat(tr[2]); }
        shows = x > -20 && x < 60 && y > 0 && y < 40;
      }
    } catch (e) { shows = false; }
    labelCache.set(url, shows);
    return shows;
  }

  function sponsored() {
    for (const card of document.querySelectorAll('li.s-card:not([data-sd-eb-spon-seen])')) {
      const foot = card.querySelector('.s-card__footer, .s-card__sep');
      if (!foot) continue;
      card.setAttribute('data-sd-eb-spon-seen', '');
      let found = false;
      for (const e of [foot, ...foot.querySelectorAll('*')]) {
        const bg = e.style && e.style.backgroundImage;
        if (bg && bg.indexOf('svg') !== -1 && labelShows(bg)) { found = true; break; }
      }
      // eBay sometimes writes the label as plain text instead
      if (!found && /^Sponsored$/i.test(foot.innerText.trim())) found = true;
      if (found) mark(card, 'data-sd-eb-sponsored');
    }
  }

  /* ---------------- whole page gray, product photos in colour ---------------- */

  const PHOTO_SEL = 'img[src*="ebayimg.com"], img[data-src*="ebayimg.com"], img.s-card__image, .x-photos img, .ux-image-carousel img, video';
  const holdsPhoto = (el) => el.matches(PHOTO_SEL) || !!el.querySelector(PHOTO_SEL);

  function grayOf(rgbStr) {
    const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?/.exec(rgbStr || '');
    if (!m) return null;
    const [r, g, b] = [+m[1], +m[2], +m[3]];
    if (Math.max(r, g, b) - Math.min(r, g, b) < 12) return null;
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    return m[4] === undefined ? `rgb(${y}, ${y}, ${y})` : `rgba(${y}, ${y}, ${y}, ${m[4]})`;
  }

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

  const GRAY = 'data-sd-eb-gray';
  function grayWalk(el) {
    if (el.hasAttribute(GRAY) || SKIP.has(el.tagName) || el.matches(PHOTO_SEL)) return;
    if (!el.querySelector(PHOTO_SEL)) {
      if (!el.matches('html, body')) el.setAttribute(GRAY, '');
      return;
    }
    neutralize(el);
    for (const c of el.children) grayWalk(c);
  }
  function regray(g) {
    let top = g;
    for (let p = g.parentElement; p; p = p.parentElement) if (p.hasAttribute(GRAY)) top = p;
    top.removeAttribute(GRAY);
    for (const d of top.querySelectorAll('[' + GRAY + ']')) d.removeAttribute(GRAY);
    grayWalk(top);
  }
  function grayTree(root) {
    if (!root || root.nodeType !== Node.ELEMENT_NODE || !root.isConnected) return;
    const g = root.closest('[' + GRAY + ']');
    if (g) {
      if (holdsPhoto(root)) regray(g);
      return;
    }
    for (let p = root.parentElement; p && !p.matches('html, body'); p = p.parentElement) neutralize(p);
    grayWalk(root);
  }

  /* ---------------- keep only some parts of a block ---------------- */

  const TRIM = 'data-sd-eb-trim';
  function keepOnly(root, keep) {
    for (const c of root.children) {
      if (c.matches('script, style, link')) continue;
      if (keep.includes(c)) { c.removeAttribute(TRIM); continue; }
      if (keep.some((k) => c.contains(k))) {
        c.removeAttribute(TRIM);
        keepOnly(c, keep);
      } else if (!c.hasAttribute(TRIM)) c.setAttribute(TRIM, '');
    }
  }

  /* ---------------- item pages ---------------- */

  const ITEM_DROP = /^(add to watchlist|watchlist|watching|additional service available.*|.*protection plan.*|people want this.*|this one's trending.*|.*\bsold in the last\b.*|have one to sell\?.*|sell now)$/i;
  // Below the item: eBay's new layout names its sections with random classes,
  // so the recommendation rows are found by their headings (2.12.0).
  const ITEM_RECS = /^(similar items|sponsored items.*|inspired by your recent views|people who viewed this item also viewed|explore related items|related searches|find similar items from|more from this seller|items you may like|you may also like|related sponsored items|best selling in .*|save on similar items|explore more from .*|shop similar items)$/i;
  function itemRecs() {
    const main = document.querySelector('main') || document.body;
    // a section grows until the next step up would also hold the item itself
    const ITEM = '[data-testid="x-photos"], .x-photos, .x-evo-atf-right-river, .d-item-description, #desc_ifr, [data-testid="d-item-description"], [data-testid="x-about-this-item"], [data-testid="d-tabs"]';
    for (const h of main.querySelectorAll('h2, h3')) {
      if (!ITEM_RECS.test(textOf(h)) || h.closest('[data-sd-eb-hide]')) continue;
      let box = h;
      while (box.parentElement && box.parentElement !== main && !box.parentElement.querySelector(ITEM)) box = box.parentElement;
      if (!box.querySelector(ITEM)) mark(box, 'data-sd-eb-hide');
    }
  }
  // eBay's newer item page draws its recommendation rows (Similar Items,
  // Inspired by your recent views, Explore related items) into a closed
  // shadow root on the region that also holds the item description. That
  // shadow root has no slot, so the description never shows. Move the
  // item's own parts out next to it, then hide the region if asked (2.12.0).
  function shadowOf(el) {
    try {
      if (chrome.dom && chrome.dom.openOrClosedShadowRoot) return chrome.dom.openOrClosedShadowRoot(el);
    } catch (e) { /* not available */ }
    return el.shadowRoot;
  }
  function isRecRoot(sr, depth = 0) {
    for (const el of sr.querySelectorAll('h2, h3, h4, [role="heading"], span, div, a')) {
      if (el.children.length < 3 && el.textContent.length < 80 && ITEM_RECS.test(textOf(el).replace(/\s*sponsored$/i, ''))) return true;
    }
    if (depth < 3) {
      for (const el of sr.querySelectorAll('*')) {
        const inner = shadowOf(el);
        if (inner && isRecRoot(inner, depth + 1)) return true;
      }
    }
    return false;
  }
  const ITEM_PARTS = '[data-testid="x-evo-tabs-region"], [data-testid="d-tabs"], [data-testid="x-about-this-item"], [data-testid="d-item-description"], .d-item-description';
  function shadowRecs(hide) {
    for (const host of document.querySelectorAll('main section, main [data-testid="d-vi-evo-region"], main .center-panel-container > div:not([class]), main .center-panel-container > div:empty')) {
      if (host.hasAttribute('data-sd-eb-shost')) continue;
      const sr = shadowOf(host);
      if (!sr || !isRecRoot(sr)) continue;
      host.setAttribute('data-sd-eb-shost', '');
      const parts = [...host.children].filter((c) => c.matches(ITEM_PARTS) || c.querySelector(ITEM_PARTS));
      if (parts.length) {
        const box = document.createElement('div');
        box.className = host.className;
        box.setAttribute('data-sd-eb-moved', '');
        host.after(box);
        box.append(...parts);
      }
    }
    for (const host of document.querySelectorAll('[data-sd-eb-shost]')) {
      if (hide) host.setAttribute('data-sd-eb-hide', '');
      else host.removeAttribute('data-sd-eb-hide');
    }
  }
  function trimItemPage() {
    if (/\/itm\//.test(location.pathname)) { shadowRecs(true); itemRecs(); }
    const right = document.querySelector('.x-evo-atf-right-river');
    if (!right) return;
    for (const el of right.querySelectorAll('span, div, li, a, button')) {
      if (el.hasAttribute('data-sd-eb-iseen')) continue;
      const t = textOf(el);
      if (t.length > 120) continue;
      el.setAttribute('data-sd-eb-iseen', '');
      if (!ITEM_DROP.test(t)) continue;
      mark(el.closest('li') && right.contains(el.closest('li')) ? el.closest('li') : lineOf(el, t.length), 'data-sd-eb-hide');
    }
  }

  /* ---------------- cart ---------------- */

  const CART_KEEP = '.cart-bucket, [class*="cart-bucket"], .cart-summary, [class*="cart-summary"], [data-test-id*="cart-summary" i], [data-test-id*="cart-bucket" i], h1';
  function trimCart() {
    const root = document.getElementById('mainContent') || document.querySelector('.app-cart');
    if (!root || !root.querySelector('.cart-bucket, [class*="cart-bucket"], [data-test-id*="cart-bucket" i]')) return;
    const keep = [...root.querySelectorAll(CART_KEEP)];
    const top = keep.filter((k) => !keep.some((o) => o !== k && o.contains(k)));
    if (top.length) keepOnly(root, top);
    // inside items: no "Save for later" upsells, protection plans, offers
    for (const el of root.querySelectorAll('span, div, a, button')) {
      if (el.hasAttribute('data-sd-eb-cseen')) continue;
      const t = textOf(el);
      if (t.length > 100) continue;
      el.setAttribute('data-sd-eb-cseen', '');
      if (/^(add .*protection plan.*|.*\bprotection plan\b.*|.*\bcoupon\b.*|.*\bpeople have this in their carts?\b.*|almost gone|.*watching this item.*)$/i.test(t)) mark(lineOf(el, t.length), 'data-sd-eb-hide');
    }
  }

  /* ---------------- footer ---------------- */

  function trimFooter() {
    const f = document.querySelector('footer.gh-footer, footer#glbfooter');
    if (!f || f.hasAttribute('data-sd-eb-fseen')) return;
    const help = [...f.querySelectorAll('a')].filter((a) => /\/help/.test(a.getAttribute('href') || '') || /^help/i.test(textOf(a)));
    if (!help.length) return;
    f.setAttribute('data-sd-eb-fseen', '');
    keepOnly(f, help.slice(0, 1));
  }

  /* ---------------- driver ---------------- */

  function sweep() {
    if (CONFIG.home) document.documentElement.toggleAttribute('data-sd-eb-home', isHome());
    if (CONFIG.sponsored) sponsored();
    if (CONFIG.itemPage) trimItemPage();
    else if (/\/itm\//.test(location.pathname)) shadowRecs(false);
    if (CONFIG.cart && IS_CART) trimCart();
    if (CONFIG.footer) trimFooter();
  }

  const pending = new Set();
  let timer = 0;
  function flush() {
    timer = 0;
    const roots = [...pending];
    pending.clear();
    for (const r of roots) scan(r);
    sweep();
    if (CONFIG.grayAll) for (const r of roots) grayTree(r.nodeType === Node.TEXT_NODE ? r.parentElement : r);
  }
  function queue(n) {
    pending.add(n);
    if (!timer) timer = setTimeout(flush, 100);
  }

  function start() {
    scan(document.body);
    sweep();
    if (CONFIG.grayAll) grayTree(document.body);
    // attaching a shadow root fires no mutation, so look again a few times
    if (/\/itm\//.test(location.pathname)) for (const ms of [800, 2000, 4000, 8000, 15000]) setTimeout(sweep, ms);
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData' || m.type === 'attributes') queue(m.target);
        else for (const n of m.addedNodes) queue(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src'] });
  }
  if (document.body && document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
});
