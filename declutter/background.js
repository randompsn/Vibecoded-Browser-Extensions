/* Declutter - background.js
 *
 * 1. Loads each site's files according to the switches in the popup: a site
 *    or switch that is off has its files left out (chrome.scripting
 *    registered content scripts). When a switch changes, open pages of that
 *    site reload, unless the page follows the switch by itself.
 * 2. Lofter: grid tiles on tag pages don't show a post's tags, so
 *    lofter/content.js asks here; this loads the post's page and reads them.
 * 3. Reloads the extension by itself when its files change (dev-reload.js).
 * 4. The new tab dashboard (dashboard/): keeps its embedding rules in step
 *    with your apps and site permissions (dashboard/rules.js).
 * 5. Pause (pause/, after ScreenZen): the wait before distracting sites,
 *    visit lengths, daily limits, schedules and usage counts.
 */
'use strict';

importScripts('sites.js', 'dev-reload.js', 'dashboard/rules.js', 'pause/core.js');

/* ------------------------------------------------------------------ */
/* 1. Which files load where                                           */
/* ------------------------------------------------------------------ */

const SITES = self.SD_SITES;

function wanted(off) {
  const list = [];
  for (const site of SITES) {
    if (off.includes(site.id)) continue;
    const owner = {};
    for (const f of site.features) for (const file of f.files || []) owner[file] = f.key;
    const on = (file) => !owner[file] || !off.includes(owner[file]);
    // settings.js goes first in the site's first document_start entry, so
    // it runs before every other script there (order is kept within an entry).
    const first = site.scripts.find((s) => s.runAt === 'document_start' && !s.matches && !s.world);
    site.scripts.forEach((s, i) => {
      const css = (s.css || []).filter(on);
      const js = (s === first ? ['settings.js'] : []).concat((s.js || []).filter(on));
      if (!css.length && !js.length) return;
      const entry = { id: site.id + '-' + i, matches: s.matches || site.matches, runAt: s.runAt || 'document_idle' };
      if (css.length) entry.css = css;
      if (js.length) entry.js = js;
      if (s.allFrames) entry.allFrames = true;
      if (s.world) entry.world = s.world;
      list.push(entry);
    });
  }
  return list;
}

// Comparable form of a registered script.
const sig = (s) => JSON.stringify([s.id, s.matches, s.css || [], s.js || [], s.runAt, !!s.allFrames, s.world || 'ISOLATED']);

async function sync() {
  const { sdOff = [] } = await chrome.storage.local.get({ sdOff: [] });
  const want = wanted(sdOff).concat(await pauseWanted());
  const have = await chrome.scripting.getRegisteredContentScripts();
  if (have.map(sig).sort().join('\n') === want.map(sig).sort().join('\n')) return;
  if (have.length) await chrome.scripting.unregisterContentScripts();
  await chrome.scripting.registerContentScripts(want);
}

// One update at a time.
let syncing = Promise.resolve();
const queueSync = () => (syncing = syncing.then(sync).catch((e) => console.error('Declutter:', e)));

