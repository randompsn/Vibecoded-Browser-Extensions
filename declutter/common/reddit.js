/* Declutter - common/reddit.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "rd",
    items: "shreddit-post",
    text: "[slot=\"title\"], a[slot=\"full-post-link\"], [slot=\"text-body\"]",
    feed: "shreddit-feed shreddit-post",
    userAttr: ["author", "subreddit-prefixed-name", "subreddit-name"],
    autoplay: true
});
