/* Declutter - common/tumblr.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "tumblr",
    items: "article",
    text: "article",
    user: "header a[href*=\"tumblr.com\"], header a[aria-label]",
    feed: "[data-cell-id]",
    autoplay: true
});
