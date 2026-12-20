/* Declutter - google/content.js
 * On Google Search, marks the AI Overview, sponsored blocks, "People also
 * ask" and other boxes by their headings. Only sets data-sd-* attributes.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const off = (key) => (root.getAttribute('data-sd-off') || '').split(' ').includes(key);
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const mark = (el, attr, value = '') => { if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value); };
  // The block a short heading belongs to: grow while the parent still holds only this block's content.
  function blockOf(el, stop, maxUp = 8) {
    let box = el;
    for (let i = 0; i < maxUp && box.parentElement; i++) {
      const p = box.parentElement;
      if (p.matches(stop)) break;
      box = p;
    }
    return box;
  }
  function headings(sel, re, attr, stop, maxUp) {
    for (const h of document.querySelectorAll(sel)) {
      if (h.childElementCount > 2) continue;
      const t = textOf(h);
      if (t && t.length <= 60 && re.test(t)) mark(blockOf(h, stop, maxUp), attr);
    }
  }
  function drive(sweep) {
    let timer = 0;
    const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 200); };
    const start = () => {
      sweep();
      new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
      let last = location.href;
      setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 400);
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
  }

  const pageType = () => (location.pathname === '/search' ? 'search' : /^\/(webhp)?$/.test(location.pathname) ? 'home' : 'other');
  // A result-level block: grow from the heading until the next step up would
  // take in an ordinary search result (or reach the results column).
  const STOP = '#rso, #center_col, #rcnt, #search, #botstuff, #res, #main, body';
  const ORG = '.tF2Cxc, .yuRUbf, [data-snc], .g:not(.g-blk)';
  const orgIn = (e) => e.querySelectorAll(ORG).length;
  function boxOf(el) {
    let box = el;
    for (let i = 0; i < 14 && box.parentElement; i++) {
      const p = box.parentElement;
      if (p.matches(STOP) || orgIn(p) > orgIn(box)) break;
      box = p;
    }
    return box;
  }
  function find(sel, re, attr) {
    for (const h of document.querySelectorAll(sel)) {
      if (h.childElementCount > 2 || h.closest('[role="navigation"], #hdtb, #top_nav, [role="listbox"], [' + attr + ']')) continue;
      const t = textOf(h);
      if (t && t.length <= 60 && re.test(t)) mark(boxOf(h), attr);
    }
  }
  function sweep() {
    const page = pageType();
    mark(root, 'data-sd-g-page', page);
    headings('[role="presentation"] div, [role="listbox"] div, ul[role="listbox"] li', /^(Trending searches|Trending|热门搜索|話題の検索キーワード)$/i, 'data-sd-g-trend', 'form', 6);
    if (page !== 'search') return;
    find('h1, h2, h3, [role="heading"], span, div.Fzsovc', /^(AI Overview|AI 概览|AI による概要|Search Labs \| AI Overview)$/i, 'data-sd-g-ai');
    find('[role="heading"], h2, h3, span', /^(People also ask|相关问题|他の人はこちらも質問)$/i, 'data-sd-g-paa');
    find('[role="heading"], h2, h3, span', /^(Top stories|Short videos|Discussions and forums|Things to know|People also search for|People also search|What people are saying|Perspectives|Related searches|More to know|热门新闻|短视频|相关搜索)$/i, 'data-sd-g-box');
    find('span, div', /^(Sponsored|Sponsored results|赞助商|广告|スポンサー)$/i, 'data-sd-g-ad');
  }
  drive(sweep);
})();
