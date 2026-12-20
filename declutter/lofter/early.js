/* Declutter - lofter/early.js
 *
 * Runs before the page is drawn:
 *  - opening www.lofter.com/ from outside Lofter (address bar, bookmark, another
 *    site) goes to your own blog instead. Links inside Lofter that lead to the
 *    home page still work, and www.lofter.com/dashboard always shows the feed.
 *  - tag pages always open in Lofter's list view, which carries each post's
 *    tags (content.css lays it out as a grid of equal tiles); the picture-only
 *    grid view (?tab=archive) has no tags, so hidden tags can't be found there.
 *  - other people's blogs open on their archive page (name.lofter.com/view).
 *  - marks <html> so content.css knows where it is: data-ld-www on
 *    www.lofter.com, data-ld-dark where the page gets the dark treatment
 *    (www.lofter.com right away; blogs only if their theme is light, which
 *    content.js decides once the theme has loaded), data-ld-gray everywhere.
 */
(() => {
  'use strict';
  if (location.hostname === 'www.lofter.com') document.documentElement.setAttribute('data-ld-www', '');
})();

self.SD_READY.then(() => {
  'use strict';

  // Switches in the toolbar popup (settings.js)
  const CONFIG = {
    // Your blog. content.js updates this automatically from the dashboard.
    blog: 'xingye23z',
    redirectHome: sdOn('lofterRedirects'),  // www.lofter.com/ -> your blog
    tagList: sdOn('lofterTagPages'),        // tag pages always in list view (shown as tiles)
    archiveOthers: sdOn('lofterRedirects')  // other people's blogs open on their 归档 (/view) page
  };

  const html = document.documentElement;
  const www = location.hostname === 'www.lofter.com';

  let blog = CONFIG.blog;
  try {
    blog = localStorage.getItem('ld-blog') || blog;
  } catch (e) { /* storage blocked: keep the default */ }

  if (www && CONFIG.redirectHome && location.pathname === '/' && !/^https?:\/\/[^/]*lofter\.com/.test(document.referrer)) {
    location.replace('https://' + blog + '.lofter.com/');
    return;
  }

  // Someone else's blog: open its archive (name.lofter.com/view) instead of
  // the front page. Your own blog, and coming back to a blog's front page from
  // the blog itself (e.g. its "首页" link), are left alone.
  const blogMatch = /^([a-z0-9-]+)\.lofter\.com$/i.exec(location.hostname);
  if (CONFIG.archiveOthers && blogMatch && !www && location.pathname === '/' && !location.search &&
      !(document.referrer && new URL(document.referrer).hostname === location.hostname)) {
    const name = blogMatch[1].toLowerCase();
    const go = (mine) => {
      if (name !== String(mine || '').toLowerCase()) location.replace('/view');
    };
    if (name !== blog.toLowerCase()) {
      try {
        chrome.storage.local.get({ ldMyBlog: blog }, (v) => go(v.ldMyBlog));
      } catch (e) {
        go(blog);
      }
    }
  }

  if (www && CONFIG.tagList && /^\/tag\//.test(location.pathname)) {
    const params = new URLSearchParams(location.search);
    if (params.get('tab') === 'archive') {
      params.delete('tab');
      const q = params.toString();
      location.replace(location.pathname + (q ? '?' + q : '') + location.hash);
      return;
    }
  }

});
