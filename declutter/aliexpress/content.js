/* Declutter - aliexpress/content.js: AliExpress's selectors for shop/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'aliexpressPrices',
    pageType: () => {
      const p = location.pathname;
      if (/^\/(w|wholesale|category|af|gcp)(\/|-)/.test(p)) return 'search';
      if (/^\/item\//.test(p)) return 'item';
      if (/cart/.test(p)) return 'cart';
      return 'other';
    },
    card: '#card-list > div', mainCards: '#card-list', recRe: /^(more to love|you may also like|recommended for you|items you might like)$/i
  });
})();
