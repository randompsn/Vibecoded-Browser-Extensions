/* Declutter - ubereats/content.js: Uber Eats's selectors for shop/engine.js and common/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'uePrices',
    delivery: true,
    pageType: () => (/^\/(cart|checkout)/.test(location.pathname) ? 'cart' : 'other'),
    itemScope: 'main, #main-content, [role="main"], body',
    card: "[data-testid^=\"store-item\"], [data-testid=\"store-card\"]",
    tile: "a[href*=\"/store/\"]"
  });
  self.sdCommon({"prefix": "ue", "items": "[data-testid^=\"store-item\"], [data-testid=\"store-card\"], a[href*=\"/store/\"]", "text": "h3, span", "feed": "[data-testid=\"store-card\"]"});
})();
