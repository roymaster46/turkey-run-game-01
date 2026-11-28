// Gobble Dash 5 — tiny synthesized sound. No audio files: every effect is
// a short WebAudio oscillator burst, built lazily on the first user gesture
// (browsers block audio before one). All calls go through GD3.AudioSys so the
// headless probe can stub them; a missing AudioContext degrades to silence.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});

  var ctx = null;
  var muted = false;

  function ensure() {
    if (ctx || muted) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    var ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') ac.resume();
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.12, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch (e) { /* silence on any audio failure */ }
  }

  var AudioSys = {
    muted: false,
    ensure: ensure,
    setMuted: function (m) { muted = !!m; AudioSys.muted = muted; },
    toggleMute: function () { AudioSys.setMuted(!muted); return muted; },
    jump: function () { tone(420, 0.12, 'triangle', 0.10, 640); },
    doubleJump: function () { tone(520, 0.12, 'triangle', 0.10, 780); },
    land: function () { tone(180, 0.06, 'sine', 0.06, 120); },
    slide: function () { tone(300, 0.10, 'sawtooth', 0.04, 180); },
    hit: function () { tone(140, 0.25, 'square', 0.14, 60); },
    pickup: function (combo) { var f = 620 + (combo || 1) * 90; tone(f, 0.10, 'sine', 0.10, f * 1.4); },
    shield: function () { tone(880, 0.18, 'sine', 0.10, 1320); },
    stage: function () { tone(523, 0.12, 'triangle', 0.10); setTimeout(function () { tone(659, 0.12, 'triangle', 0.10); }, 110); setTimeout(function () { tone(784, 0.2, 'triangle', 0.10); }, 220); },
    warn: function () { tone(980, 0.09, 'square', 0.05, 980); },
    escape: function () { var n = [523, 659, 784, 1047]; n.forEach(function (f, i) { setTimeout(function () { tone(f, 0.22, 'triangle', 0.11); }, i * 130); }); },
    caught: function () { tone(330, 0.3, 'sawtooth', 0.10, 110); },
    click: function () { tone(700, 0.05, 'square', 0.05); }
  };

  GD3.AudioSys = AudioSys;
})();
