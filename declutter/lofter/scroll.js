/* Declutter - lofter/scroll.js
 *
 * No infinite scrolling. Lofter (and blog themes that scroll endlessly)
 * decide to fetch more posts by comparing how far you have scrolled with the
 * page's scrollHeight. This makes the page's scrollHeight read 1,000,000 px
 * taller than it is, so you never seem to reach the bottom and nothing more
 * is fetched. Scrolling itself is untouched, so pictures that load as they
 * come into view keep working.
 *
 * Near the real bottom a "加载更多" button appears. Clicking it shows the real
 * height for a moment and nudges the page, which then fetches the next batch.
 *
 * It also takes hidden tags out of the search box's suggestions (see below).
 *
 * Runs in the page's own JavaScript world, before Lofter's scripts, because it
 * changes what the page's code reads.
 */
(() => {
  'use strict';
  if (window.__lofterDeclutterScroll) return;
  window.__lofterDeclutterScroll = true;

  const EXTRA = 1e6;
  const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight');
  if (!desc || !desc.get) return;
  const realHeight = (el) => desc.get.call(el);

  let allow = false;
  // The "no infinite scrolling" switch (settings.js lists switched-off
  // changes in <html data-sd-off>, which this page-world script can read).
  let infinite = false;
  const readSwitch = () => {
    infinite = (document.documentElement.getAttribute('data-sd-off') || '').split(' ').includes('lofterNoInfinite');
  };
  readSwitch();
  new MutationObserver(readSwitch).observe(document.documentElement, { attributes: true, attributeFilter: ['data-sd-off'] });
  Object.defineProperty(Element.prototype, 'scrollHeight', {
    configurable: true,
    enumerable: desc.enumerable,
    get() {
      const value = realHeight(this);
      if (allow || infinite) return value;
      return this === document.documentElement || this === document.body ? value + EXTRA : value;
    }
  });

  function loadMore() {
    allow = true;
    window.dispatchEvent(new Event('scroll'));
    document.dispatchEvent(new Event('scroll'));
    setTimeout(() => {
      allow = false;
      update();
    }, 1500);
  }

  // Blogs that page with "下一页" links don't scroll endlessly: no button there.
  function pagedBlog() {
    if (location.hostname === 'www.lofter.com') return false;
    if (/^\/post\//.test(location.pathname)) return true; // a single post: nothing to continue
    if (document.querySelector('a[href*="?page="], a[href*="/page/"]')) return true;
    return [...document.querySelectorAll('a')].some((a) => /^(下一页|上一页|next|older|newer|›|»)/i.test(a.textContent.trim()));
  }

  /* ---------------- search results without hidden tags ---------------- */

  // The search box asks /newsearch/web/all.json for suggestions. Hidden tags
  // (and posts or blogs that match the lists) are taken out of that answer
  // before Lofter reads it, so they never appear. The lists come from
  // content.js through <html data-ld-block>, kept up to date as they change.
  const SEARCH = /\/newsearch\/web\/[^?#]*\.json/;
  const norm = (s) => String(s || '').trim().replace(/^[#●·•\s]+/, '').toLowerCase();

  function lists() {
    try {
      const v = JSON.parse(document.documentElement.getAttribute('data-ld-block') || '{}');
      return { tags: v.tags || [], users: v.users || [] };
    } catch (e) {
      return { tags: [], users: [] };
    }
  }
  function tagHidden(tag, tags) {
    const t = norm(tag);
    if (!t) return false;
    return tags.some((b) => (b.startsWith('=') ? t === b.slice(1) : t.includes(b.startsWith('~') ? b.slice(1) : b)));
  }
  function cleanData(data) {
    const { tags, users } = lists();
    if (!data || typeof data !== 'object' || (!tags.length && !users.length)) return data;
    const d = data.data || data;
    if (Array.isArray(d.tags)) d.tags = d.tags.filter((t) => !tagHidden(t && (t.tagName || t.name || t), tags));
    if (Array.isArray(d.posts)) {
      d.posts = d.posts.filter((p) => !(p && ((p.tagList || []).some((t) => tagHidden(t, tags)) ||
        (p.blogInfo && users.includes(String(p.blogInfo.blogName || '').toLowerCase())))));
    }
    if (Array.isArray(d.blogs)) d.blogs = d.blogs.filter((b) => !(b && users.includes(String(b.blogName || '').toLowerCase())));
    return data;
  }

  const xhrProto = XMLHttpRequest.prototype;
  const textDesc = Object.getOwnPropertyDescriptor(xhrProto, 'responseText');
  const respDesc = Object.getOwnPropertyDescriptor(xhrProto, 'response');
  const cleaned = new WeakMap();
  function cleanedText(xhr, raw) {
    if (xhr.readyState !== 4 || typeof raw !== 'string' || !SEARCH.test(xhr.responseURL || '')) return raw;
    const hit = cleaned.get(xhr);
    if (hit && hit.raw === raw) return hit.out;
    let out = raw;
    try { out = JSON.stringify(cleanData(JSON.parse(raw))); } catch (e) { /* not JSON: leave it */ }
    cleaned.set(xhr, { raw, out });
    return out;
  }
  if (textDesc && textDesc.get) {
    Object.defineProperty(xhrProto, 'responseText', {
      configurable: true,
      enumerable: textDesc.enumerable,
      get() { return cleanedText(this, textDesc.get.call(this)); }
    });
  }
  if (respDesc && respDesc.get) {
    Object.defineProperty(xhrProto, 'response', {
      configurable: true,
      enumerable: respDesc.enumerable,
      get() {
        const raw = respDesc.get.call(this);
        if (typeof raw === 'string') return cleanedText(this, raw);
        if (raw && typeof raw === 'object' && this.readyState === 4 && SEARCH.test(this.responseURL || '') && !cleaned.has(this)) {
          cleanData(raw);
          cleaned.set(this, { raw, out: raw });
        }
        return raw;
      }
    });
  }
  const origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const p = origFetch.apply(this, arguments);
      if (!SEARCH.test(url)) return p;
      return p.then((res) => res.clone().json().then((j) => new Response(JSON.stringify(cleanData(j)), {
        status: res.status, statusText: res.statusText, headers: res.headers
      })).catch(() => res));
    };
  }

  let button = null;
  function update() {
    if (!document.body) return;
    const se = document.scrollingElement || document.documentElement;
    const full = realHeight(se);
    const nearBottom = se.scrollTop + window.innerHeight > full - window.innerHeight * 1.5;
    // Only where there is a feed to continue: posts or tiles on www, or a blog
    // without page links.
    const feed = location.hostname === 'www.lofter.com'
      ? !!document.querySelector('#main > .m-mlist, .m-postlst > .m-post, .m-postlst > .m-mlist')
      : !pagedBlog();
    const show = !allow && !infinite && nearBottom && feed;
    if (show && !button) {
      button = document.createElement('button');
      button.type = 'button';
      button.id = 'ld-more';
      button.textContent = '加载更多';
      button.addEventListener('click', loadMore);
    }
    if (button) {
      if (show && !button.isConnected) document.body.appendChild(button);
      button.hidden = !show;
    }
  }

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      update();
    });
  }, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  // A first batch too short to scroll still needs the button.
  window.addEventListener('load', () => setTimeout(update, 800), { once: true });
})();
