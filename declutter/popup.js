/* Declutter - popup.js
 *
 * Draws a section per site (from sites.js), sorted by what the sites are for,
 * with a switch for the site and one per change. Opened on one of those sites,
 * it goes straight to that site's section. Switched-off keys are kept in chrome.storage.local sdOff;
 * background.js does the rest. Under Lofter: the hidden tags and users.
 */
'use strict';

const $ = (id) => document.getElementById(id);

/* ---------------- switches ---------------- */

let off = [];

function setSwitch(key, on) {
  const set = new Set(off);
  if (on) set.delete(key); else set.add(key);
  off = [...set];
  chrome.storage.local.set({ sdOff: off });
}

// Which sections were open last time (only this popup's own convenience).
function openSites() {
  try { return JSON.parse(localStorage.getItem('open') || '[]'); } catch (e) { return []; }
}
function rememberOpen(id, open) {
  try {
    const set = new Set(openSites());
    if (open) set.add(id); else set.delete(id);
    localStorage.setItem('open', JSON.stringify([...set]));
  } catch (e) { /* storage blocked */ }
}

/* ---------------- the page you're on ---------------- */

let here = null;        // id of the site in the current tab, if it is one of ours
let hereClosed = false; // you closed its section in this popup

// A match pattern from sites.js ("https://*.lofter.com/*") against an address
function matchesPattern(pattern, url) {
  const m = /^(\*|https?):\/\/([^/]+)(\/.*)$/.exec(pattern);
  if (!m) return false;
  if (m[1] === '*' ? !/^https?:$/.test(url.protocol) : url.protocol !== m[1] + ':') return false;
  const host = m[2].startsWith('*.') ? url.hostname === m[2].slice(2) || url.hostname.endsWith(m[2].slice(1)) : m[2] === '*' || url.hostname === m[2];
  const path = new RegExp('^' + m[3].split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
  return host && path.test(url.pathname + url.search);
}
function siteOf(address) {
  let url;
  try { url = new URL(address); } catch (e) { return null; }
  const site = self.SD_SITES.find((s) => s.matches.some((p) => matchesPattern(p, url)));
  return site ? site.id : null;
}
async function currentSite() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab && tab.url ? siteOf(tab.url) : null;
  } catch (e) { return null; }
}

// The sites under their headings; one missing from SD_CATEGORIES goes to Other.
function categories() {
  const byId = new Map(self.SD_SITES.map((s) => [s.id, s]));
  const out = [];
  for (const c of self.SD_CATEGORIES || []) {
    const sites = c.sites.map((id) => byId.get(id)).filter(Boolean);
    for (const s of sites) byId.delete(s.id);
    if (sites.length) out.push({ title: c.title, sites });
  }
  if (byId.size) out.push({ title: out.length ? 'Other' : 'Sites', sites: [...byId.values()] });
  return out;
}

function sw(checked, onChange, label) {
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.className = 'sw';
  input.checked = checked;
  if (label) input.setAttribute('aria-label', label);
  input.addEventListener('change', () => onChange(input.checked));
  return input;
}