// Switches added in 2.6.0 (from SocialFocus and UnTrap) to sites you already
// use start off, so an update doesn't change what you see; turn them on in
// the popup. New sites start on, except their comments and chat.
const OFF_BY_DEFAULT = {
  '2.6.0': ['xComposer', 'xAvatars', 'xMedia', 'xActions', 'xNavNotifs', 'xNavPost',
    'ytBlur', 'ytWatched', 'ytLive', 'ytMixes', 'ytChat', 'ytCards', 'ytNotifs', 'ytSuggest', 'ytTheater',
    'igStories', 'rdComments', 'rdSubFeed', 'rdSubSidebar', 'rdLeftSidebar', 'rdHeader',
    'ttComments', 'twChat', 'hnComments'],
  '2.8.0': ['ytDescription', 'ytShareSave', 'igComments', 'igAutoplay', 'igProfileTabs',
    'rdMedia', 'rdNSFW', 'rdSpoilers', 'rdAvatars', 'rdFlair', 'rdJoin',
    'ttProfileTabs', 'ttMusic', 'ttTags',
    'fbComments', 'fbComposer', 'fbLeftRail', 'fbRightRail', 'fbTabs',
    'etsyGray', 'etsyCatNav', 'etsyFooter', 'walmartGray', 'walmartHeader', 'walmartFooter',
    'targetGray', 'targetHeader', 'targetFooter', 'aliexpressGray', 'aliexpressFooter'],
  '2.9.0': ['ytHomeWatchLater', 'ytHomeYou', 'ytHomeFeed', 'ytHomeFirstRow', 'ytHomeShelves', 'ytNoInfinite', 'ytLowercase',
    'ytSidebar', 'ytChapters', 'ytTitle', 'ytOwner', 'ytActions', 'ytCommentTeaser', 'ytReplies', 'ytCommentNames',
    'ytCommentAvatars', 'ytCommentCount', 'ytDates', 'ytNavSubscriptions', 'ytNavChannels', 'ytNavYou', 'ytNavHelp',
    'ytHeader', 'ytLogo', 'ytLogoLink', 'ytSearchBar'],
  '2.10.0': [
    'xNoInfinite', 'xAutoplay', 'xBlur', 'xDates', 'xLogo', 'xLogoLink', 'xSearchBox', 'xAnimations',
    'igNoInfinite', 'igBlur', 'igDates', 'igCommentNames', 'igCommentAvatars', 'igLogo', 'igLogoLink',
    'rdNoInfinite', 'rdAutoplay', 'rdBlur', 'rdDates', 'rdLowercase', 'rdCommentNames', 'rdReplies',
    'rdTopBar', 'rdLogo', 'rdLogoLink', 'rdSearchBox', 'bskyNoInfinite', 'bskyAutoplay', 'bskyBlur',
    'bskySearchBox', 'biliNoInfinite', 'biliAutoplay', 'biliBlur', 'biliDates', 'biliTopBar', 'biliLogo',
    'biliLogoLink', 'biliSearchBox', 'fbNoInfinite', 'fbAutoplay', 'fbBlur', 'fbCommentNames',
    'fbCommentAvatars', 'fbReplies', 'fbTopBar', 'fbLogo', 'fbLogoLink', 'fbSearchBox', 'fbAnimations',
    'liNoInfinite', 'liAutoplay', 'liBlur', 'liDates', 'liCommentNames', 'liCommentAvatars', 'liReplies',
    'liTopBar', 'liLogo', 'liLogoLink', 'liSearchBox', 'liAnimations', 'ttNoInfinite', 'ttAutoplay',
    'ttBlur', 'ttCommentNames', 'ttCommentAvatars', 'ttReplies', 'ttTopBar', 'ttLogo', 'ttLogoLink',
    'ttSearchBox', 'ttAnimations', 'twNoInfinite', 'twAutoplay', 'twBlur', 'twLowercase', 'twCommentNames',
    'twCommentAvatars', 'twTopBar', 'twLogo', 'twLogoLink', 'twSearchBox', 'twAnimations', 'pinNoInfinite',
    'pinAutoplay', 'pinBlur', 'pinTopBar', 'pinLogo', 'pinLogoLink', 'pinSearchBox', 'pinAnimations',
    'nfBlur', 'nfTopBar', 'nfLogo', 'nfLogoLink', 'nfSearchBox', 'nfGray', 'nfAnimations', 'gmDates',
    'gmGray', 'gmAnimations', 'gBlur', 'gLowercase', 'gLogo', 'gLogoLink', 'gGray', 'gAnimations', 'hnDates',
    'hnLowercase', 'hnCommentNames', 'hnReplies', 'hnTopBar', 'hnLogo', 'hnLogoLink', 'hnGray',
    'hnAnimations', 'tumblrNoInfinite', 'tumblrAutoplay', 'tumblrBlur', 'discordAutoplay', 'discordBlur',
    'discordDates', 'discordCommentNames', 'discordCommentAvatars', 'discordReplies', 'discordGray',
    'discordAnimations', 'amazonLowercase', 'amazonLogo', 'amazonLogoLink', 'ebayLowercase', 'ebayLogo',
    'ebayLogoLink', 'temuNoInfinite', 'weeeNoInfinite', 'weeeLowercase', 'weeeGray', 'etsyLowercase',
    'etsyLogo', 'etsyLogoLink', 'walmartLowercase', 'walmartLogo', 'walmartLogoLink', 'targetLowercase',
    'targetLogo', 'targetLogoLink', 'aliexpressLowercase'],
  '2.11.0': [
    'ueNoInfinite', 'ueLogoLink', 'ueGray', 'ueFooter', 'ddNoInfinite', 'ddLogoLink', 'ddGray', 'ddBell',
    'ddFooter', 'ghNoInfinite', 'ghLogoLink', 'ghGray', 'ghFooter', 'icNoInfinite', 'icLogoLink', 'icGray',
    'icFooter', 'uberLogoLink', 'uberGray', 'lyftLogoLink', 'lyftGray', 'ueRatings', 'ddRatings',
    'ghRatings', 'icRatings'],
  // AO3 (2.18.0): comments stay, and tags keep their full names until you choose
  '2.18.0': ['ao3Comments', 'ao3ShortTags'],
  '2.20.0': ['ao3Reader'],
  // a new name: '2.20.0' had already run once before these were added to it
  '2.20.0-tumblr': ['tumblrEmptyReblogs', 'tumblrPolls', 'tumblrAsks'],
  // post only mode starts off: turn it on in the popup
  '2.25.0': ['tumblrPostOnly', 'lofterPostOnly']
};
// Switches turned on once by an update, because you asked for them (each
// list runs once; switch them off again in the popup and they stay off).
const ON_ONCE = {
  '2.16.0-on': ['xNavPost']
};
async function applyDefaults() {
  const { sdOff = [], sdDefaults = [] } = await chrome.storage.local.get({ sdOff: [], sdDefaults: [] });
  const todo = Object.keys(OFF_BY_DEFAULT).filter((v) => !sdDefaults.includes(v));
  const onTodo = Object.keys(ON_ONCE).filter((v) => !sdDefaults.includes(v));
  if (!todo.length && !onTodo.length) return;
  const off = new Set(sdOff);
  for (const v of todo) for (const k of OFF_BY_DEFAULT[v]) off.add(k);
  for (const v of onTodo) for (const k of ON_ONCE[v]) off.delete(k);
  await chrome.storage.local.set({ sdOff: [...off], sdDefaults: [...sdDefaults, ...todo, ...onTodo] });
}
applyDefaults().catch((e) => console.warn('Declutter defaults:', e));

