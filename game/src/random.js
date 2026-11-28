// Gobble Dash 4 — seeded RNG helpers (deterministic per seed).
// Every random choice in the simulation goes through the world's own rng
// stream, so a run with a given seed replays identically.
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  // mulberry32: small, fast, deterministic PRNG.
  function makeRng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  function range(rng, lo, hi) {
    return lo + rng() * (hi - lo);
  }

  function chance(rng, p) {
    return rng() < p;
  }

  GD3.makeRng = makeRng;
  GD3.pick = pick;
  GD3.range = range;
  GD3.chance = chance;
})(window.GD3);