function draw() {
  const box = $('sites');
  box.textContent = '';
  const open = openSites();
  for (const category of categories()) {
    const heading = document.createElement('h2');
    heading.className = 'category';
    heading.textContent = category.title;
    box.appendChild(heading);
    for (const site of category.sites) {
      const siteOn = !off.includes(site.id);
      const details = document.createElement('details');
      details.className = 'site' + (siteOn ? '' : ' site-off');
      details.dataset.site = site.id;
      details.open = site.id === here ? !hereClosed : open.includes(site.id);
      // Opened because you're on that site: not kept open for next time.
      details.addEventListener('toggle', () => {
        if (site.id !== here) { rememberOpen(site.id, details.open); return; }
        hereClosed = !details.open;
        if (hereClosed) rememberOpen(site.id, false);
      });

      const summary = document.createElement('summary');
      const chev = document.createElement('span');
      chev.className = 'chev';
      chev.textContent = '›';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = site.title;
      const count = document.createElement('span');
      count.className = 'count';
      const onCount = site.features.filter((f) => !off.includes(f.key)).length;
      count.textContent = siteOn ? onCount + ' / ' + site.features.length : 'off';
      const master = sw(siteOn, (on) => { setSwitch(site.id, on); draw(); }, 'Declutter on ' + site.title);
      master.addEventListener('click', (e) => e.stopPropagation()); // don't open/close the section
      summary.append(chev, name);
      if (site.id === here) {
        const badge = document.createElement('span');
        badge.className = 'here';
        badge.textContent = 'This page';
        summary.append(badge);
      }
      summary.append(count, master);
      details.appendChild(summary);

      const body = document.createElement('div');
      body.className = 'body';
      // Switches sorted into groups (Feeds, Comments, Navigation, …), each under a small heading
      const order = (g) => { const i = GROUP_ORDER.indexOf(g); return i < 0 ? GROUP_ORDER.length : i; };
      const feats = site.features.map((f, i) => ({ f, i })).sort((a, b) => order(a.f.group) - order(b.f.group) || a.i - b.i).map((x) => x.f);
      const groups = new Set(feats.map((f) => f.group || ''));
      let lastGroup = null;
      for (const f of feats) {
        if (groups.size > 1 && f.group !== lastGroup) {
          lastGroup = f.group;
          const h = document.createElement('div');
          h.className = 'group';
          h.textContent = f.group || 'Other';
          body.appendChild(h);
        }
        const row = document.createElement('label');
        row.className = 'feature';
        const text = document.createElement('span');
        text.textContent = f.label;
        row.append(sw(!off.includes(f.key), (on) => { setSwitch(f.key, on); draw(); }), text);
        body.appendChild(row);
        if (f.input) body.appendChild(featureInput(f.input));
      }
      if (site.lists === 'youtube') body.appendChild(youtubeLists());
      else if (site.lists === 'ao3') body.appendChild(ao3Lists());
      else if (site.lists) body.appendChild(lofterLists());
      details.appendChild(body);
      box.appendChild(details);
    }
  }
}

// A setting under a switch (sites.js "input"): a number or a list of lines,
// saved to chrome.storage.local as you type.
function featureInput(cfg) {
  const wrap = document.createElement('label');
  wrap.className = 'feature-input';
  const t = document.createElement('span');
  t.textContent = cfg.label || '';
  if (cfg.type === 'select') {
    const sel = document.createElement('select');
    for (const [value, label] of cfg.options || []) {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      sel.appendChild(o);
    }
    const first = ((cfg.options || [])[0] || [''])[0];
    chrome.storage.local.get({ [cfg.key]: first }, (v) => { sel.value = v[cfg.key]; if (sel.value !== v[cfg.key]) sel.value = first; });
    sel.addEventListener('change', () => chrome.storage.local.set({ [cfg.key]: sel.value }));
    wrap.append(t, sel);
    return wrap;
  }
  const field = cfg.type === 'lines' ? document.createElement('textarea') : document.createElement('input');
  if (cfg.type === 'lines') { field.rows = 3; field.spellcheck = false; }
  else { field.type = 'number'; field.min = cfg.min ?? 0; field.step = cfg.step || 1; field.placeholder = 'off'; }
  chrome.storage.local.get({ [cfg.key]: cfg.type === 'lines' ? [] : 0 }, (v) => {
    const val = v[cfg.key];
    field.value = cfg.type === 'lines' ? (val || []).join('\n') : (val ? String(val) : '');
  });
  let timer = 0;
  field.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const val = cfg.type === 'lines'
        ? [...new Set(field.value.split('\n').map((x) => x.trim()).filter(Boolean))]
        : Math.max(+(cfg.min || 0), parseFloat(field.value) || 0);
      chrome.storage.local.set({ [cfg.key]: val });
    }, 400);
  });
  wrap.append(t, field);
  return wrap;
}

const GROUP_ORDER = ['Home and feeds', 'Feeds', 'Thumbnails and titles', 'Video page', 'Player', 'Posts and videos', 'Comments', 'Search',
  'Pages', 'Prices', 'Ads', 'Ads and suggestions', 'Counts and badges', 'Profiles', 'Left menu', 'Top bar', 'Navigation', 'Appearance', 'Other'];

/* ---------------- YouTube: blocked words and channels ---------------- */

let ytBox = null;
function makeList(key, title, hint) {
    const wrap = document.createElement('label');
    wrap.className = 'yt-list';
    const t = document.createElement('span');
    t.textContent = title;
    const ta = document.createElement('textarea');
    ta.rows = 3;
    ta.placeholder = hint;
    chrome.storage.local.get({ [key]: [] }, (v) => { ta.value = v[key].join('\n'); });
    ta.addEventListener('change', () => {
      chrome.storage.local.set({ [key]: [...new Set(ta.value.split('\n').map((x) => x.trim()).filter(Boolean))] });
    });
    wrap.append(t, ta);
    return wrap;
}
function youtubeLists() {
  if (ytBox) return ytBox;
  ytBox = document.createElement('div');
  ytBox.className = 'yt-lists';
  const make = makeList;
  ytBox.append(
    make('ytBlockWords', 'Blocked words in titles (one per line)', 'e.g. reaction\nprank'),
    make('ytBlockChannels', 'Blocked channels (one per line)', 'e.g. @SomeChannel')
  );
  return ytBox;
}

