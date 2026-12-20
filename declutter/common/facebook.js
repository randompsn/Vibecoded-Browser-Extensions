/* Declutter - common/facebook.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "fb",
    items: "[aria-posinset], [role=\"feed\"] > div",
    text: "[data-ad-preview=\"message\"], [data-ad-comet-preview=\"message\"]",
    user: "h2 a, h3 a, h4 a, strong a",
    feed: "[role=\"feed\"] > div",
    autoplay: true
});