queueSync();
chrome.runtime.onInstalled.addListener(queueSync);
chrome.runtime.onStartup.addListener(queueSync);

// A switch changed: update the files, then reload the open pages of the
// sites it belongs to (unless every change there is one the page follows).
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.sdOff) return;
  const before = new Set(changes.sdOff.oldValue || []);
  const after = new Set(changes.sdOff.newValue || []);
  const changed = [...before, ...after].filter((k) => before.has(k) !== after.has(k));
  const reload = SITES.filter((site) => changed.some((k) => k === site.id ||
    site.features.some((f) => f.key === k && !f.live)));
  queueSync().then(async () => {
    const matches = reload.flatMap((s) => s.matches);
    if (!matches.length) return;
    for (const t of await chrome.tabs.query({ url: matches })) chrome.tabs.reload(t.id);
  });
});

/* ------------------------------------------------------------------ */
/* 2. Lofter: tags of grid tiles                                       */
/* ------------------------------------------------------------------ */

// Reads a post's tags from its page: the page's keywords that are also
// linked as /tag/... (the keywords line alone can hold the blog's name when
// a post has no tags). At most 4 pages load at once; results are kept for
// the browser session, up to 5000 posts.
const cache = new Map();
const waiting = [];
let running = 0;

function decode(s) {
  try {
    return decodeURIComponent(s);
  } catch (e) {
    return s;
  }
}

