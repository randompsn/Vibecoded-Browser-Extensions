/* Declutter - tumblr/feed.js (2.21.0, 2.25.1): reblogs are not loaded at all.
 *
 * Runs in the page's own world at document_start (it has to wrap the page's
 * fetch before Tumblr uses it). While reblogs are hidden with the corner
 * button (localStorage td-reblogs-hidden = 1) and the tumblrUnloadReblogs
 * switch is on:
 *
 * 1. Each page of the dashboard Tumblr asks for (/api/v2/timeline/dashboard)
 *    comes back without reblogs. When too few original posts are left, the
 *    next pages are fetched straight away (up to 12, or 5 seconds) and added, so a page
 *    holds about 8 originals instead of being nearly empty. "Next" and
 *    endless scrolling carry on after the last page that was read.
 *    A page is never handed over with nothing to show while there is more to
 *    read (up to 100 pages): Tumblr's endless scrolling only asks for the next
 *    page after the last one added something, so an empty page ends the feed.
 * 2. The first page is built into the HTML (<script id=___INITIAL_STATE___>).
 *    Just before Tumblr reads it, the dashboard's part is taken out, so Tumblr
 *    fetches that page like the others and (1) applies.
 */
(() => {
  'use strict';
  if (window.__sdFeed) return;
  window.__sdFeed = true;

  const offList = () => {
    const attr = document.documentElement && document.documentElement.getAttribute('data-sd-off');
    if (attr != null) return attr.split(' ');
    try { return (localStorage.getItem('sd-off') || '').split(' '); } catch (e) { return []; }
  };
  const active = () => {
    const off = offList();
    if (off.includes('tumblr') || off.includes('tumblrUnloadReblogs')) return false;
    try { return localStorage.getItem('td-reblogs-hidden') === '1'; } catch (e) { return false; }
  };
  const isReblog = (e) => !!e && e.objectType === 'post' && !!(e.rebloggedFromId || e.rebloggedRootId);
  const DASH_API = /\/api\/v2\/timeline\/dashboard(\?|$)/;
  const WANT = 8;       // original posts to collect for a page
  const MAX_EXTRA = 12; // more pages to read for one page at most
  const BUDGET = 5000;  // and no longer than this (ms): a page shows what it has by then
  const MAX_EMPTY = 100; // with nothing to show yet, keep reading up to this many pages
  const PAUSE = 250;     // and wait this long (ms) between those, to go easy on Tumblr
  const RETRIES = 2;     // a page that fails is asked for again this many times
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  // Posts content.js hides as ads or recommendations don't fill a page.
  const shows = (e, off) => !!e && e.objectType === 'post' &&
    (off.includes('tumblrAds') || !((e.display && e.display.sponsored) || (e.isBlazed && !e.followed && !e.canEdit))) &&
    (off.includes('tumblrRecommended') || !(e.recommendationReason || e.recommendedSource));

  /* ---------- 1. pages without reblogs ---------- */
  const realFetch = window.fetch;
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
    // the dashboard's own pages only (not the tag suggestions that use the same address)
    if (!url || !DASH_API.test(url) || /[?&]sub_component=/.test(url) || !active()) return realFetch.apply(this, arguments);
    const res = await realFetch.apply(this, arguments);
    if (!res.ok) return res;
    let body;
    try { body = await res.clone().json(); } catch (e) { return res; }
    const tl = body && body.response && body.response.timeline;
    if (!tl || !Array.isArray(tl.elements)) return res;

    const keep = tl.elements.filter((e) => !isReblog(e));
    let links = tl.links;
    const off = offList();
    const originals = () => keep.filter((e) => shows(e, off)).length;
    // the same request again, pointed at the next page
    const headers = init && init.headers ? init.headers : (typeof input !== 'string' && input.headers) || undefined;
    const started = Date.now();
    for (let extra = 0; ; extra++) {
      const have = originals();
      const late = extra >= MAX_EXTRA || Date.now() - started >= BUDGET;
      if (have >= WANT || (have && late) || extra >= MAX_EMPTY) break;
      if (late) await sleep(PAUSE);
      const qp = links && links.next && links.next.queryParams;
      if (!qp || (!qp.cursor && !qp.maxPostId)) break;
      const next = new URL(url, location.origin);
      if (qp.cursor) next.searchParams.set('cursor', qp.cursor); else next.searchParams.delete('cursor');
      if (qp.maxPostId) next.searchParams.set('max_post_id', qp.maxPostId);
      let more = null;
      for (let attempt = 0; !more && attempt <= RETRIES; attempt++) {
        if (attempt) await sleep(1000 * attempt);
        try {
          const r = await realFetch.call(window, next.href, { method: 'GET', credentials: 'include', headers });
          if (r.ok) more = await r.json();
          else if (r.status !== 429 && r.status < 500) break; // asking again won't help
        } catch (e) { /* connection dropped: try again */ }
      }
      const t2 = more && more.response && more.response.timeline;
      if (!t2 || !Array.isArray(t2.elements)) break;
      for (const e of t2.elements) if (!isReblog(e)) keep.push(e);
      links = t2.links;
    }
    tl.elements = keep;
    tl.links = links;
    const out = new Headers(res.headers);
    out.delete('content-length');
    out.delete('content-encoding');
    out.set('content-type', 'application/json; charset=utf-8');
    return new Response(JSON.stringify(body), { status: res.status, statusText: res.statusText, headers: out });
  };

  /* ---------- 2. the first page, built into the HTML ---------- */
  function dropFirstPage() {
    if (!active() || !/^\/dashboard(\/|$)/.test(location.pathname)) return;
    const el = document.getElementById('___INITIAL_STATE___');
    if (!el) return;
    try {
      const state = JSON.parse(el.textContent);
      const qs = state && state.queries && state.queries.queries;
      if (!Array.isArray(qs)) return;
      const left = qs.filter((q) => !(Array.isArray(q.queryKey) && typeof q.queryKey[0] === 'string' && q.queryKey[0].startsWith('/dashboard') && q.state && q.state.data && q.state.data.pages));
      if (left.length === qs.length) return;
      state.queries.queries = left;
      el.textContent = JSON.stringify(state);
    } catch (e) { /* leave it: the page still works, reblogs are only hidden */ }
  }
  // 'interactive' comes after the HTML is read and before Tumblr's own
  // (deferred) scripts run.
  document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') dropFirstPage(); });
})();
