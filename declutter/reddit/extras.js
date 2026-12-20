/* Declutter - reddit/extras.js (2.20.0)
 *   rdMinScore  hide posts in feeds whose score is below rdMinScoreValue
 *               (storage). A post you open is never hidden.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = (k) => !(root.getAttribute('data-sd-off') || '').split(' ').includes(k);
  let min = 0;
  let wasActive = false;
  function sweep() {
    const active = on('rdMinScore') && min > 0 && !/\/comments\//.test(location.pathname);
    if (!active && !wasActive) return;
    wasActive = active;
    for (const post of document.querySelectorAll('shreddit-post[score]')) {
      const score = parseInt(post.getAttribute('score'), 10);
      const hide = active && Number.isFinite(score) && score < min;
      const box = post.closest('article') || post;
      if (hide !== box.hasAttribute('data-sd-lowscore')) box.toggleAttribute('data-sd-lowscore', hide);
    }
  }
  let timer = 0;
  let kick = null;
  const queue = () => { if (kick) { kick(); return; } if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 300); };
  try {
    chrome.storage.local.get({ rdMinScoreValue: 0 }, (v) => { min = +v.rdMinScoreValue || 0; queue(); });
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.rdMinScoreValue) min = +c.rdMinScoreValue.newValue || 0;
      if (c.rdMinScoreValue || c.sdOff) setTimeout(sweep, 0);
    });
  } catch (e) { /* extension reloaded */ }
  let last = location.href;
  const start = () => {
    if (self.sdWatch) { kick = self.sdWatch(() => sweep(), { min: 500 }); return; }
    sweep();
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
    setInterval(() => { if (location.href !== last) { last = location.href; sweep(); } }, 700);
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
