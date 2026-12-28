/* Midnight 2027 — active until manually disabled or reverted.
 * ?newyear=0 temporarily hides the theme on this browser.
 * ?newyear=1 explicitly enables it (including sample-data preview).
 * No automatic end date and no changes to sales data or animations.
 */
(function () {
  "use strict";
  var match = location.search.match(/(?:^|[?&])newyear=(0|1)(?:&|$)/);
  var enabled = !match || match[1] !== "0";
  document.body.classList.toggle("new-year-2027", enabled);
})();
