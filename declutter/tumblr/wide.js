/* Declutter - tumblr/wide.js (2.23.0): a wide dashboard.
 *
 * Switch tumblrWide (live). On the dashboard (/dashboard…):
 *   - <html data-td-wide> lets tumblr/wide.css hide the right column (search,
 *     Radar, suggestions) and let posts take its room, so text runs wider and
 *     posts get shorter; picture rows keep their old width, so they don't grow;
 *   - a search box goes above the menu on the left, without the "Search
 *     Tumblr" prompt. Enter searches Tumblr; "#tag" opens that tag.
 * chrome.storage.local tumblrWideWidth: how wide the posts are (px, default 900).
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = (k) => !(root.getAttribute('data-sd-off') || '').split(' ').includes(k);
  const onDashboard = () => /^\/dashboard(\/|$)/.test(location.pathname);
  let width = 900;

  function searchBox() {
    const item = document.createElement('li');
    item.id = 'td-search';
    item.style.listStyle = 'none';
    const form = document.createElement('form');
    item.appendChild(form);
    form.setAttribute('role', 'search');
    form.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10 3a7 7 0 0 1 5.6 11.2l4.6 4.6-1.4 1.4-4.6-4.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>';
    const input = document.createElement('input');
    input.type = 'search';
    input.name = 'q';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Search Tumblr'); // read aloud only, never shown
    form.appendChild(input);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      location.assign(q.startsWith('#') && q.length > 1
        ? '/tagged/' + encodeURIComponent(q.slice(1).trim())
        : '/search/' + encodeURIComponent(q));
    });
    return item;
  }

  function sweep() {
    const wide = on('tumblrWide') && onDashboard();
    if (wide !== root.hasAttribute('data-td-wide')) root.toggleAttribute('data-td-wide', wide);
    root.style.setProperty('--td-wide-width', width + 'px');
    let box = document.getElementById('td-search');
    if (!wide) { if (box) box.remove(); return; }
    // above the menu on the left (Tumblr redraws it at times: put it back)
    const nav = [...document.querySelectorAll('nav')].find((n) => n.querySelector('a[href^="/dashboard"]'));
    const list = nav && nav.querySelector('ul');
    if (!list || !list.firstElementChild) return;
    if (!box) box = searchBox();
    // a list item of the menu, right under the Tumblr logo (its first item)
    const logo = list.firstElementChild === box ? null : list.firstElementChild;
    if (logo && logo.nextElementSibling !== box) logo.insertAdjacentElement('afterend', box);
  }

  let kick = null;
  const queue = () => (kick ? kick() : setTimeout(sweep, 50));
  try {
    chrome.storage.local.get({ tumblrWideWidth: 900 }, (v) => { width = Math.max(500, Math.min(2000, +v.tumblrWideWidth || 900)); queue(); });
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.tumblrWideWidth) width = Math.max(500, Math.min(2000, +c.tumblrWideWidth.newValue || 900));
      if (c.tumblrWideWidth || c.sdOff) setTimeout(queue, 0);
    });
  } catch (e) { /* extension reloaded */ }
  sweep(); // the layout switch right away, before the page draws
  const start = () => {
    if (self.sdWatch) { kick = self.sdWatch(() => sweep(), { min: 400 }); return; }
    sweep();
    new MutationObserver(() => setTimeout(sweep, 200)).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
