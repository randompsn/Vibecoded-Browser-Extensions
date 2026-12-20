/* Declutter - common/tiktok.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "tt",
    items: "[data-e2e=\"recommend-list-item-container\"], [data-e2e=\"user-post-item\"], [data-e2e=\"search_top-item\"], [data-e2e=\"search_video-item\"]",
    text: "[data-e2e=\"video-desc\"], [data-e2e=\"search-card-desc\"], [data-e2e=\"browse-video-desc\"]",
    user: "[data-e2e=\"video-author-uniqueid\"], [data-e2e=\"search-card-user-unique-id\"], a[href^=\"/@\"]",
    feed: "[data-e2e=\"recommend-list-item-container\"], [data-e2e=\"search_top-item\"]",
    autoplay: true
});
