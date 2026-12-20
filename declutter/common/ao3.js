/* Declutter - common/ao3.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "ao3",
    items: "li.blurb",
    text: "li.blurb h4.heading, li.blurb h5.fandoms, li.blurb ul.tags, li.blurb blockquote.summary",
    user: "a[rel=\"author\"]"
});
