/* Declutter - pause/settings.js: the Pause settings page. */
'use strict';

const $ = (id) => document.getElementById(id);
const QUICK = ['youtube.com', 'x.com', 'instagram.com', 'reddit.com', 'tiktok.com', 'facebook.com', 'bilibili.com', 'twitch.tv', 'bsky.app',
  'pinterest.com', 'netflix.com', 'linkedin.com', 'tumblr.com', 'news.ycombinator.com', 'lofter.com', 'temu.com', 'amazon.com', 'ubereats.com', 'doordash.com'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const UNLOCK_MINUTES = 10;

let config = { ...PZ_DEFAULT_CONFIG };
let usage = {};
let unlockUntil = 0;
const granted = new Set(); // domains the extension may already read
async function learnGranted(domains) {
  for (const d of domains) {
    // allowed on any of its addresses (Declutter's own sites are allowed on www.)
    for (const o of pzPatterns({ domain: d })) {
      if (await chrome.permissions.contains({ origins: [o] }).catch(() => false)) { granted.add(d); break; }
    }
  }
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids) if (c != null) e.append(c);
  return e;
}
const msg = (t) => { $('msg').textContent = t; };

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => chrome.storage.local.set({ pzConfig: config }).then(() => msg('Saved.')), 300);
}

/* ---------------- lock ---------------- */

const locked = () => config.lockSeconds > 0 && Date.now() > unlockUntil;
function drawLock() {
  $('lock').hidden = !locked();
  $('form').disabled = locked();
  $('enabled').disabled = locked();
}
$('unlock').addEventListener('click', () => {
  const b = $('unlock');
  b.disabled = true;
  let left = config.lockSeconds;
  const tick = () => {
    if (document.visibilityState !== 'visible') { setTimeout(tick, 500); return; } // only counts while you watch
    $('lockText').textContent = 'Unlocking in ' + left + ' s. You can still change your mind.';
    if (left-- <= 0) {
      unlockUntil = Date.now() + UNLOCK_MINUTES * 60000;
      chrome.storage.local.set({ pzUnlockUntil: unlockUntil });
      $('lockText').textContent = 'Settings are locked, so a change has to be deliberate.';
      b.disabled = false;
      drawLock();
      msg('Unlocked for ' + UNLOCK_MINUTES + ' minutes.');
      setTimeout(drawLock, UNLOCK_MINUTES * 60000 + 500);
      return;
    }
    setTimeout(tick, 1000);
  };
  tick();
});

/* ---------------- sites ---------------- */

function num(site, key, label, min, max, step = 1) {
  return el('label', { class: 'f' }, label,
    el('input', { type: 'number', min, max, step, value: site[key], onchange: (e) => {
      const v = Math.max(min, Math.min(max, Math.round(+e.target.value || 0)));
      e.target.value = v; site[key] = v; save();
    } }));
}

function scheduleRow(site, r, i) {
  const days = el('div', { class: 'days' });
  DAYS.forEach((d, n) => {
    const cb = el('input', { type: 'checkbox', checked: r.days.includes(n), onchange: (e) => {
      r.days = e.target.checked ? [...new Set([...r.days, n])].sort() : r.days.filter((x) => x !== n);
      save();
    } });
    days.append(el('label', { title: d }, cb, d));
  });
  return el('div', { class: 'sched' }, days,
    el('input', { type: 'time', value: r.from, 'aria-label': 'From', onchange: (e) => { r.from = e.target.value; save(); } }),
    el('span', { class: 'muted', text: 'to' }),
    el('input', { type: 'time', value: r.to, 'aria-label': 'To', onchange: (e) => { r.to = e.target.value; save(); } }),
    el('button', { type: 'button', class: 'bad', text: 'Remove', onclick: () => { site.schedules.splice(i, 1); save(); drawSites(); } }));
}

