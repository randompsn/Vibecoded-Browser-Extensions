/* Declutter - pause/core.js
 *
 * "Pause", modelled on ScreenZen: friction before distracting sites.
 * Shared by the background worker and the settings page.
 *
 * chrome.storage.local
 *   pzConfig    { enabled, lockSeconds, sites: [Site] }
 *     Site      { id, domain, label, on,
 *                 wait        seconds to wait before a visit can start
 *                 waitStep    extra seconds for every visit already made today
 *                 session     minutes a visit lasts before the pause comes back
 *                 warn        warn this many seconds before a visit ends (0 = no)
 *                 cooldown    minutes after a visit ends before the next can start
 *                 opensPerDay visits allowed a day (0 = no limit)
 *                 minutesPerDay minutes allowed a day (0 = no limit)
 *                 strict      past a limit: block (true) or only a much longer wait (false)
 *                 weekendDiff true: Saturdays and Sundays use opensWeekend / minutesWeekend
 *                 opensWeekend, minutesWeekend  the weekend limits (0 = no limit)
 *                 prompt      the question shown while waiting
 *                 schedules   [{ days: [0-6], from: 'HH:MM', to: 'HH:MM' }] blocked times }
 *   pzUsage     { 'YYYY-MM-DD': { siteId: { opens, ms, overrides } } }   (60 days)
 *   pzSessions  { siteId: { start, until, lastEnd } }
 *   pzUnlockUntil  time until which settings can be edited
 */
'use strict';

const PZ_DEFAULT_SITE = {
  on: true, wait: 10, waitStep: 2, session: 10, warn: 30, cooldown: 0,
  opensPerDay: 0, minutesPerDay: 0, strict: false,
  weekendDiff: false, opensWeekend: 0, minutesWeekend: 0,
  prompt: 'Is this important?', schedules: []
};
const PZ_DEFAULT_CONFIG = { enabled: true, lockSeconds: 30, sites: [] };
const PZ_PROMPTS = [
  'Is this important?',
  'What are you here to do?',
  'Will you be glad you spent time here?',
  'Is there something you were avoiding?'
];

