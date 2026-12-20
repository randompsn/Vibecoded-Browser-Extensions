/* Declutter - common/hackernews.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "hn",
    items: "tr.athing",
    text: ".titleline",
    user: ".hnuser",
    userInNext: true,
    sweep: () => {
      // a story's second row (points, user, comments) goes with it
      for (const r of document.querySelectorAll('tr.athing')) { const n = r.nextElementSibling; if (n) n.toggleAttribute('data-sd-c-blocked', r.hasAttribute('data-sd-c-blocked')); }
    }
});
