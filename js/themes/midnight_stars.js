/* Midnight 2027 independent sky stars. Stable positions avoid a moving
 * backdrop on the Samsung TV.  No timers or network requests.
 */
(function () {
  "use strict";
  var arena = document.querySelector(".arena");
  if (!arena || document.querySelector(".ny-sky")) return;
  var sky = document.createElement("div");
  sky.className = "ny-sky";
  sky.setAttribute("aria-hidden", "true");
  // x%, y%, diameter px, brightness, cycle seconds, phase seconds, tint.
  // Sparse over the KPI/labels; richer along screen edges and open sky.
  var points = [
    [4,6,2,.42,9,-2,0],[10,14,2,.55,7,-4,1],[16,5,1,.37,11,-8,0],
    [22,18,2,.38,10,-1,0],[29,8,2,.63,8,-3,1],[35,21,1,.29,13,-7,0],
    [43,6,2,.45,9,-5,0],[50,15,1,.34,12,-2,1],[58,5,2,.54,8,-6,0],
    [67,16,2,.42,10,-3,1],[75,6,3,.78,7,-5,2],[83,20,1,.32,13,-9,0],
    [91,7,2,.50,8,-1,1],[97,25,2,.65,10,-7,0],[5,38,2,.28,14,-4,1],
    [13,54,1,.31,9,-3,0],[94,43,2,.46,11,-9,0],[3,69,2,.38,12,-7,1],
    [22,81,1,.30,15,-5,0],[38,69,2,.37,9,-2,1],[49,91,1,.29,14,-6,0],
    [62,79,2,.39,11,-3,0],[74,91,2,.40,12,-8,1],[89,70,3,.74,8,-4,2],
    [96,89,2,.45,10,-5,0],[8,92,2,.33,13,-10,1],[56,35,1,.21,12,-6,0],
    [79,55,1,.24,14,-3,1],[32,47,1,.20,16,-11,0],[69,38,1,.22,12,-9,0],
    [12,32,2,.56,7,-2,1],[26,63,2,.46,9,-4,0],[46,42,3,.60,11,-1,0],
    [61,28,2,.58,8,-5,1],[85,37,2,.62,9,-3,0],[94,60,2,.49,11,-7,1],
    [8,77,2,.44,12,-6,0],[37,91,2,.56,10,-2,1],[73,67,2,.45,8,-1,0],
    [98,13,2,.55,10,-6,1],[54,85,2,.51,8,-4,0],[17,41,2,.43,10,-3,0]
  ];
  points.forEach(function (p) {
    var star = document.createElement("i");
    star.className = "ny-star" + (p[6] === 1 ? " ny-star-blue" : p[6] === 2 ? " ny-star-hero" : "");
    star.style.left = p[0] + "%";
    star.style.top = p[1] + "%";
    star.style.setProperty("--star-size", Math.max(3, p[2] * 1.5) + "px");
    star.style.setProperty("--star-opacity", String(Math.min(.95, p[3] + .27)));
    star.style.setProperty("--star-time", p[4] + "s");
    star.style.setProperty("--star-delay", p[5] + "s");
    sky.appendChild(star);
  });
  arena.insertBefore(sky, arena.firstChild);
})();