// Blocked words and accounts shared by every site (each site's "blocked words" switch uses them)
(function globalLists() {
  const box = $('sites') || document.body;
  const d = document.createElement('details');
  d.className = 'site global-lists';
  const sum = document.createElement('summary');
  const chev = document.createElement('span'); chev.className = 'chev'; chev.textContent = '›';
  const name = document.createElement('span'); name.className = 'name'; name.textContent = 'Blocked words and accounts (all sites)';
  sum.append(chev, name);
  const body = document.createElement('div'); body.className = 'body yt-lists';
  body.append(makeList('sdBlockWords', 'Words (one per line): posts, videos, items and results containing them are hidden', 'e.g. spoiler\nelection'),
    makeList('sdBlockUsers', 'Accounts (one per line): usernames, handles, communities, senders or sites', 'e.g. @someone\nr/somesub'));
  d.append(sum, body);
  box.parentNode.insertBefore(d, box);
})();

// Tags and users for Lofter, Tumblr and AO3: censor, blur or always show
(function tagRules() {
  const box = $('sites') || document.body;
  const d = document.createElement('details');
  d.className = 'site tag-rules';
  const sum = document.createElement('summary');
  const chev = document.createElement('span'); chev.className = 'chev'; chev.textContent = '›';
  const name = document.createElement('span'); name.className = 'name'; name.textContent = 'Tags and users (Lofter, Tumblr, AO3)';
  const count = document.createElement('span'); count.className = 'count';
  sum.append(chev, name, count);
  const body = document.createElement('div'); body.className = 'body yt-lists';
  const LISTS = [
    ['sdxHide', 'Censor: hide the post completely', 'e.g. =Some Exact Tag\n@someblog'],
    ['sdxBlur', 'Blur: keep the post blurred until you click it', 'e.g. spoilers\n@anotherblog'],
    ['sdxShow', 'Always show: exceptions that win over the lists above, presets and each site\'s own lists', 'e.g. =A Tag A Preset Catches'],
    ['sdTagAliases', 'Display names: one per line, the tag as the site writes it, then =>, then how to show it', 'Someone (Video Blogging RPF) => Someone']
  ];
  const areas = {};
  const split = (t) => [...new Set(t.split('\n').map((x) => x.trim()).filter(Boolean))];
  const counts = () => { count.textContent = LISTS.slice(0, 3).map(([k]) => split(areas[k].value).length).join(' / '); };
  let timer = 0;
  const save = () => {
    clearTimeout(timer); timer = 0;
    const out = {};
    for (const [k] of LISTS) out[k] = split(areas[k].value);
    chrome.storage.local.set(out);
  };
  for (const [key, title, hint] of LISTS) {
    const wrap = document.createElement('label');
    wrap.className = 'yt-list';
    const t = document.createElement('span');
    t.textContent = title;
    const ta = document.createElement('textarea');
    ta.rows = 3;
    ta.spellcheck = false;
    ta.placeholder = hint;
    ta.addEventListener('input', () => { counts(); clearTimeout(timer); timer = setTimeout(save, 500); });
    ta.addEventListener('blur', () => { if (timer) save(); });
    areas[key] = ta;
    wrap.append(t, ta);
    body.appendChild(wrap);
  }
  window.addEventListener('pagehide', () => { if (timer) save(); });
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = 'One per line. A line is a tag, or a user when it starts with @ (a Lofter or Tumblr blog name, an AO3 username or pseud). Not case-sensitive: a tag line matches every tag containing it; start it with = for that exact tag only. If a post matches more than one list, Always show wins, then Censor, then Blur.';
  body.appendChild(hint);
  // Blur only pictures and videos
  const media = document.createElement('label');
  media.className = 'feature';
  const mediaText = document.createElement('span');
  mediaText.textContent = 'Blur only pictures and videos (the text stays readable; click a picture to show the post)';
  const mediaSw = sw(false, (on) => chrome.storage.local.set({ sdxMediaOnly: on }));
  media.append(mediaSw, mediaText);
  body.appendChild(media);
  const tip = document.createElement('p');
  tip.className = 'hint';
  tip.textContent = 'Tip: right-click a tag or a user\'s link on these sites for Declutter → censor, blur, always show, or show the tag as another name.';
  body.appendChild(tip);
  chrome.storage.local.get({ sdxHide: [], sdxBlur: [], sdxShow: [], sdTagAliases: [], sdxMediaOnly: false }, (v) => {
    for (const [k] of LISTS) areas[k].value = v[k].join('\n');
    mediaSw.checked = !!v.sdxMediaOnly;
    counts();
  });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'local') return;
    for (const [k] of LISTS) if (c[k] && document.activeElement !== areas[k]) areas[k].value = (c[k].newValue || []).join('\n');
    counts();
  });
  d.append(sum, body);
  box.parentNode.insertBefore(d, box);
})();

