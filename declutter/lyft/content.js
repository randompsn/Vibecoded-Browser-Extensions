/* Declutter - lyft/content.js: Lyft's selectors for shop/engine.js and common/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'lyftPrices',
    delivery: true,
    pageType: () => (/^\/(cart|checkout)/.test(location.pathname) ? 'cart' : 'other'),
    itemScope: 'main, #main-content, [role="main"], body',
    tile: "li, a, [role=\"listitem\"]",
    recRe: /^(suggestions?|explore .*|more ways to .*|ways to save.*|for you|rent a car|bikes? (and|&) scooters?)$/i
  });
})();
