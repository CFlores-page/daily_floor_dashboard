/* Midnight 2027: visual-only, automatically retires after January 4.
 * Preview with ?newyear=1; disable explicitly with ?newyear=0.
 * Uses Mexico City calendar date, not the TV's configured timezone.
 */
(function () {
  "use strict";
  function mexicoDay() {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Mexico_City",
      year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    var out = {};
    parts.forEach(function (part) { out[part.type] = part.value; });
    return out.year + "-" + out.month + "-" + out.day;
  }
  function forcedMode() {
    var match = location.search.match(/(?:^|[?&])newyear=(0|1)(?:&|$)/);
    return match ? match[1] : null;
  }
  function refreshTheme() {
    var day = mexicoDay();
    var override = forcedMode();
    var active = override === "1" ||
      (override !== "0" && day >= "2026-12-29" && day <= "2027-01-04");
    document.body.classList.toggle("new-year-2027", active);
  }
  refreshTheme();
  // Recheck periodically so an unattended TV switches at calendar boundaries.
  setInterval(refreshTheme, 60000);
})();
