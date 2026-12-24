/*!
 * Just for You — audio.js
 * An original, fully synthesised music-box lullaby. No audio files, no samples,
 * no third-party melodies — just a few carefully tuned Web Audio voices.
 */
(function () {
  "use strict";

  const WS = (window.WenShu = window.WenShu || {});
  const BPM = 74;
  const BEAT = 60 / BPM;
  const STEP = BEAT / 2;
  const BAR = BEAT * 4;
  const TAU = Math.PI * 2;

  // D major. Two four-bar phrases: the first asks, the second answers.
  const CHORDS = [
    [50, 54, 57, 64], // Dadd9   D3 F#3 A3 E4
    [47, 50, 54, 57], // Bm7     B2 D3 F#3 A3
    [43, 47, 50, 54], // Gmaj7   G2 B2 D3 F#3
    [45, 50, 52, 55], // A7sus4  A2 D3 E3 G3
    [42, 54, 57, 62, 66], // D/F#    F#2 A3 D4 F#4
    [47, 50, 54, 57], // Bm7     B2 D3 F#3 A3
    [40, 47, 55, 62, 66], // Em9     E2 B2 G3 D4 F#4
    [45, 52, 57, 62, 64], // A7sus4  A2 E3 A3 D4 E4
  ];

  const MELODY = [
    [69, 74, 78, 76, 74, 69, 71, 69],
    [66, 71, 74, 78, 76, 74, 71, 69],
    [67, 71, 74, 78, 76, 74, 71, 74],
    [76, 74, 69, 73, 71, 69, 64, null],
    [66, 69, 74, 76, 78, 81, 78, 76],
    [74, 71, 66, 69, 71, 74, 78, 74],
    [67, 71, 76, 74, 71, 67, 69, 71],
    [69, 73, 76, 74, 73, 71, 69, null],
  ];

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let rngState = 0x51f15e;
  function rnd() {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
    return rngState / 4294967296;
  }

  const A = {
    ctx: null,
    master: null,
    comp: null,
    reverb: null,
    reverbSend: null,
    delay: null,
    delaySend: null,
    padBus: null,
    musicBus: null,
    fxBus: null,
    noise: null,
    enabled: true,
    started: false,
    timer: null,
    nextStep: 0,
    nextStepTime: 0,
    lastSparkle: 0,
    lastBoom: 0,
    booms: [],
  };

  function makeNoiseBuffer(ctx, seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function makeImpulse(ctx, seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        prev = prev * 0.68 + white * 0.32;
        data[i] = prev * env;
      }
    }
    return buf;
  }

  function connectPan(ctx, node, pan, target) {
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -0.8, 0.8);
      node.connect(p);
      p.connect(target);
    } else {
      node.connect(target);
    }
  }

  function ensure() {
    if (A.ctx) return A.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC({ latencyHint: "interactive" });
    A.ctx = ctx;

    A.comp = ctx.createDynamicsCompressor();
    A.comp.threshold.value = -18;
    A.comp.knee.value = 22;
    A.comp.ratio.value = 3;
    A.comp.attack.value = 0.012;
    A.comp.release.value = 0.25;
    A.comp.connect(ctx.destination);

    A.master = ctx.createGain();
    A.master.gain.value = 0;
    A.master.connect(A.comp);

    // Lush, long hall
    A.reverb = ctx.createConvolver();
    A.reverb.buffer = makeImpulse(ctx, 2.8, 2.9);
    A.reverbSend = ctx.createGain();
    A.reverbSend.gain.value = 0.32;
    A.reverbSend.connect(A.reverb);
    A.reverb.connect(A.master);

    // Tempo-synced dotted echo
    A.delay = ctx.createDelay(1.0);
    A.delay.delayTime.value = BEAT * 0.58;
    const fb = ctx.createGain();
    fb.gain.value = 0.24;
    const delayLP = ctx.createBiquadFilter();
    delayLP.type = "lowpass";
    delayLP.frequency.value = 2500;
    A.delaySend = ctx.createGain();
    A.delaySend.gain.value = 0.2;
    A.delaySend.connect(A.delay);
    A.delay.connect(delayLP);
    delayLP.connect(fb);
    fb.connect(A.delay);
    delayLP.connect(A.master);

    A.musicBus = ctx.createGain();
    A.musicBus.gain.value = 0.78;
    A.musicBus.connect(A.master);
    A.musicBus.connect(A.reverbSend);
    A.musicBus.connect(A.delaySend);

    // Pads go through a gentle low-pass; little reverb so the harmony stays soft
    const padLP = ctx.createBiquadFilter();
    padLP.type = "lowpass";
    padLP.frequency.value = 860;
    padLP.Q.value = 0.35;
    A.padBus = ctx.createGain();
    A.padBus.gain.value = 0.72;
    A.padBus.connect(padLP);
    padLP.connect(A.master);
    const padRev = ctx.createGain();
    padRev.gain.value = 0.18;
    padLP.connect(padRev);
    padRev.connect(A.reverbSend);

    A.fxBus = ctx.createGain();
    A.fxBus.gain.value = 0.9;
    A.fxBus.connect(A.master);
    const fxRev = ctx.createGain();
    fxRev.gain.value = 0.26;
    A.fxBus.connect(fxRev);
    fxRev.connect(A.reverbSend);

    A.noise = makeNoiseBuffer(ctx, 2);
    return ctx;
  }

  /* ---------------------------------------------------------------------- */
  /*  Instruments                                                            */
  /* ---------------------------------------------------------------------- */

  function schedulePad(chord, when) {
    const ctx = A.ctx;
    const length = BAR + 1.35; // overlap gently into next bar
    // Keep pads airy: mostly sine, with a soft triangle halo and detune.
    chord.forEach((n, i) => {
      const f = midi(n);
      const g = ctx.createGain();
      const peak = i === 0 ? 0.024 : 0.017;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 1.15 + i * 0.055);
      g.gain.setValueAtTime(peak, when + length - 1.55);
      g.gain.exponentialRampToValueAtTime(0.0001, when + length);
      connectPan(ctx, g, (i - (chord.length - 1) / 2) * 0.17, A.padBus);

      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.detune.value = -5 + i * 2.3;
      o.connect(g);
      o.start(when);
      o.stop(when + length + 0.05);

      const halo = ctx.createOscillator();
      const hg = ctx.createGain();
      halo.type = "triangle";
      halo.frequency.value = f * 1.0015;
      halo.detune.value = 4 + i;
      hg.gain.value = 0.2;
      halo.connect(hg);
      hg.connect(g);
      halo.start(when);
      halo.stop(when + length + 0.05);
    });

    // A barely-there sub for warmth on the first chord tone
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = "sine";
    sub.frequency.value = midi(chord[0] - 12);
    sg.gain.setValueAtTime(0.0001, when);
    sg.gain.linearRampToValueAtTime(0.018, when + 1.1);
    sg.gain.setValueAtTime(0.018, when + length - 1.5);
    sg.gain.exponentialRampToValueAtTime(0.0001, when + length);
    sub.connect(sg);
    sg.connect(A.padBus);
    sub.start(when);
    sub.stop(when + length + 0.05);
  }

  /**
   * Glassy music-box tine: sine fundamental + slightly inharmonic upper
   * partials with a quick sparkle and a long, quiet decay.
   */
  function scheduleBell(note, when, vel, duration, pan, bus) {
    const ctx = A.ctx;
    const f = midi(note);
    const peak = clamp(vel, 0.02, 1) * 0.094;
    const dur = Math.max(0.5, duration || 2.7);
    const target = bus || A.musicBus;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.008);
    g.gain.exponentialRampToValueAtTime(peak * 0.3, when + 0.17);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    connectPan(ctx, g, pan, target);

    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    o.connect(g);
    o.start(when);
    o.stop(when + dur + 0.04);

    // octave shimmer
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = "sine";
    o2.frequency.value = f * 2.004;
    g2.gain.setValueAtTime(peak * 0.2, when);
    g2.gain.exponentialRampToValueAtTime(peak * 0.014, when + Math.min(dur * 0.6, 0.72));
    g2.gain.exponentialRampToValueAtTime(0.0001, when + Math.min(dur, 1.3));
    o2.connect(g2);
    g2.connect(g);
    o2.start(when);
    o2.stop(when + Math.min(dur, 1.3) + 0.04);

    // tiny metallic "tick" that makes it read as a music box
    const o3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    o3.type = "sine";
    o3.frequency.value = f * 5.42;
    g3.gain.setValueAtTime(peak * 0.055, when);
    g3.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    o3.connect(g3);
    g3.connect(g);
    o3.start(when);
    o3.stop(when + 0.12);
  }

  function scheduleShaker(when, amount) {
    const ctx = A.ctx;
    const src = ctx.createBufferSource();
    src.buffer = A.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 5600 + rnd() * 1300;
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(amount, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);
    src.connect(bp);
    bp.connect(g);
    connectPan(ctx, g, rnd() * 0.65 - 0.32, A.musicBus);
    src.start(when, rnd());
    src.stop(when + 0.18);
  }

  function scheduleStep(step, when) {
    const bar = Math.floor(step / 8) % 8;
    const sub = step % 8;
    const chord = CHORDS[bar];

    if (sub === 0) {
      schedulePad(chord, when);
      // Low bell quietly outlines the root and fifth on beats 1 and 3
      scheduleBell(chord[0] + 12, when, 0.25, BAR * 1.3, -0.22);
    }
    if (sub === 4) scheduleBell(chord[Math.min(2, chord.length - 1)] + 12, when, 0.18, BAR, 0.25);
    if (sub === 3 || sub === 7) scheduleShaker(when, 0.009);
    if (sub === 2 && bar % 2 === 1) scheduleShaker(when, 0.005);

    const note = MELODY[bar][sub];
    if (note !== null && note !== undefined) {
      const accent = sub === 0 ? 0.82 : sub === 4 ? 0.74 : 0.58 + rnd() * 0.12;
      const pan = Math.sin((note - 70) * 0.43) * 0.34 + (rnd() - 0.5) * 0.06;
      scheduleBell(note, when + 0.002, accent, 2.55 + rnd() * 0.25, pan);
    }

    // A single high glint at the end of the answering phrase
    if (bar === 7 && sub === 6) scheduleBell(86, when, 0.26, 3.2, 0.25);
  }

  function scheduler() {
    if (!A.ctx || !A.started) return;
    const ctx = A.ctx;
    if (ctx.state !== "running") return;
    if (A.nextStepTime < ctx.currentTime - 0.12) A.nextStepTime = ctx.currentTime + 0.055;
    let guard = 0;
    while (A.nextStepTime < ctx.currentTime + 0.24 && guard < 14) {
      scheduleStep(A.nextStep, A.nextStepTime);
      A.nextStep++;
      A.nextStepTime += STEP;
      guard++;
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Firework + UI sound effects                                            */
  /* ---------------------------------------------------------------------- */

  function launch() {
    if (!A.ctx || A.ctx.state !== "running") return;
    const ctx = A.ctx;
    const now = ctx.currentTime + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = A.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.8;
    bp.frequency.setValueAtTime(360, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.62);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.016, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
    src.connect(bp);
    bp.connect(g);
    connectPan(ctx, g, rnd() * 0.8 - 0.4, A.fxBus);
    src.start(now, rnd() * 1.2);
    src.stop(now + 0.72);
  }

  function boom(scale, hue) {
    if (!A.ctx || A.ctx.state !== "running" || !A.enabled) return;
    const ctx = A.ctx;
    const now = ctx.currentTime + 0.005;
    A.booms = A.booms.filter((t) => now - t < 0.13);
    if (A.booms.length >= 3) return;
    A.booms.push(now);
    const s = clamp(scale || 1, 0.4, 1.6);
    const pan = (rnd() - 0.5) * 0.7;

    // Low body
    const src = ctx.createBufferSource();
    src.buffer = A.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(420 + s * 150, now);
    lp.frequency.exponentialRampToValueAtTime(72, now + 0.55);
    lp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.17 * s, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.74);
    src.connect(lp);
    lp.connect(g);
    connectPan(ctx, g, pan, A.fxBus);
    src.start(now, rnd() * 1.2);
    src.stop(now + 0.8);

    // Sub thump
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(68, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.42);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.11 * s, now + 0.012);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
    sub.connect(sg);
    sg.connect(A.fxBus);
    sub.start(now);
    sub.stop(now + 0.62);

    // High crackle, delayed slightly like a real shell echoing across a lake
    const crack = ctx.createBufferSource();
    crack.buffer = A.noise;
    crack.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2400 + (hue || 0) * 3;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, now + 0.09);
    cg.gain.linearRampToValueAtTime(0.028 * s, now + 0.14);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    crack.connect(hp);
    hp.connect(cg);
    connectPan(ctx, cg, -pan, A.fxBus);
    crack.start(now + 0.09, rnd() * 1.4);
    crack.stop(now + 1.02);
  }

  function whoosh() {
    if (!A.ctx || A.ctx.state !== "running" || !A.enabled) return;
    const ctx = A.ctx;
    const now = ctx.currentTime + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = A.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.55;
    bp.frequency.setValueAtTime(190, now);
    bp.frequency.exponentialRampToValueAtTime(1700, now + 0.48);
    bp.frequency.exponentialRampToValueAtTime(330, now + 1.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.038, now + 0.32);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
    src.connect(bp);
    bp.connect(g);
    connectPan(ctx, g, 0, A.fxBus);
    src.start(now, rnd() * 0.8);
    src.stop(now + 1.6);
  }

  function sparkle(power) {
    if (!A.ctx || A.ctx.state !== "running" || !A.enabled) return;
    const ctx = A.ctx;
    const now = ctx.currentTime;
    if (now - A.lastSparkle < 0.09) return;
    A.lastSparkle = now;
    const tones = power > 1.2 ? [88, 93, 98, 100] : [86, 93, 98];
    const p = clamp(power || 0.55, 0.25, 1.1);
    tones.forEach((n, i) => scheduleBell(n, now + 0.01 + i * 0.055, p * 0.25, 1.15, (i - 1.5) * 0.22, A.fxBus));
  }

  function swoon() {
    if (!A.ctx || A.ctx.state !== "running" || !A.enabled) return;
    const ctx = A.ctx;
    const now = ctx.currentTime + 0.01;
    [81, 86, 90].forEach((n, i) => scheduleBell(n, now + i * 0.14, 0.28, 2.8, (i - 1) * 0.35, A.fxBus));
  }

  /* ---------------------------------------------------------------------- */
  /*  Public lifecycle                                                       */
  /* ---------------------------------------------------------------------- */

  function applyGain(fadeSeconds) {
    if (!A.ctx || !A.master) return;
    const now = A.ctx.currentTime;
    const target = A.enabled ? 0.82 : 0.0001;
    A.master.gain.cancelScheduledValues(now);
    A.master.gain.setTargetAtTime(target, now, Math.max(0.015, (fadeSeconds || 0.35) / 3));
  }

  function init(options) {
    options = options || {};
    if (typeof options.enabled === "boolean") A.enabled = options.enabled;
  }

  function start() {
    const ctx = ensure();
    if (!ctx) return;
    A.started = true;
    const begin = () => {
      if (A.timer !== null) return;
      A.nextStep = 0;
      A.nextStepTime = ctx.currentTime + 0.22;
      scheduler();
      A.timer = window.setInterval(scheduler, 70);
      applyGain(1.7);
    };
    if (ctx.state === "running") {
      begin();
    } else {
      ctx.resume().then(begin).catch(() => {});
    }
    applyGain(1.2);
  }

  function setEnabled(value) {
    A.enabled = !!value;
    if (A.enabled && A.ctx && A.ctx.state !== "running") {
      const p = A.ctx.resume();
      if (p && p.catch) p.catch(() => {});
    }
    applyGain(0.14);
  }

  function toggle() {
    setEnabled(!A.enabled);
    return A.enabled;
  }

  WS.audio = {
    init,
    start,
    setEnabled,
    toggle,
    launch,
    boom,
    whoosh,
    sparkle,
    swoon,
    isStarted: () => A.started,
    isEnabled: () => A.enabled,
    getDebug() {
      return {
        started: A.started,
        enabled: A.enabled,
        state: A.ctx ? A.ctx.state : "not-created",
        master: A.master ? A.master.gain.value : 0,
        nextStep: A.nextStep,
        sampleRate: A.ctx ? A.ctx.sampleRate : 0,
      };
    },
  };
})();
