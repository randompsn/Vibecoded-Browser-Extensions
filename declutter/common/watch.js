/* Declutter - common/watch.js (2.22.0): one watcher per page for every script.
 *
 * Before this, each script kept its own MutationObserver over the whole page
 * and redid its work on every change, so a busy page (Tumblr, YouTube,
 * Amazon) ran the same scans several times over, many times a second. Now:
 *   - one observer collects what was added;
 *   - work runs when the browser is idle (requestIdleCallback, at most 1 s late);
 *   - each subscriber runs at most every `min` ms, and is given only the
 *     elements added since its last run (null = look at the whole page);
 *   - nothing runs while the tab is in the background; it catches up when
 *     the tab is shown again.
 *
 *   const kick = sdWatch((added) => { ... }, { min: 300 });
 *   kick();   // run soon (after a setting changed)
 */
(() => {
  'use strict';
  if (self.sdWatch) return;
  const subs = [];
  const MAX_BUF = 400; // more added elements than this: the subscriber gets null (scan it all)
  let pending = false;
  let timer = 0;

  function run() {
    pending = false;
    if (document.hidden) return; // visibilitychange brings it back
    const now = performance.now();
    let soonest = Infinity;
    for (const s of subs) {
      if (!s.dirty) continue;
      const wait = s.min - (now - s.last);
      if (wait > 0) { soonest = Math.min(soonest, wait); continue; }
      const added = s.full ? null : s.buf;
      s.buf = [];
      s.full = false;
      s.dirty = false;
      s.last = now;
      try { s.fn(added); } catch (e) { console.warn('Declutter:', e); }
    }
    if (soonest < Infinity) schedule(soonest);
  }
  function schedule(delay = 0) {
    if (pending) return;
    pending = true;
    clearTimeout(timer);
    const go = () => (self.requestIdleCallback ? requestIdleCallback(run, { timeout: 1000 }) : setTimeout(run, 30));
    if (delay > 0) timer = setTimeout(go, delay); else go();
  }
  function mark(nodes) {
    for (const s of subs) {
      s.dirty = true;
      if (s.full) continue;
      if (!nodes) { s.full = true; s.buf = []; continue; }
      for (const n of nodes) {
        if (s.buf.length >= MAX_BUF) { s.full = true; s.buf = []; break; }
        s.buf.push(n);
      }
    }
  }

  const mo = new MutationObserver((records) => {
    const nodes = [];
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) nodes.push(n);
    if (!nodes.length) return; // only removals or text: nothing new to look at
    mark(nodes);
    schedule();
  });
  const start = () => mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && subs.some((s) => s.dirty)) schedule(); });
  // single-page sites change the address without reloading: everything looks again
  let href = location.href;
  addEventListener('popstate', () => { mark(null); schedule(); });
  setInterval(() => { if (!document.hidden && location.href !== href) { href = location.href; mark(null); schedule(); } }, 1000);

  self.sdWatch = (fn, opts = {}) => {
    const s = { fn, min: opts.min || 250, last: -Infinity, buf: [], full: true, dirty: true };
    subs.push(s);
    const kick = () => { s.dirty = true; s.full = true; s.buf = []; schedule(); };
    if (document.body) schedule(); else document.addEventListener('DOMContentLoaded', () => schedule(), { once: true });
    return kick;
  };
})();
