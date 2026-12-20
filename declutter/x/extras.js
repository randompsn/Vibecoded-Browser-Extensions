/* Declutter - x/extras.js (2.20.0)
 *   xQuotes  hide quote-posts: posts that quote another post inside them.
 *            The post you open on its own page stays.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = (k) => !(root.getAttribute('data-sd-off') || '').split(' ').includes(k);
  // A quoted post is a link-like box holding its own author line.
  const isQuote = (article) => !!article.querySelector('div[role="link"] [data-testid="User-Name"]');
  let wasActive = false;
  function sweep() {
    const active = on('xQuotes');
    if (!active && !wasActive) return;
    wasActive = active;
    const focused = /\/status\/\d+/.test(location.pathname) ? document.querySelector('article[data-testid="tweet"][tabindex="-1"]') : null;
    for (const a of document.querySelectorAll('article[data-testid="tweet"]')) {
      const hide = active && a !== focused && isQuote(a);
      const cell = a.closest('[data-testid="cellInnerDiv"]') || a;
      if (hide !== cell.hasAttribute('data-sd-quote')) cell.toggleAttribute('data-sd-quote', hide);
    }
  }
  let timer = 0;
  let kick = null;
  const queue = () => { if (kick) { kick(); return; } if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 250); };
  try { chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.sdOff) setTimeout(sweep, 0); }); } catch (e) { /* reloaded */ }
  const start = () => {
    if (self.sdWatch) { kick = self.sdWatch(() => sweep(), { min: 300 }); return; }
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