function tagsFrom(html) {
  const linked = new Set();
  for (const m of html.matchAll(/\/tag\/([^"'?#<>\s/]+)/g)) {
    const t = decode(m[1]).trim();
    if (t && !t.includes('${')) linked.add(t);
  }
  const kw = /<meta[^>]*name=["']?keywords["']?[^>]*content=["']([^"']*)["']/i.exec(html) ||
    /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']?keywords/i.exec(html);
  if (!kw) return [...linked];
  const words = kw[1].split(/[,，]/).map((s) => s.trim()).filter(Boolean);
  const both = words.filter((w) => linked.has(w));
  return both.length ? both : [...linked];
}

async function load(url) {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) return [];
  return tagsFrom(await res.text());
}

function pump() {
  while (running < 4 && waiting.length) {
    const { url, resolve } = waiting.shift();
    running++;
    load(url)
      .catch(() => [])
      .then((tags) => {
        if (cache.size > 5000) cache.delete(cache.keys().next().value);
        cache.set(url, tags);
        resolve(tags);
      })
      .finally(() => {
        running--;
        pump();
      });
  }
}

function tagsOf(url) {
  if (cache.has(url)) return Promise.resolve(cache.get(url));
  return new Promise((resolve) => {
    waiting.push({ url, resolve });
    pump();
  });
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'ld-tags' || typeof msg.url !== 'string') return false;
  if (!/^https:\/\/[a-z0-9-]+\.lofter\.com\/post\/[\w-]+$/i.test(msg.url)) {
    reply([]);
    return false;
  }
  tagsOf(msg.url).then(reply);
  return true;
});

/* ------------------------------------------------------------------ */
/* 4. New tab dashboard                                                */
/* ------------------------------------------------------------------ */

// Asked for on November 18, 2026: the Essay Editor (with its deadline
// countdown) opens on every new tab. Added once; after that the choice is
// changed in the dashboard's ⚙ like any other.
const ESSAY = { name: 'Essay Editor', url: 'https://claude.ai/artifact/PJ1526xfjS82pnse34NgoB' };
async function addEssayEditor() {
  const { apps = [], layout = {}, seeded = false } = await chrome.storage.sync.get({ apps: [], layout: {}, seeded: false });
  if (seeded) return;
  let app = apps.find((a) => a.url === ESSAY.url);
  if (!app) {
    // claude.ai refuses to be shown inside other pages, so it's a link, and opens as the whole new tab
    app = { id: 'essay-editor', name: ESSAY.name, url: ESSAY.url, mode: 'link', w: 1, h: 1, check: { status: 'blocked', why: 'claude.ai does not allow embedding', at: Date.now() } };
    apps.unshift(app);
  }
  const next = { ...layout };
  if (!next.launch) next.launch = app.id;
  await chrome.storage.sync.set({ apps, layout: next, seeded: true });
}
chrome.runtime.onInstalled.addListener(async () => {
  await addEssayEditor().catch((e) => console.warn('Dashboard setup:', e));
  syncRules().catch((e) => console.warn('Dashboard rules:', e));
});
chrome.permissions.onAdded.addListener(() => syncRules().catch(() => {}));
chrome.permissions.onRemoved.addListener(() => syncRules().catch(() => {}));

/* ------------------------------------------------------------------ */
/* 5. Pause (after ScreenZen)                                          */
/* ------------------------------------------------------------------ */

async function pzLoad() {
  const v = await chrome.storage.local.get({ pzConfig: PZ_DEFAULT_CONFIG, pzUsage: {}, pzSessions: {} });
  return { config: { ...PZ_DEFAULT_CONFIG, ...v.pzConfig }, usage: v.pzUsage, sessions: v.pzSessions };
}

// The pause script runs on every guarded site this extension may read.
async function pauseWanted() {
  const { config } = await pzLoad();
  if (!config.enabled) return [];
  const matches = [];
  for (const site of config.sites) {
    if (!site.on || !site.domain) continue;
    for (const m of pzPatterns(site)) {
      const ok = await chrome.permissions.contains({ origins: [m] }).catch(() => false);
      if (ok && !matches.includes(m)) matches.push(m);
    }
  }
  return matches.length ? [{ id: 'sd-pause', matches, js: ['pause/content.js'], runAt: 'document_start' }] : [];
}
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.pzConfig) queueSync(); });
chrome.permissions.onAdded.addListener(() => queueSync());
chrome.permissions.onRemoved.addListener(() => queueSync());