function siteCard(site, idx) {
  const promptSel = el('select', { 'aria-label': 'Question', onchange: (e) => {
    if (e.target.value === '__custom') { custom.hidden = false; custom.focus(); return; }
    custom.hidden = true; site.prompt = e.target.value; save();
  } });
  const isPreset = PZ_PROMPTS.includes(site.prompt);
  for (const p of PZ_PROMPTS) promptSel.append(el('option', { value: p, text: p, selected: p === site.prompt }));
  promptSel.append(el('option', { value: '__custom', text: 'Your own question…', selected: !isPreset }));
  const custom = el('input', { type: 'text', value: isPreset ? '' : site.prompt, placeholder: 'Your own question', maxlength: 120, onchange: (e) => { site.prompt = e.target.value.trim() || PZ_PROMPTS[0]; save(); } });
  custom.hidden = isPreset;

  const scheds = el('div');
  site.schedules.forEach((r, i) => scheds.append(scheduleRow(site, r, i)));

  return el('div', { class: 'card' + (site.on ? '' : ' off') },
    el('div', { class: 'card-head' },
      el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: site.on, onchange: (e) => { site.on = e.target.checked; save(); drawSites(); } })),
      el('span', { class: 'name', text: site.domain }),
      el('button', { type: 'button', class: 'bad', text: 'Remove', onclick: () => { config.sites.splice(idx, 1); save(); drawSites(); } })),
    el('div', { class: 'grid' },
      num(site, 'wait', 'Wait before a visit (seconds)', 0, 300),
      num(site, 'waitStep', 'Longer by, for each visit today (seconds)', 0, 120),
      num(site, 'session', 'A visit lasts (minutes)', 1, 240),
      num(site, 'warn', 'Warn before a visit ends (seconds, 0 = no)', 0, 300, 5),
      num(site, 'cooldown', 'Break between visits (minutes, 0 = none)', 0, 720),
      num(site, 'opensPerDay', 'Visits a day (0 = no limit)', 0, 100),
      num(site, 'minutesPerDay', 'Minutes a day (0 = no limit)', 0, 1440, 5),
      el('label', { class: 'f' }, 'Question while you wait', promptSel, custom)),
    el('label', { class: 'check', style: 'margin-top:10px' },
      el('input', { type: 'checkbox', checked: site.strict, onchange: (e) => { site.strict = e.target.checked; save(); } }),
      'Past a daily limit, block the site (otherwise you only wait much longer)'),
    el('label', { class: 'check', style: 'margin-top:6px' },
      el('input', { type: 'checkbox', checked: site.weekendDiff, onchange: (e) => { site.weekendDiff = e.target.checked; save(); drawSites(); } }),
      'Different limits on Saturdays and Sundays'),
    site.weekendDiff ? el('div', { class: 'grid', style: 'margin-top:6px' },
      num(site, 'opensWeekend', 'Weekend visits a day (0 = no limit)', 0, 100),
      num(site, 'minutesWeekend', 'Weekend minutes a day (0 = no limit)', 0, 1440, 5)) : '',
    el('div', { style: 'margin-top:12px' },
      el('div', { class: 'muted', text: 'Blocked times' }),
      scheds,
      el('button', { type: 'button', style: 'margin-top:6px', text: '+ Add blocked time', onclick: () => {
        site.schedules.push({ days: [1, 2, 3, 4, 5], from: '09:00', to: '17:00' }); save(); drawSites();
      } })));
}

function drawSites() {
  const box = $('sites');
  box.replaceChildren(...config.sites.map(siteCard));
  if (!config.sites.length) box.append(el('p', { class: 'muted', text: 'No sites yet. Add one below.' }));
  const have = new Set(config.sites.map((s) => s.domain));
  $('quick').replaceChildren(...QUICK.filter((d) => !have.has(d)).map((d) => el('button', { type: 'button', text: '+ ' + d, onclick: () => addSite(d) })));
}

// Sites outside Declutter's own list need the browser's permission; asked
// inside the click, as browsers require.
function addSite(raw) {
  const domain = pzNormDomain(raw);
  if (!domain) { msg('Enter a site like youtube.com'); return; }
  if (config.sites.some((s) => s.domain === domain)) { msg(domain + ' is already in the list.'); return; }
  const site = { ...PZ_DEFAULT_SITE, id: Math.random().toString(36).slice(2, 10), domain, schedules: [] };
  // Already allowed (Declutter's own sites): no prompt. Otherwise ask, still inside the click.
  const ask = granted.has(domain) ? Promise.resolve(true) : chrome.permissions.request({ origins: pzPatterns(site) }).catch(() => false);
  ask.then((ok) => {
    if (!ok) { msg('Without permission for ' + domain + ', Pause can’t show there.'); return; }
    config.sites.push(site);
    save();
    drawSites();
    $('newDomain').value = '';
  });
}
$('add').addEventListener('click', () => addSite($('newDomain').value));
$('newDomain').addEventListener('keydown', (e) => { if (e.key === 'Enter') addSite($('newDomain').value); });
$('enabled').addEventListener('change', (e) => { config.enabled = e.target.checked; save(); });
$('lockSeconds').addEventListener('change', (e) => { config.lockSeconds = Math.max(0, Math.min(600, Math.round(+e.target.value || 0))); e.target.value = config.lockSeconds; save(); });

