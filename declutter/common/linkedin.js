/* Declutter - common/linkedin.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "li",
    items: ".feed-shared-update-v2, [data-urn^=\"urn:li:activity\"]",
    text: ".update-components-text",
    user: ".update-components-actor__title, .update-components-actor__meta-link",
    feed: ".feed-shared-update-v2",
    autoplay: true
});