// Keep 60 days of counts.
function pzTrim(usage) {
  const keep = pzDay(Date.now() - 60 * 86400000);
  for (const d of Object.keys(usage)) if (d < keep) delete usage[d];
}

// One change to the counts at a time, so two tabs can't overwrite each other.
let pzQueue = Promise.resolve();
const pzSerial = (fn) => (pzQueue = pzQueue.then(fn, fn));

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('pz-')) return false;
  pzSerial(async () => {
    const { config, usage, sessions } = await pzLoad();
    const now = Date.now();
    const url = msg.url || (sender.tab && sender.tab.url) || '';
    const site = msg.siteId ? config.sites.find((s) => s.id === msg.siteId) : pzSiteFor(config, url);
    if (msg.type === 'pz-close') {
      if (sender.tab) chrome.tabs.remove(sender.tab.id).catch(() => {});
      return { ok: true };
    }
    if (!config.enabled || !site) return { action: 'allow', until: 0, off: true };
    const today = pzDay(now);
    const day = usage[today] || (usage[today] = {});
    const u = day[site.id] || (day[site.id] = { opens: 0, ms: 0, overrides: 0 });
    if (msg.type === 'pz-check') {
      const s = sessions[site.id];
      // a visit that ran out: remember when, for the cooldown
      if (s && s.until && s.until <= now && !s.lastEnd) { s.lastEnd = s.until; await chrome.storage.local.set({ pzSessions: sessions }); }
      return { ...pzDecide(config, site, usage, sessions, now), siteId: site.id, label: site.label || site.domain };
    }
    if (msg.type === 'pz-open') {
      const d = pzDecide(config, site, usage, sessions, now);
      if (d.action === 'allow') return d;
      if (d.action === 'block') return d;
      u.opens += 1;
      if (d.over) u.overrides += 1;
      sessions[site.id] = { start: now, until: now + Math.max(1, site.session || 10) * 60000, lastEnd: 0 };
      pzTrim(usage);
      await chrome.storage.local.set({ pzUsage: usage, pzSessions: sessions });
      return { action: 'allow', until: sessions[site.id].until, warn: site.warn };
    }
    if (msg.type === 'pz-time') {
      const s = sessions[site.id];
      if (!s || !(s.until > now - 10000)) return { ok: false };
      u.ms += Math.max(0, Math.min(15000, +msg.ms || 0));
      await chrome.storage.local.set({ pzUsage: usage });
      return { ok: true };
    }
    if (msg.type === 'pz-end') {
      const s = sessions[site.id];
      if (s) { s.until = Math.min(s.until || now, now); s.lastEnd = now; await chrome.storage.local.set({ pzSessions: sessions }); }
      return { ok: true };
    }
    return { ok: false };
  }).then(reply, (e) => reply({ action: 'allow', until: 0, error: String(e) }));
  return true;
});

/* ------------------------------------------------------------------ */
/* 6. Tags and users (Lofter, Tumblr, AO3)                             */
/* ------------------------------------------------------------------ */

// How many posts are hidden on the page, on the toolbar icon.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'sdx-count' || !sender.tab) return false;
  const n = Math.max(0, +msg.n || 0);
  chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#55555c' }).catch(() => {});
  chrome.action.setBadgeText({ tabId: sender.tab.id, text: n ? String(n > 999 ? '999+' : n) : '' }).catch(() => {});
  return false;
});

