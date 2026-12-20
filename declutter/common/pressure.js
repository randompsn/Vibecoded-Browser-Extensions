/* Declutter - common/pressure.js (2.20.0): urgency on shopping sites.
 * Hides "only 3 left", countdown timers, "ends in", "N people viewing",
 * "N bought in past month", "selling fast" and the like, plus "Frequently
 * bought together" and bundle boxes. Switch: <site>Pressure (live).
 * Works by text, so it keeps working when a site changes its layout.
 */
(() => {
  'use strict';
  if (self.__sdPressure) return;
  self.__sdPressure = true;
  const root = document.documentElement;
  const host = location.hostname;
  const SITE = /amazon\./.test(host) ? 'amazon' : /ebay\./.test(host) ? 'ebay' : /temu\./.test(host) ? 'temu'
    : /(sayweee|weee|masgusto)\./.test(host) ? 'weee' : /etsy\./.test(host) ? 'etsy' : /walmart\./.test(host) ? 'walmart'
    : /target\./.test(host) ? 'target' : /aliexpress\./.test(host) ? 'aliexpress' : '';
  if (!SITE) return;
  const KEY = SITE + 'Pressure';
  const on = () => !(root.getAttribute('data-sd-off') || '').split(' ').includes(KEY);

  const URGENT = [
    /\bonly \d+ left\b/i, /\b\d+ left in stock\b/i, /\blow (in )?stock\b/i, /\balmost (gone|sold out)\b/i, /\bselling (out )?fast\b/i,
    /\b\d[\d,.]*\s*k?\+? (people )?(are )?(viewing|looking at|watching)( this| it)?( now)?\b/i,
    /\b\d[\d,.]*\s*k?\+? (people |others )?(have this in (their|a) (cart|basket)s?|in \d+ (carts|baskets))\b/i,
    /\bin \d+ (people's )?(carts|baskets)\b/i,
    /\b\d[\d,.]*\s*[km]?\+? (bought|sold) (in (the )?(past|last)|this|today)\b/i,
    /\b(deal|sale|offer|promotion|price) ends\b/i, /\bends in\b/i, /\blimited[- ]time (deal|offer)\b/i, /\blightning deal\b/i,
    /\bhurry\b/i, /\blast chance\b/i, /\bdon'?t miss (out|it)\b/i, /\b\d+% claimed\b/i,
    /^\s*\d{1,2}:\d{2}:\d{2}\s*$/, /^\s*\d+\s*[hd]\s*:?\s*\d+\s*m(in)?\b/i
  ];
  const BOX_TITLES = /^(frequently bought together|customers (who|also) (bought|viewed)|bundle (and|&) save|buy it with|complete the look|often bought together|pairs well with|people also bought)\b/i;
  const FBT = '#sims-fbt, #similarities_feature_div, #frequentlyBoughtTogether_feature_div, [data-feature-name="sims-fbt"], [data-feature-name="frequentlyBoughtTogether"]';

  let wasActive = false;
  // `added`: the elements added since last time (null = the whole page)
  function sweep(added) {
    const active = on();
    if (!active) {
      if (wasActive) for (const el of document.querySelectorAll('[data-sd-pressure]')) el.removeAttribute('data-sd-pressure');
      wasActive = false;
      return;
    }
    if (!wasActive) added = null; // just switched on: everything
    wasActive = true;
    for (const el of document.querySelectorAll(FBT)) el.setAttribute('data-sd-pressure', '');
    const roots = added ? added.filter((el) => el.isConnected && !added.some((o) => o !== el && o.contains(el))) : [document.body];
    const marks = new Set();
    for (const r of roots) scan(r, marks);
    for (const el of marks) el.setAttribute('data-sd-pressure', '');
  }
  function scan(rootEl, marks) {
    // a short added element may itself be the notice
    const walk = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const t = n.nodeValue;
      if (!t || t.length > 120 || !/[a-z0-9]/i.test(t)) continue;
      let el = n.parentElement;
      if (!el || el.closest('[data-sd-pressure], script, style, input, textarea, [contenteditable]')) continue;
      const norm = (x) => (x.textContent || '').replace(/\s+/g, ' ').trim();
      // The smallest element (up to 3 levels up) whose whole text is a notice:
      // a notice split over several tags ("Only <b>3</b> left") still counts,
      // and a container whose text runs other labels together is not used.
      let hit = null;
      for (let cur = el, i = 0; cur && cur !== document.body && i < 3; cur = cur.parentElement, i++) {
        const txt = norm(cur);
        if (txt.length > 90) break;
        if (URGENT.some((r) => r.test(txt))) { hit = cur; break; }
      }
      if (hit) {
        // and the wrappers around it that hold nothing else (no product name, link or button)
        while (hit.parentElement && hit.parentElement !== document.body && norm(hit.parentElement) === norm(hit) &&
               !hit.parentElement.querySelector('img, a[href], button')) hit = hit.parentElement;
        marks.add(hit);
        continue;
      }
      const line = norm(el);
      if (line.length > 90) continue;
      if (BOX_TITLES.test(line) && /^H[1-6]$|^SPAN$|^DIV$/.test(el.tagName)) {
        const box = el.closest('[data-feature-name], [id$="_feature_div"], section, [data-testid*="carousel" i], [class*="carousel" i]');
        if (box && box !== document.body && (box.textContent || '').length < 6000) marks.add(box);
      }
    }
  }
  let timer = 0;
  let kick = null;
  const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(null); }, 1200); };
  try { chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.sdOff) setTimeout(() => (kick ? kick() : sweep(null)), 0); }); } catch (e) { /* reloaded */ }
  const start = () => {
    if (self.sdWatch) { kick = self.sdWatch((added) => sweep(added), { min: 1000 }); return; }
    sweep(null);
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
