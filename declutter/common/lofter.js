/* Declutter - common/lofter.js: selectors for common/engine.js (posts with
 * your blocked words or accounts, the lists at the top of the popup). */
self.sdCommon({
    prefix: "lofter",
    items: "#main > .m-mlist:not(#tagpageheader), .m-postlst > .m-mlist, .archiveitm",
    text: ".mlistcnt, .isay, .w-opt, .info",
    user: "a.publishernick, .info a.name"
});
