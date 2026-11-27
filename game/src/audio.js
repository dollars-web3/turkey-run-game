// Turkey Run sound: every effect and the little harvest tune are synthesised
// with WebAudio oscillators and filtered noise — no audio files, nothing to
// load. The context is created lazily on the first user gesture, and every
// call is a no-op until then, so the game is silent (and safe) in contexts
// where audio is not allowed yet, such as a screenshot render.

/** Create the sound engine. All methods are safe to call at any time. */
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let nextNoteAt = 0;
  let tuneStep = 0;

  /** Build the context and graph on first use; returns false when audio is unavailable. */
  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);
    return true;
  }

  /** One oscillator note with an envelope, routed to the effects bus or the music bus. */
  function tone({ freq, end = null, type = 'square', dur = 0.15, vol = 0.5, at = 0, music = false }) {
    if (!ensureContext()) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(music ? musicGain : master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** A burst of filtered noise: whooshes, sizzles and thuds. */
  function noise({ dur = 0.2, vol = 0.4, freq = 1200, q = 1, at = 0 }) {
    if (!ensureContext()) return;
    const t0 = ctx.currentTime + at;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  // A bouncy harvest reel in D major: melody steps cycle while a bass note
  // walks under them. Scheduled a few notes ahead on a timer.
  const MELODY = [587, 659, 740, 880, 740, 659, 587, 494, 554, 587, 659, 587, 494, 440, 494, 0];
  const BASS = [147, 0, 220, 0, 175, 0, 220, 0];
  const NOTE_SECONDS = 0.21;

  function scheduleMusic() {
    if (!ctx) return;
    while (nextNoteAt < ctx.currentTime + 0.35) {
      const at = Math.max(0, nextNoteAt - ctx.currentTime);
      const note = MELODY[tuneStep % MELODY.length];
      if (note) tone({ freq: note, type: 'triangle', dur: 0.19, vol: 0.7, at, music: true });
      if (tuneStep % 2 === 0) {
        const bass = BASS[(tuneStep / 2) % BASS.length];
        if (bass) tone({ freq: bass, type: 'sine', dur: 0.3, vol: 0.9, at, music: true });
      }
      tuneStep += 1;
      nextNoteAt += NOTE_SECONDS;
    }
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() { ensureContext(); },
    get muted() { return muted; },
    /** Flip the mute flag; returns the new state. */
    toggleMute() {
      muted = !muted;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
      return muted;
    },
    /** Start the harvest tune loop (idempotent). */
    startMusic() {
      if (!ensureContext() || musicTimer !== null) return;
      nextNoteAt = ctx.currentTime + 0.05;
      tuneStep = 0;
      musicTimer = window.setInterval(scheduleMusic, 90);
    },
    /** Stop the harvest tune loop. */
    stopMusic() {
      if (musicTimer !== null) { window.clearInterval(musicTimer); musicTimer = null; }
    },
    jump() { tone({ freq: 320, end: 660, type: 'square', dur: 0.14, vol: 0.25 }); },
    gobble() {
      for (let i = 0; i < 4; i += 1) tone({ freq: 210 + (i % 2) * 60, type: 'sawtooth', dur: 0.06, vol: 0.16, at: i * 0.055 });
    },
    pickup() { tone({ freq: 880, type: 'sine', dur: 0.09, vol: 0.35 }); tone({ freq: 1320, type: 'sine', dur: 0.12, vol: 0.3, at: 0.07 }); },
    pie() { [523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.12, vol: 0.3, at: i * 0.06 })); },
    hurt() { tone({ freq: 300, end: 90, type: 'sawtooth', dur: 0.3, vol: 0.4 }); noise({ dur: 0.18, vol: 0.2, freq: 500 }); },
    knifeThrow() { noise({ dur: 0.16, vol: 0.3, freq: 2600, q: 6 }); },
    knifeFall() { tone({ freq: 1900, end: 500, type: 'sine', dur: 0.22, vol: 0.12 }); },
    splash() { noise({ dur: 0.25, vol: 0.35, freq: 700, q: 0.8 }); },
    alarm() { tone({ freq: 988, type: 'square', dur: 0.1, vol: 0.22 }); tone({ freq: 988, type: 'square', dur: 0.1, vol: 0.22, at: 0.14 }); },
    caught() { [392, 370, 349, 311].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.24, vol: 0.4, at: i * 0.2 })); },
    escaped() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.16, vol: 0.35, at: i * 0.11 })); },
    zone() { tone({ freq: 659, type: 'triangle', dur: 0.1, vol: 0.3 }); tone({ freq: 988, type: 'triangle', dur: 0.16, vol: 0.3, at: 0.09 }); },
  };
}
