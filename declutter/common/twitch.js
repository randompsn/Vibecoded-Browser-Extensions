/* Declutter - common/twitch.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "tw",
    items: "[data-a-target^=\"shelf-card\"], article, .tw-tower > div",
    text: "h3[title], [data-a-target=\"preview-card-title-link\"], p[title]",
    user: "[data-a-target=\"preview-card-channel-link\"]",
    feed: ".tw-tower > div",
    autoplay: true
});
