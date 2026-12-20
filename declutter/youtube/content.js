/* Declutter - youtube/content.js
 *
 *  - skips video ads: presses "Skip" as soon as it appears, and jumps
 *    unskippable ones to their end
 *  - turns autoplay (the next video) off once per page
 *  - tags the "Shorts" chip / filter and mixed-in search shelves for content.css
 *  - unread counts out of the tab title ("(7) Subscriptions - YouTube")
 * Only sets data-sd-* attributes and presses YouTube's own buttons.
 */
(() => {
  'use strict';

  const off = (key) => (document.documentElement.getAttribute('data-sd-off') || '').split(' ').includes(key);

  /* ---------------- ads in the player ---------------- */

  const SKIP = '.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button-slot button';
  function ads() {
    const player = document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting');
    if (!player || off('ytAds')) return;
    const skip = player.querySelector(SKIP);
    if (skip) skip.click();
    // Jump to the ad's end. The sound setting is left alone: YouTube remembers
    // a mute as your own choice and would keep later videos silent.
    const v = player.querySelector('video');
    if (v && Number.isFinite(v.duration) && v.duration > 0 && v.currentTime < v.duration - 0.1) v.currentTime = v.duration - 0.1;
  }

  // Version 1.0 muted ads, and YouTube saved that as your setting. Undo it
  // once: the first time a video is found muted, press the speaker button.
  let unmuteChecked = false;
  function unmuteOnce() {
    if (unmuteChecked || location.pathname !== '/watch') return;
    const player = document.querySelector('.html5-video-player');
    const v = player && player.querySelector('video');
    const button = player && player.querySelector('.ytp-mute-button');
    if (!v || !button || !v.duration || player.matches('.ad-showing, .ad-interrupting')) return;
    unmuteChecked = true;
    try {
      chrome.storage.local.get({ sdYtUnmuted: false }, (s) => {
        if (s.sdYtUnmuted) return;
        if (v.muted) button.click();
        chrome.storage.local.set({ sdYtUnmuted: true });
      });
    } catch (e) { /* extension reloaded */ }
  }

  /* ---------------- autoplay ---------------- */

  let autoplayDone = '';
  function autoplay() {
    if ((off('ytRelated') && off('ytAutoplay')) || location.pathname !== '/watch') return;
    const b = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
    if (b && autoplayDone !== location.href) {
      autoplayDone = location.href;
      b.click();
    }
  }

  /* ---------------- Shorts chips, search shelves ---------------- */

  const SHORTS = /^(Shorts|Ask YouTube|短视频|短片|ショート)$/i;
  const SHELF = /^(People also (watched|search for)|For you|Previously watched|From related searches|Channels new to you|Latest from|Most relevant|Explore more|为你推荐|其他用户还观看了)/i;
  function tags() {
    for (const c of document.querySelectorAll('yt-chip-cloud-chip-renderer:not([data-sd-seen]), ytd-search-filter-renderer:not([data-sd-seen]), chip-shape:not([data-sd-seen])')) {
      c.setAttribute('data-sd-seen', '');
      if (SHORTS.test(c.textContent.trim())) c.setAttribute('data-sd-yt-shorts', '');
    }
    if (location.pathname === '/results') {
      for (const s of document.querySelectorAll('ytd-search ytd-item-section-renderer > #contents > *:not([data-sd-seen]):not(ytd-video-renderer, ytd-channel-renderer, ytd-playlist-renderer, yt-lockup-view-model, ytd-radio-renderer)')) {
        const h = s.querySelector('#title, h2, .yt-shelf-header-layout__title');
        if (!h) continue;
        s.setAttribute('data-sd-seen', '');
        if (SHELF.test(h.textContent.trim())) s.setAttribute('data-sd-yt-searchshelf', '');
      }
    }
  }

  /* ---------------- counts, extra buttons ---------------- */

  const COUNT = /(^|\s)(views?|watching|waiting|subscribers?|hype points?|次观看|人正在观看|位订阅者|回視聴)$/i;
  const EXTRA = /^(Hype|Thanks|Clip|Download|Ask|Save to playlist|Join|Shop|Remix)$/i;
  function counts() {
    // "13K views" in the line under a video's title, anywhere videos are listed
    for (const el of document.querySelectorAll(
      ':is(.yt-content-metadata-view-model__metadata-text, .ytContentMetadataViewModelMetadataText, ytd-video-meta-block #metadata-line > span, .inline-metadata-item, #metadata-line > span, yt-formatted-string#info > *, yt-formatted-string#info a, #view-count, ytd-watch-info-text span):not([data-sd-cnt])')) {
      el.setAttribute('data-sd-cnt', '');
      if (el.childElementCount > 1) continue;
      const t = el.textContent.trim();
      if (t.length <= 40 && COUNT.test(t)) el.setAttribute('data-sd-yt-count', '');
    }
    // Hype, Thanks, Clip, Download … beside Like and Share
    for (const b of document.querySelectorAll('ytd-watch-metadata #actions :is(yt-button-view-model, ytd-button-renderer, ytd-download-button-renderer):not([data-sd-seen])')) {
      const btn = b.querySelector('button');
      const label = btn ? (btn.getAttribute('aria-label') || btn.textContent).trim() : '';
      if (!label) continue;
      b.setAttribute('data-sd-seen', '');
      if (EXTRA.test(label) || b.matches('ytd-download-button-renderer')) b.setAttribute('data-sd-yt-extra', '');
    }
  }

  /* ---------------- tab title ---------------- */

  function title() {
    const t = document.title;
    const clean = t.replace(/^\(\d+\+?\)\s*/, '');
    if (clean !== t) document.title = clean;
  }

  // Theater mode on every video (UnTrap's "auto theater"). Pressed once per video.
  let theaterFor = '';
  function theater() {
    if (off('ytTheater') || location.pathname !== '/watch') return;
    const flexy = document.querySelector('ytd-watch-flexy');
    const id = new URLSearchParams(location.search).get('v') || '';
    if (!flexy || theaterFor === id) return;
    if (flexy.hasAttribute('theater') || flexy.hasAttribute('fullscreen')) { theaterFor = id; return; }
    const btn = document.querySelector('.ytp-size-button');
    if (btn) { btn.click(); theaterFor = id; }
  }

  // "Premiere" / "Upcoming" labels that are only text.
  function liveTags() {
    for (const b of document.querySelectorAll('badge-shape, .badge-shape-wiz, ytd-badge-supported-renderer, ytd-thumbnail-overlay-time-status-renderer')) {
      if (/^(LIVE|PREMIERE|UPCOMING|直播|首播|即将开始)$/i.test(b.textContent.trim())) b.setAttribute('data-sd-yt-live', '');
    }
  }

  /* ---------------- added in 2.9.0 (UnTrap options) ---------------- */

  // Upload dates ("3 days ago", "Streamed 2 weeks ago") in lists and under videos
  const DATE = /^(streamed |premiered |scheduled for )?(\d+ ?(seconds?|minutes?|hours?|days?|weeks?|months?|years?|s|sec|mins?|h|hr|d|w|wk|mo|y|yr) ago|[A-Z][a-z]{2} \d{1,2}, \d{4})$/i;
  function dates() {
    for (const el of document.querySelectorAll('#metadata-line span, .yt-content-metadata-view-model__metadata-text, .ytContentMetadataViewModelMetadataText, ytd-watch-info-text span, #info-strings yt-formatted-string, ytd-video-primary-info-renderer #info span')) {
      if (!el.hasAttribute('data-sd-yt-date') && DATE.test(el.textContent.trim())) el.setAttribute('data-sd-yt-date', '');
    }
  }

  // Home: only the first row of videos
  function firstRow() {
    const grid = document.querySelector('ytd-browse[page-subtype="home"] ytd-rich-grid-renderer #contents');
    if (!grid) return;
    const items = [...grid.querySelectorAll(':scope > ytd-rich-item-renderer, :scope > ytd-rich-grid-row')];
    const top = items.length && items[0].offsetTop;
    for (const it of items) {
      const later = it.offsetTop > top + 5;
      if (later !== it.hasAttribute('data-sd-yt-later')) it.toggleAttribute('data-sd-yt-later', later);
    }
  }

  // Chapters open beside the video, once per video
  let chaptersDone = '';
  function chapters() {
    if (off('ytChapters') || location.pathname !== '/watch' || chaptersDone === location.href) return;
    const panel = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-macro-markers-description-chapters"], ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-macro-markers-auto-chapters"]');
    if (!panel) return;
    chaptersDone = location.href;
    panel.setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED');
  }

  // Your blocked words and channels (set in the popup)
  let blockWords = [], blockChannels = [];
  const lower = (a) => (Array.isArray(a) ? a : []).map((x) => String(x).trim().toLowerCase()).filter(Boolean);
  try {
    // YouTube's own lists plus the lists shared by every site
    const load = () => chrome.storage.local.get({ ytBlockWords: [], ytBlockChannels: [], sdBlockWords: [], sdBlockUsers: [] }, (v) => {
      blockWords = lower([...v.ytBlockWords, ...v.sdBlockWords]);
      blockChannels = lower([...v.ytBlockChannels, ...v.sdBlockUsers]);
      block(true);
    });
    load();
    chrome.storage.onChanged.addListener((c) => { if (c.ytBlockWords || c.ytBlockChannels || c.sdBlockWords || c.sdBlockUsers) load(); });
  } catch (e) { /* extension reloaded */ }
  const ITEMS = 'ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-renderer, ytd-channel-renderer, yt-lockup-view-model, ytd-reel-item-renderer, ytm-shorts-lockup-view-model';
  function block(all) {
    for (const it of document.querySelectorAll(ITEMS)) {
      if (it.parentElement && it.parentElement.closest(ITEMS)) continue;
      const titleEl = it.querySelector('#video-title, #title, h3, .yt-lockup-metadata-view-model__title, a[title]');
      const title = ((titleEl && (titleEl.getAttribute('title') || titleEl.textContent)) || '').toLowerCase();
      const chEl = it.querySelector('ytd-channel-name, #channel-name, .yt-content-metadata-view-model__metadata-row a, a[href^="/@"]');
      const ch = ((chEl && chEl.textContent) || '').trim().toLowerCase();
      const hit = (blockWords.length && blockWords.some((w) => title.includes(w))) ||
        (blockChannels.length && ch && blockChannels.some((c) => ch === c || ch === c.replace(/^@/, '') || ('@' + ch) === c));
      it.toggleAttribute('data-sd-yt-blocked', !!hit);
    }
  }

  function run() {
    dates();
    firstRow();
    chapters();
    if (blockWords.length || blockChannels.length) block(true);
    theater();
    liveTags();
    ads();
    unmuteOnce();
    autoplay();
    tags();
    counts();
    title();
  }

  let timer = 0;
  const queue = () => {
    if (!timer) timer = setTimeout(() => { timer = 0; run(); }, 120);
  };
  function start() {
    run();
    new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
    // Ads can start between DOM changes too.
    setInterval(ads, 500);
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
