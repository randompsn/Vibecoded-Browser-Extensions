/* Declutter - shop/engine.js
 *
 * Shared by the smaller shopping sites (Etsy, AliExpress, Walmart, Target).
 * Each site's content.js calls sdShop({...}) with its own selectors and
 * words; this only tags elements with data-sd-shop-* attributes, and the
 * site's content.css hides or grays what is tagged, keyed to the popup
 * switches (so they follow the popup without a reload).
 *   data-sd-shop-page   on <html>: "search", "item", "cart" or "other"
 *   data-sd-shop-ad     a sponsored result (the whole card)
 *   data-sd-shop-badge  "Bestseller", "1k+ bought", "Only 3 left", …
 *   data-sd-shop-was    a crossed-out / "was" price, "% off", "Save $…"
 *   data-sd-shop-rec    a recommendation block found by its heading
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const mark = (el, attr, value = '') => { if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value); };

  const AD = /^(sponsored|ad|ads|ad by .{1,40}|ad from shop .{1,40}|promoted|patrocinado|anuncio)$/i;
  const BADGE = /^(best ?seller|#\d+ best ?seller.*|top ?seller|popular now|popular pick|overall pick|highly rated|trending( now)?|hot( deal)?|limited time( deal)?|deal of the day|lightning deal|low (in )?stock|only \d+ left.*|almost gone.*|selling fast|[\d.,]+[kK]?\+? (bought|sold|orders?)( in| since)? .{0,30}|[\d.,]+[kK]?\+? sold|in [\d.,]+\+? (carts|baskets)|[\d.,]+\+? people have this in their carts?|star seller|etsy'?s pick|choice|top selling|new arrival|clearance|rollback|reduced price|sale)$/i;
  const WAS = /^(was|reg\.?|list( price)?|original price|typical price|compare at)\b.*\$|^(\(?-?\d{1,2}% off\)?|-\d{1,2}%|save \$[\d.,]+.*|\$[\d.,]+ saved|you save.*)$/i;
  const REC = /^(you may also like|you might also like|similar items.*|more (items )?(like this|from this shop|to consider|to explore)|customers (also )?(bought|viewed|considered).*|frequently bought together|recommended for you|recommended( items)?|inspired by your .*|recently viewed.*|people also (bought|viewed|searched)|related searches|explore related searches|sponsored items.*|deals based on .*|popular (items|right now).*|shop more (items|similar).*|more to love|top picks.*|best sellers.*|trending .*)$/i;

  // Delivery and ride sites (cfg.delivery): promotions, membership upsells and ratings
  const PROMO = /^(\$?\d+% off.*|buy 1,? get 1.*|bogo.*|spend \$\d+.*|save \$\d+.*|\$\d+(\.\d\d)? off.*|free (item|delivery).*|\$0 delivery fee.*|offers? available|promotions?|top offer|deal|deals|limited[- ]time offer.*|.*(off|savings) (your|on your) (next|first) (order|ride|trip).*)$/i;
  const UPSELL = /^(uber one|dashpass|lyft pink|grubhub\+|instacart\+|walmart\+|prime|.*(try|join|get|start|unlock) (uber one|dashpass|lyft pink|grubhub\+|instacart\+).*|.*(members|member price|member benefit|membership).*|.*free trial.*)$/i;
  const RATING = /^(\d{1,3}% ?\(\d[\d,.]*[kK+]*\)|\d\.\d ?\(?\d[\d,.]*[kK+]*\+?\)? ?(ratings?|reviews?)?|\d\.\d ?★?|\(\d[\d,.]*[kK+]*\+?\)|[\d,.]+[kK+]* ratings?)$/i;
  const DELIVERY_REC = /^(featured( items)?|recommended( for you| items)?|popular( items| near you| right now| dishes| with others)?|most popular|trending.*|fastest near you|national favorites|local favorites|under \$\d+.*|top (dishes|rated|picks|restaurants).*|new on .*|complete your (meal|order)|people also (ordered|bought|added)|frequently bought together|add to your order|you might also like|picked for you|order again|reorder|because you ordered .*|inspired by .*|suggested.*|try something new|.* near you)$/i;

  self.sdShop = function (cfg) {
    const leaves = (scope) => [...scope.querySelectorAll('span, p, div, strong, b, em, small, li, a, h3, h4, h5, label')]
      .filter((e) => e.childElementCount <= 1);
    // The smallest box around a short label that holds only that label (a pill, a line)
    const pill = (el, card) => {
      let box = el; const t = textOf(el);
      while (box.parentElement && box.parentElement !== card && textOf(box.parentElement) === t &&
        !box.parentElement.querySelector('img, picture, video, canvas, button, a[href]')) box = box.parentElement;
      return box;
    };
    // The grid cell around a card, so a hidden ad leaves no gap
    function adBox(card) {
      if (cfg.adBox) return card.closest(cfg.adBox) || card;
      let box = card;
      while (box.parentElement && box.parentElement.children.length === 1 && !box.parentElement.matches('main, body')) box = box.parentElement;
      return box;
    }
    function tagDelivery(el, t, scope) {
      if (PROMO.test(t)) mark(pill(el, scope), 'data-sd-shop-promo');
      else if (UPSELL.test(t)) {
        // a whole banner when the label sits in one, else the label
        const banner = el.closest('[role="banner"], aside, [class*="banner" i], [data-testid*="banner" i], [data-testid*="upsell" i], [data-testid*="membership" i]');
        mark(banner && banner !== scope && !banner.matches('header') ? banner : pill(el, scope), 'data-sd-shop-upsell');
      } else if (RATING.test(t)) mark(pill(el, scope), 'data-sd-shop-rating');
    }
    function blockOf(h) {
      const stop = cfg.recStop || 'main, body, #content, [role="main"]';
      let box = h;
      for (let i = 0; i < 8 && box.parentElement; i++) {
        const p = box.parentElement;
        if (p.matches(stop) || (cfg.mainCards && p.querySelector(cfg.mainCards))) break;
        // another section's heading or the page title: the parent is more than this block
        if ([...p.querySelectorAll('h1, h2')].some((x) => !box.contains(x))) break;
        box = p;
      }
      return box;
    }
    /* ---------- price rounding (2.12.0) ---------- */
    // Prices of $1 and up round UP to the next $0.25 ("$21.99" -> "$22.00"),
    // with a "≈" tag that shows the real price on hover. Cart and checkout
    // pages, "was" prices, discounts ("$5 off", "Save $3") and form fields
    // keep their exact numbers. Turning the switch off puts the originals back.
    const changed = new Map(); // text node -> original text
    const mine = new WeakMap(); // text node -> the text this wrote
    const off = (name) => (root.getAttribute('data-sd-off') || '').split(' ').includes(name);
    function roundNum(intStr, fracStr) {
      const intVal = parseInt(intStr.replace(/,/g, ''), 10);
      if (Number.isNaN(intVal) || intVal < 1) return null;
      const exact = parseInt(((fracStr || '') + '00').slice(0, 2), 10);
      let cents = Math.ceil(exact / 25) * 25, whole = intVal;
      if (cents >= 100) { whole += 1; cents = 0; }
      const jump = whole * 100 + cents - (intVal * 100 + exact);
      if (jump === 0) return null;
      const w = intStr.includes(',') ? whole.toLocaleString('en-US') : String(whole);
      return { whole: w, cents: String(cents).padStart(2, '0'), jump };
    }
    const MONEY = /\$\s?(\d[\d,]*)(?:\.(\d{1,2}))?(?![\d%])/g;
    const NOT_A_PRICE = /\b(off|save|saved|savings|you save|was|reg\.?|list|coupon|cash ?back|credit|reward|earn)\b|%/i;
    // words right before or after a number that make it a discount, not a price
    const BEFORE = /\b(save|saved|savings|you save|was|reg\.?|regular|list|coupon|earn|credit|reward|rewards|cash ?back)\b[^$\d]*$/i;
    const AFTER = /^\s*(off|back|cash ?back|in rewards|credit|%)/i;
    function notAPrice(el, text) {
      const ctx = textOf(el.parentElement || el);
      const at = ctx.indexOf(text.trim());
      if (at === -1) return ctx.length < 60 && NOT_A_PRICE.test(ctx);
      return BEFORE.test(ctx.slice(Math.max(0, at - 24), at)) || AFTER.test(ctx.slice(at + text.trim().length, at + text.trim().length + 16));
    }
    const SKIP = 'script, style, noscript, textarea, input, select, option, [contenteditable="true"], [data-sd-shop-was], s, del, strike';
    function setText(t, v) {
      if (!changed.has(t) || mine.get(t) !== t.data) changed.set(t, t.data); // the site may have rewritten it
      t.data = v; mine.set(t, v);
    }
    function tag(el, real) { if (el && !el.hasAttribute('data-sd-shop-orig')) el.setAttribute('data-sd-shop-orig', real); }
    function roundPrices() {
      const scope = document.body;
      // 1. a price split over several elements: "$" "6" "48" or "$" "4" "." "39"
      for (const box of scope.querySelectorAll(cfg.splitPrice || 'span, div')) {
        const kids = box.children;
        if (kids.length < 2 || kids.length > 6 || box.closest(SKIP)) continue;
        // AliExpress keeps a whole "$7.15" copy for screen readers next to the pieces
        const pieces = [...kids].filter((k) => !/\$\s?\d[\d,]*\.\d{2}/.test(k.textContent));
        const txt = pieces.map((k) => k.textContent).join('').replace(/\s+/g, '');
        if (pieces.length < 2 || txt.length > 14 || !/^\$\d[\d,]*\.?\d{2}$/.test(txt) || /^\$\d+\.\d{2}$/.test(txt) && pieces.some((k) => /\$\d/.test(k.textContent))) continue;
        const parts = pieces.filter((k) => !k.children.length && /\d/.test(k.textContent));
        if (parts.length !== 2) continue;
        const [wEl, cEl] = parts;
        const w = wEl.textContent.trim(), c = cEl.textContent.trim();
        if (!/^\d[\d,]*$/.test(w) || !/^\d{2}$/.test(c) || mine.get(wEl.firstChild) === wEl.textContent) continue;
        const r = roundNum(w, c);
        if (!r) continue;
        const wt = [...wEl.childNodes].find((n) => n.nodeType === 3), ct = [...cEl.childNodes].find((n) => n.nodeType === 3);
        if (!wt || !ct) continue;
        setText(wt, wt.data.replace(w, r.whole)); setText(ct, ct.data.replace(c, r.cents));
        if (r.jump >= 2) tag(box, '$' + w + '.' + c);
      }
      // 1b. the sign in its own element, the number in the next: <span>$</span><span>14.95</span> (Etsy)
      const numWalker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.data.length < 16 && /^\s*\d[\d,]*(\.\d{1,2})?\s*$/.test(n.data) && mine.get(n) !== n.data ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
      });
      const nums = [];
      for (let n = numWalker.nextNode(); n; n = numWalker.nextNode()) nums.push(n);
      for (const t of nums) {
        const el = t.parentElement;
        if (!el || el.closest(SKIP) || el.firstChild !== t) continue;
        const prev = t.previousSibling || el.previousSibling;
        const sign = prev && (prev.nodeType === 3 ? prev.data : prev.textContent);
        if (!sign || !/\$\s*$/.test(sign) || sign.trim().length > 4) continue;
        const box = el.parentElement || el;
        if (notAPrice(box, textOf(box))) continue;
        const m = /(\d[\d,]*)(?:\.(\d{1,2}))?/.exec(t.data);
        const r = roundNum(m[1], m[2]);
        if (!r) continue;
        const real = '$' + t.data.trim();
        setText(t, t.data.replace(m[0], r.whole + (m[2] !== undefined || r.cents !== '00' ? '.' + r.cents : '')));
        if (r.jump >= 2) tag(box, real);
      }
      // 2. prices written out in a text: "$21.99", "US $9.49", "$21.00 • 100% (37)", "from $6.48 – $12.96"
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.data.indexOf('$') === -1 || n.data.length > 140 || mine.get(n) === n.data ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_ACCEPT)
      });
      const nodes = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
      for (const t of nodes) {
        const el = t.parentElement;
        if (!el || el.closest(SKIP)) continue;
        if (NOT_A_PRICE.test(t.data) || notAPrice(el, t.data)) continue;
        let maxJump = 0;
        const out = t.data.replace(MONEY, (all, i, f) => {
          const r = roundNum(i, f);
          if (!r) return all;
          maxJump = Math.max(maxJump, r.jump);
          return all.replace(/\d[\d,]*(\.\d{1,2})?/, r.whole + (f !== undefined || r.cents !== '00' ? '.' + r.cents : ''));
        });
        if (out !== t.data) { const real = t.data.trim(); setText(t, out); if (maxJump >= 2 && real.length < 40) tag(el, real); }
      }
    }
    function restorePrices() {
      for (const [t, v] of changed) if (t.isConnected) t.data = v;
      changed.clear();
      for (const el of document.querySelectorAll('[data-sd-shop-orig]')) el.removeAttribute('data-sd-shop-orig');
    }

    function sweep() {
      const page = (cfg.pageType && cfg.pageType()) || 'other';
      if (cfg.pricesKey) {
        if (page === 'cart' || off(cfg.pricesKey)) { if (changed.size) restorePrices(); }
        else roundPrices();
      }
      mark(root, 'data-sd-shop-page', page);
      const cards = cfg.card ? document.querySelectorAll(cfg.card) : [];
      for (const card of cards) {
        if (card.hasAttribute('data-sd-shop-seen') && card.getAttribute('data-sd-shop-seen') === String(card.textContent.length)) continue;
        mark(card, 'data-sd-shop-seen', String(card.textContent.length));
        for (const el of leaves(card)) {
          const t = textOf(el);
          if (!t || t.length > 60) continue;
          if (AD.test(t) || (cfg.adRe && cfg.adRe.test(t))) { mark(adBox(card), 'data-sd-shop-ad'); continue; }
          if (BADGE.test(t) || (cfg.badgeRe && cfg.badgeRe.test(t))) { mark(pill(el, card), 'data-sd-shop-badge'); continue; }
          if (WAS.test(t)) { mark(pill(el, card), 'data-sd-shop-was'); continue; }
          if (cfg.delivery) tagDelivery(el, t, card);
        }
        // crossed-out prices
        for (const el of card.querySelectorAll('s, del, strike, [class*="strike" i], [class*="original" i], [class*="was-price" i]')) {
          if (/\d/.test(textOf(el)) && textOf(el).length < 40) mark(el, 'data-sd-shop-was');
        }
      }
      if (page === 'item' || page === 'cart' || page === 'other') {
        const scope = document.querySelector(cfg.itemScope || 'main') || document.body;
        for (const el of leaves(scope)) {
          if (el.closest(cfg.card || '#none')) continue;
          const t = textOf(el);
          if (!t || t.length > 60) continue;
          if (BADGE.test(t) || (cfg.badgeRe && cfg.badgeRe.test(t))) mark(pill(el, scope), 'data-sd-shop-badge');
          else if (WAS.test(t)) mark(pill(el, scope), 'data-sd-shop-was');
          else if (cfg.delivery) {
            tagDelivery(el, t, scope);
            // a sponsored store or item outside a known card: hide its tile
            if (AD.test(t)) { const tile = el.closest(cfg.tile || 'li, article, [role="listitem"]'); if (tile && tile !== scope) mark(tile, 'data-sd-shop-ad'); }
          }
        }
      }
      for (const h of document.querySelectorAll('h1, h2, h3, [role="heading"], ' + (cfg.headings || 'h4'))) {
        if (h.closest('[data-sd-shop-rec]') || h.closest('header, nav')) continue;
        const t = textOf(h);
        if (t && t.length <= 70 && (REC.test(t) || (cfg.recRe && cfg.recRe.test(t)) || (cfg.delivery && DELIVERY_REC.test(t)))) mark(blockOf(h), 'data-sd-shop-rec');
        else if (cfg.delivery && t && t.length <= 70 && (PROMO.test(t) || /^(deals|offers|promotions|.*deals( for you| near you)?|.*offers( for you)?)$/i.test(t))) mark(blockOf(h), 'data-sd-shop-promo');
        else if (cfg.delivery && t && t.length <= 90 && UPSELL.test(t)) mark(blockOf(h), 'data-sd-shop-upsell');
      }
      if (cfg.sweep) cfg.sweep({ mark, textOf, page });
    }
    let timer = 0;
    const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 250); };
    const start = () => {
      sweep();
      new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
      let last = location.href;
      setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 500);
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
  };
})();
