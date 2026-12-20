/* Declutter - pause/content.js (after ScreenZen)
 *
 * Runs first on a guarded site. Unless a visit is already running, the page
 * is covered by a pause screen: a question, today's count, a breathing guide
 * and a countdown; then you either close the tab or start a visit of a set
 * length. When the visit ends the pause comes back. Past a daily limit, at a
 * scheduled time or during a cooldown, the screen only offers to close.
 * Counts the time the page is in front of you while a visit runs.
 */
(() => {
  'use strict';
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  if (window.top !== window) return;

  const send = (msg) => new Promise((res) => {
    try { chrome.runtime.sendMessage({ ...msg, url: location.href }, (r) => { void chrome.runtime.lastError; res(r || { action: 'allow', until: 0 }); }); }
    catch (e) { res({ action: 'allow', until: 0 }); }
  });

  let host = null, shadow = null, mediaTimer = 0, endTimer = 0, warnTimer = 0, siteId = '', gated = false;

  /* ---------------- the screen ---------------- */

  const CSS = `
:host { all: initial; }
.wrap { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; background: #101114; color: #e8e8ea;
  font: 15px/1.5 system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
.card { width: min(440px, calc(100vw - 40px)); text-align: center; }
.site { color: #9a9aa0; font-size: 13px; letter-spacing: .04em; text-transform: uppercase; }
h1 { font-size: 26px; font-weight: 600; margin: 8px 0 6px; }
.stats { color: #9a9aa0; font-size: 13px; min-height: 1.4em; }
.over { margin: 14px auto 0; padding: 10px 12px; border: 1px solid #6b4a1f; border-radius: 10px; color: #f0c36b; font-size: 13px; }
.breath { position: relative; width: 170px; height: 170px; margin: 26px auto 10px; }
.ring { position: absolute; inset: 0; border-radius: 50%; border: 2px solid #3a3d46; }
.ball { position: absolute; inset: 35px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #5b6274, #2a2e38); transform: scale(.55);
  animation: breathe 8s ease-in-out infinite; }
@keyframes breathe { 0%, 100% { transform: scale(.55); } 50% { transform: scale(1.3); } }
.count { position: absolute; inset: 0; display: grid; place-items: center; font-size: 34px; font-weight: 600; font-variant-numeric: tabular-nums; }
.cue { color: #9a9aa0; font-size: 13px; height: 1.4em; }
.btns { display: flex; gap: 10px; justify-content: center; margin-top: 22px; flex-wrap: wrap; }
button { font: inherit; padding: 10px 18px; border-radius: 10px; border: 1px solid #3a3d46; background: #1d1f25; color: #e8e8ea; cursor: pointer; }
button.go { background: #e8e8ea; color: #101114; border-color: #e8e8ea; font-weight: 600; }
button:disabled { opacity: .4; cursor: default; }
button:focus-visible { outline: 2px solid #7aa7ff; outline-offset: 2px; }
.toast { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; padding: 10px 14px; border-radius: 10px; background: #1d1f25; color: #e8e8ea;
  border: 1px solid #3a3d46; font: 13px/1.4 system-ui, sans-serif; box-shadow: 0 6px 24px rgba(0,0,0,.4); }
@media (prefers-reduced-motion: reduce) { .ball { animation: none; transform: scale(.9); } }`;

  function mount() {
    if (host && host.isConnected) return;
    host = document.createElement('declutter-pause');
    shadow = host.attachShadow({ mode: 'closed' });
    (document.documentElement || document).appendChild(host);
  }
  function clearScreen() {
    if (shadow) shadow.replaceChildren();
    clearInterval(mediaTimer);
    if (host) host.remove();
    host = null; shadow = null; gated = false;
    document.documentElement.style.removeProperty('overflow');
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // While the screen is up: nothing plays and the page doesn't scroll.
  function hold() {
    gated = true;
    document.documentElement.style.setProperty('overflow', 'hidden', 'important');
    clearInterval(mediaTimer);
    const stop = () => {
      for (const m of document.querySelectorAll('video, audio')) if (!m.paused) { try { m.pause(); } catch (e) { /* ignore */ } }
      if (host && !host.isConnected) (document.documentElement || document).appendChild(host);
    };
    stop();
    mediaTimer = setInterval(stop, 400);
  }

  function statsLine(r) {
    const s = r.stats || {};
    const parts = [];
    parts.push(s.opens === 0 ? 'First visit today' : s.opens + (s.opens === 1 ? ' visit' : ' visits') + ' today' + (s.opensPerDay ? ' of ' + s.opensPerDay : ''));
    parts.push(s.minutes + ' min' + (s.minutesPerDay ? ' of ' + s.minutesPerDay : '') + ' so far');
    return parts.join(' · ');
  }

  function screen(r) {
    mount();
    hold();
    const style = el('style'); style.textContent = CSS;
    const wrap = el('div', 'wrap');
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    const card = el('div', 'card');
    card.append(el('div', 'site', r.label || location.hostname));
    return { style, wrap, card };
  }

  function showBlock(r) {
    const { style, wrap, card } = screen(r);
    let title = 'Not now';
    let detail = '';
    if (r.reason === 'schedule') { title = 'Blocked right now'; detail = 'Your schedule blocks this site until ' + r.until + '.'; }
    else if (r.reason === 'cooldown') { title = 'Taking a break'; detail = 'Your next visit can start at ' + new Date(r.next).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.'; }
    else if (r.reason === 'opens') { title = 'Daily limit reached'; detail = 'You have used all ' + plural(r.stats && r.stats.opensPerDay, 'visit') + ' for today.'; }
    else if (r.reason === 'minutes') { title = 'Daily limit reached'; detail = 'You have used your ' + plural(r.stats && r.stats.minutesPerDay, 'minute') + ' for today.'; }
    card.append(el('h1', null, title), el('div', 'stats', detail), el('div', 'stats', statsLine(r)));
    const btns = el('div', 'btns');
    const close = el('button', 'go', 'Close tab');
    close.addEventListener('click', () => send({ type: 'pz-close' }));
    btns.append(close);
    card.append(btns);
    wrap.append(card);
    shadow.replaceChildren(style, wrap);
    close.focus();
    // a cooldown or a schedule ends by itself: look again then
    if (r.reason === 'cooldown' && r.next) setTimeout(check, Math.max(1000, r.next - Date.now() + 500));
    if (r.reason === 'schedule') setTimeout(check, 60000);
  }

  function showGate(r) {
    const { style, wrap, card } = screen(r);
    card.append(el('h1', null, r.prompt || 'Is this important?'), el('div', 'stats', statsLine(r)));
    if (r.over) {
      card.append(el('div', 'over', r.over === 'opens'
        ? 'You have reached your ' + plural(r.stats.opensPerDay, 'visit') + ' for today. Going on counts as going past your limit.'
        : 'You have reached your ' + plural(r.stats.minutesPerDay, 'minute') + ' for today. Going on counts as going past your limit.'));
    }
    const breath = el('div', 'breath');
    const count = el('div', 'count');
    breath.append(el('div', 'ring'), el('div', 'ball'), count);
    const cue = el('div', 'cue');
    const btns = el('div', 'btns');
    const close = el('button', null, 'Close tab');
    const go = el('button', 'go', 'Continue for ' + (r.session || 10) + ' min');
    go.disabled = true;
    close.addEventListener('click', () => send({ type: 'pz-close' }));
    go.addEventListener('click', async () => {
      if (go.disabled) return;
      go.disabled = true;
      const res = await send({ type: 'pz-open', siteId: r.siteId });
      if (res.action === 'allow') { clearScreen(); running(res); }
      else if (res.action === 'block') showBlock({ ...res, label: r.label });
      else showGate({ ...res, label: r.label, siteId: r.siteId });
    });
    btns.append(close, go);
    card.append(breath, cue, btns);
    wrap.append(card);
    shadow.replaceChildren(style, wrap);
    close.focus();

    let left = r.wait | 0;
    const start = Date.now();
    const tick = () => {
      if (!shadow) return;
      left = Math.max(0, (r.wait | 0) - Math.floor((Date.now() - start) / 1000));
      count.textContent = left > 0 ? String(left) : '';
      const phase = Math.floor((Date.now() - start) / 4000) % 2;
      cue.textContent = left > 0 ? (phase === 0 ? 'Breathe in' : 'Breathe out') : 'Your choice';
      if (left === 0) { go.disabled = false; return; }
      // the countdown only runs while you are looking at it
      if (document.visibilityState === 'visible') setTimeout(tick, 250);
      else document.addEventListener('visibilitychange', function again() { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', again); setTimeout(tick, 250); } });
    };
    tick();
  }

  /* ---------------- a running visit ---------------- */

  function toast(text) {
    const t = document.createElement('declutter-pause-toast');
    const sr = t.attachShadow({ mode: 'closed' });
    const st = el('style'); st.textContent = CSS;
    sr.append(st, el('div', 'toast', text));
    (document.body || document.documentElement).appendChild(t);
    setTimeout(() => t.remove(), 8000);
  }

  function running(r) {
    clearTimeout(endTimer); clearTimeout(warnTimer);
    if (!r.until) return;
    const left = r.until - Date.now();
    if (r.warn > 0 && left > r.warn * 1000) warnTimer = setTimeout(() => toast('This visit ends in ' + r.warn + ' seconds.'), left - r.warn * 1000);
    endTimer = setTimeout(async () => { await send({ type: 'pz-end' }); check(); }, Math.max(1000, left));
  }

  // Time on the page while it is in front of you
  setInterval(() => {
    if (gated || document.visibilityState !== 'visible' || !document.hasFocus()) return;
    send({ type: 'pz-time', ms: 5000 });
  }, 5000);

  async function check() {
    const r = await send({ type: 'pz-check' });
    siteId = r.siteId || siteId;
    if (r.action === 'block') showBlock(r);
    else if (r.action === 'gate') showGate(r);
    else { clearScreen(); running(r); }
  }

  // Coming back to the tab after the visit ran out elsewhere
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !gated) check(); });

  // Cover the page straight away, so nothing shows before the answer comes back.
  mount();
  { const st = el('style'); st.textContent = CSS; shadow.append(st, el('div', 'wrap')); }
  check();
})();
