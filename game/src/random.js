// Gobble Dash 5 — seeded random numbers. One tiny deterministic generator
// (mulberry32) so a world built from a seed plays back exactly the same way
// every time: the fairness probe, the staged screenshots and the dossier all
// depend on it. The renderer's star field uses its own fixed-seed instance.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeRng(seed) {
    var next = mulberry32(seed * 2654435761 + 97);
    return {
      next: next,
      range: function (lo, hi) { return lo + next() * (hi - lo); },
      int: function (lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
      pick: function (arr) { return arr[Math.floor(next() * arr.length)]; },
      chance: function (p) { return next() < p; }
    };
  }

  GD3.makeRng = makeRng;
})();