function pzDay(t = Date.now()) {
  const d = new Date(t);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function pzNormDomain(raw) {
  let s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  try { if (/^[a-z]+:\/\//.test(s)) s = new URL(s).hostname; } catch (e) { return ''; }
  s = s.replace(/^\*\./, '').replace(/^www\./, '').replace(/\/.*$/, '');
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s) ? s : '';
}

function pzSiteFor(config, url) {
  let host = '';
  try { host = new URL(url).hostname.toLowerCase(); } catch (e) { return null; }
  let best = null;
  for (const s of config.sites || []) {
    if (!s.on || !s.domain) continue;
    if (host === s.domain || host.endsWith('.' + s.domain)) {
      if (!best || s.domain.length > best.domain.length) best = s;
    }
  }
  return best;
}

// The daily limits for the day of time t: weekends can have their own.
function pzLimits(site, t = Date.now()) {
  const day = new Date(t).getDay();
  if (site.weekendDiff && (day === 0 || day === 6)) return { opens: site.opensWeekend || 0, minutes: site.minutesWeekend || 0, weekend: true };
  return { opens: site.opensPerDay || 0, minutes: site.minutesPerDay || 0, weekend: false };
}
const pzDayTime = (day) => new Date(day + 'T12:00').getTime();

const pzMinutes = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : null; };

// The scheduled block in force now, if any: { until: 'HH:MM' }
function pzScheduleNow(site, t = Date.now()) {
  const d = new Date(t);
  const now = d.getHours() * 60 + d.getMinutes();
  for (const r of site.schedules || []) {
    const from = pzMinutes(r.from), to = pzMinutes(r.to);
    if (from === null || to === null || from === to) continue;
    const today = d.getDay(), yesterday = (today + 6) % 7;
    const days = r.days && r.days.length ? r.days : [0, 1, 2, 3, 4, 5, 6];
    if (from < to) {
      if (days.includes(today) && now >= from && now < to) return { until: r.to };
    } else { // runs past midnight
      if ((days.includes(today) && now >= from) || (days.includes(yesterday) && now < to)) return { until: r.to };
    }
  }
  return null;
}

/* What happens when a page of this site opens now.
 *   { action: 'allow', until }                  a visit is running
 *   { action: 'block', reason, ... }             nothing to do but leave
 *   { action: 'gate', wait, prompt, over, ... }  wait, then choose
 */
function pzDecide(config, site, usage, sessions, t = Date.now()) {
  const u = (usage[pzDay(t)] || {})[site.id] || { opens: 0, ms: 0, overrides: 0 };
  const s = sessions[site.id] || {};
  const lim = pzLimits(site, t);
  const stats = { opens: u.opens, minutes: Math.round(u.ms / 60000), opensPerDay: lim.opens, minutesPerDay: lim.minutes };
  if (s.until && s.until > t) return { action: 'allow', until: s.until, warn: site.warn, stats };

  const sched = pzScheduleNow(site, t);
  if (sched) return { action: 'block', reason: 'schedule', until: sched.until, stats };

  if (site.cooldown && s.lastEnd && t - s.lastEnd < site.cooldown * 60000) {
    return { action: 'block', reason: 'cooldown', next: s.lastEnd + site.cooldown * 60000, stats };
  }

  const overOpens = lim.opens > 0 && u.opens >= lim.opens;
  const overMinutes = lim.minutes > 0 && u.ms >= lim.minutes * 60000;
  const over = overOpens ? 'opens' : overMinutes ? 'minutes' : '';
  if (over && site.strict) return { action: 'block', reason: over, stats };

  let wait = (site.wait || 0) + (site.waitStep || 0) * u.opens;
  if (over) wait = Math.max(wait * 3, 60);
  wait = Math.min(Math.max(0, Math.round(wait)), 600);
  return { action: 'gate', wait, prompt: site.prompt || PZ_PROMPTS[0], over, session: site.session, stats };
}

// Days in a row, ending today, without going past a limit or overriding one.
function pzStreak(config, usage, t = Date.now()) {
  const limits = Object.fromEntries((config.sites || []).map((s) => [s.id, s]));
  const okDay = (day) => {
    const d = usage[day] || {};
    for (const [id, u] of Object.entries(d)) {
      const s = limits[id];
      if (!s) continue;
      if (u.overrides > 0) return false;
      const lim = pzLimits(s, pzDayTime(day));
      if (lim.opens > 0 && u.opens > lim.opens) return false;
      if (lim.minutes > 0 && u.ms > lim.minutes * 60000) return false;
    }
    return true;
  };
  const first = Object.keys(usage).sort()[0];
  let n = 0;
  for (let i = 0; i < 365; i++) {
    const day = pzDay(t - i * 86400000);
    if (first && day < first) break;
    if (!okDay(day)) break;
    n++;
  }
  return n;
}

function pzPatterns(site) {
  return ['https://' + site.domain + '/*', 'https://www.' + site.domain + '/*', 'https://*.' + site.domain + '/*'];
}

// The last 7 days against the 7 before: per site and in all.
function pzWeek(config, usage, t = Date.now()) {
  const days = (from) => [...Array(7)].map((_, i) => pzDay(t - (from + i) * 86400000));
  const sum = (list, id) => list.reduce((a, d) => {
    const u = (usage[d] || {})[id];
    if (u) { a.opens += u.opens; a.ms += u.ms; a.overrides += u.overrides || 0; }
    return a;
  }, { opens: 0, ms: 0, overrides: 0 });
  const thisWeek = days(0), lastWeek = days(7);
  const sites = (config.sites || []).map((s) => {
    const now = sum(thisWeek, s.id), before = sum(lastWeek, s.id);
    const within = thisWeek.filter((d) => {
      const u = (usage[d] || {})[s.id];
      if (!u) return true;
      const lim = pzLimits(s, pzDayTime(d));
      return !(u.overrides || (lim.opens && u.opens > lim.opens) || (lim.minutes && u.ms > lim.minutes * 60000));
    }).length;
    return { id: s.id, domain: s.domain, now, before, within };
  });
  const total = (k) => sites.reduce((a, x) => a + x[k].ms, 0);
  return { sites, minutes: Math.round(total('now') / 60000), minutesBefore: Math.round(total('before') / 60000) };
}