// "Hide completely / Blur" for a site's own lists and presets.
function modeSelect(select, key) {
  chrome.storage.local.get({ [key]: 'hide' }, (v) => { select.value = v[key] === 'blur' ? 'blur' : 'hide'; });
  select.addEventListener('change', () => chrome.storage.local.set({ [key]: select.value }));
}

chrome.storage.local.get({ sdOff: [] }, async (v) => {
  off = v.sdOff;
  here = await currentSite();
  draw();
  const section = here && document.querySelector('details[data-site="' + here + '"]');
  if (section) section.scrollIntoView({ block: 'start' });
});

/* ---------------- Lofter: hidden tags and users ---------------- */

const PRESETS = self.LD_PRESETS || {};
const lines = (text) => [...new Set(text.split('\n').map((s) => s.trim()).filter(Boolean))];
let listsBox = null;

// Built once and moved back in when the switches redraw.
function lofterLists() {
  if (listsBox) return listsBox;
  listsBox = $('lofter-lists').content.firstElementChild.cloneNode(true);
  const q = (id) => listsBox.querySelector('#' + id);
  const counts = () => {
    q('tagCount').textContent = lines(q('tags').value).length + ' 个';
    q('userCount').textContent = lines(q('users').value).length + ' 个';
  };

  // Edited copies of the presets live in ldPresetTags ({ id: [...] }); a preset
  // with no entry there uses presets.js. Editing it back to the original list
  // removes the entry again.
  let presetEdits = {};
  const presetRefresh = {}; // id -> redraw that preset's count and (unfocused) textarea
  const isEdited = (id) => Array.isArray(presetEdits[id]);
  const tagsOf = (id) => (isEdited(id) ? presetEdits[id] : PRESETS[id].tags);
  const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  function drawPresets(active) {
    const box = q('presets');
    box.textContent = '';
    for (const [id, p] of Object.entries(PRESETS)) {
      const row = document.createElement('div');
      row.className = 'preset';
      const cb = sw(active.includes(id), (on) => {
        chrome.storage.local.get({ ldPresets: Object.keys(PRESETS) }, (v) => {
          const set = new Set(v.ldPresets);
          if (on) set.add(id); else set.delete(id);
          chrome.storage.local.set({ ldPresets: [...set] });
        });
      });
      cb.id = 'preset-' + id;
      const label = document.createElement('label');
      label.htmlFor = cb.id;
      label.textContent = p.name + ' ';
      const n = document.createElement('span');
      n.className = 'n';
      label.appendChild(n);
      row.append(cb, label);

      // The tags stay out of sight until 编辑标签 is opened, and are cleared
      // from the popup again when it is closed.
      const ed = document.createElement('details');
      ed.className = 'preset-edit';
      const summary = document.createElement('summary');
      summary.textContent = '编辑标签';
      const ta = document.createElement('textarea');
      ta.spellcheck = false;
      ta.placeholder = '每行一个标签';
      ta.setAttribute('aria-label', p.name + '：标签，每行一个');
      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = '每行一个，输入时自动保存。包含该词的标签都会被屏蔽；以 = 开头则只屏蔽完全相同的标签。';
      const bar = document.createElement('div');
      bar.className = 'row';
      const st = document.createElement('span');
      st.className = 'pstatus';
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.textContent = '恢复默认';
      bar.append(st, reset);
      ed.append(summary, ta, hint, bar);

      const refresh = () => {
        n.textContent = tagsOf(id).length + ' 个标签' + (isEdited(id) ? '（已修改）' : '');
        reset.disabled = !isEdited(id);
        if (ed.open && document.activeElement !== ta) ta.value = tagsOf(id).join('\n');
      };
      presetRefresh[id] = refresh;

      let timer = 0;
      const save = () => {
        clearTimeout(timer);
        timer = 0;
        const list = lines(ta.value);
        if (sameList(list, p.tags)) delete presetEdits[id]; else presetEdits[id] = list;
        chrome.storage.local.set({ ldPresetTags: presetEdits }, () => {
          refresh();
          st.textContent = '已自动保存';
          setTimeout(() => { st.textContent = ''; }, 1500);
        });
      };
      ta.addEventListener('input', () => {
        n.textContent = lines(ta.value).length + ' 个标签（编辑中）';
        clearTimeout(timer);
        timer = setTimeout(save, 500);
      });
      ta.addEventListener('blur', () => { if (timer) save(); });
      window.addEventListener('pagehide', () => { if (timer) save(); });
      ed.addEventListener('toggle', () => {
        if (ed.open) { if (!timer && document.activeElement !== ta) ta.value = tagsOf(id).join('\n'); }
        else { if (timer) save(); ta.value = ''; }
      });
      reset.addEventListener('click', () => {
        clearTimeout(timer);
        timer = 0;
        delete presetEdits[id];
        ta.value = p.tags.join('\n');
        chrome.storage.local.set({ ldPresetTags: presetEdits }, refresh);
      });

      refresh();
      box.append(row, ed);
    }
  }

  modeSelect(q('ldMode'), 'ldMode');

  chrome.storage.local.get({ ldBlockTags: [], ldBlockUsers: [], ldPresets: Object.keys(PRESETS), ldPresetTags: {} }, (v) => {
    q('tags').value = v.ldBlockTags.join('\n');
    q('users').value = v.ldBlockUsers.join('\n');
    presetEdits = v.ldPresetTags || {};
    drawPresets(v.ldPresets);
    counts();
  });

  // The lists save themselves a moment after you stop typing (and when the
  // popup closes), so there is no Save button to forget.
  let saveTimer = 0;
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    chrome.storage.local.set({ ldBlockTags: lines(q('tags').value), ldBlockUsers: lines(q('users').value) }, () => {
      q('status').textContent = '已自动保存';
      setTimeout(() => { q('status').textContent = ''; }, 1500);
    });
  }
  function edited() {
    counts();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 500);
  }
  for (const id of ['tags', 'users']) {
    q(id).addEventListener('input', edited);
    q(id).addEventListener('blur', () => { if (saveTimer) saveNow(); });
  }
  window.addEventListener('pagehide', () => { if (saveTimer) saveNow(); });

  // Export / import happens on its own page (a file dialog would close this popup).
  q('backup').addEventListener('click', () => {
    if (saveTimer) saveNow();
    chrome.tabs.create({ url: chrome.runtime.getURL('lists.html') });
  });

  // Lists changed from a page (× next to a tag, 屏蔽作者) while the popup is open.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.ldBlockTags && document.activeElement !== q('tags')) q('tags').value = (changes.ldBlockTags.newValue || []).join('\n');
    if (changes.ldBlockUsers && document.activeElement !== q('users')) q('users').value = (changes.ldBlockUsers.newValue || []).join('\n');
    if (changes.ldPresetTags) {
      presetEdits = changes.ldPresetTags.newValue || {};
      for (const f of Object.values(presetRefresh)) f();
    }
    counts();
  });
  return listsBox;
}

