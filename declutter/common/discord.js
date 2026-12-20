/* Declutter - common/discord.js: selectors for common/engine.js. */
self.sdCommon({
    prefix: "discord",
    items: "li[id^=\"chat-messages-\"]",
    text: "[id^=\"message-content-\"]",
    user: "[id^=\"message-username-\"]",
    autoplay: true
});
