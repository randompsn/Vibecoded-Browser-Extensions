/* Declutter - etsy/content.js: Etsy's selectors for shop/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'etsyPrices',
    pageType: () => {
      const p = location.pathname;
      if (/^\/(search|c|market)(\/|$)/.test(p)) return 'search';
      if (/^\/listing\//.test(p)) return 'item';
      if (/^\/cart/.test(p)) return 'cart';
      return 'other';
    },
    card: 'div.v2-listing-card', adBox: 'li', mainCards: 'ul.tab-reorder-container'
  });
})();
