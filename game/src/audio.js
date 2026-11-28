// Synthesized WebAudio sounds — no audio files, no network. Everything is
// guarded: if the browser has no AudioContext (or it is blocked), every call
// is a silent no-op and the game still runs.

GD3.AudioSys = (function () {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicStep = 0;
  let musicTimer = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.35;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.2, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g);
      g.connect(master);
      o.start();
      o.stop(c.currentTime + dur + 0.02);
    } catch (e) { /* silent */ }
  }

  function noise(dur, vol, low) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = low || 1200;
      const g = c.createGain();
      g.gain.value = vol || 0.15;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
    } catch (e) { /* silent */ }
  }

  const S = {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    setMuted(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.35; },
    isMuted() { return muted; },
    gobble() { tone(320, 0.09, 'square', 0.16, 180); setTimeout(() => tone(280, 0.09, 'square', 0.16, 160), 110); setTimeout(() => tone(340, 0.12, 'square', 0.16, 200), 230); },
    jump() { tone(300, 0.14, 'sine', 0.14, 620); },
    land() { noise(0.08, 0.1, 500); },
    hit() { tone(180, 0.22, 'sawtooth', 0.22, 60); noise(0.15, 0.16, 900); },
    pickup() { tone(660, 0.08, 'sine', 0.16); setTimeout(() => tone(880, 0.1, 'sine', 0.16), 70); },
    heart() { tone(523, 0.1, 'sine', 0.16); setTimeout(() => tone(659, 0.1, 'sine', 0.16), 90); setTimeout(() => tone(784, 0.16, 'sine', 0.16), 180); },
    shield() { tone(440, 0.12, 'triangle', 0.16, 880); },
    feather() { tone(880, 0.3, 'sine', 0.1, 1760); },
    stage() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.16), i * 110)); },
    bark() { tone(220, 0.07, 'square', 0.14, 140); setTimeout(() => tone(200, 0.08, 'square', 0.14, 120), 90); },
    knife() { tone(1200, 0.18, 'sine', 0.1, 300); },
    fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.16), i * 120)); },
    click() { tone(700, 0.05, 'sine', 0.12); },
    // Tiny bass loop, called from the game tick; one note per beat.
    music(dt) {
      if (muted) return;
      musicTimer += dt;
      if (musicTimer < 0.42) return;
      musicTimer = 0;
      const bass = [131, 131, 165, 196, 131, 165, 196, 220];
      tone(bass[musicStep % bass.length], 0.3, 'triangle', 0.05);
      musicStep++;
    },
  };
  return S;
})();