/* ---------------- usage ---------------- */

function drawUsage() {
  const today = pzDay();
  const t = usage[today] || {};
  let opens = 0, ms = 0;
  for (const u of Object.values(t)) { opens += u.opens; ms += u.ms; }
  $('opens').textContent = opens;
  $('minutes').textContent = Math.round(ms / 60000);
  $('streak').textContent = pzStreak(config, usage);

  const days = [...Array(7)].map((_, i) => pzDay(Date.now() - i * 86400000));
  const table = el('table');
  table.append(el('tr', {}, el('th', { text: 'Site' }), ...days.map((d) => el('th', { text: d === today ? 'Today' : new Date(d + 'T12:00').toLocaleDateString([], { weekday: 'short' }) }))));
  for (const s of config.sites) {
    const row = el('tr', {}, el('td', { text: s.domain }));
    for (const d of days) {
      const u = (usage[d] || {})[s.id];
      const lim = pzLimits(s, pzDayTime(d));
      const over = u && ((lim.opens && u.opens > lim.opens) || (lim.minutes && u.ms > lim.minutes * 60000) || u.overrides);
      row.append(el('td', { class: over ? 'over' : null, text: u ? u.opens + ' · ' + Math.round(u.ms / 60000) + 'm' : '–' }));
    }
    table.append(row);
  }
  $('usage').replaceChildren(config.sites.length ? table : el('p', { class: 'muted', text: 'Nothing yet.' }));
  drawWeek();
}

// This week: the last 7 days against the 7 before.
function drawWeek() {
  const box = $('week');
  if (!box) return;
  const w = pzWeek(config, usage);
  if (!config.sites.length) { box.replaceChildren(el('p', { class: 'muted', text: 'Nothing yet.' })); return; }
  const change = (now, before) => {
    if (!before) return now ? 'new this week' : '';
    const pct = Math.round((now - before) / before * 100);
    return pct === 0 ? 'same as the week before' : (pct > 0 ? '+' : '') + pct + '% on the week before';
  };
  const head = el('p', {}, el('strong', { text: w.minutes + ' minutes' }), ' on these sites in the last 7 days' + (change(w.minutes, w.minutesBefore) ? ' (' + change(w.minutes, w.minutesBefore) + ')' : '') + '.');
  const table = el('table');
  table.append(el('tr', {}, el('th', { text: 'Site' }), el('th', { text: 'Visits' }), el('th', { text: 'Minutes' }), el('th', { text: 'Change' }), el('th', { text: 'Days within limits' })));
  const rows = [...w.sites].sort((a, b) => b.now.ms - a.now.ms);
  for (const r of rows) {
    const mins = Math.round(r.now.ms / 60000), before = Math.round(r.before.ms / 60000);
    table.append(el('tr', {}, el('td', { text: r.domain }), el('td', { text: String(r.now.opens) }), el('td', { text: String(mins) }),
      el('td', { text: change(mins, before) || '–' }), el('td', { class: r.within < 7 ? 'over' : null, text: r.within + ' / 7' })));
  }
  const top = rows[0] && rows[0].now.ms ? el('p', { class: 'muted', text: 'Most time: ' + rows[0].domain + '.' }) : '';
  box.replaceChildren(head, table, top);
}

/* ---------------- start ---------------- */

chrome.storage.local.get({ pzConfig: PZ_DEFAULT_CONFIG, pzUsage: {}, pzUnlockUntil: 0 }, (v) => {
  config = { ...PZ_DEFAULT_CONFIG, ...v.pzConfig };
  config.sites = (config.sites || []).map((s) => ({ ...PZ_DEFAULT_SITE, ...s, schedules: s.schedules || [] }));
  usage = v.pzUsage;
  unlockUntil = v.pzUnlockUntil;
  // Setting up for the first time: no lock until the first visit is counted.
  if (!config.sites.length || !Object.keys(usage).length) unlockUntil = Math.max(unlockUntil, Date.now() + UNLOCK_MINUTES * 60000);
  $('enabled').checked = config.enabled;
  $('lockSeconds').value = config.lockSeconds;
  drawSites();
  drawUsage();
  drawLock();
  learnGranted(QUICK);
});
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c.pzUsage) { usage = c.pzUsage.newValue || {}; drawUsage(); }
});
