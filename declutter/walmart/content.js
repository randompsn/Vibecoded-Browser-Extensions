/* Declutter - walmart/content.js: Walmart's selectors for shop/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'walmartPrices',
    pageType: () => {
      const p = location.pathname;
      if (/^\/(search|browse|cp|shop)(\/|$)/.test(p)) return 'search';
      if (/^\/ip\//.test(p)) return 'item';
      if (/^\/(cart|checkout)/.test(p)) return 'cart';
      return 'other';
    },
    card: '[data-item-id]'
  });
})();
