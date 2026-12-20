/* Declutter - youtube/early.js
 *
 * Runs as the page starts, and again each time YouTube moves to another page
 * without reloading:
 *  - the home page (youtube.com/) opens Subscriptions instead
 *  - a Shorts link (/shorts/ID) opens as a normal video (/watch?v=ID)
 * Each follows its switch in the toolbar popup (settings.js).
 */
self.SD_READY.then(() => {
  'use strict';

  function route() {
    const p = location.pathname;
    if (p === '/' && sdOn('ytHome')) {
      location.replace(sdOn('ytHomeWatchLater') ? '/playlist?list=WL' : sdOn('ytHomeYou') ? '/feed/you' : '/feed/subscriptions');
      return true;
    }
    const s = /^\/shorts\/([\w-]{6,})/.exec(p);
    if (s && sdOn('ytShorts')) {
      location.replace('/watch?v=' + s[1]);
      return true;
    }
    return false;
  }

  if (route()) return;
  // YouTube changes pages without reloading.
  document.addEventListener('yt-navigate-finish', route);
  window.addEventListener('popstate', () => setTimeout(route, 0));
});
