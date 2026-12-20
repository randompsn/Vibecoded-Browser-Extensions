/* Declutter - youtube/extras.js (2.20.0)
 *   ytMinLength     hide videos shorter than ytMinMinutes (storage) in feeds,
 *                   search and suggestions; live streams have no length and stay
 *   ytChannelVideos a channel opens on its Videos tab (newest first)
 * Both follow their switches without a reload (<html data-sd-off>).
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = (k) => !(root.getAttribute('data-sd-off') || '').split(' ').includes(k);

  /* ---------- channels open on Videos ---------- */
  // /@name, /@name/featured, /channel/ID, /c/name, /user/name -> …/videos
  const CHANNEL_HOME = /^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)(\/featured)?\/?$/;
  function channelVideos() {
    if (!on('ytChannelVideos')) return;
    const m = CHANNEL_HOME.exec(location.pathname);
    if (m) location.replace(location.origin + '/' + m[1] + '/videos' + location.search);
  }
  channelVideos();
  document.addEventListener('yt-navigate-finish', channelVideos);

  /* ---------- minimum length ---------- */
  let minSeconds = 0;
  const ITEMS = 'ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, yt-lockup-view-model';
  const BADGES = 'ytd-thumbnail-overlay-time-status-renderer, badge-shape, yt-thumbnail-badge-view-model, .yt-badge-shape__text, .badge-shape-wiz__text';
  const LENGTH = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/;
  function lengthOf(item) {
    for (const b of item.querySelectorAll(BADGES)) {
      const m = LENGTH.exec((b.textContent || '').trim());
      if (m) return (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3];
    }
    return NaN; // live, upcoming, or not drawn yet
  }
  let wasActive = false;
  function sweep() {
    const active = on('ytMinLength') && minSeconds > 0;
    if (!active && !wasActive) return; // nothing to do, nothing to undo
    wasActive = active;
    for (const item of document.querySelectorAll(ITEMS)) {
      // the outer item of a rich grid holds the lockup; judge the outer one only
      if (item.matches('yt-lockup-view-model') && item.closest('ytd-rich-item-renderer, ytd-compact-video-renderer')) continue;
      const len = active ? lengthOf(item) : NaN;
      const hide = active && len < minSeconds;
      if (hide !== item.hasAttribute('data-sd-short')) item.toggleAttribute('data-sd-short', hide);
    }
  }
  let timer = 0;
  let kick = null;
  const queue = () => { if (kick) { kick(); return; } if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 400); };
  try {
    chrome.storage.local.get({ ytMinMinutes: 0 }, (v) => { minSeconds = Math.max(0, +v.ytMinMinutes || 0) * 60; queue(); });
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.ytMinMinutes) minSeconds = Math.max(0, +c.ytMinMinutes.newValue || 0) * 60;
      if (c.ytMinMinutes || c.sdOff) setTimeout(() => { sweep(); channelVideos(); }, 0);
    });
  } catch (e) { /* extension reloaded */ }
  const start = () => {
    if (self.sdWatch) { kick = self.sdWatch(() => sweep(), { min: 500 }); return; }
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
