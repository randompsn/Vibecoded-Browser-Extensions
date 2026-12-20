/* Declutter - amazon/content.js
 *
 * Runs from the start of the page and keeps up as Amazon changes it (picking
 * another size or colour reloads the price block). It only edits the text of
 * prices and sets data-sd-amz-* attributes; content.css does the hiding,
 * graying and the original-price tag.
 *
 *  - prices of $1 and up round UP to the next $0.25 ($9.49 -> $9.50,
 *    $9.80 -> $10); a round-up of 2 cents or more gets a "≈" tag that shows
 *    the real price when you hover it. Under $1 keeps its cents.
 *    The cart and checkout keep exact prices.
 *  - the "List: / Typical: / Was:" rows with a struck-through price
 *  - "10K+ bought in past month"
 *  - promo text (deals, coupons, "Save 10%", Prime Savings) and red sale
 *    prices: grayscale
 *  - search: carousels and video blocks mixed into the results
 *  - product pages: recommendation sections found by their heading
 *  - the home page: marked so content.css can empty it
 *  - the whole page gray except product photos (like Temu)
 *  - header: the Account & Lists menu keeps only Account, Orders and
 *    Browsing History (no lists, "Buy it again" or profile switcher)
 *  - search: no "Narrow your search" chips, "Related searches", "Need help?",
 *    Prime sign-up lines, "More Buying Choices" or carbon badges
 *  - product pages: only the pictures, title, price, options, delivery
 *    date, stock, quantity, Add to cart and the product details /
 *    description (its pictures smaller)
 *  - cart: only the items, the subtotal and Proceed to checkout
 */
