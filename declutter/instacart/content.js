/* Declutter - instacart/content.js: Instacart's selectors for shop/engine.js and common/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'icPrices',
    delivery: true,
    pageType: () => (/^\/(cart|checkout)/.test(location.pathname) ? 'cart' : 'other'),
    itemScope: 'main, #main-content, [role="main"], body',
    card: "[data-testid=\"item_list_item\"], li[data-testid^=\"item\"], [data-testid=\"item-card\"]",
    tile: "li, [role=\"listitem\"]"
  });
  self.sdCommon({"prefix": "ic", "items": "[data-testid=\"item_list_item\"], li[data-testid^=\"item\"], [data-testid=\"item-card\"]", "text": "h2, h3, span", "feed": "[data-testid=\"item_list_item\"]"});
})();
