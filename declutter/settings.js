/* Declutter - settings.js
 *
 * Loaded first on every site, before the page is drawn. Tells the other
 * scripts which switches in the toolbar popup are off:
 *   sdOn('temuPrices')        true unless that switch is off
 *   SD_READY                  resolves once the switches have been read
 *   <html data-sd-off="...">  the switches that are off, for CSS and for
 *                             scripts that run in the page's own world;
 *                             <html data-sd-ready> once it is filled in
 * The page follows changes right away where it can (X, YouTube); the rest
 * reloads (background.js).
 */
'use strict';

(() => {
  let off = [];
  const root = () => document.documentElement;

  function apply(list) {
    off = list || [];
    const r = root();
    if (!r) return;
    if (off.length) r.setAttribute('data-sd-off', off.join(' '));
    else r.removeAttribute('data-sd-off');
    // A copy scripts can read before the page draws (youtube/early.js).
    try { localStorage.setItem('sd-off', off.join(' ')); } catch (e) { /* storage blocked */ }
  }

  // Last time's switches first, so the page doesn't flash.
  try { apply((localStorage.getItem('sd-off') || '').split(' ').filter(Boolean)); } catch (e) { /* storage blocked */ }

  self.sdOn = (key) => !off.includes(key);
  self.SD_READY = new Promise((resolve) => {
    try {
      chrome.storage.local.get({ sdOff: [] }, (v) => {
        apply(v.sdOff);
        if (root()) root().setAttribute('data-sd-ready', '');
        resolve();
      });
      chrome.storage.onChanged.addListener((c, area) => {
        if (area === 'local' && c.sdOff) apply(c.sdOff.newValue || []);
      });
    } catch (e) {
      resolve(); // extension reloaded: keep what we have
    }
  });
})();
