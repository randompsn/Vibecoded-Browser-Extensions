/* Declutter - tumblr/tags.js: the shared tag and user list (common/tagrules.js)
 * on Tumblr. A post is censored (its timeline cell hidden) or blurred by its
 * tags (#tag links) and the blogs in its headers (poster and reblog trail).
 * Follows the "tumblrTagRules" switch without a reload.
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = () => !(root.getAttribute('data-sd-off') || '').split(' ').includes('tumblrTagRules');
  const NOT_BLOGS = new Set(['tagged', 'search', 'dashboard', 'explore', 'settings', 'inbox', 'likes', 'following', 'new',
    'communities', 'blog', 'post', 'messaging', 'activity', 'reblog', 'edit', 'login', 'register', 'help', 'policy', 'tumblrmart', 'domains']);

  function blogOf(href) {
    let u;
    try { u = new URL(href, location.origin); } catch (e) { return ''; }
    const sub = /^([a-z0-9-]+)\.tumblr\.com$/i.exec(u.hostname);
    if (sub && sub[1] !== 'www') return sub[1].toLowerCase();
    if (u.hostname !== 'www.tumblr.com') return '';
    const first = u.pathname.split('/')[1] || '';
    return first && !NOT_BLOGS.has(first.toLowerCase()) ? first.toLowerCase() : '';
  }
  function tagOf(a) {
    const m = /\/tagged\/([^/?#]+)/.exec(a.getAttribute('href') || '');
    if (m) { try { return decodeURIComponent(m[1]).replace(/\+|-/g, ' '); } catch (e) { /* keep text */ } }
    return (a.textContent || '').replace(/^#/, '').trim();
  }

  // The timeline item around a post: [data-cell-id] on the dashboard; on tag
  // and search pages, the outermost wrapper that holds only this post
  // (never past <main>).
  function cellOf(article) {
    const cell = article.closest('[data-cell-id]');
    if (cell) return cell;
    let el = article;
    for (let i = 0; i < 6; i++) {
      const up = el.parentElement;
      if (!up || up === document.body || up.matches('main, [role="main"]') || up.querySelectorAll('article').length !== 1) break;
      el = up;
    }
    return el;
  }

  function sweep() { after(sweepPosts()); }
  // A post is looked at again only when the lists or switches changed (ver).
  let ver = 1;
  const bump = () => { ver++; };
  function sweepPosts() {
    const active = on() && self.sdRules;
    const v = String(ver) + (active ? 'a' : 'o');
    for (const article of document.querySelectorAll('article')) {
      if (article.getAttribute('data-sdx-ver') === v) continue;
      article.setAttribute('data-sdx-ver', v);
      const cell = cellOf(article);
      let verdict = '';
      if (active) {
        const tags = [...article.querySelectorAll('a[href*="/tagged/"]')].map((a) => tagOf(a)).concat(
          [...article.querySelectorAll('a[href*="/tagged/"]')].map((a) => (a.getAttribute('data-sd-text') || a.textContent || '').replace(/^#/, '').trim()));
        const users = [...new Set([...article.querySelectorAll('header a[href]')].map((a) => blogOf(a.getAttribute('href'))).filter(Boolean))];
        verdict = self.sdRules.judge({ tags, users });
      }
      const hide = verdict === 'hide';
      if (hide !== (cell.getAttribute('data-sdx') === 'hide')) {
        if (hide) cell.setAttribute('data-sdx', 'hide'); else cell.removeAttribute('data-sdx');
      }
      if (!hide) self.sdRules && self.sdRules.mark(article, verdict, 'en');
      // display names (shared with Lofter and AO3)
      if (self.sdRules) for (const a of article.querySelectorAll('a[href*="/tagged/"]')) self.sdRules.rename(a, tagOf(a));
    }
    return document.querySelectorAll('[data-sdx="hide"]').length;
  }

  function after(hiddenCount) { if (self.sdRules) self.sdRules.report(hiddenCount, 'en'); }

  let timer = 0;
  let kick = null;
  const queue = () => { if (kick) { kick(); return; } if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 200); };
  if (self.sdRules) self.sdRules.onChange(() => { bump(); queue(); });
  try {
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.sdOff) { bump(); setTimeout(queue, 0); } });
  } catch (e) { /* extension reloaded */ }
  if (self.sdWatch) kick = self.sdWatch(() => sweep(), { min: 300 });
  else { sweep(); new MutationObserver(queue).observe(document.body, { childList: true, subtree: true }); }
})();
