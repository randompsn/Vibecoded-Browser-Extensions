/* Declutter - tumblr/postonly.js (2.25.0): "post only" mode.
 *
 * Switch tumblrPostOnly (off at first). While it is on you can write, post,
 * draft, queue and edit on your own blogs, and see your own blogs, but not
 * anyone else's posts. Pages are let through by an allowlist; everything
 * else (dashboard, Explore, tags, search, likes, communities, reblogging,
 * other people's blogs, and any page this list doesn't know) goes to your
 * blog or to the new-post page (tumblrPostOnlyTo: 'blog' | 'new').
 * On your own blogs, reblogs are hidden too (tumblr/content.js, through
 * <html data-sd-postonly>), since they are other people's posts.
 *
 * Your blog names come from the data Tumblr puts in every page
 * (___INITIAL_STATE___, user-info) and are kept in localStorage td-my-blogs.
 */
(() => {
  'use strict';
  if (window.__sdPostOnly) return;
  window.__sdPostOnly = true;
  const root = document.documentElement;
  // The switches that are off: from the extension's storage once read, before
  // that from settings.js's copy. Unknown means "not on": the mode only acts
  // when it is sure its switch is on.
  let offStore = null;
  const offList = () => {
    if (offStore) return offStore;
    const a = root.getAttribute('data-sd-off');
    if (a != null) return a.split(' ');
    try { const c = localStorage.getItem('sd-off'); if (c != null) return c.split(' '); } catch (e) { /* blocked */ }
    return null;
  };
  const active = () => { const off = offList(); return !!off && !off.includes('tumblr') && !off.includes('tumblrPostOnly'); };

  const KEY = 'td-my-blogs';
  const readBlogs = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } };
  let blogs = readBlogs(); // [{ name, primary }]
  let target = 'blog';
  try { target = localStorage.getItem('td-postonly-to') || 'blog'; } catch (e) { /* blocked */ }

  // Pages that are yours or have no one else's posts. First part of the path.
  const OPEN = new Set(['new', 'edit', 'settings', 'inbox', 'messaging', 'messages', 'login', 'logout', 'register', 'account',
    'help', 'policy', 'privacy', 'about', 'oauth', 'verify', 'reset_password', 'onboarding', 'logged-out', 'safe-mode']);
  const mine = (name) => !!name && blogs.some((b) => b.name.toLowerCase() === String(name).toLowerCase());

  // null = allowed; otherwise the address to go to instead
  function verdict(url) {
    let u;
    try { u = new URL(url, location.href); } catch (e) { return null; }
    if (u.hostname !== 'www.tumblr.com') return null;
    const seg = u.pathname.split('/').filter(Boolean);
    const first = (seg[0] || '').toLowerCase();
    if (OPEN.has(first)) return null;
    if (first === 'blog' && seg[1] === 'view' ? mine(seg[2]) : first === 'blog' && mine(seg[1])) return null; // drafts, queue, activity…
    if (mine(first)) return null; // your blog and your posts
    return goTo();
  }
  function goTo() {
    const primary = (blogs.find((b) => b.primary) || blogs[0] || {}).name;
    if (target === 'new' || !primary) return '/new';
    return '/' + primary;
  }

  // the page is out of sight until it is decided
  const hide = (on) => root.toggleAttribute('data-sd-postonly-leaving', on);
  function check() {
    const on = active();
    root.toggleAttribute('data-sd-postonly', on);
    // Tumblr opens the post editor over the page underneath (the dashboard):
    // on /new and /edit that page is kept out of sight (common/postonly.css)
    const first = (location.pathname.split('/')[1] || '').toLowerCase();
    root.toggleAttribute('data-sd-postonly-editor', on && (first === 'new' || first === 'edit'));
    if (!on) { hide(false); return; }
    const dest = verdict(location.href);
    if (!dest) { hide(false); return; }
    // your blogs not known yet: wait for the page's data before deciding
    if (!blogs.length && document.readyState === 'loading') { hide(true); return; }
    hide(true);
    if (location.pathname + location.search !== dest) location.replace(dest);
  }

  // learn your blogs from the page's data (all of them, the primary one first)
  function learn() {
    const el = document.getElementById('___INITIAL_STATE___');
    if (!el) return false;
    try {
      const s = JSON.parse(el.textContent);
      const q = ((s.queries && s.queries.queries) || []).find((x) => JSON.stringify(x.queryKey || '').includes('user-info'));
      const list = q && q.state && q.state.data && q.state.data.user && q.state.data.user.blogs;
      if (!Array.isArray(list) || !list.length) return false;
      const next = list.filter((b) => b && b.name).map((b) => ({ name: b.name, primary: !!b.primary }));
      if (JSON.stringify(next) !== JSON.stringify(blogs)) {
        blogs = next;
        try { localStorage.setItem(KEY, JSON.stringify(blogs)); } catch (e) { /* blocked */ }
      }
      return true;
    } catch (e) { return false; }
  }

  // Before your blogs are known, only the always-open pages show.
  check();
  const ready = () => { learn(); check(); };
  if (document.readyState === 'loading') document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') ready(); });
  else ready();

  try {
    chrome.storage.local.get({ tumblrPostOnlyTo: 'blog', sdOff: [] }, (v) => {
      offStore = v.sdOff || [];
      target = v.tumblrPostOnlyTo === 'new' ? 'new' : 'blog';
      try { localStorage.setItem('td-postonly-to', target); } catch (e) { /* blocked */ }
      check();
    });
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.sdOff) offStore = c.sdOff.newValue || [];
      if (c.tumblrPostOnlyTo) { target = c.tumblrPostOnlyTo.newValue === 'new' ? 'new' : 'blog'; try { localStorage.setItem('td-postonly-to', target); } catch (e) { /* blocked */ } }
      if (c.sdOff || c.tumblrPostOnlyTo) setTimeout(check, 0); // settings.js updates <html data-sd-off> first
    });
  } catch (e) { /* extension reloaded */ }

  // Tumblr changes pages without loading them: a click on a link to a page
  // that isn't allowed goes to your blog instead, before Tumblr draws it.
  document.addEventListener('click', (e) => {
    if (!active() || e.defaultPrevented || e.button !== 0) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const dest = verdict(a.href);
    if (!dest) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    location.assign(dest);
  }, true);
  // and any other way the address changes (back / forward, scripts)
  let last = location.href;
  addEventListener('popstate', () => { last = location.href; check(); });
  setInterval(() => { if (location.href !== last) { last = location.href; check(); } }, 300);
})();
