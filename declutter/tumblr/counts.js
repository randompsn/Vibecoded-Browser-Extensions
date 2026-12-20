/* Declutter - tumblr/counts.js (2.24.0): no "new posts" nudges.
 *
 * Switch tumblrNewPosts (live). Marks, for tumblr/counts.css to hide:
 *   data-td-count     the unread number on Home in the menu (on its icon and
 *                     after the word), found as number-only labels inside the
 *                     Home link, since Tumblr's class names change
 *   data-td-newposts  the "New posts" / "See 12 new posts" button that turns
 *                     up on the dashboard when more posts have arrived
 * and takes the "(5)" count off the front of the tab's title.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = () => !(root.getAttribute('data-sd-off') || '').split(' ').includes('tumblrNewPosts');
  const NUMBER = /^\d[\d,.]*[km+]?$/i;
  const NEW_POSTS = /^(see\s+)?(\d+\+?\s+)?new\s+posts?(\s+below|\s+available)?\s*[↑⬆]?$|^show\s+(\d+\s+)?new\s+posts?$/i;

  function homeCounts() {
    for (const a of document.querySelectorAll('nav a[href^="/dashboard"]')) {
      for (const el of a.querySelectorAll('div, span')) {
        if (el.hasAttribute('data-td-count') || el.querySelector('svg')) continue;
        const t = (el.textContent || '').trim();
        // the outermost number-only box: its parent holds more than the number,
        // or holds the icon too (the badge on the icon)
        const p = el.parentElement;
        if (t && NUMBER.test(t) && (p.querySelector(':scope > svg, :scope > * > svg') || !NUMBER.test((p.textContent || '').trim()))) el.setAttribute('data-td-count', '');
      }
    }
  }

  function newPostsButtons() {
    for (const b of document.querySelectorAll('button:not([data-td-newposts]), [role="button"]:not([data-td-newposts])')) {
      const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length > 40 || !NEW_POSTS.test(t)) continue;
      // the pill's own wrapper, when it holds nothing else
      let box = b;
      while (box.parentElement && box.parentElement !== document.body &&
             (box.parentElement.textContent || '').replace(/\s+/g, ' ').trim() === t) box = box.parentElement;
      box.setAttribute('data-td-newposts', '');
    }
  }

  function title() {
    if (!on()) return;
    const t = document.title;
    const clean = t.replace(/^\s*\(\d[\d,]*\+?\)\s*/, '');
    if (clean !== t) document.title = clean;
  }

  function sweep() {
    homeCounts();
    newPostsButtons();
    title();
  }

  let kick = null;
  try { chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.sdOff) setTimeout(() => (kick ? kick() : sweep()), 0); }); } catch (e) { /* reloaded */ }
  const start = () => {
    // the tab title changes without new elements: watch it on its own
    const t = document.querySelector('title');
    if (t) new MutationObserver(title).observe(t, { childList: true, characterData: true, subtree: true });
    if (self.sdWatch) { kick = self.sdWatch(() => sweep(), { min: 500 }); return; }
    sweep();
    new MutationObserver(() => setTimeout(sweep, 300)).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
