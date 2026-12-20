/* Declutter - ao3/home.js: AO3's home page opens the page you chose instead.
 *
 * chrome.storage.local:
 *   ao3Home        'off' | 'dashboard' | 'bookmarks' | 'subscriptions' | 'history'
 *                  | 'later' | 'works' | 'inbox' | 'custom'
 *   ao3HomeCustom  for 'custom': a path or address on AO3; {user} becomes your username
 *
 * Your pages need your username: it is read from AO3's top bar ("Hi, name!")
 * and kept in this site's localStorage, so later visits go straight there.
 * Signed out, the home page stays. To see the real home page once, open
 * archiveofourown.org/?home
 */
(() => {
  'use strict';
  const KEY = 'sd-ao3-user';
  const PAGES = {
    dashboard: '/users/{user}',
    bookmarks: '/users/{user}/bookmarks',
    subscriptions: '/users/{user}/subscriptions',
    history: '/users/{user}/readings',
    later: '/users/{user}/readings?show=to-read',
    works: '/users/{user}/works',
    inbox: '/users/{user}/inbox'
  };
  const read = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const write = (u) => { try { if (u) localStorage.setItem(KEY, u); else localStorage.removeItem(KEY); } catch (e) { /* blocked */ } };

  // Remember who is signed in, on every AO3 page.
  function userOnPage() {
    const a = document.querySelector('#greeting a[href^="/users/"], #header .user a[href^="/users/"]');
    const m = a && /^\/users\/([^/?#]+)/.exec(a.getAttribute('href'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  function remember() {
    const u = userOnPage();
    if (u) write(u);
    else if (document.querySelector('#login, #small_login, a[href="/users/login"]')) write(''); // signed out
    return u;
  }

  const isHome = location.pathname === '/' && !/[?&]home\b/.test(location.search);
  const root = document.documentElement;
  const unhide = () => root.removeAttribute('data-ao3-going');

  function target(choice, custom, user) {
    let path = choice === 'custom' ? String(custom || '').trim() : PAGES[choice];
    if (!path) return '';
    if (path.includes('{user}')) {
      if (!user) return '';
      path = path.split('{user}').join(encodeURIComponent(user));
    }
    let url;
    try { url = new URL(path, location.origin); } catch (e) { return ''; }
    if (!/(^|\.)archiveofourown\.org$/.test(url.hostname)) return '';
    if (url.pathname === '/' && !url.search) return ''; // would loop
    return url.href;
  }

  /* ---------- filters remembered per tag ---------- */
  // When you filter a tag's works (Sort and Filter), the filters are kept for
  // that tag; opening the tag's works again opens them filtered. "Clear
  // Filters" forgets them. Switch: ao3RememberFilters.
  const FKEY = 'sd-ao3-filters';
  const offNow = () => (root.getAttribute('data-sd-off') || '').split(' ');
  const remembering = () => !offNow().includes('ao3RememberFilters') && !offNow().includes('ao3');
  const tagKey = (s) => String(s || '').replace(/\*s\*/g, '/').replace(/\*d\*/g, '.').replace(/\*a\*/g, '&').replace(/\*q\*/g, '?').replace(/\*h\*/g, '#').trim().toLowerCase();
  const loadF = () => { try { return JSON.parse(localStorage.getItem(FKEY) || '{}') || {}; } catch (e) { return {}; } };
  const saveF = (m) => { try { localStorage.setItem(FKEY, JSON.stringify(m)); } catch (e) { /* blocked */ } };
  if (remembering()) {
    const tagPage = /^\/tags\/([^/]+)\/works\/?$/.exec(location.pathname);
    const params = new URLSearchParams(location.search);
    if (tagPage && !location.search) {
      let tag = '';
      try { tag = tagKey(decodeURIComponent(tagPage[1])); } catch (e) { tag = ''; }
      let skip = false;
      try { skip = sessionStorage.getItem('sd-ao3-filters-skip') === tag; sessionStorage.removeItem('sd-ao3-filters-skip'); } catch (e) { /* blocked */ }
      const saved = loadF()[tag];
      if (saved && !skip) { location.replace('/works?' + saved); return; }
    } else if (location.pathname === '/works' && params.get('tag_id') && [...params.keys()].some((k) => k.startsWith('work_search['))) {
      params.delete('page');
      const m = loadF();
      m[tagKey(params.get('tag_id'))] = params.toString();
      saveF(m);
    }
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || !/^clear filters$/i.test((a.textContent || '').trim())) return;
      const tag = tagKey(new URLSearchParams(location.search).get('tag_id') || '');
      if (!tag) return;
      const m = loadF();
      delete m[tag];
      saveF(m);
      try { sessionStorage.setItem('sd-ao3-filters-skip', tag); } catch (err) { /* blocked */ }
    }, true);
  }

  if (!isHome) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', remember, { once: true });
    else remember();
    return;
  }

  // On the home page: hide it until we know where to go (at most a moment).
  root.setAttribute('data-ao3-going', '');
  setTimeout(unhide, 1500);
  let settings;
  try {
    chrome.storage.local.get({ ao3Home: 'off', ao3HomeCustom: '' }, (v) => { settings = v; go(); });
  } catch (e) { unhide(); return; }

  function go() {
    if (!settings) return;
    if (settings.ao3Home === 'off' || !settings.ao3Home) { unhide(); return; }
    // the page shows who is signed in once it has loaded; until then use the remembered name
    const ready = document.readyState !== 'loading';
    const user = ready ? remember() : read();
    const url = target(settings.ao3Home, settings.ao3HomeCustom, user);
    if (url) { location.replace(url); return; }
    if (!ready) document.addEventListener('DOMContentLoaded', go, { once: true });
    else unhide(); // signed out, or nothing to open
  }
})();
