/* Declutter - backup.js: export, import and reset settings (from SocialFocus). */
'use strict';
const msg = (t) => { document.getElementById('msg').textContent = t; };
// Bookkeeping that belongs to this computer, not to your settings
const SKIP = new Set(['devReloadFingerprint', 'devReloadTabs', 'sdSig', 'sdDefaults', 'pzSessions', 'pzUnlockUntil']);

document.getElementById('export').addEventListener('click', async () => {
  const local = await chrome.storage.local.get(null);
  for (const k of Object.keys(local)) if (SKIP.has(k)) delete local[k];
  const sync = await chrome.storage.sync.get(null);
  const data = { app: 'Declutter', version: chrome.runtime.getManifest().version, saved: new Date().toISOString(), local, sync };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = 'declutter-settings-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  msg('Saved.');
});

document.getElementById('file').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (data.app !== 'Declutter' || typeof data.local !== 'object') throw new Error('this is not a Declutter backup');
    const local = { ...data.local };
    for (const k of Object.keys(local)) if (SKIP.has(k)) delete local[k];
    if (local.sdOff && !Array.isArray(local.sdOff)) throw new Error('the switches in it are unreadable');
    const keep = await chrome.storage.local.get([...SKIP]);
    await chrome.storage.local.clear();
    await chrome.storage.local.set({ ...local, ...keep });
    if (data.sync && typeof data.sync === 'object') { await chrome.storage.sync.clear(); await chrome.storage.sync.set(data.sync); }
    msg('Imported the settings saved ' + (data.saved ? new Date(data.saved).toLocaleString() : '') + '. Sites set to Embed on the dashboard need their permission again: edit each and press Save.');
  } catch (e) {
    msg('Couldn’t import that file: ' + e.message);
  }
});

const reset = document.getElementById('reset');
reset.addEventListener('click', async () => {
  if (reset.dataset.sure !== '1') { reset.dataset.sure = '1'; reset.textContent = 'Really reset?'; return; }
  await chrome.storage.local.set({ sdOff: [] });
  reset.dataset.sure = ''; reset.textContent = 'Reset switches';
  msg('Every site and switch is on again.');
});