/* ---------------- AO3: hidden tags, authors, presets and tag names ---------------- */

let ao3Box = null;
function ao3Lists() {
  if (ao3Box) return ao3Box;
  ao3Box = $('ao3-lists').content.firstElementChild.cloneNode(true);
  const q = (id) => ao3Box.querySelector('#' + id);
  const FIELDS = { ao3Tags: 'ao3BlockTags', ao3Users: 'ao3BlockUsers' };
  const counts = () => {
    q('ao3TagCount').textContent = lines(q('ao3Tags').value).length;
    q('ao3UserCount').textContent = lines(q('ao3Users').value).length;
  };

  // The same ready-made lists as Lofter (and your edits to them), switched on or off here separately.
  function drawPresets(active, edits) {
    const box = q('ao3Presets');
    box.textContent = '';
    for (const [id, p] of Object.entries(PRESETS)) {
      const row = document.createElement('div');
      row.className = 'preset';
      const cb = sw(active.includes(id), (on) => {
        chrome.storage.local.get({ ao3Presets: Object.keys(PRESETS) }, (v) => {
          const set = new Set(v.ao3Presets);
          if (on) set.add(id); else set.delete(id);
          chrome.storage.local.set({ ao3Presets: [...set] });
        });
      });
      cb.id = 'ao3-preset-' + id;
      const label = document.createElement('label');
      label.htmlFor = cb.id;
      label.textContent = p.name + ' ';
      const n = document.createElement('span');
      n.className = 'n';
      const list = Array.isArray(edits[id]) ? edits[id] : p.tags;
      n.textContent = list.length + ' tags' + (Array.isArray(edits[id]) ? ' (edited)' : '');
      label.appendChild(n);
      row.append(cb, label);
      box.append(row);
    }
  }

  chrome.storage.local.get({ ao3BlockTags: [], ao3BlockUsers: [], ao3Presets: Object.keys(PRESETS), ldPresetTags: {} }, (v) => {
    for (const [id, key] of Object.entries(FIELDS)) q(id).value = v[key].join('\n');
    drawPresets(v.ao3Presets, v.ldPresetTags || {});
    counts();
  });

  modeSelect(q('ao3Mode'), 'ao3Mode');

  // Filters and reader settings: objects in storage, one field per control
  function bindObject(boxId, attr, key) {
    const controls = [...q(boxId).querySelectorAll('[' + attr + ']')];
    chrome.storage.local.get({ [key]: {} }, (v) => {
      for (const c of controls) {
        const val = v[key][c.getAttribute(attr)];
        if (c.type === 'checkbox') c.checked = !!val;
        else if (val !== undefined && val !== null && val !== 0) c.value = val;
      }
    });
    const save = () => {
      const out = {};
      for (const c of controls) {
        const k = c.getAttribute(attr);
        if (c.type === 'checkbox') out[k] = c.checked;
        else if (c.type === 'number') { const n = parseFloat(c.value); out[k] = Number.isFinite(n) && n > 0 ? n : 0; }
        else out[k] = c.value;
      }
      chrome.storage.local.set({ [key]: out });
    };
    for (const c of controls) c.addEventListener(c.type === 'checkbox' || c.tagName === 'SELECT' ? 'change' : 'input', save);
  }
  bindObject('ao3FilterBox', 'data-f', 'ao3Filters');
  bindObject('ao3ReaderBox', 'data-r', 'ao3ReaderPrefs');

  // Home page choice
  const home = q('ao3Home');
  const custom = q('ao3HomeCustom');
  chrome.storage.local.get({ ao3Home: 'off', ao3HomeCustom: '' }, (v) => {
    home.value = v.ao3Home;
    if (home.value !== v.ao3Home) home.value = 'off';
    custom.value = v.ao3HomeCustom;
    custom.hidden = home.value !== 'custom';
  });
  home.addEventListener('change', () => {
    custom.hidden = home.value !== 'custom';
    chrome.storage.local.set({ ao3Home: home.value });
    if (!custom.hidden) custom.focus();
  });
  custom.addEventListener('input', () => chrome.storage.local.set({ ao3HomeCustom: custom.value.trim() }));

  let timer = 0;
  function saveNow() {
    clearTimeout(timer);
    timer = 0;
    const out = {};
    for (const [id, key] of Object.entries(FIELDS)) out[key] = lines(q(id).value);
    chrome.storage.local.set(out, () => {
      q('ao3Status').textContent = 'Saved';
      setTimeout(() => { q('ao3Status').textContent = ''; }, 1500);
    });
  }
  for (const id of Object.keys(FIELDS)) {
    q(id).addEventListener('input', () => { counts(); clearTimeout(timer); timer = setTimeout(saveNow, 500); });
    q(id).addEventListener('blur', () => { if (timer) saveNow(); });
  }
  window.addEventListener('pagehide', () => { if (timer) saveNow(); });

  // Changed from a page (× after a tag, Hide author) while the popup is open.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const [id, key] of Object.entries(FIELDS)) {
      if (changes[key] && document.activeElement !== q(id)) q(id).value = (changes[key].newValue || []).join('\n');
    }
    if (changes.ldPresetTags || changes.ao3Presets) {
      chrome.storage.local.get({ ao3Presets: Object.keys(PRESETS), ldPresetTags: {} }, (v) => drawPresets(v.ao3Presets, v.ldPresetTags || {}));
    }
    counts();
  });
  return ao3Box;
}
