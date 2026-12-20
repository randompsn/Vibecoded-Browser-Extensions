/* Declutter - lofter/postonly.js (2.25.0): "post only" mode (只发不看).
 *
 * Switch lofterPostOnly (off at first). While it is on you can write, post,
 * edit and manage your own blog, and see your own blog, but not anyone
 * else's posts. Pages are let through by an allowlist; everything else (the
 * dashboard, tags, search, 发现 / 热门, reblogging, other people's blogs, and
 * any page this list doesn't know) goes to your blog or to the new-post page
 * (lofterPostOnlyTo: 'blog' | 'new').
 *
 * Your blog's name is ldMyBlog (chrome.storage, remembered by
 * lofter/content.js from the dashboard's 发布 bar). If it isn't known yet,
 * the dashboard is opened out of sight just long enough to learn it.
 */
(() => {
  'use strict';
  if (window.__sdPostOnly) return;
  window.__sdPostOnly = true;
  const root = document.documentElement;
  // the switches that are off, read from the extension's storage below (each
  // lofter.com subdomain has its own page storage, so settings.js's copy can
  // be missing); until then the mode does nothing
  let off = null;
  const active = () => !!off && !off.includes('lofter') && !off.includes('lofterPostOnly');

  let me = '';      // your blog's name (name.lofter.com)
  let target = 'blog';
  let loaded = false;

  // www.lofter.com pages that are yours or hold no one else's posts (first part of the path)
  const OPEN = new Set(['edit', 'setting', 'uappsetting', 'logout', 'login', 'export', 'feedback.do', 'app', 'control', 'register']);
  const OPEN_FRONT = new Set(['homesite', 'customer-service', 'login', 'register', 'blog', 'passport']);

  function verdict(url) {
    let u;
    try { u = new URL(url, location.href); } catch (e) { return null; }
    const host = u.hostname.toLowerCase();
    if (!host.endsWith('lofter.com')) return null;
    const seg = u.pathname.split('/').filter(Boolean);
    if (host === 'www.lofter.com') {
      const first = (seg[0] || '').toLowerCase();
      if (OPEN.has(first)) return null;
      if (first === 'front' && OPEN_FRONT.has((seg[1] || '').toLowerCase())) return null;
      if ((first === 'blog' || first === 'message' || first === 'notice') && me && (seg[1] || '').toLowerCase() === me) return null; // 发布, 私信, 通知
      return goTo();
    }
    const blog = (host.match(/^([a-z0-9-]+)\.lofter\.com$/) || [])[1];
    if (blog && me && blog === me) return null; // your own blog
    if (!blog || blog === 'www') return null;
    return goTo();
  }
  const goTo = () => (!me ? 'https://www.lofter.com/dashboard'
    : target === 'new' ? 'https://www.lofter.com/blog/' + me + '/new' : 'https://' + me + '.lofter.com/');

  const hide = (on) => root.toggleAttribute('data-sd-postonly-leaving', on);
  let learnTimer = 0;
  function check() {
    const on = active();
    root.toggleAttribute('data-sd-postonly', on);
    if (!on) { hide(false); return; }
    if (!loaded) { hide(true); return; } // settings first
    // your blog not known: learn it on the dashboard (content.js), out of sight
    if (!me) {
      hide(true);
      if (location.hostname === 'www.lofter.com' && location.pathname.replace(/\/$/, '') === '/dashboard') {
        if (!learnTimer) learnTimer = setTimeout(() => { if (!me) location.replace('https://www.lofter.com/front/login'); }, 10000);
      } else location.replace('https://www.lofter.com/dashboard');
      return;
    }
    const dest = verdict(location.href);
    if (!dest) { hide(false); return; }
    hide(true);
    if (location.href !== dest) location.replace(dest);
  }

  // until the settings are read (a moment): out of sight only if the last
  // page said the mode is on
  let wasOn = false;
  try { wasOn = sessionStorage.getItem('ld-postonly') === '1' || (root.getAttribute('data-sd-off') != null && !/(^| )(lofter|lofterPostOnly)( |$)/.test(root.getAttribute('data-sd-off'))); } catch (e) { /* blocked */ }
  if (wasOn) hide(true);
  try {
    chrome.storage.local.get({ ldMyBlog: '', lofterPostOnlyTo: 'blog', sdOff: [] }, (v) => {
      off = v.sdOff || [];
      try { sessionStorage.setItem('ld-postonly', active() ? '1' : '0'); } catch (e) { /* blocked */ }
      me = String(v.ldMyBlog || '').toLowerCase();
      target = v.lofterPostOnlyTo === 'new' ? 'new' : 'blog';
      loaded = true;
      check();
    });
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.sdOff) off = c.sdOff.newValue || [];
      if (c.ldMyBlog) me = String(c.ldMyBlog.newValue || '').toLowerCase();
      if (c.lofterPostOnlyTo) target = c.lofterPostOnlyTo.newValue === 'new' ? 'new' : 'blog';
      if (c.ldMyBlog || c.lofterPostOnlyTo || c.sdOff) setTimeout(check, 0); // settings.js updates <html data-sd-off> first
    });
  } catch (e) { loaded = true; hide(false); }

  // a click on a link to a page that isn't allowed goes to your blog instead
  document.addEventListener('click', (e) => {
    if (!active() || !me || e.defaultPrevented || e.button !== 0) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || /^javascript:/i.test(a.getAttribute('href') || '')) return;
    const dest = verdict(a.href);
    if (!dest) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    location.assign(dest);
  }, true);
})();