// The display names used to be AO3's own list (2.18.0); now all three sites share one.
(async () => {
  const { ao3TagAliases = [], sdTagAliases = [] } = await chrome.storage.local.get({ ao3TagAliases: [], sdTagAliases: [] });
  if (!ao3TagAliases.length) return;
  const merged = [...new Set([...sdTagAliases, ...ao3TagAliases])];
  await chrome.storage.local.set({ sdTagAliases: merged, ao3TagAliases: [] });
})().catch((e) => console.warn('Declutter aliases:', e));

// Right-click a tag or a user's link on Lofter, Tumblr or AO3.
const SDX_PAGES = ['https://*.lofter.com/*', 'http://*.lofter.com/*', 'https://www.tumblr.com/*', 'https://*.tumblr.com/*',
  'https://archiveofourown.org/*', 'https://www.archiveofourown.org/*'];
const SDX_TAG_LINKS = ['*://www.lofter.com/tag/*', '*://www.tumblr.com/tagged/*', '*://*.tumblr.com/tagged/*',
  '*://archiveofourown.org/tags/*', '*://www.archiveofourown.org/tags/*'];
const SDX_USER_LINKS = ['*://*.lofter.com/*', '*://www.tumblr.com/*', '*://*.tumblr.com/*',
  '*://archiveofourown.org/users/*', '*://www.archiveofourown.org/users/*'];
const TUMBLR_NOT_BLOGS = new Set(['tagged', 'search', 'dashboard', 'explore', 'settings', 'inbox', 'likes', 'following', 'new',
  'communities', 'blog', 'post', 'messaging', 'activity', 'reblog', 'edit', 'login', 'register', 'help', 'policy', 'tumblrmart', 'domains']);

function sdxMenus() {
  chrome.contextMenus.removeAll(() => {
    const add = (o) => chrome.contextMenus.create({ contexts: ['link'], documentUrlPatterns: SDX_PAGES, ...o }, () => void chrome.runtime.lastError);
    add({ id: 'sdx', title: 'Declutter' });
    add({ id: 'sdx-tag-hide', parentId: 'sdx', title: 'Censor this tag', targetUrlPatterns: SDX_TAG_LINKS });
    add({ id: 'sdx-tag-blur', parentId: 'sdx', title: 'Blur this tag', targetUrlPatterns: SDX_TAG_LINKS });
    add({ id: 'sdx-tag-show', parentId: 'sdx', title: 'Always show this tag', targetUrlPatterns: SDX_TAG_LINKS });
    add({ id: 'sdx-tag-alias', parentId: 'sdx', title: 'Show this tag as…', targetUrlPatterns: SDX_TAG_LINKS });
    add({ id: 'sdx-user-hide', parentId: 'sdx', title: 'Censor this user', targetUrlPatterns: SDX_USER_LINKS });
    add({ id: 'sdx-user-blur', parentId: 'sdx', title: 'Blur this user', targetUrlPatterns: SDX_USER_LINKS });
    add({ id: 'sdx-user-show', parentId: 'sdx', title: 'Always show this user', targetUrlPatterns: SDX_USER_LINKS });
  });
}
chrome.runtime.onInstalled.addListener(sdxMenus);
chrome.runtime.onStartup.addListener(sdxMenus);

