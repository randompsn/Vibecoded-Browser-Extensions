/* Declutter - common/x.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "x",
    items: "[data-testid=\"cellInnerDiv\"]:has(article)",
    text: "[data-testid=\"tweetText\"]",
    user: "[data-testid=\"User-Name\"] a[href^=\"/\"]",
    feed: "[data-testid=\"primaryColumn\"] [data-testid=\"cellInnerDiv\"]",
    autoplay: true,
    // X rebuilds the cells as you scroll: a post is known by its id, any
    // other cell by its place in the list.
    key: (c) => {
        const t = c.querySelector('article a[href*="/status/"] time');
        const m = t && /\/status\/(\d+)/.exec(t.closest('a').getAttribute('href') || '');
        return m ? m[1] : '';
    },
    // The list's full height when the first page was taken (it covers the
    // posts X hasn't drawn yet). Also left on the list for x/content.js.
    limit: (cells) => {
        const list = cells[0] && cells[0].parentElement;
        if (!list) return NaN;
        const h = list.offsetHeight;
        list.setAttribute('data-sd-c-limit', String(h));
        return h;
    },
    pos: (c) => {
        const m = /translateY\(([-\d.]+)px\)/.exec(c.style.transform || '');
        return m ? parseFloat(m[1]) : NaN;
    }
});
