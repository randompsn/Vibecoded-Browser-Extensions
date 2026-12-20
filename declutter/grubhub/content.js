/* Declutter - grubhub/content.js: Grubhub / Seamless's selectors for shop/engine.js and common/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'ghPrices',
    delivery: true,
    pageType: () => (/^\/(cart|checkout)/.test(location.pathname) ? 'cart' : 'other'),
    itemScope: 'main, #main-content, [role="main"], body',
    card: "[data-testid=\"restaurant-card\"], [data-testid=\"menu-item\"], .restaurantCard, .menuItem",
    tile: "li, article"
  });
  self.sdCommon({"prefix": "gh", "items": "[data-testid=\"restaurant-card\"], [data-testid=\"menu-item\"], .restaurantCard, .menuItem", "text": "h3, h5, span", "feed": "[data-testid=\"restaurant-card\"], .restaurantCard"});
})();