self.SD_READY.then(() => {
  'use strict';

  // Cart and checkout keep exact prices.
  const EXACT = /^\/(gp\/(cart|buy|checkout)|cart|checkout|chk)\b/.test(location.pathname);

  const CONFIG = {
    // Switches in the toolbar popup (settings.js)
    roundPrices: !EXACT && sdOn('amazonPrices'),
    grayPromos: sdOn('amazonBadges'),
    removeHomeFeed: sdOn('amazonHome'),
    grayAll: sdOn('amazonGray'),
    accountMenu: sdOn('amazonHeader'),
    trimSearch: sdOn('amazonSearch'),
    trimItemPage: sdOn('amazonItemPage'),
    trimCart: sdOn('amazonCart')
  };

  /* ---------------- Prime pages ---------------- */

  // The Prime sign-up and benefits pages go straight to Amazon's own
  // "End membership" page. Nothing is clicked there: you decide (2.13.0).
  const PRIME = /^\/(prime|amazonprime|gp\/prime|gp\/primecentral|primeinsider)(\/|$)/i;
  if (sdOn('amazonPrime') && PRIME.test(location.pathname)) {
    location.replace('https://www.amazon.com/mc/pipelines/cancellation');
    return;
  }

  /* ---------------- home page ---------------- */

  const isHome = () => /^\/(?:ref=[^/]*)?\/?$/.test(location.pathname) || /^\/-\/[a-z]{2}\/?$/.test(location.pathname);
  if (CONFIG.removeHomeFeed && isHome()) document.documentElement.setAttribute('data-sd-amz-home', '');

  const mark = (el, attr) => { if (el && !el.hasAttribute(attr)) el.setAttribute(attr, ''); };

  /* ---------------- price rounding ---------------- */

  const STEP_CENTS = 25;
  const TAG_MIN_JUMP = 2;
  const ORIG = 'data-sd-amz-orig';
  const ONE_PRICE = /^\$\s*(\d[\d,]*)(?:\.(\d{1,3}))?$/;

  // { text: "9.50", whole: "9", cents: "50", jump } or null when it stays.
  function roundPrice(intStr, fracStr) {
    const intVal = parseInt(intStr.replace(/,/g, ''), 10);
    if (Number.isNaN(intVal) || intVal < 1) return null; // under $1 keeps its cents
    const frac = fracStr || '';
    const exact = parseInt((frac + '00').slice(0, 2), 10) + (/[1-9]/.test(frac.slice(2)) ? 1 : 0);
    let cents = Math.ceil(exact / STEP_CENTS) * STEP_CENTS;
    let whole = intVal;
    if (cents >= 100) { whole += 1; cents = 0; }
    const jump = whole * 100 + cents - (intVal * 100 + exact);
    if (jump === 0) return null;
    const w = intStr.includes(',') ? whole.toLocaleString('en-US') : String(whole);
    const c = String(cents).padStart(2, '0');
    return { text: cents === 0 && !frac ? w : w + '.' + c, whole: w, cents: c, jump };
  }

  function firstText(el) {
    for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE && n.data.trim()) return n;
    return null;
  }
  function setText(node, value) {
    if (node && node.data !== value) node.data = value;
  }

  // Amazon's price box: a hidden ".a-offscreen" with the real price (left
  // alone, so we always know it) and a visible copy, either split into
  // "$" "9" "." "49" or as one "$9.49" text.
  function roundPriceBoxes() {
    for (const box of document.querySelectorAll('.a-price:not([data-a-strike="true"])')) {
      const wholeEl = box.querySelector('.a-price-whole');
      const fracEl = box.querySelector('.a-price-fraction');
      // What the box shows now. Amazon redraws prices inside the same box
      // after the page loads (and on a new size or colour), so "done" means
      // this real price AND the rounded price still on screen (2.23.1).
      const showing = () => {
        if (wholeEl && fracEl) return ((firstText(wholeEl) || {}).data || '').trim() + '.' + ((firstText(fracEl) || {}).data || '').trim();
        const s = box.querySelector('[aria-hidden="true"]');
        return s ? s.textContent.replace(/\s+/g, '') : '';
      };
      const off = box.querySelector('.a-offscreen');
      let real = off ? off.textContent.trim() : '';
      // Some price boxes (the big one on product pages) leave .a-offscreen
      // empty: the shown price is the real one until we round it, and again
      // whenever Amazon draws a new one (it no longer shows what we wrote).
      if (!ONE_PRICE.test(real)) {
        real = box.getAttribute('data-sd-amz-real') || '';
        const wrote = box.getAttribute('data-sd-amz-shown');
        const redrawn = wrote !== null && showing() !== wrote;
        if ((!real || redrawn) && wholeEl && firstText(wholeEl)) {
          real = '$' + firstText(wholeEl).data.trim() + (fracEl ? '.' + fracEl.textContent.trim() : '');
          box.setAttribute('data-sd-amz-real', real);
        }
      }
      if (box.getAttribute('data-sd-amz-done') === real && box.getAttribute('data-sd-amz-shown') === showing()) continue;
      box.setAttribute('data-sd-amz-done', real);
      const m = ONE_PRICE.exec(real);
      const r = m && roundPrice(m[1], m[2]);
      if (!r) { box.removeAttribute(ORIG); box.setAttribute('data-sd-amz-shown', showing()); continue; }
      if (wholeEl && fracEl) {
        setText(firstText(wholeEl), r.whole);
        setText(firstText(fracEl), r.cents);
      } else {
        const shown = box.querySelector('[aria-hidden="true"]');
        const t = shown && [...shown.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && ONE_PRICE.test(n.data.trim()));
        if (t) t.data = t.data.replace(/\d[\d,]*(?:\.\d+)?/, r.text);
      }
      if (r.jump >= TAG_MIN_JUMP) box.setAttribute(ORIG, real);
      else box.removeAttribute(ORIG);
      box.setAttribute('data-sd-amz-shown', showing());
    }
  }

  // A price written as plain text ("$12.99" in a buy box line), the whole text
  // of its element. Remembers the real price so a later page update is seen.
  const plainDone = new WeakMap();
  function roundPlain(t) {
    const el = t.parentElement;
    if (!el || el.closest('.a-price, .a-offscreen, script, style, input, textarea, select, option, #navbar')) return;
    const raw = t.data.trim();
    if (plainDone.get(t) === t.data) return;
    const m = ONE_PRICE.exec(raw);
    const r = m && roundPrice(m[1], m[2]);
    if (!r) return;
    t.data = t.data.replace(raw, '$' + r.text);
    plainDone.set(t, t.data);
    if (r.jump >= TAG_MIN_JUMP) el.setAttribute(ORIG, raw);
  }

  /* ---------------- "List:" rows, "bought in past month" ---------------- */

  const WAS = /^(List|Typical|Was|List Price|Typical price)\s*[:：]?/i;
  function wasRows() {
    for (const p of document.querySelectorAll('.a-price[data-a-strike="true"]:not([data-sd-seen])')) {
      p.setAttribute('data-sd-seen', '');
      let best = null;
      for (let e = p.parentElement, i = 0; e && i < 4; e = e.parentElement, i++) {
        const txt = e.textContent.replace(/\s+/g, ' ').trim();
        if (txt.length > 60) break;
        if (WAS.test(txt)) { best = e; break; }
      }
      mark(best, 'data-sd-amz-was');
    }
  }

  const SOCIAL = /\bbought in past (month|week)\b|\bviewed in past\b|^\d[\d.,]*K?\+? (bought|sold|viewed)\b/i;

  /* ---------------- promos (gray) ---------------- */

  const PROMO = /\d+\s*%\s*off\b|\$[\d.,]+\s*off\b|\b(deal|deals|coupon|save|savings|you save|limited time|lowest price|ends in|sale|clip|promotion|discount|claimed|prime day|big deal)\b|-\s*\d+\s*%/i;

  function parseRgb(str) {
    const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(str || '');
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  // Saturated red/orange: the colour of sale prices and deal badges.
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

  // Gray the badge/row around short promo text, but never a picture.
  function grayAround(el, len) {
    if (el.closest('[data-sd-amz-gray], #navbar, button, input')) return;
    let target = el;
    for (let i = 0; i < 3 && target.parentElement; i++) {
      const p = target.parentElement;
      if (p.matches('a, li, [data-component-type="s-search-result"], .s-card-container, [id$="_feature_div"], #ppd, #centerCol') ||
          p.textContent.trim().length > len + 16 || p.querySelector('img, video, canvas')) break;
      target = p;
    }
    mark(target, 'data-sd-amz-gray');
  }

  function handleText(t) {
    const el = t.parentElement;
    if (!el) return;
    const s = t.data.trim();
    if (!s || s.length > 80) return;
    if (CONFIG.roundPrices && s.charCodeAt(0) === 36 /* $ */) roundPlain(t);
    if (SOCIAL.test(s)) {
      let e = el;
      while (e.parentElement && e.parentElement.textContent.trim().length <= s.length + 4 &&
             !e.parentElement.matches('[data-component-type="s-search-result"], [id$="_feature_div"]')) e = e.parentElement;
      mark(e, 'data-sd-amz-social');
      return;
    }
    if (!CONFIG.grayPromos || el.closest('[data-sd-amz-gray]')) return;
    if (s.length <= 40 && PROMO.test(s)) grayAround(el, s.length);
    else if (s.indexOf('$') !== -1 && s.length <= 14 && isPromoColor(parseRgb(getComputedStyle(el).color))) grayAround(el, s.length);
    else if (s.length <= 30 && /^-?\d+%/.test(s) && isPromoColor(parseRgb(getComputedStyle(el).backgroundColor))) grayAround(el, s.length);
  }

  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'svg']);
  function scan(root) {
    if (!root || !root.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) return handleText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || SKIP.has(root.tagName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && SKIP.has(n.parentElement.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) handleText(n);
  }

  /* ---------------- search widgets, product page sections ---------------- */

  function searchWidgets() {
    for (const d of document.querySelectorAll('.s-main-slot > div:not([data-component-type="s-search-result"]):not([data-sd-seen])')) {
      // Carousels, "Top rated", "Amazon's Choice" strips and video blocks carry
      // product links; the "Results" header and "Need help?" don't.
      if (!d.querySelector('a[href*="/dp/"], video, [class*="video" i]')) continue;
      d.setAttribute('data-sd-seen', '');
      mark(d, 'data-sd-amz-hide');
    }
  }

  const REC_HEAD = /^(Frequently bought together|Products related to this item|Customers (who|also)|Compare with similar|Similar items|Inspired by your|Sponsored|Related videos|Videos for this product|Brands (related|in this category)|More items to explore|What do customers buy after|Top rated|Highly rated|Explore more|Recommended|Deals (on|for) related|Buy it with|Related to items you've viewed|Your browsing history|Discover similar)/i;
  function productSections() {
    for (const h of document.querySelectorAll(':is(h2, h3, .a-carousel-heading):not([data-sd-seen])')) {
      h.setAttribute('data-sd-seen', '');
      if (h.closest('#navbar, [data-component-type="s-search-result"]')) continue;
      if (!REC_HEAD.test(h.textContent.trim())) continue;
      const box = h.closest('[cel_widget_id], .celwidget, [id$="_feature_div"], .a-carousel-container, .s-widget') || h.parentElement;
      if (box && !box.matches('body, #dp, #dp-container, #ppd, #centerCol, .s-main-slot')) mark(box, 'data-sd-amz-rec');
    }
  }


  /* ---------------- whole page gray, product photos in colour ---------------- */

  // Every block that holds no product photo gets [data-sd-amz-gray] (a CSS
  // grayscale filter). Blocks that do hold one can't take the filter (it
  // would gray the photo too), so their own text, background and border
  // colours are set to gray instead, and their children are handled the
  // same way. Product photos live under /images/I/; banners and icons don't.
  const PHOTO_SEL = 'img[src*="/images/I/"], video';
  const holdsPhoto = (el) => el.matches(PHOTO_SEL) || !!el.querySelector(PHOTO_SEL);

  function grayOf(rgbStr) {
    const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?/.exec(rgbStr || '');
    if (!m) return null;
    const [r, g, b] = [+m[1], +m[2], +m[3]];
    if (Math.max(r, g, b) - Math.min(r, g, b) < 12) return null; // already gray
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

  const GRAY = 'data-sd-amz-gray';
  function grayWalk(el) {
    if (el.hasAttribute(GRAY) || SKIP.has(el.tagName) || el.matches(PHOTO_SEL)) return;
    if (!el.querySelector(PHOTO_SEL)) {
      if (!el.matches('html, body')) el.setAttribute(GRAY, '');
      return;
    }
    neutralize(el);
    for (const c of el.children) grayWalk(c);
  }

  // A photo turned up inside a block grayed while it had none (pictures
  // load lazily): take the gray off that block and redo it.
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

  // Every part of root that holds none of the kept elements gets
  // [data-sd-amz-trim]; parts that do are opened and looked into. Done
  // again on each pass, so a section that loads late shows up.
  const TRIM = 'data-sd-amz-trim';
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

  const ownTextMatch = (root, re, max = 80) => [...root.querySelectorAll('*')].filter((x) => {
    if (SKIP.has(x.tagName)) return false;
    let own = false;
    for (const n of x.childNodes) if (n.nodeType === Node.TEXT_NODE && n.data.trim()) own = true;
    if (!own) return false;
    const t = x.textContent.replace(/\s+/g, ' ').trim();
    return t.length <= max && re.test(t);
  });

  /* ---------------- header: the Account & Lists menu ---------------- */

  const ACCOUNT_KEEP = /^(account|your account|orders|your orders|browsing history|your addresses|addresses)$/i;
  function trimAccountMenu() {
    const menu = document.getElementById('nav-al-your-account');
    if (!menu) return;
    for (const a of menu.querySelectorAll('a:not([data-sd-seen])')) {
      a.setAttribute('data-sd-seen', '');
      if (!ACCOUNT_KEEP.test(a.textContent.trim())) mark(a.closest('li') || a, 'data-sd-amz-hide');
    }
  }

  /* ---------------- search results ---------------- */

  const SEARCH_EXTRA = /^(related searches|need help\??|narrow your search|people also search(ed)? for|more results like these)/i;
  const PRIME_LINE = /^(join prime|try prime|prime (members|young adults|students)|or non-members|free delivery for prime)/i;
  function trimSearch() {
    for (const d of document.querySelectorAll('.s-main-slot > div:not([data-component-type="s-search-result"]):not([data-sd-tseen])')) {
      const t = d.textContent.replace(/\s+/g, ' ').trim();
      if (!t) continue;
      d.setAttribute('data-sd-tseen', '');
      if (SEARCH_EXTRA.test(t)) mark(d, 'data-sd-amz-hide');
    }
    // Prime sign-up lines inside result cards
    for (const r of document.querySelectorAll('[data-component-type="s-search-result"] [data-cy="delivery-recipe"]:not([data-sd-tseen])')) {
      r.setAttribute('data-sd-tseen', '');
      for (const row of r.querySelectorAll('.a-row, [data-cy="delivery-block"] > div')) {
        if (PRIME_LINE.test(row.textContent.replace(/\s+/g, ' ').trim())) mark(row, 'data-sd-amz-hide');
      }
    }
  }

  /* ---------------- product pages ---------------- */

  const ITEM_KEEP = [
    '#leftCol', '#imageBlock_feature_div',
    '#title_feature_div', '#title',
    '#apex_desktop', '#corePriceDisplay_desktop_feature_div', '#corePrice_feature_div',
    '#twister_feature_div', '#twister-plus-inline-twister-container', '#inline-twister-row', '#variation_size_name', '#variation_color_name', '#variation_style_name',
    '#featurebullets_feature_div', '#feature-bullets', '#productOverview_feature_div', '#productFactsDesktop_feature_div',
    '#deliveryBlock_feature_div', '#mir-layout-DELIVERY_BLOCK', '#availabilityInsideBuyBox_feature_div', '#availability_feature_div',
    '#quantityRelocate_feature_div', '#selectQuantity', '#addToCart_feature_div', '#add-to-cart-button',
    '#productDetails_feature_div', '#prodDetails', '#detailBullets_feature_div', '#detailBulletsWrapper_feature_div',
    '#productDescription_feature_div', '#aplus_feature_div', '#aplus'
  ].join(', ');
  function trimItemPage() {
    const root = document.getElementById('dp-container') || document.getElementById('dp');
    if (!root || !document.getElementById('ppd')) return;
    const keep = [...root.querySelectorAll(ITEM_KEEP)];
    // the outermost kept elements are enough
    const top = keep.filter((k) => !keep.some((o) => o !== k && o.contains(k)));
    if (top.length) keepOnly(root, top);
    // The Prime sign-up lines in the delivery block (the dates stay)
    for (const row of ownTextMatch(root.querySelector('#deliveryBlock_feature_div') || document.createElement('div'), PRIME_LINE, 200)) {
      mark(row.closest('[id^="mir-layout-DELIVERY_BLOCK-slot"]') || row, 'data-sd-amz-hide');
    }
  }

  /* ---------------- cart ---------------- */

  const CART_DROP = /^(add \$[\d.,]+ of eligible items|this order contains a gift|this is a gift|compare with similar items|share)\b/i;
  function trimCart() {
    if (!document.getElementById('sc-active-cart')) return;
    for (const el of ownTextMatch(document.getElementById('sc-retail-cart-container') || document.body, CART_DROP, 200)) {
      if (el.hasAttribute('data-sd-cseen')) continue;
      el.setAttribute('data-sd-cseen', '');
      // One action link (Compare / Share), one checkbox, or else the whole
      // note: climb while the text around it is that note alone.
      let box = el.closest('.sc-action-links > span, .a-checkbox, .sc-gift-option');
      if (!box) {
        box = el;
        while (box.parentElement && box.parentElement.textContent.replace(/\s+/g, ' ').trim().length <= el.textContent.replace(/\s+/g, ' ').trim().length + 12 &&
          !box.parentElement.matches('#sc-buy-box, #sc-active-cart, .sc-list-item-content, .sc-action-links') &&
          !box.parentElement.querySelector('input[type="submit"], button')) box = box.parentElement;
      }
      mark(box, 'data-sd-amz-hide');
    }
  }

  /* ---------------- driver ---------------- */

  function sweep() {
    if (CONFIG.removeHomeFeed) document.documentElement.toggleAttribute('data-sd-amz-home', isHome());
    if (CONFIG.roundPrices) roundPriceBoxes();
    if (sdOn('amazonListPrices')) wasRows();
    if (sdOn('amazonSponsored')) searchWidgets();
    if (sdOn('amazonRecs')) productSections();
    if (CONFIG.accountMenu) trimAccountMenu();
    if (CONFIG.trimSearch) trimSearch();
    if (CONFIG.trimItemPage) trimItemPage();
    if (CONFIG.trimCart) trimCart();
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
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData' || m.type === 'attributes') queue(m.target); // attributes: a lazy picture got its address
        else for (const n of m.addedNodes) queue(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src'] });
  }
  if (document.body && document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
});