// { kind: 'tag' | 'user', name } from a link, or null.
function sdxTarget(href) {
  let u;
  try { u = new URL(href); } catch (e) { return null; }
  const host = u.hostname.toLowerCase();
  const seg = u.pathname.split('/').filter(Boolean);
  const dec = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };
  if (host.endsWith('lofter.com')) {
    if (host === 'www.lofter.com' && seg[0] === 'tag' && seg[1]) return { kind: 'tag', name: dec(seg[1]) };
    const m = /^([a-z0-9-]+)\.lofter\.com$/.exec(host);
    if (m && m[1] !== 'www') return { kind: 'user', name: m[1] };
    return null;
  }
  if (host.endsWith('tumblr.com')) {
    if (seg[0] === 'tagged' && seg[1]) return { kind: 'tag', name: dec(seg[1]) };
    const m = /^([a-z0-9-]+)\.tumblr\.com$/.exec(host);
    if (m && m[1] !== 'www') return { kind: 'user', name: m[1] };
    if (host === 'www.tumblr.com' && seg[0] && !TUMBLR_NOT_BLOGS.has(seg[0].toLowerCase())) return { kind: 'user', name: seg[0].toLowerCase() };
    return null;
  }
  if (host.endsWith('archiveofourown.org')) {
    // AO3 writes / . & ? # in tag addresses as *s* *d* *a* *q* *h*
    if (seg[0] === 'tags' && seg[1]) {
      const name = dec(seg[1]).replace(/\*s\*/g, '/').replace(/\*d\*/g, '.').replace(/\*a\*/g, '&').replace(/\*q\*/g, '?').replace(/\*h\*/g, '#');
      return { kind: 'tag', name };
    }
    if (seg[0] === 'users' && seg[1]) return { kind: 'user', name: dec(seg[1]) };
  }
  return null;
}

function sdxToast(tabId, text) {
  chrome.scripting.executeScript({
    target: { tabId },
    func: (t) => {
      const el = document.createElement('div');
      el.textContent = t;
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483646;padding:9px 16px;border-radius:8px;background:#2a2a2e;color:#eee;font:13px/1.4 system-ui,"PingFang SC",sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.4)';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 3500);
    },
    args: [text]
  }).catch(() => {});
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const id = String(info.menuItemId);
  if (!id.startsWith('sdx-') || !info.linkUrl) return;
  const [, kind, action] = id.split('-');
  const target = sdxTarget(info.linkUrl);
  if (!target || target.kind !== kind) {
    if (tab) sdxToast(tab.id, kind === 'tag' ? 'Declutter: that link isn\'t a tag.' : 'Declutter: that link isn\'t a user.');
    return;
  }
  const v = await chrome.storage.local.get({ sdxHide: [], sdxBlur: [], sdxShow: [], sdTagAliases: [] });
  if (action === 'alias') {
    if (!tab) return;
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (t) => prompt('Show the tag "' + t + '" as:', t),
      args: [target.name]
    }).catch(() => [{}]);
    const shown = res && typeof res.result === 'string' ? res.result.trim() : '';
    const low = target.name.toLowerCase();
    const rest = v.sdTagAliases.filter((l) => String(l).split(/\s*(?:=>|→|->)\s*/)[0].trim().toLowerCase() !== low);
    if (shown && shown !== target.name) rest.push(target.name + ' => ' + shown);
    await chrome.storage.local.set({ sdTagAliases: rest });
    sdxToast(tab.id, shown && shown !== target.name ? 'Declutter: the tag now shows as "' + shown + '".' : 'Declutter: the tag shows its own name.');
    return;
  }
  const line = kind === 'tag' ? '=' + target.name : '@' + target.name;
  const key = { hide: 'sdxHide', blur: 'sdxBlur', show: 'sdxShow' }[action];
  if (!key) return;
  // one line lives in one list: take it out of the other two
  const same = (l) => String(l).trim().toLowerCase() === line.toLowerCase();
  const next = {};
  for (const k of ['sdxHide', 'sdxBlur', 'sdxShow']) next[k] = v[k].filter((l) => !same(l));
  next[key].push(line);
  await chrome.storage.local.set(next);
  const what = kind === 'tag' ? 'This tag' : 'This user';
  if (tab) sdxToast(tab.id, 'Declutter: ' + what + (action === 'hide' ? ' is now censored.' : action === 'blur' ? ' is now blurred.' : ' is now always shown.'));
});
sdxMenus(); // the service worker starts often; the menu is rebuilt each time
