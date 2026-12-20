/* Declutter - common/pinterest.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "pin",
    items: "[data-test-id=\"pin\"], [data-grid-item=\"true\"]",
    text: "[data-test-id=\"pinrep-footer\"], [data-test-id=\"pin-title\"], a[aria-label]",
    user: "[data-test-id=\"pinner-name\"]",
    feed: "[data-grid-item=\"true\"]",
    autoplay: true,
    altText: true
});
