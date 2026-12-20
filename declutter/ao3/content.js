/* Declutter - ao3/content.js (Archive of Our Own)
 *
 * Lists live in chrome.storage.local (edit them from the toolbar popup):
 *   ao3BlockTags    tags to hide, case-insensitive: an entry hides every tag
 *                   containing it; "=Tag" hides only that exact tag
 *   ao3BlockUsers   authors (username or pseud) whose works are hidden
 *   ao3Presets      ids of the ready-made lists (lofter/presets.js) switched on
 *                   here; ldPresetTags holds your edited copies (shared with Lofter)
 *   ao3TagAliases   lines "Original tag => Shown as": how tags are displayed
 *   ao3Mode         'hide' or 'blur': what the lists and presets above do
 * plus the list shared with Lofter and Tumblr (common/tagrules.js).
 *
 * Switches it follows without a reload (<html data-sd-off>):
 *   ao3Block, ao3QuickBlock, ao3Aliases, ao3ShortTags, ao3FoldTags
 *
 * Marks it leaves for ao3/base.css:
 *   data-ao3-blocked      a work, bookmark or series in a list with a hidden tag or author
 *   data-ao3-fold         a tag past the first few in a long tag list
 *   html[data-ao3-cover]  a work page whose work has a hidden tag (covered until "Show")
 */
