/* Declutter - common/bluesky.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "bsky",
    items: "[data-testid^=\"feedItem-by-\"]",
    text: "[data-testid=\"postText\"]",
    feed: "[data-testid^=\"feedItem-by-\"]",
    autoplay: true,
    userTestid: /^feedItem-by-(.+)$/
});
