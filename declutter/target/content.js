/* Declutter - target/content.js: Target's selectors for shop/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'targetPrices',
    pageType: () => {
      const p = location.pathname;
      if (p === '/s' || /^\/(s|c|b)\//.test(p)) return 'search';
      if (/^\/p\//.test(p)) return 'item';
      if (/^\/(cart|checkout)/.test(p)) return 'cart';
      return 'other';
    },
    card: '[data-test="ListingPageProductListing"], [data-test="productCardVariantMini"]', mainCards: '[data-test="ListingPageProductGrid"]',
    sweep: ({ mark, textOf }) => {
      for (const b of document.querySelectorAll('header button, header a, [data-test^="@web/GlobalHeader"] button')) if (/^ask target$/i.test(textOf(b))) mark(b, 'data-sd-shop-ai');
    }
  });
})();
