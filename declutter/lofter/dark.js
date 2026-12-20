/* Declutter - lofter/dark.js (switch: dark mode and grayscale)
 *
 * Marks <html> before the page is drawn so dark.css applies right away:
 * data-ld-gray everywhere, data-ld-dark on www.lofter.com (blogs get it from
 * content.js once their theme has loaded, and only if the theme is light).
 */
(() => {
  'use strict';
  const mark = (root) => {
    root.setAttribute('data-ld-gray', '');
    if (location.hostname === 'www.lofter.com') root.setAttribute('data-ld-dark', '');
  };
  if (document.documentElement) mark(document.documentElement);
  else new MutationObserver((_, obs) => {
    if (!document.documentElement) return;
    obs.disconnect();
    mark(document.documentElement);
  }).observe(document, { childList: true });
})();
