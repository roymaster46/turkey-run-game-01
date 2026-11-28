// Gobble Dash 4 — tiny WebAudio bleeps. Everything is guarded: no
// AudioContext is created until the first user gesture, every call is a
// no-op when muted or unavailable, and the probe harness stubs all of
// these functions anyway (it replaces every function on this object).
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  var AudioSys = {
    muted: false,
    ctx: null,

    ensure: function () {
      if (this.muted || this.ctx) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
      }
    },

    tone: function (freq, dur, type, vol, slideTo) {
      if (this.muted || !this.ctx) return;
      try {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        var t = this.ctx.currentTime;
        var o = this.ctx.createOscillator();
        var g = this.ctx.createGain();
        o.type = type || 'square';
        o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
        g.gain.setValueAtTime(vol || 0.06, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(t);
        o.stop(t + dur);
      } catch (e) {
        // Sound must never break the game.
      }
    },

    playJump: function () { this.tone(420, 0.12, 'square', 0.05, 760); },
    playDouble: function () { this.tone(620, 0.12, 'square', 0.05, 990); },
    playHit: function () { this.tone(160, 0.25, 'sawtooth', 0.09, 60); },
    playPickup: function () { this.tone(880, 0.09, 'sine', 0.06, 1320); },
    playShield: function () { this.tone(520, 0.2, 'triangle', 0.07, 240); },
    playEscape: function () {
      var self = this;
      [523, 659, 784, 1046].forEach(function (f, i) {
        setTimeout(function () { self.tone(f, 0.22, 'triangle', 0.07); }, i * 110);
      });
    },
    playCaught: function () { this.tone(220, 0.5, 'sawtooth', 0.08, 55); },
    playClick: function () { this.tone(700, 0.05, 'sine', 0.04); },

    toggleMute: function () {
      this.muted = !this.muted;
      return this.muted;
    },
  };

  GD3.AudioSys = AudioSys;
})(window.GD3);
