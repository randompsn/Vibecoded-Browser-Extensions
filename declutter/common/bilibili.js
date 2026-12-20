/* Declutter - common/bilibili.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "bili",
    items: ".bili-video-card, .video-page-card-small, .feed-card, .bili-feed-card",
    text: ".bili-video-card__info--tit, .title, h3",
    user: ".bili-video-card__info--author, .upname .name, .bili-video-card__info--owner",
    feed: ".bili-video-card, .feed-card, .bili-feed-card",
    autoplay: true
});
