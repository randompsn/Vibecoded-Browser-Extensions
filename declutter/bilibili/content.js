/* Declutter - bilibili/content.js
 *
 * Tags what CSS can't find by itself; bilibili/content.css does the hiding
 * and follows the popup switches live.
 *  - <html data-sd-bili-page="home|video|other">
 *  - the 首页 entry in the header, which stays when the others go
 *  - the 创作中心 entry on the right
 *  - feed cards labelled 广告, and game / app cards with a 下载 button
 *    beside videos
 *  - the follower count on the follow button, the "1万点赞" style numbers
 *  - the 热搜 list in the search box
 * Only sets data-sd-* attributes.
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const mark = (el, attr, value = '') => { if (el && el.getAttribute(attr) !== value) el.setAttribute(attr, value); };

  function pageType() {
    if (location.hostname === 'www.bilibili.com') {
      if (/^\/?(index\.html)?$/.test(location.pathname)) return 'home';
      if (/^\/(video|list|bangumi\/play)\//.test(location.pathname)) return 'video';
    }
    return 'other';
  }

  function header() {
    for (const item of document.querySelectorAll('.left-entry .left-entry__item:not([data-sd-bili-seen])')) {
      item.setAttribute('data-sd-bili-seen', '');
      const a = item.querySelector('a');
      const href = a ? a.getAttribute('href') || '' : '';
      // 首页: the logo / home link
      if (/^(https?:)?\/\/www\.bilibili\.com\/?$/.test(href) || textOf(item) === '首页' || item.querySelector('.mini-header__logo, .entry-title svg')) mark(item, 'data-sd-bili-keep');
    }
    for (const item of document.querySelectorAll('.right-entry .right-entry__item:not([data-sd-bili-seen])')) {
      item.setAttribute('data-sd-bili-seen', '');
      if (/^创作中心$/.test(textOf(item)) || item.querySelector('a[href*="member.bilibili.com"]')) mark(item, 'data-sd-bili-nav', 'creator');
    }
  }

  function ads() {
    // feed cards whose stats line says 广告
    for (const s of document.querySelectorAll('.bili-video-card__stats--text, .bili-video-card__info--ad, .bili-video-card__info--creative-ad')) {
      if (!/^广告$/.test(textOf(s)) && !s.matches('.bili-video-card__info--ad, .bili-video-card__info--creative-ad')) continue;
      mark(s.closest('.feed-card, .bili-feed-card, .bili-video-card'), 'data-sd-bili-ad');
    }
    // beside a video: game / app promotions (a 下载 or 预约 button), and cards that link to the ad server
    for (const card of document.querySelectorAll('.rec-list > *:not([data-sd-bili-seen]), .video-page-card-small:not([data-sd-bili-seen])')) {
      card.setAttribute('data-sd-bili-seen', '');
      const btn = [...card.querySelectorAll('button, .btn, a, span, div')].some((b) => b.childElementCount === 0 && /^(下载|预约|立即下载|去看看|立即预约)$/.test(textOf(b)));
      if (btn || card.querySelector('a[href*="cm.bilibili.com"], a[href*="game.bilibili.com"]')) mark(card, 'data-sd-bili-ad');
    }
  }

  function counts() {
    // "关注 540.4万" on the follow button: hide the number only
    for (const el of document.querySelectorAll('.follow-btn *, .up-info-container .follow-btn-inner *, .upinfo-btn-panel *')) {
      if (el.childElementCount === 0 && /^[\d.]+\s*[万亿]?$/.test(textOf(el))) mark(el, 'data-sd-bili-count');
    }
    // When the number is part of the button's own text ("关注 540.4万"), CSS shows this label in its place.
    for (const el of document.querySelectorAll('.follow-btn-inner')) {
      const t = textOf(el);
      const label = t.replace(/\s*[\d.]+\s*[万亿]?\s*$/, '');
      if (label !== t) { mark(el, 'data-sd-bili-count-text'); mark(el, 'data-sd-bili-label', label); }
      else el.removeAttribute('data-sd-bili-count-text');
    }
    // "1万点赞" / "1.2万粉丝" tags on cards
    for (const el of document.querySelectorAll('.bili-video-card__info--icon-text, .bili-video-card__info--rcmd-text')) {
      if (/[\d.]+\s*[万亿]?\s*(点赞|粉丝|播放|弹幕)/.test(textOf(el))) mark(el, 'data-sd-bili-badge');
    }
  }

  function trending() {
    for (const h of document.querySelectorAll('.search-panel *, .search-panel-popover *')) {
      if (h.childElementCount > 1) continue;
      if (/^(bilibili热搜|哔哩哔哩热搜|热搜)$/.test(textOf(h))) {
        let box = h;
        for (let i = 0; i < 4 && box.parentElement && !box.parentElement.matches('.search-panel, .search-panel-popover'); i++) box = box.parentElement;
        mark(box, 'data-sd-bili-trend');
      }
    }
  }

  // The search box's placeholder is a trending search ("又见雨刃？…"): show a plain one while biliTrending is on.
  const off = (key) => (root.getAttribute('data-sd-off') || '').split(' ').includes(key);
  function placeholder() {
    for (const inp of document.querySelectorAll('.nav-search-input, .center-search__bar input, input.search-input-el')) {
      const cur = inp.getAttribute('placeholder') || '';
      if (!off('biliTrending')) {
        if (cur !== '搜索') { inp.setAttribute('data-sd-bili-ph', cur); inp.setAttribute('placeholder', '搜索'); }
      } else if (inp.hasAttribute('data-sd-bili-ph')) {
        inp.setAttribute('placeholder', inp.getAttribute('data-sd-bili-ph'));
        inp.removeAttribute('data-sd-bili-ph');
      }
    }
  }

  function sweep() {
    mark(root, 'data-sd-bili-page', pageType());
    header();
    ads();
    counts();
    trending();
    placeholder();
  }

  let timer = 0;
  const queue = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 150); };
  function start() {
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder'] });
    new MutationObserver(queue).observe(root, { attributes: true, attributeFilter: ['data-sd-off'] });
    let last = location.href;
    setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 300);
  }
  mark(root, 'data-sd-bili-page', pageType());
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
