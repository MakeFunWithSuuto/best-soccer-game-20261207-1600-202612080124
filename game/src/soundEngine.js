// Procedural WebAudio stadium soundscape: boot strikes, net swish, crossbar clang, whistles, and crowd roar.

export function createSoundEngine() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      // Reusable white noise buffer for crowd roar, net swish, and boot punch.
      const len = ctx.sampleRate * 2;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playKick(power = 0.6, rising = false) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    // Punchy low-end leather thump (Sakurai: strong attack, crisp decay)
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(rising ? 185 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.28 * Math.max(0.4, power), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.14);

    // Boot-on-ball slap transient
    if (noiseBuffer) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(rising ? 1600 : 1100, now);
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.14 * power, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      src.connect(filter).connect(ng).connect(ac.destination);
      src.start(now);
      src.stop(now + 0.07);
    }
  }

  function playNetSwish() {
    const ac = ensureContext();
    if (!ac || !noiseBuffer) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(650, now + 0.24);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(now);
    src.stop(now + 0.28);
  }

  function playPostClang() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    for (const freq of [520, 785, 1190]) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    }
  }

  function playWhistle(pattern = 'short') {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const blasts = pattern === 'full'
      ? [[0, 0.16], [0.22, 0.16], [0.46, 0.44]]
      : pattern === 'half'
        ? [[0, 0.18], [0.24, 0.34]]
        : [[0, 0.22]];

    for (const [offset, dur] of blasts) {
      const osc = ac.createOscillator();
      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      const gain = ac.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2720, now + offset);
      lfo.frequency.setValueAtTime(36, now + offset);
      lfoGain.gain.setValueAtTime(95, now + offset);
      lfo.connect(lfoGain).connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.16, now + offset + 0.02);
      gain.gain.setValueAtTime(0.15, now + offset + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      osc.connect(gain).connect(ac.destination);
      osc.start(now + offset);
      lfo.start(now + offset);
      osc.stop(now + offset + dur + 0.01);
      lfo.stop(now + offset + dur + 0.01);
    }
  }

  function playCrowdRoar(duration = 1.9) {
    const ac = ensureContext();
    if (!ac || !noiseBuffer) return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(0.9, now);
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(980, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(520, now + duration);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  function playTempoChime(chainLevel) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    const base = 440 + Math.min(5, chainLevel) * 78;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  return {
    playKick,
    playNetSwish,
    playPostClang,
    playWhistle,
    playCrowdRoar,
    playTempoChime,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