(() => {
  'use strict';
  const root = document.documentElement;
  const on = (key) => !(root.getAttribute('data-sd-off') || '').split(' ').includes(key);
  const storage = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) || null;
  const PRESETS = (typeof self !== 'undefined' && self.LD_PRESETS) || {};
  const DEFAULTS = { ao3BlockTags: [], ao3BlockUsers: [], ao3Presets: Object.keys(PRESETS), ldPresetTags: {}, ao3TagAliases: [], ao3Mode: 'hide', ao3Filters: {}, ao3Read: [], ao3ReaderPrefs: {} };
  // 2.22.0: elements are looked at again only when something changed (ver):
  // the lists, a switch, hidden tags arriving, or the read list.
  let ver = 1;
  const bump = () => { ver++; };
  const FOLD_AFTER = 8; // tags shown in a folded list (warnings always show)

  const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const norm = (s) => squash(s).toLowerCase();

  let blockTags = [];
  let blockUsers = [];
  let aliases = new Map(); // lowercased original -> shown
  let ownTags = [];
  let presetTags = [];
  let filters = {};       // ao3Filters: { minWords, maxWords, hideWip, staleMonths, maxFandoms, hideRead }
  let readIds = new Set(); // ao3Read: works you have opened or that are in your AO3 history
  let readerPrefs = {};    // ao3ReaderPrefs: { font, size, width, line }
  let blockMode = 'hide'; // what this site's lists and presets do: 'hide' or 'blur'
  const rules = self.sdRules || null; // common/tagrules.js: the list shared with Lofter and Tumblr

  function setLists(v) {
    const edited = v.ldPresetTags || {};
    const preset = (v.ao3Presets || []).flatMap((id) => (PRESETS[id] && (Array.isArray(edited[id]) ? edited[id] : PRESETS[id].tags)) || []);
    const clean = (list) => [...new Set(list.map(norm).filter((t) => t && t !== '=' && t !== '~'))];
    ownTags = clean(v.ao3BlockTags || []);
    presetTags = clean(preset);
    blockTags = clean([...(v.ao3BlockTags || []), ...preset]);
    blockMode = v.ao3Mode === 'blur' ? 'blur' : 'hide';
    filters = v.ao3Filters || {};
    readIds = new Set((v.ao3Read || []).map(String));
    readerPrefs = v.ao3ReaderPrefs || {};
    blockUsers = (v.ao3BlockUsers || []).map((u) => norm(u).replace(/^@/, '')).filter(Boolean);
    aliases = new Map();
    for (const line of v.ao3TagAliases || []) {
      const m = /^(.+?)\s*(?:=>|→|->)\s*(.*)$/.exec(String(line));
      if (m && squash(m[1]) && squash(m[2])) aliases.set(norm(m[1]), squash(m[2]));
    }
  }

  // The first hidden tag among `tags`, or ''.
  function blockedTag(tags) {
    for (const raw of tags) {
      const t = norm(raw);
      if (!t) continue;
      for (const b of blockTags) {
        if (b.startsWith('=') ? t === b.slice(1) : t.includes(b.startsWith('~') ? b.slice(1) : b)) return raw;
      }
    }
    return '';
  }

  // A tag's real name (before any display name was put on it).
  const tagName = (a) => (a.hasAttribute('data-ao3-orig') ? a.getAttribute('data-ao3-orig') : squash(a.textContent));

  // Username from /users/NAME/... plus the shown pseud.
  function authorsOf(scope) {
    const out = [];
    for (const a of scope.querySelectorAll('a[rel="author"]')) {
      out.push(norm(a.textContent));
      const m = /\/users\/([^/]+)/.exec(a.getAttribute('href') || '');
      if (m) out.push(norm(decodeURIComponent(m[1])));
    }
    return out;
  }
  const authorBlocked = (scope) => authorsOf(scope).some((u) => blockUsers.includes(u) || blockUsers.includes(u.replace(/\s*\(.*\)$/, '')));

  // 'hide', 'blur' or '' for a work: the shared list (censor / blur / always
  // show) together with this site's lists and presets (blockMode).
  function judge(scope, tags) {
    if (rules) return rules.judge({ tags, users: authorsOf(scope), hideTags: ownTags, hideUsers: blockUsers, presetTags, siteMode: blockMode });
    return authorBlocked(scope) || blockedTag(tags) ? 'hide' : '';
  }

  /* ---------------- tags your AO3 settings hide ---------------- */

  // With "hide warnings" / "hide additional tags" on in your AO3 preferences,
  // those tags aren't on the page, only a "Show …" link to
  // /tags/show_hidden?creation_id=…&tag_type=…. They are asked for here (two at
  // a time, kept for a week in this site's localStorage) so hiding can see
  // them; they stay hidden on the page.
  const CACHE_KEY = 'sd-ao3-hidden-tags';
  const WEEK = 7 * 24 * 3600 * 1000;
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { cache = {}; }
  const waiting = [];
  const asked = new Set();
  let running = 0;
  let pausedUntil = 0;
  let saveTimer = 0;
  const saveCache = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const now = Date.now();
      const keep = Object.entries(cache).filter(([, v]) => now - v.t < WEEK).sort((x, y) => y[1].t - x[1].t).slice(0, 3000);
      cache = Object.fromEntries(keep);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) { /* full or blocked */ }
    }, 500);
  };
  const keyOfHidden = (href) => {
    try { const q = new URL(href, location.origin).searchParams; return q.get('creation_type') + ':' + q.get('creation_id') + ':' + q.get('tag_type'); } catch (e) { return ''; }
  };
  function parseHidden(text) {
    const m = /replaceWith\("([\s\S]*)"\)/.exec(text);
    if (!m) return null;
    let html = '';
    try { html = JSON.parse('"' + m[1].replace(/\\'/g, "'") + '"'); } catch (e) { return null; }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return [...doc.querySelectorAll('a.tag')].map((a) => squash(a.textContent)).filter(Boolean);
  }
  function pump() {
    while (running < 2 && waiting.length && Date.now() >= pausedUntil) {
      const { key, href } = waiting.shift();
      running++;
      fetch(href, { credentials: 'same-origin', headers: { Accept: 'text/javascript, application/javascript', 'X-Requested-With': 'XMLHttpRequest' } })
        .then((r) => {
          if (r.status === 429) { pausedUntil = Date.now() + 60000; waiting.unshift({ key, href }); return null; }
          return r.ok ? r.text() : null;
        })
        .then((text) => {
          if (text == null) return;
          const tags = parseHidden(text);
          if (tags) { cache[key] = { t: Date.now(), tags }; saveCache(); bump(); }
        })
        .catch(() => { /* offline: try again on the next page */ })
        .finally(() => { running--; queue(); setTimeout(pump, Date.now() < pausedUntil ? 60000 : 250); });
    }
  }
  // Tags behind "Show warnings" / "Show additional tags" in `scope`; `pending`
  // is set when some are still being asked for.
  function hiddenTagsOf(scope) {
    const out = [];
    let pending = false;
    if (!on('ao3HiddenTags')) return { tags: out, pending };
    for (const a of scope.querySelectorAll('a[href*="/tags/show_hidden"]')) {
      const href = a.getAttribute('href');
      const key = keyOfHidden(href);
      if (!key) continue;
      const c = cache[key];
      if (c && Date.now() - c.t < WEEK) { out.push(...c.tags); continue; }
      pending = true;
      if (!asked.has(key)) { asked.add(key); waiting.push({ key, href }); pump(); }
    }
    return { tags: out, pending };
  }

  function tagsOf(scope) {
    const out = [...scope.querySelectorAll('a.tag')].map(tagName).concat(on('ao3Block') ? hiddenTagsOf(scope).tags : []);
    // rating / warning / category / complete squares at the top of a blurb
    for (const s of scope.querySelectorAll('ul.required-tags span.text')) out.push(squash(s.textContent));
    return out;
  }

  /* ---------------- how tags are shown ---------------- */

  function shownAs(name) {
    if (on('ao3Aliases')) {
      // the display names shared with Lofter and Tumblr (and older AO3-only ones)
      const a = (rules && rules.alias(name)) || aliases.get(norm(name));
      if (a) return a;
    }
    if (on('ao3ShortTags')) {
      // "Someone (Video Blogging RPF)" -> "Someone"; "A/B (Fandom)" -> "A/B"
      const short = name.replace(/\s*\([^()]*\)\s*$/, '').trim();
      if (short) return short;
    }
    return name;
  }

  function renameTags() {
    const v = String(ver);
    for (const a of document.querySelectorAll('a.tag')) {
      if (a.getAttribute('data-ao3-ver') === v) continue;
      a.setAttribute('data-ao3-ver', v);
      const name = tagName(a);
      const want = shownAs(name);
      if (want === name) {
        if (a.hasAttribute('data-ao3-orig')) {
          a.textContent = name;
          a.removeAttribute('data-ao3-orig');
          if (a.getAttribute('data-ao3-title') === '1') { a.removeAttribute('title'); a.removeAttribute('data-ao3-title'); }
        }
        continue;
      }
      if (!a.hasAttribute('data-ao3-orig')) {
        a.setAttribute('data-ao3-orig', name);
        if (!a.hasAttribute('title')) { a.title = name; a.setAttribute('data-ao3-title', '1'); }
      }
      if (a.textContent !== want) a.textContent = want;
    }
  }

  /* ---------------- long tag lists fold ---------------- */

  function foldTags() {
    const v = String(ver);
    for (const ul of document.querySelectorAll('li.blurb ul.tags')) {
      if (ul.getAttribute('data-ao3-ver') === v) continue;
      ul.setAttribute('data-ao3-ver', v);
      const items = [...ul.children].filter((li) => li.tagName === 'LI' && !li.classList.contains('ao3-more'));
      let shown = 0;
      let folded = 0;
      for (const li of items) {
        const fold = !li.classList.contains('warnings') && ++shown > FOLD_AFTER;
        if (fold) folded++;
        if (fold !== li.hasAttribute('data-ao3-fold')) li.toggleAttribute('data-ao3-fold', fold);
      }
      let more = ul.querySelector(':scope > li.ao3-more');
      if (!folded) { if (more) more.remove(); continue; }
      if (!more) {
        more = document.createElement('li');
        more.className = 'ao3-more';
        const b = document.createElement('a');
        b.href = 'javascript:void 0';
        b.addEventListener('click', (e) => {
          e.preventDefault();
          ul.toggleAttribute('data-ao3-unfolded');
          b.textContent = ul.hasAttribute('data-ao3-unfolded') ? 'show fewer' : b.dataset.label;
        });
        more.appendChild(b);
        ul.appendChild(more);
      }
      const b = more.firstElementChild;
      b.dataset.label = '+' + folded + ' more';
      if (!ul.hasAttribute('data-ao3-unfolded')) b.textContent = b.dataset.label;
    }
  }

  /* ---------------- hidden tags and authors ---------------- */

  function addToList(key, value, done) {
    storage.get({ [key]: [] }, (v) => {
      const list = v[key] || [];
      if (!list.map(norm).includes(norm(value))) list.push(value);
      storage.set({ [key]: list }, done);
    });
  }
  function removeFromList(key, value) {
    storage.get({ [key]: [] }, (v) => storage.set({ [key]: (v[key] || []).filter((x) => norm(x) !== norm(value)) }));
  }

  let toastTimer = 0;
  function toast(text, undo) {
    let t = document.getElementById('ao3-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'ao3-toast';
      document.body.appendChild(t);
    }
    t.textContent = text + ' ';
    if (undo) {
      const u = document.createElement('a');
      u.href = 'javascript:void 0';
      u.textContent = 'Undo';
      u.addEventListener('click', (e) => { e.preventDefault(); undo(); t.remove(); });
      t.appendChild(u);
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 6000);
  }

  // A small × after tags, and "Hide author" after the byline.
  function quickButtons() {
    for (const a of document.querySelectorAll('a.tag:not([data-ao3-x])')) {
      if (a.closest('#header, #footer, form, .ao3-more, h2.heading')) continue; // not the page's own tag in its heading
      a.setAttribute('data-ao3-x', '');
      const x = document.createElement('a');
      x.className = 'ao3-tag-x';
      x.href = 'javascript:void 0';
      x.textContent = '×';
      x.title = 'Hide works with this tag';
      x.setAttribute('aria-label', 'Hide works with this tag');
      x.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const tag = '=' + tagName(a);
        addToList('ao3BlockTags', tag, () => toast('Hidden: works with this tag.', () => removeFromList('ao3BlockTags', tag)));
      });
      a.insertAdjacentElement('afterend', x);
    }
    for (const by of document.querySelectorAll('li.blurb h4.heading, .byline.heading')) {
      if (by.querySelector(':scope > .ao3-hide-author')) continue;
      const a = by.querySelector('a[rel="author"]');
      const m = a && /\/users\/([^/]+)/.exec(a.getAttribute('href') || '');
      if (!m) continue;
      const user = decodeURIComponent(m[1]);
      const b = document.createElement('a');
      b.className = 'ao3-hide-author';
      b.href = 'javascript:void 0';
      b.textContent = 'Hide author';
      b.title = 'Hide every work by ' + user;
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm('Hide every work by ' + user + '?\nYou can undo this in the extension popup.')) return;
        addToList('ao3BlockUsers', user, () => toast('Hidden: works by ' + user + '.', () => removeFromList('ao3BlockUsers', user)));
      });
      by.appendChild(b);
    }
  }

  /* ---------------- filters: length, finished, last update, crossovers, read ---------------- */

  const workIdOf = (li) => (/^work_(\d+)$/.exec(li.id || '') || [])[1] ||
    (/\/works\/(\d+)/.exec((li.querySelector('h4.heading a[href*="/works/"]') || { getAttribute: () => '' }).getAttribute('href') || '') || [])[1] || '';
  const numberIn = (li, cls) => {
    const dd = li.querySelector('dl.stats dd.' + cls);
    return dd ? parseInt(dd.textContent.replace(/[^\d]/g, ''), 10) : NaN;
  };
  const onHistoryPage = () => /^\/users\/[^/]+\/readings/.test(location.pathname);
  function filteredOut(li) {
    if (!on('ao3Filters') || onHistoryPage()) return false;
    const f = filters;
    const words = numberIn(li, 'words');
    if (f.minWords > 0 && words < f.minWords) return true;
    if (f.maxWords > 0 && words > f.maxWords) return true;
    if (f.hideWip) {
      const ch = li.querySelector('dl.stats dd.chapters');
      const m = ch && /(\d+)\s*\/\s*(\d+|\?)/.exec(ch.textContent);
      if (m && m[1] !== m[2]) return true;
    }
    if (f.staleMonths > 0) {
      const d = li.querySelector('p.datetime');
      const t = d ? Date.parse(d.textContent.trim()) : NaN;
      if (t && Date.now() - t > f.staleMonths * 30.44 * 86400000) return true;
    }
    if (f.maxFandoms > 0 && li.querySelector('h5.fandoms') && li.querySelectorAll('h5.fandoms a.tag').length > f.maxFandoms) return true;
    if (f.hideRead && readIds.has(workIdOf(li))) return true;
    return false;
  }

  /* ---------------- works you've read ---------------- */

  function addRead(ids) {
    const fresh = ids.map(String).filter((id) => id && !readIds.has(id));
    if (!fresh.length || !storage) return;
    fresh.forEach((id) => readIds.add(id));
    bump();
    storage.get({ ao3Read: [] }, (v) => {
      const set = new Set(v.ao3Read.map(String));
      for (const id of fresh) set.add(id);
      storage.set({ ao3Read: [...set].slice(-20000) });
    });
  }
  // A work page counts as read; so does everything on your History page.
  function recordRead() {
    if (!on('ao3MarkRead')) return;
    const m = /^\/works\/(\d+)/.exec(location.pathname);
    if (m && document.querySelector('#workskin')) addRead([m[1]]);
    if (onHistoryPage()) addRead([...document.querySelectorAll('li.blurb')].map(workIdOf));
  }
  // Once a day, the first three pages of your AO3 history (if it is on).
  function syncHistory() {
    if (!on('ao3MarkRead') || !storage) return;
    let user = '';
    let last = 0;
    try { user = localStorage.getItem('sd-ao3-user') || ''; last = +localStorage.getItem('sd-ao3-read-sync') || 0; } catch (e) { return; }
    if (!user || Date.now() - last < 86400000) return;
    try { localStorage.setItem('sd-ao3-read-sync', String(Date.now())); } catch (e) { /* blocked */ }
    (async () => {
      for (let page = 1; page <= 3; page++) {
        const r = await fetch('/users/' + encodeURIComponent(user) + '/readings?page=' + page, { credentials: 'same-origin' }).catch(() => null);
        if (!r || !r.ok) break;
        const ids = [...(await r.text()).matchAll(/<li[^>]*\bid="work_(\d+)"/g)].map((x) => x[1]);
        if (!ids.length) break;
        addRead(ids);
        await new Promise((res) => setTimeout(res, 1500));
      }
      queue();
    })();
  }

  /* ---------------- reader mode on work pages ---------------- */

  const FONTS = { serif: 'Georgia, "Iowan Old Style", "Songti SC", serif', sans: 'system-ui, -apple-system, "PingFang SC", sans-serif', mono: 'ui-monospace, Menlo, monospace' };
  function reader() {
    const want = on('ao3Reader') && !!document.querySelector('#workskin');
    if (want !== root.hasAttribute('data-ao3-reader')) root.toggleAttribute('data-ao3-reader', want);
    if (!want) return;
    const p = readerPrefs;
    root.style.setProperty('--ao3r-font', FONTS[p.font] || FONTS.serif);
    root.style.setProperty('--ao3r-size', (+p.size || 19) + 'px');
    root.style.setProperty('--ao3r-width', (+p.width || 38) + 'em');
    root.style.setProperty('--ao3r-line', String(+p.line || 1.75));
  }

  let showHidden = false;
  let checkTimer = 0;
  let checkTimedOut = false;
  function filterWorks() {
    const blocking = on('ao3Block');
    let firstList = null;
    const v = String(ver);
    for (const li of document.querySelectorAll('li.blurb')) {
      if (!firstList) firstList = li.parentElement;
      if (li.getAttribute('data-ao3-ver') === v) continue;
      li.setAttribute('data-ao3-ver', v);
      const verdict = blocking ? judge(li, tagsOf(li)) : '';
      const hide = verdict === 'hide' || filteredOut(li);
      const isRead = on('ao3MarkRead') && readIds.has(workIdOf(li));
      if (isRead !== li.hasAttribute('data-ao3-read')) li.toggleAttribute('data-ao3-read', isRead);
      if (hide !== li.hasAttribute('data-ao3-blocked')) li.toggleAttribute('data-ao3-blocked', hide);
      if (rules) rules.mark(li, hide || verdict !== 'blur' ? '' : verdict, 'en');
    }
    const hidden = document.querySelectorAll('li.blurb[data-ao3-blocked]').length;
    if (rules) rules.report(hidden, 'en', { noPill: true }); // the line below does the pill's job here
    // A short line above the list: how many are hidden, and a way to see them.
    let note = document.getElementById('ao3-hidden-note');
    if (!hidden || !firstList) {
      if (note) note.remove();
      showHidden = false;
      root.removeAttribute('data-ao3-show-hidden');
    } else {
      if (!note) {
        note = document.createElement('p');
        note.id = 'ao3-hidden-note';
        note.append(document.createElement('span'), document.createTextNode(' '));
        const b = document.createElement('a');
        b.href = 'javascript:void 0';
        b.addEventListener('click', (e) => {
          e.preventDefault();
          showHidden = !showHidden;
          root.toggleAttribute('data-ao3-show-hidden', showHidden);
          filterWorks();
        });
        note.appendChild(b);
        firstList.parentElement.insertBefore(note, firstList);
      }
      note.firstChild.textContent = hidden + (hidden === 1 ? ' work hidden on this page.' : ' works hidden on this page.');
      note.lastChild.textContent = showHidden ? 'Hide them again' : 'Show';
    }

    // Filters in the sidebar: hidden tags are left out
    for (const label of document.querySelectorAll('#work-filters li label, form.filters li label')) {
      const li = label.closest('li');
      const name = squash(label.textContent).replace(/\s*\(\d[\d,]*\)\s*$/, '');
      const hide = blocking && !!name && (rules ? rules.judge({ tags: [name], hideTags: ownTags, presetTags }) === 'hide' : !!blockedTag([name]));
      if (li && hide !== li.hasAttribute('data-ao3-blocked')) li.toggleAttribute('data-ao3-blocked', hide);
    }

    // A work's own page: covered until you choose to see it
    const meta = document.querySelector('dl.work.meta');
    if (meta && !root.hasAttribute('data-ao3-uncovered')) {
      const byline = document.querySelector('#workskin .byline, .preface .byline') || document;
      const hiddenMeta = blocking ? hiddenTagsOf(meta) : { tags: [], pending: false };
      const cover = blocking && !!judge(byline, [...meta.querySelectorAll('a.tag')].map(tagName).concat(hiddenMeta.tags));
      // keep the work out of sight for a moment while its hidden tags are checked
      const checking = blocking && hiddenMeta.pending && !cover && !checkTimedOut;
      if (checking !== root.hasAttribute('data-ao3-checking')) root.toggleAttribute('data-ao3-checking', checking);
      if (checking && !checkTimer) checkTimer = setTimeout(() => { checkTimedOut = true; root.removeAttribute('data-ao3-checking'); }, 5000);
      if (cover !== root.hasAttribute('data-ao3-cover')) root.toggleAttribute('data-ao3-cover', cover);
      let box = document.getElementById('ao3-cover');
      if (cover && !box) {
        box = document.createElement('div');
        box.id = 'ao3-cover';
        const p = document.createElement('p');
        p.textContent = 'This work has a tag or author you hide.';
        const show = document.createElement('button');
        show.type = 'button';
        show.textContent = 'Show it anyway';
        show.addEventListener('click', () => { root.setAttribute('data-ao3-uncovered', ''); root.removeAttribute('data-ao3-cover'); box.remove(); });
        const back = document.createElement('button');
        back.type = 'button';
        back.textContent = 'Go back';
        back.addEventListener('click', () => { if (history.length > 1) history.back(); else location.href = '/'; });
        box.append(p, show, ' ', back);
        const main = document.getElementById('main') || document.body;
        main.insertBefore(box, main.firstChild);
      } else if (!cover && box) box.remove();
    }
  }

  function sweep() {
    reader();
    recordRead();
    renameTags();
    if (on('ao3QuickBlock') && on('ao3Block')) quickButtons();
    foldTags();
    filterWorks();
  }

  let timer = 0;
  let kick = null;
  const queue = () => { if (kick) { kick(); return; } if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 150); };
  const load = () => storage.get(DEFAULTS, (v) => { setLists(v); bump(); sweep(); });

  if (storage) {
    load();
    setTimeout(syncHistory, 3000);
    if (rules) rules.onChange(queue);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (Object.keys(DEFAULTS).some((k) => changes[k])) load();
      else if (changes.sdOff) { bump(); setTimeout(sweep, 0); } // settings.js updates <html data-sd-off> first
    });
  } else sweep();
  if (self.sdWatch) kick = self.sdWatch(() => sweep(), { min: 200 });
  else new MutationObserver((records) => {
    // ignore our own changes (tag text, the note, the toast, fold buttons)
    if (records.every((r) => r.target.nodeType === 1 && r.target.closest && r.target.closest('a.tag, #ao3-hidden-note, #ao3-toast, .ao3-more'))) return;
    queue();
  }).observe(document.body || root, { childList: true, subtree: true });
})();
