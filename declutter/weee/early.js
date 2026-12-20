/* Declutter - weee/early.js
 *
 * Runs before the page is drawn and marks <html data-wd-search> while a search
 * results page is open, so content.css can lay the result cards out
 * differently there without a flash of the normal layout. content.js keeps the
 * mark up to date as you move around the site.
 */
document.documentElement.toggleAttribute('data-wd-search', /\/search(\/|$)/.test(location.pathname));
