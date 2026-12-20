/* Declutter - doordash/content.js: DoorDash's selectors for shop/engine.js and common/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'ddPrices',
    delivery: true,
    pageType: () => (/^\/(cart|checkout)/.test(location.pathname) ? 'cart' : 'other'),
    itemScope: 'main, #main-content, [role="main"], body',
    card: "[data-anchor-id=\"StoreCard\"], [data-anchor-id=\"MenuItem\"], [data-testid=\"StoreCard\"], [data-testid=\"MenuItem\"]",
    tile: "[data-anchor-id=\"StoreCard\"], li, a[href*=\"/store/\"]"
  });
  self.sdCommon({"prefix": "dd", "items": "[data-anchor-id=\"StoreCard\"], [data-anchor-id=\"MenuItem\"], [data-testid=\"StoreCard\"], [data-testid=\"MenuItem\"]", "text": "h3, span", "feed": "[data-anchor-id=\"StoreCard\"]"});
})();
