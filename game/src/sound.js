// Tiny WebAudio beeps only — no sound files, no network. The context is created lazily on
// the first user gesture, so autoplay rules never block the page.
export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (err) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function beep(freq, dur = 0.08, type = 'sine', gain = 0.05, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ac.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.02);
  }

  return {
    get muted() { return muted; },
    setMuted(value) { muted = value; },
    click() { beep(880, 0.05, 'sine', 0.04); },
    buy() { beep(660, 0.06, 'triangle', 0.05); beep(990, 0.08, 'triangle', 0.05, 0.06); },
    sell() { beep(523, 0.08, 'sine', 0.06); beep(659, 0.08, 'sine', 0.06, 0.07); beep(784, 0.14, 'sine', 0.07, 0.14); },
    error() { beep(160, 0.16, 'sawtooth', 0.05); },
    tick() { beep(1200, 0.03, 'sine', 0.02); },
    event() { beep(392, 0.1, 'triangle', 0.06); beep(523, 0.1, 'triangle', 0.06, 0.09); beep(659, 0.18, 'triangle', 0.06, 0.18); },
    bell() { beep(1046, 0.3, 'sine', 0.06); beep(784, 0.4, 'sine', 0.05, 0.12); },
  };
}
