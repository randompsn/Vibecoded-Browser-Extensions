/* Declutter - lofter/control.js
 *
 * Backup for control.css in case Lofter renames the button classes: hides the
 * buttons of the blog control bar by their text.
 */
(() => {
  'use strict';
  const HIDE = /^(转载|分享|添加关注|取消关注|已关注)$/;
  const run = () => {
    for (const li of document.querySelectorAll('#control li:not([data-ld-hide])')) {
      if (HIDE.test(li.textContent.trim())) li.setAttribute('data-ld-hide', '');
    }
  };
  run();
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
})();
