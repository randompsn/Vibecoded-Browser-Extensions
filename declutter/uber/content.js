/* Declutter - uber/content.js: Uber's selectors for shop/engine.js and common/engine.js. */
(() => {
  'use strict';
  self.sdShop({
    pricesKey: 'uberPrices',
    delivery: true,
    pageType: () => (/^\/(cart|checkout)/.test(location.pathname) ? 'cart' : 'other'),
    itemScope: 'main, #main-content, [role="main"], body',
    tile: "li, a, [role=\"listitem\"]",
    recRe: /^(order (food|groceries|alcohol)|uber eats|get (food|groceries).*|try uber .*|more ways to .*|explore .*|suggestions?|ways to save.*|for you)$/i
  });
})();
