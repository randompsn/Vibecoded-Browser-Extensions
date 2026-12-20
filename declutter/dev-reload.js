/* dev-reload.js - reloads this extension by itself when its files change.
 *
 * Only for an extension loaded with "Load unpacked" (one installed from the
 * Chrome Web Store has an update_url and is left alone). It reads the
 * extension's own files from the folder on disk - the manifest, every file
 * listed in sites.js, the popup and the pages and scripts it loads - and keeps a
 * fingerprint of them. When the fingerprint changes (you unzipped a new
 * version over the folder, or Claude wrote new files there), the extension
 * reloads itself, then refreshes the open tabs of the sites it works on so the
 * new version takes effect there too.
 *
 * It checks when a page of those sites finishes loading, and every 30 seconds
 * while Chrome is open.
 */
'use strict';

const DEV_UNPACKED = !('update_url' in chrome.runtime.getManifest());
const DEV_KEY = 'devReloadFingerprint';
const DEV_TABS_KEY = 'devReloadTabs';

function devSiteMatches() {
  const all = (self.SD_SITES || []).flatMap((s) => s.matches);
  return [...new Set(all)];
}

async function devFiles() {
  const m = chrome.runtime.getManifest();
  const files = new Set(['manifest.json']);
  for (const c of m.content_scripts || []) for (const f of [...(c.js || []), ...(c.css || [])]) files.add(f);
  for (const site of self.SD_SITES || []) {
    for (const s of site.scripts) for (const f of [...(s.js || []), ...(s.css || [])]) files.add(f);
  }
  for (const f of ['sites.js', 'settings.js', 'lists.html', 'lists.js', 'dashboard/newtab.html', 'dashboard/newtab.js', 'dashboard/newtab.css', 'dashboard/launch.js', 'dashboard/rules.js', 'backup.html', 'backup.js', 'pause/core.js', 'pause/content.js', 'pause/settings.html', 'pause/settings.js']) files.add(f);
  if (m.background && m.background.service_worker) files.add(m.background.service_worker);
  files.add('dev-reload.js');
  const popup = m.action && m.action.default_popup;
  if (popup) {
    files.add(popup);
    try {
      const html = await (await fetch(chrome.runtime.getURL(popup), { cache: 'no-store' })).text();
      for (const s of html.matchAll(/<(?:script|link)[^>]+(?:src|href)=["']([^"':]+)["']/g)) files.add(s[1]);
    } catch (e) { /* popup unreadable: skip its scripts */ }
  }
  return [...files];
}

// A short fingerprint of every file's contents.
async function devFingerprint() {
  let h = 2166136261;
  for (const f of (await devFiles()).sort()) {
    let text = '';
    try {
      text = await (await fetch(chrome.runtime.getURL(f), { cache: 'no-store' })).text();
    } catch (e) {
      text = '\u0000missing';
    }
    const s = f + '\u0001' + text + '\u0002';
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  return h.toString(16);
}

let devChecking = false;
async function devCheck() {
  if (!DEV_UNPACKED || devChecking) return;
  devChecking = true;
  try {
    const now = await devFingerprint();
    const stored = (await chrome.storage.local.get(DEV_KEY))[DEV_KEY];
    if (!stored) {
      await chrome.storage.local.set({ [DEV_KEY]: now });
    } else if (stored !== now) {
      await chrome.storage.local.set({ [DEV_KEY]: now, [DEV_TABS_KEY]: true });
      chrome.runtime.reload();
    }
  } finally {
    devChecking = false;
  }
}

// After a reload: refresh the open tabs of the sites this extension works on.
async function devAfterReload() {
  const flag = (await chrome.storage.local.get(DEV_TABS_KEY))[DEV_TABS_KEY];
  if (!flag) return;
  await chrome.storage.local.remove(DEV_TABS_KEY);
  const tabs = await chrome.tabs.query({ url: devSiteMatches() });
  for (const t of tabs) chrome.tabs.reload(t.id);
}

if (DEV_UNPACKED) {
  devAfterReload();
  devCheck();
  chrome.alarms.create('dev-reload', { periodInMinutes: 0.5 });
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'dev-reload') devCheck(); });
  chrome.tabs.onUpdated.addListener((id, info) => { if (info.status === 'complete') devCheck(); });
}
