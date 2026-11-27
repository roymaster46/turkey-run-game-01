// All sound is synthesised with WebAudio — no audio files, no network.
// Gobble on jump, cluck on pickup, sting on a hit, fanfare on escape.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function gobble() { // two quick descending "gob-gob" blips
    tone(520, 0.09, 'square', 0.12, 0, 300);
    tone(460, 0.11, 'square', 0.12, 0.1, 260);
  }
  function cluck() { tone(700, 0.07, 'triangle', 0.16, 0, 900); tone(880, 0.08, 'triangle', 0.12, 0.07, 1100); }
  function sting() { tone(220, 0.35, 'sawtooth', 0.2, 0, 90); tone(160, 0.3, 'sawtooth', 0.14, 0.05, 70); }
  function fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, i * 0.13));
    tone(1319, 0.5, 'triangle', 0.14, 0.55);
  }
  function caught() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.12, i * 0.16)); }

  function startMusic() {
    if (musicTimer !== null || muted) return;
    const notes = [262, 330, 392, 330, 294, 330, 392, 494];
    let i = 0;
    musicTimer = window.setInterval(() => {
      if (!muted) tone(notes[i % notes.length], 0.22, 'sine', 0.035);
      i += 1;
    }, 260);
  }
  function stopMusic() {
    if (musicTimer !== null) { window.clearInterval(musicTimer); musicTimer = null; }
  }
  function toggleMute() {
    muted = !muted;
    if (muted) stopMusic();
    return muted;
  }

  return { gobble, cluck, sting, fanfare, caught, startMusic, stopMusic, toggleMute, isMuted: () => muted };
}
