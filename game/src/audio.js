// All sound is synthesized with WebAudio: no audio files, no network.
// A small helper builds short blips and arpeggios; the background loop is a
// gentle bass-and-pluck pattern that never fights the effects.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0, slideTo = null) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  // The turkey's gobble: two fast descending quacks.
  function gobble() {
    tone(520, 0.09, 'square', 0.16, 0, 300);
    tone(430, 0.11, 'square', 0.16, 0.09, 240);
  }
  function cluck() {
    tone(700, 0.07, 'triangle', 0.2, 0, 900);
    tone(880, 0.08, 'triangle', 0.18, 0.07, 1100);
  }
  function sting() {
    tone(220, 0.28, 'sawtooth', 0.22, 0, 90);
    tone(165, 0.3, 'sawtooth', 0.16, 0.05, 70);
  }
  function chime() {
    [880, 1174, 1568].forEach((f, i) => tone(f, 0.22, 'sine', 0.16, i * 0.06));
  }
  function heartJingle() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'sine', 0.16, i * 0.07));
  }
  function stageClear() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.18, i * 0.08));
  }
  function fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.28, 'triangle', 0.2, i * 0.11));
  }
  function caught() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.14, i * 0.14));
  }
  function bark() {
    tone(300, 0.08, 'square', 0.14, 0, 180);
    tone(280, 0.08, 'square', 0.14, 0.1, 160);
  }

  const BASS = [110, 0, 130.8, 0, 98, 0, 123.5, 146.8];
  function startMusic() {
    if (!ensure() || musicTimer) return;
    musicTimer = window.setInterval(() => {
      if (muted || !ctx || ctx.state === 'suspended') return;
      const bass = BASS[musicStep % BASS.length];
      if (bass) tone(bass, 0.4, 'sine', 0.1);
      if (musicStep % 4 === 0) tone(523 + (musicStep % 3) * 110, 0.18, 'triangle', 0.05);
      musicStep += 1;
    }, 300);
  }
  function stopMusic() {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() { return muted; },
    gobble, cluck, sting, chime, heartJingle, stageClear, fanfare, caught, bark,
    startMusic, stopMusic,
  };
}
