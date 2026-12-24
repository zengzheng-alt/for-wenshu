/*!
 * For Wenshu — scene.js
 * A hand-built Canvas 2D winter night: stars, lake, snow, a three-dimensional
 * particle spruce, floating memory cards and a tree that dissolves into light.
 * No runtime dependencies. Works from file:// as well as HTTPS.
 */
(function () {
  "use strict";

  const WS = (window.WenShu = window.WenShu || {});
  const TAU = Math.PI * 2;
  const CAM = 4.4;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeIn = (t) => {
    t = clamp(t, 0, 1);
    return t * t;
  };
  const rgba = (a) => (a <= 0 ? "rgba(0,0,0,0)" : "rgba(255,255,255," + a.toFixed(3) + ")");

  WS.util = WS.util || {};
  WS.util.clamp = clamp;
  WS.util.lerp = lerp;
  WS.util.smooth = smooth;
  WS.util.easeOut = easeOut;
  WS.util.easeIn = easeIn;
  WS.util.TAU = TAU;
  WS.util.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------------------------------------------------------------------- */
  /*  Card metadata + markup (also used by the settings dialog)              */
  /* ---------------------------------------------------------------------- */

  const STAR_ICON =
    '<svg class="art-icon" viewBox="0 0 28 28"><path d="M14 3c.6 6.4 4.4 10.2 11 11-6.6.8-10.4 4.6-11 11-.6-6.4-4.4-10.2-11-11 6.6-.8 10.4-4.6 11-11Z"/></svg>';
  const SNOW_ICON =
    '<svg class="art-icon" viewBox="0 0 28 28"><path d="M14 2.5v23M3.5 14h21M6.5 6.5l15 15M21.5 6.5l-15 15"/><path d="m10.7 3.8 3.3 3 3.3-3M10.7 24.2l3.3-3 3.3 3M3.8 10.7l3 3.3-3 3.3M24.2 10.7l-3 3.3 3 3.3"/></svg>';
  const MOUNTAIN_ICON =
    '<svg class="art-icon" viewBox="0 0 28 28"><path d="M2.5 23.5 10.7 9l4.6 7.2 3-4 7.2 11.3Z"/><path d="m8.4 13.2 2.3 2.1 2.2-2.1"/><circle cx="21.2" cy="6.3" r="2.1"/></svg>';
  const FIREWORK_ICON =
    '<svg class="art-icon" viewBox="0 0 28 28"><path d="M14 3v7M14 18v7M3 14h7M18 14h7M6.3 6.3l4.8 4.8M16.9 16.9l4.8 4.8M21.7 6.3l-4.8 4.8M11.1 16.9l-4.8 4.8"/><circle cx="14" cy="14" r="2.1"/></svg>';
  const HEART_ICON =
    '<svg class="art-icon" viewBox="0 0 28 28"><path d="M14 23.7S4.1 18 4.1 10.8A5.5 5.5 0 0 1 14 7.1a5.5 5.5 0 0 1 9.9 3.7C23.9 18 14 23.7 14 23.7Z"/></svg>';

  WS.CARD_META = [
    {
      label: "致 · 雯姝",
      slotLabel: "致雯姝",
      theme: 0,
      art:
        '<svg class="art-extra" viewBox="0 0 100 120" preserveAspectRatio="none"><g fill="none" stroke="rgba(255,239,216,.48)" stroke-width=".55"><path d="M8 101c13-22 25-31 41-38 17-7 29-19 43-39"/><path d="M5 39c15 5 27 14 37 28M12 17c8 6 14 14 18 25"/></g><g fill="rgba(255,237,204,.88)"><circle cx="8" cy="101" r="1.3"/><circle cx="49" cy="63" r="1"/><circle cx="92" cy="24" r="1.5"/><circle cx="5" cy="39" r="1"/><circle cx="37" cy="67" r=".8"/><circle cx="12" cy="17" r=".9"/><circle cx="30" cy="42" r=".6"/></g></svg>' +
        STAR_ICON +
        '<span class="art-big">谢雯姝</span><span class="art-mono">XIE · WENSHU</span>',
    },
    {
      label: "平安喜乐",
      slotLabel: "平安",
      theme: 1,
      art:
        '<svg class="art-extra" viewBox="0 0 100 120" preserveAspectRatio="none"><g fill="none" stroke="rgba(255,244,220,.52)" stroke-width=".6"><path d="M50 7v20M37 10l6 18M63 10l-6 18M23 21l14 14M77 21 63 35M19 43l20 7M81 43l-20 7"/><circle cx="50" cy="50" r="32" opacity=".25"/></g><g fill="rgba(255,245,219,.8)"><circle cx="50" cy="5" r="1"/><circle cx="23" cy="20" r=".9"/><circle cx="77" cy="20" r=".9"/><circle cx="19" cy="43" r=".8"/><circle cx="81" cy="43" r=".8"/></g></svg>' +
        SNOW_ICON +
        '<span class="art-big">平安</span><span class="art-en">PEACE &amp; JOY</span>',
    },
    {
      label: "自在如风",
      slotLabel: "自在",
      theme: 2,
      art:
        '<svg class="art-extra" viewBox="0 0 100 120" preserveAspectRatio="none"><g fill="rgba(5,25,45,.55)"><path d="M0 120V101l18-14 12 9 19-26 22 25 10-14 19 20V120Z"/><path d="m38 96 11-26 8 9-8-3-4 7-3-2Z" fill="rgba(229,247,255,.55)"/></g><g fill="none" stroke="rgba(221,245,255,.46)" stroke-width=".55"><path d="M0 104c22-9 42-8 63 0s25 8 37 2"/><path d="M4 112c22-5 42-4 63 2"/></g></svg>' +
        MOUNTAIN_ICON +
        '<span class="art-big">自在</span><span class="art-en">FREE AS WIND</span>',
    },
    {
      label: "岁岁尽兴",
      slotLabel: "尽兴",
      theme: 3,
      art:
        '<svg class="art-extra" viewBox="0 0 100 120" preserveAspectRatio="none"><g fill="none" stroke="rgba(255,234,210,.58)" stroke-width=".65"><path d="M50 31V14M50 31l15-15M50 31l18 3M36 22l14 9M72 34l12 13M24 31l20 2M15 45l17-5M85 47l11 2"/><circle cx="50" cy="34" r="19" opacity=".25"/></g><g fill="rgba(255,243,217,.86)"><circle cx="50" cy="13" r="1.3"/><circle cx="66" cy="16" r="1"/><circle cx="69" cy="35" r="1"/><circle cx="13" cy="44" r="1"/><circle cx="33" cy="21" r=".8"/><circle cx="98" cy="50" r="1"/></g></svg>' +
        FIREWORK_ICON +
        '<span class="art-big">尽兴</span><span class="art-en">LIVE FULLY</span>',
    },
    {
      label: "永远被爱",
      slotLabel: "被爱",
      theme: 4,
      art:
        '<svg class="art-extra" viewBox="0 0 100 120" preserveAspectRatio="none"><g fill="none" stroke="rgba(255,239,223,.52)" stroke-width=".6"><path d="M17 40c10-14 22-14 28 0M74 27c7-9 15-9 19 0"/><path d="M11 94c9-3 16-7 21-14M81 89c8 1 14-1 18-5"/><circle cx="76" cy="53" r="24" opacity=".28"/></g><g fill="rgba(255,244,227,.82)"><path d="M24 23c2.5-3.3 7-1.4 7 2.3 0 3.4-7 7.1-7 7.1s-7-3.7-7-7.1c0-3.7 4.5-5.6 7-2.3Z"/><circle cx="82" cy="46" r="1"/><circle cx="87" cy="65" r=".8"/><circle cx="19" cy="82" r=".8"/></g></svg>' +
        HEART_ICON +
        '<span class="art-big">被爱</span><span class="art-en">ALWAYS LOVED</span>',
    },
  ];

  WS.renderCardArt = function (index) {
    const meta = WS.CARD_META[index] || WS.CARD_META[0];
    return '<div class="card-art theme-' + meta.theme + '">' + meta.art + "</div>";
  };

  /* ---------------------------------------------------------------------- */
  /*  Sprite atlas (built once, reused for scene + poster)                   */
  /* ---------------------------------------------------------------------- */

  const PALETTE = [
    [255, 246, 232], // warm white
    [255, 226, 237], // blush
    [255, 187, 218], // rose
    [255, 220, 172], // champagne
    [182, 218, 255], // ice
    [224, 194, 255], // lilac
  ];

  const spr = {
    dots: [],
    snow: null,
    sparkle: null,
    star: null,
    ready: false,
  };

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function makeDotSprite(rgb) {
    const c = makeCanvas(48, 48);
    const x = c.getContext("2d");
    const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.12, "rgba(255,255,255,.98)");
    g.addColorStop(0.25, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",.86)");
    g.addColorStop(0.48, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",.3)");
    g.addColorStop(0.76, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",.075)");
    g.addColorStop(1, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 48, 48);
    return c;
  }

  function makeSnowSprite() {
    const c = makeCanvas(32, 32);
    const x = c.getContext("2d");
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,251,248,1)");
    g.addColorStop(0.22, "rgba(247,241,255,.86)");
    g.addColorStop(0.55, "rgba(223,226,255,.23)");
    g.addColorStop(1, "rgba(209,222,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    return c;
  }

  function makeSparkleSprite() {
    const c = makeCanvas(96, 96);
    const x = c.getContext("2d");
    x.translate(48, 48);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 44);
    g.addColorStop(0, "rgba(255,255,255,.88)");
    g.addColorStop(0.25, "rgba(255,235,220,.34)");
    g.addColorStop(1, "rgba(255,220,220,0)");
    x.fillStyle = g;
    x.fillRect(-48, -48, 96, 96);
    const drawStar = (long, short) => {
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU - Math.PI / 2;
        const r = i % 2 === 0 ? long : short;
        x[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath();
      x.fillStyle = "rgba(255,249,238,.96)";
      x.fill();
    };
    drawStar(43, 2.6);
    x.rotate(Math.PI / 4);
    drawStar(22, 2.1);
    x.rotate(-Math.PI / 4);
    const core = x.createRadialGradient(0, 0, 0, 0, 0, 11);
    core.addColorStop(0, "rgba(255,255,255,1)");
    core.addColorStop(0.42, "rgba(255,245,230,.6)");
    core.addColorStop(1, "rgba(255,231,206,0)");
    x.fillStyle = core;
    x.beginPath();
    x.arc(0, 0, 11, 0, TAU);
    x.fill();
    return c;
  }

  function makeStarSprite() {
    const c = makeCanvas(360, 360);
    const x = c.getContext("2d");
    x.translate(180, 180);
    x.globalCompositeOperation = "lighter";

    // wide, soft aura
    const aura = x.createRadialGradient(0, 0, 0, 0, 0, 175);
    aura.addColorStop(0, "rgba(255,249,237,.85)");
    aura.addColorStop(0.08, "rgba(255,225,208,.54)");
    aura.addColorStop(0.24, "rgba(249,186,216,.19)");
    aura.addColorStop(0.56, "rgba(174,156,255,.065)");
    aura.addColorStop(1, "rgba(129,123,255,0)");
    x.fillStyle = aura;
    x.beginPath();
    x.arc(0, 0, 175, 0, TAU);
    x.fill();

    // long cross rays, stronger towards the centre
    const ray = (angle, inner, outer, width, alpha) => {
      x.save();
      x.rotate(angle);
      const g = x.createLinearGradient(inner, 0, outer, 0);
      g.addColorStop(0, "rgba(255,250,238," + alpha + ")");
      g.addColorStop(0.34, "rgba(255,224,208," + alpha * 0.56 + ")");
      g.addColorStop(1, "rgba(255,204,224,0)");
      x.strokeStyle = g;
      x.lineCap = "round";
      x.lineWidth = width;
      x.beginPath();
      x.moveTo(inner, 0);
      x.lineTo(outer, 0);
      x.stroke();
      x.lineWidth = width * 0.34;
      x.beginPath();
      x.moveTo(inner * 0.4, 0);
      x.lineTo(outer * 0.78, 0);
      x.stroke();
      x.restore();
    };
    ray(0, 10, 176, 2.9, 0.95);
    ray(Math.PI, 10, 176, 2.9, 0.95);
    ray(Math.PI / 2, 10, 128, 2.5, 0.86);
    ray(-Math.PI / 2, 10, 128, 2.5, 0.86);
    ray(Math.PI / 4, 8, 80, 1.5, 0.58);
    ray(-Math.PI / 4, 8, 80, 1.5, 0.58);
    ray((3 * Math.PI) / 4, 8, 66, 1.3, 0.4);
    ray((-3 * Math.PI) / 4, 8, 66, 1.3, 0.4);

    // five-pointed star
    const starGrad = x.createRadialGradient(0, -7, 2, 0, 0, 48);
    starGrad.addColorStop(0, "rgba(255,255,250,1)");
    starGrad.addColorStop(0.45, "rgba(255,243,223,.94)");
    starGrad.addColorStop(1, "rgba(255,210,186,.35)");
    x.fillStyle = starGrad;
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const r = i % 2 === 0 ? 37 : 15;
      x[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath();
    x.fill();

    const bloom = x.createRadialGradient(0, 0, 0, 0, 0, 36);
    bloom.addColorStop(0, "rgba(255,255,255,1)");
    bloom.addColorStop(0.3, "rgba(255,250,236,.8)");
    bloom.addColorStop(1, "rgba(255,233,208,0)");
    x.fillStyle = bloom;
    x.beginPath();
    x.arc(0, 0, 36, 0, TAU);
    x.fill();
    return c;
  }

  function buildSprites() {
    if (spr.ready) return;
    spr.dots = PALETTE.map(makeDotSprite);
    spr.snow = makeSnowSprite();
    spr.sparkle = makeSparkleSprite();
    spr.star = makeStarSprite();
    spr.ready = true;
  }

  function pickColor(rng) {
    const r = rng();
    if (r < 0.32) return 0;
    if (r < 0.59) return 1;
    if (r < 0.75) return 2;
    if (r < 0.89) return 3;
    if (r < 0.95) return 4;
    return 5;
  }

  /* ---------------------------------------------------------------------- */
  /*  Tree geometry                                                          */
  /* ---------------------------------------------------------------------- */

  const LAYERS = 13;

  function makeNeedle(rng, x, y, z, s = 0) {
    return {
      x,
      y,
      z,
      c: pickColor(rng),
      a: 0.38 + rng() * 0.48,
      s: 3.1 + rng() * 2.9,
      tw: rng() * TAU,
      ts: rng() < 0.1 ? 0.55 + rng() * 1.7 : 0,
      kind: 0,
      order: clamp((y + 0.95) / 1.9, 0, 1),
      sx: 0,
      sy: 0,
      sz: 0,
    };
  }

  function generateTree() {
    const rng = WS.util.mulberry32(20261225);
    const needles = [];
    const lights = [];

    for (let i = 0; i < LAYERS; i++) {
      const f = (i + 0.48) / LAYERS;
      const tierY = -0.92 + f * 1.84;
      const radius = 0.83 * Math.pow(1 - f, 0.93) + 0.018;
      const arms = Math.max(9, Math.round(18 - 4 * f));
      for (let j = 0; j < arms; j++) {
        const az = (j / arms) * TAU + i * 0.61 + (rng() - 0.5) * 0.25;
        const inner = 0.018 + rng() * 0.032;
        const outer = radius * (0.79 + rng() * 0.21);
        const drop = 0.065 + 0.08 * (1 - f) + rng() * 0.04;
        const n = Math.max(6, Math.round(9 + 19 * radius));
        let last = null;
        for (let k = 0; k < n; k++) {
          let s = 0.08 + 0.92 * (k / (n - 1));
          s = clamp(s + (rng() - 0.5) * 0.035, 0, 1);
          const r = inner + (outer - inner) * s;
          const y = tierY + 0.02 * (1 - s) - drop * Math.pow(s, 1.55) + (rng() - 0.5) * 0.017;
          const ang = az + (rng() - 0.5) * 0.06;
          const p = makeNeedle(rng, Math.cos(ang) * r, y, Math.sin(ang) * r);
          needles.push(p);
          last = p;
          if (rng() < 0.66) {
            const r2 = r + (rng() - 0.5) * 0.055;
            const a2 = ang + (rng() - 0.5) * 0.095;
            needles.push(
              makeNeedle(rng, Math.cos(a2) * r2, y + (rng() - 0.5) * 0.042, Math.sin(a2) * r2)
            );
          }
        }

        // A handful of larger, twinkling bulbs at branch tips and shoulders.
        if (j % 3 === 0 && last) {
          const lr = radius * (0.89 + rng() * 0.11);
          const la = az + (rng() - 0.5) * 0.15;
          const colorRoll = rng();
          const c = colorRoll < 0.38 ? 3 : colorRoll < 0.66 ? 2 : colorRoll < 0.84 ? 1 : colorRoll < 0.94 ? 4 : 0;
          lights.push({
            x: Math.cos(la) * lr,
            y: tierY + 0.02 - drop * 0.94 + (rng() - 0.5) * 0.03,
            z: Math.sin(la) * lr,
            c,
            a: 0.74 + rng() * 0.24,
            s: 8.5 + rng() * 7.8,
            tw: rng() * TAU,
            ts: 1.1 + rng() * 1.9,
            kind: 1,
            order: 0,
            sx: 0,
            sy: 0,
            sz: 0,
          });
        }

        if (j % 4 === 2) {
          const lr = outer * 0.66;
          const la = az + (rng() - 0.5) * 0.12;
          lights.push({
            x: Math.cos(la) * lr,
            y: tierY - drop * 0.5 + (rng() - 0.5) * 0.025,
            z: Math.sin(la) * lr,
            c: rng() < 0.45 ? 2 : rng() < 0.75 ? 3 : 4,
            a: 0.66 + rng() * 0.22,
            s: 7.2 + rng() * 5.5,
            tw: rng() * TAU,
            ts: 1.0 + rng() * 1.8,
            kind: 1,
            order: 0,
            sx: 0,
            sy: 0,
            sz: 0,
          });
        }
      }
    }

    // A soft inner core gives the spruce volume when it spins.
    for (let i = 0; i < 760; i++) {
      const f = Math.pow(rng(), 0.88);
      const y = -0.93 + f * 1.8;
      const rr = 0.83 * Math.pow(Math.max(0.03, 1 - f), 0.93) * 0.64 * Math.sqrt(rng());
      const az = rng() * TAU;
      const p = makeNeedle(rng, Math.cos(az) * rr, y, Math.sin(az) * rr);
      p.a *= 0.7;
      p.s *= 0.86;
      needles.push(p);
    }

    // Give every particle a destination for the dissolve-into-light effect.
    const scatterAll = (arr) => {
      for (const p of arr) {
        const ang = rng() * TAU;
        const rad = 0.72 + Math.pow(rng(), 0.72) * 2.75;
        p.sx = Math.cos(ang) * rad;
        p.sz = Math.sin(ang) * rad;
        p.sy = -0.28 + Math.pow(rng(), 1.35) * 2.55;
      }
    };
    scatterAll(needles);
    scatterAll(lights);

    return { needles, lights };
  }

  let allPointsCache = null;

  function pointsForBudget(budget) {
    if (!allPointsCache) {
      allPointsCache = generateTree();
      allPointsCache.needles.sort((a, b) => a.y - b.y);
    }
    const raw = allPointsCache.needles;
    const rng = WS.util.mulberry32(6102026);
    let needles;
    if (raw.length <= budget) {
      needles = raw.map((p) => Object.assign({}, p));
    } else {
      const step = raw.length / budget;
      needles = [];
      for (let i = 0; i < budget; i++) {
        const idx = clamp(Math.floor(i * step + rng() * step * 0.75), 0, raw.length - 1);
        needles.push(raw[idx]);
      }
    }
    const lights = allPointsCache.lights.slice();
    const points = needles.concat(lights);
    for (const p of points) p.order = clamp((p.y + 0.95) / 1.9, 0, 1);
    return points;
  }

  /* ---------------------------------------------------------------------- */
  /*  Scene state + helpers                                                  */
  /* ---------------------------------------------------------------------- */

  const S = {
    canvas: null,
    ctx: null,
    W: 0,
    H: 0,
    dpr: 1,
    cx: 0,
    cy: 0,
    baseY: 0,
    horizon: 0,
    unit: 200,
    treeH: 380,
    starX: 0,
    starY: 0,
    isMobile: true,
    isLandscapePhone: false,
    options: {},
    points: [],
    backdrop: null,
    reflectionGradient: null,
    twinkle: [],
    ripples: [],
    snow: [],
    bursts: [],
    cards: [],
    photos: [null, null, null, null, null],
    rotation: 0.22,
    rotationVel: 0,
    dragging: false,
    pointerId: null,
    lastX: 0,
    lastT: 0,
    startX: 0,
    startY: 0,
    moved: 0,
    dragVel: 0,
    started: false,
    introAge: 0,
    introDone: false,
    dissolve: 0,
    dissolveTarget: 0,
    dissolveSpeed: 1,
    energy: 0,
    energyTarget: 0,
    time: 0,
    lastFrame: 0,
    running: false,
    lowPower: false,
    drawCostAvg: 0,
    drawSamples: 0,
    refreshTimer: 0,
  };

  const CARD_ANCHORS = [
    { x: -0.64, y: 0.34, z: 0.38, tilt: -7.2, ph: 0.3 },
    { x: 0.66, y: 0.47, z: 0.28, tilt: 4.8, ph: 1.7 },
    { x: 0.65, y: -0.34, z: 0.3, tilt: -3.2, ph: 2.5 },
    { x: -0.65, y: -0.31, z: 0.36, tilt: 5.6, ph: 4.1 },
    { x: -0.02, y: -0.62, z: 0.65, tilt: 1.4, ph: 5.2 },
  ];

  function layout() {
    const W = S.W;
    const H = S.H;
    const isMobile = W < 760;
    const isLandscapePhone = W > H && H < 600 && W < 1050;
    S.isMobile = isMobile;
    S.isLandscapePhone = isLandscapePhone;

    if (isLandscapePhone) {
      S.cx = W * 0.685;
      S.treeH = clamp(Math.min(H * 0.64, W * 0.34), 210, 340);
      S.baseY = H * 0.83;
      S.horizon = H * 0.746;
    } else if (isMobile) {
      S.cx = W * 0.5;
      const short = H < 720;
      S.treeH = clamp(Math.min(W * 0.99, H * (short ? 0.42 : 0.455)), 228, 452);
      S.baseY = H * (short ? 0.728 : 0.743);
      S.horizon = S.baseY - H * 0.008;
    } else {
      S.cx = W * 0.575;
      S.treeH = clamp(Math.min(W * 0.33, H * 0.53), 280, 570);
      S.baseY = H * 0.785;
      S.horizon = H * 0.748;
    }

    S.unit = S.treeH / 1.9;
    S.cy = S.baseY - 0.95 * S.unit;
    S.starX = S.cx;
    S.starY = S.cy - 1.108 * S.unit;

    const cardsLayer = document.getElementById("cardsLayer");
    if (cardsLayer) {
      const cardW = clamp(Math.round(S.unit * (isLandscapePhone ? 0.27 : 0.3)), 52, 84);
      cardsLayer.style.setProperty("--card-w", cardW + "px");
    }
  }

  function dpc() {
    const W = Math.max(280, window.innerWidth || 390);
    const H = Math.max(420, window.innerHeight || 844);
    let dpr = Math.min(window.devicePixelRatio || 1, W < 760 ? 2 : 1.5);
    const maxPixels = W < 760 ? 3600000 : 4600000;
    dpr = Math.min(dpr, Math.sqrt(maxPixels / (W * H)));
    return Math.max(1, dpr);
  }

  /* ---------------------------------------------------------------------- */
  /*  Backdrop: sky, stars, mountains, lake, pines                            */
  /* ---------------------------------------------------------------------- */

  function drawPineInto(b, x, baseY, height, color) {
    b.save();
    b.fillStyle = color;
    b.beginPath();
    b.moveTo(x, baseY - height);
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const f = (i + 1) / tiers;
      const y = baseY - height + height * f * 0.86;
      const half = height * (0.055 + f * 0.14);
      b.lineTo(x + half * 0.52, y - height * 0.02);
      b.lineTo(x + half, y + height * 0.055);
      if (i < tiers - 1) b.lineTo(x + half * 0.43, y + height * 0.01);
    }
    b.lineTo(x + height * 0.03, baseY);
    b.lineTo(x + height * 0.036, baseY + height * 0.08);
    b.lineTo(x - height * 0.036, baseY + height * 0.08);
    b.lineTo(x - height * 0.03, baseY);
    for (let i = tiers - 1; i >= 0; i--) {
      const f = (i + 1) / tiers;
      const y = baseY - height + height * f * 0.86;
      const half = height * (0.055 + f * 0.14);
      if (i < tiers - 1) b.lineTo(x - half * 0.43, y + height * 0.01);
      b.lineTo(x - half, y + height * 0.055);
      b.lineTo(x - half * 0.52, y - height * 0.02);
    }
    b.closePath();
    b.fill();
    b.restore();
  }

  function ridgeHeight(xf, peaks) {
    let h = 0;
    for (let i = 0; i < peaks.length; i++) {
      const p = peaks[i];
      const d = Math.abs(xf - p.x) / p.w;
      if (d < 1) h = Math.max(h, (1 - d) * p.h);
    }
    return h;
  }

  function buildBackdrop() {
    const W = S.W;
    const H = S.H;
    const horizon = S.horizon;
    const dpr = S.dpr;
    const c = makeCanvas(Math.round(W * dpr), Math.round(H * dpr));
    const b = c.getContext("2d");
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rng = WS.util.mulberry32(25122026);

    // Deep night gradient
    let g = b.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#030510");
    g.addColorStop(0.28, "#070c24");
    g.addColorStop(0.52, "#111237");
    g.addColorStop(0.7, "#21153d");
    g.addColorStop(0.79, "#11132e");
    g.addColorStop(1, "#050714");
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);

    // Broad colour clouds
    const glow = (x, y, r, stops) => {
      const rg = b.createRadialGradient(x, y, 0, x, y, r);
      for (const s of stops) rg.addColorStop(s[0], s[1]);
      b.fillStyle = rg;
      b.fillRect(x - r, y - r, r * 2, r * 2);
    };
    glow(W * 0.51, horizon - H * 0.05, W * 0.8, [
      [0, "rgba(112,67,160,.27)"],
      [0.4, "rgba(75,49,131,.13)"],
      [1, "rgba(42,37,93,0)"],
    ]);
    glow(W * 0.83, H * 0.24, W * 0.54, [
      [0, "rgba(110,80,208,.25)"],
      [0.5, "rgba(80,55,157,.1)"],
      [1, "rgba(63,55,120,0)"],
    ]);
    glow(W * 0.14, H * 0.34, W * 0.44, [
      [0, "rgba(46,103,171,.17)"],
      [0.55, "rgba(37,71,133,.07)"],
      [1, "rgba(20,25,80,0)"],
    ]);
    glow(W * 0.42, H * 0.64, W * 0.38, [
      [0, "rgba(216,108,163,.13)"],
      [1, "rgba(100,43,111,0)"],
    ]);

    // Milky way dusting, drawn as many tiny points along a diagonal band
    b.save();
    b.globalCompositeOperation = "lighter";
    for (let i = 0; i < 340; i++) {
      const t = rng();
      const bx = W * (-0.12 + t * 1.28);
      const by = H * (0.48 - 0.33 * t);
      const spread = H * (0.04 + 0.05 * rng());
      const x = bx + (rng() - 0.5) * spread * 2.8;
      const y = by + (rng() + rng() - 1) * spread / 2;
      if (y > horizon - 20) continue;
      const rad = 0.3 + Math.pow(rng(), 2.4) * 0.9;
      const a = 0.14 + rng() * 0.36;
      const col = rng() < 0.36 ? "187,188,255" : rng() < 0.62 ? "255,224,236" : "213,221,255";
      b.fillStyle = "rgba(" + col + "," + a.toFixed(3) + ")";
      b.beginPath();
      b.arc(x, y, rad, 0, TAU);
      b.fill();
    }
    b.restore();

    // Quiet static stars
    for (let i = 0; i < 170; i++) {
      const x = rng() * W;
      const y = rng() * horizon * 0.95;
      const r = 0.3 + Math.pow(rng(), 2.2) * 1.2;
      const a = 0.22 + rng() * 0.58;
      const warm = rng() < 0.27;
      b.fillStyle = warm ? "rgba(255,229,194," + a + ")" : "rgba(223,231,255," + a + ")";
      b.beginPath();
      b.arc(x, y, r, 0, TAU);
      b.fill();
      if (i < 9 && r > 0.9) {
        b.globalCompositeOperation = "lighter";
        b.globalAlpha = 0.7;
        const sz = 9 + r * 7;
        b.drawImage(spr.sparkle, x - sz / 2, y - sz / 2, sz, sz);
        b.globalAlpha = 1;
        b.globalCompositeOperation = "source-over";
      }
    }

    // Moon, tucked to the upper right so the hero copy keeps its space.
    const moonX = S.isLandscapePhone ? W * 0.9 : W * (S.isMobile ? 0.845 : 0.83);
    const moonY = S.isLandscapePhone ? H * 0.26 : S.isMobile ? H * 0.188 : H * 0.23;
    const moonR = S.isLandscapePhone ? 13 : S.isMobile ? Math.max(12, Math.min(17, W * 0.038)) : Math.min(38, W * 0.027);
    b.save();
    b.globalCompositeOperation = "lighter";
    let mg = b.createRadialGradient(moonX, moonY, 0, moonX, moonY, moonR * 5.8);
    mg.addColorStop(0, "rgba(255,240,210,.27)");
    mg.addColorStop(0.22, "rgba(255,223,206,.12)");
    mg.addColorStop(0.56, "rgba(198,161,255,.045)");
    mg.addColorStop(1, "rgba(160,130,255,0)");
    b.fillStyle = mg;
    b.beginPath();
    b.arc(moonX, moonY, moonR * 5.8, 0, TAU);
    b.fill();
    let md = b.createRadialGradient(moonX - moonR * 0.28, moonY - moonR * 0.32, 0, moonX, moonY, moonR);
    md.addColorStop(0, "rgba(255,251,231,.97)");
    md.addColorStop(0.66, "rgba(255,232,204,.9)");
    md.addColorStop(1, "rgba(244,198,200,.55)");
    b.fillStyle = md;
    b.beginPath();
    b.arc(moonX, moonY, moonR, 0, TAU);
    b.fill();
    b.globalCompositeOperation = "source-over";
    b.fillStyle = "rgba(191,148,161,.13)";
    b.beginPath();
    b.ellipse(moonX - moonR * 0.27, moonY - moonR * 0.1, moonR * 0.24, moonR * 0.16, -0.4, 0, TAU);
    b.ellipse(moonX + moonR * 0.28, moonY + moonR * 0.28, moonR * 0.17, moonR * 0.11, 0.2, 0, TAU);
    b.fill();
    b.restore();

    // Distant mountain ridges, layered for depth
    const ridges = [
      {
        peaks: [
          { x: -0.02, h: 0.065, w: 0.26 },
          { x: 0.22, h: 0.08, w: 0.25 },
          { x: 0.48, h: 0.035, w: 0.22 },
          { x: 0.76, h: 0.085, w: 0.25 },
          { x: 1.03, h: 0.06, w: 0.27 },
        ],
        top: "rgba(32,28,73,.8)",
        bottom: "rgba(11,12,35,.96)",
        line: "rgba(219,178,233,.16)",
        lift: 0,
      },
      {
        peaks: [
          { x: 0.015, h: 0.04, w: 0.1 },
          { x: 0.105, h: 0.066, w: 0.085 },
          { x: 0.27, h: 0.035, w: 0.11 },
          { x: 0.42, h: 0.021, w: 0.16 },
          { x: 0.65, h: 0.03, w: 0.14 },
          { x: 0.835, h: 0.06, w: 0.1 },
          { x: 0.95, h: 0.07, w: 0.105 },
        ],
        top: "rgba(15,17,45,.98)",
        bottom: "rgba(7,9,27,1)",
        line: "rgba(255,192,221,.19)",
        lift: 2,
      },
    ];
    for (const layer of ridges) {
      b.save();
      b.beginPath();
      b.moveTo(0, horizon + 18);
      const samples = 120;
      for (let i = 0; i <= samples; i++) {
        const xf = i / samples;
        const h = ridgeHeight(xf, layer.peaks) * H;
        const jag = Math.sin(xf * 63 + layer.lift * 2) * 0.7 + Math.sin(xf * 137) * 0.38;
        b.lineTo(xf * W, horizon - h + layer.lift + jag);
      }
      b.lineTo(W, horizon + 18);
      b.closePath();
      const zg = b.createLinearGradient(0, horizon - H * 0.09, 0, horizon + 20);
      zg.addColorStop(0, layer.top);
      zg.addColorStop(1, layer.bottom);
      b.fillStyle = zg;
      b.fill();
      b.strokeStyle = layer.line;
      b.lineWidth = 1;
      b.beginPath();
      for (let i = 0; i <= samples; i++) {
        const xf = i / samples;
        const h = ridgeHeight(xf, layer.peaks) * H;
        const jag = Math.sin(xf * 63 + layer.lift * 2) * 0.7 + Math.sin(xf * 137) * 0.38;
        if (i === 0) b.moveTo(0, horizon - h + layer.lift);
        else b.lineTo(xf * W, horizon - h + layer.lift + jag);
      }
      b.stroke();
      b.restore();
    }

    // Horizon glow + lake
    let hg = b.createLinearGradient(0, horizon - 42, 0, horizon + 24);
    hg.addColorStop(0, "rgba(255,197,222,0)");
    hg.addColorStop(0.65, "rgba(255,194,218,.075)");
    hg.addColorStop(1, "rgba(255,196,224,0)");
    b.fillStyle = hg;
    b.fillRect(0, horizon - 42, W, 66);

    let lg = b.createLinearGradient(0, horizon, 0, H);
    lg.addColorStop(0, "#181434");
    lg.addColorStop(0.28, "#0d0e28");
    lg.addColorStop(0.72, "#070a1c");
    lg.addColorStop(1, "#050713");
    b.fillStyle = lg;
    b.fillRect(0, horizon, W, H - horizon);

    // horizon line
    const hl = b.createLinearGradient(0, 0, W, 0);
    hl.addColorStop(0, "rgba(255,221,211,0)");
    hl.addColorStop(0.24, "rgba(255,220,215,.22)");
    hl.addColorStop(0.55, "rgba(255,215,229,.46)");
    hl.addColorStop(0.85, "rgba(255,220,215,.22)");
    hl.addColorStop(1, "rgba(255,221,211,0)");
    b.fillStyle = hl;
    b.fillRect(0, horizon - 0.5, W, 1.2);

    // Static reflection columns on the lake
    b.save();
    b.globalCompositeOperation = "lighter";
    const lakeH = H - horizon;
    for (let i = 0; i < 34; i++) {
      const t = Math.pow(rng(), 1.35);
      const y = horizon + 7 + t * lakeH * 0.78;
      const center = i % 5 === 0 ? moonX : S.cx;
      const spread = W * (0.16 + t * 0.36);
      const x = center + (rng() - 0.5) * spread * 2;
      const w = W * (0.025 + rng() * 0.09) * (0.5 + t);
      const h = 0.7 + rng() * 1.1;
      const warm = i % 3 === 0;
      b.fillStyle = warm ? "rgba(255,216,180," + (0.06 + (1 - t) * 0.12).toFixed(3) + ")" : "rgba(255,164,207," + (0.05 + (1 - t) * 0.11).toFixed(3) + ")";
      b.beginPath();
      b.ellipse(x, y, w, h, 0, 0, TAU);
      b.fill();
    }
    b.restore();

    // Near pine silhouettes frame the lake without crowding the tree
    const pineData = S.isLandscapePhone
      ? [[0.035, 0.13], [0.085, 0.18], [0.95, 0.17], [0.985, 0.11]]
      : S.isMobile
        ? [[0.034, 0.076], [0.085, 0.112], [0.137, 0.07], [0.875, 0.074], [0.925, 0.118], [0.971, 0.075]]
        : [[0.035, 0.085], [0.074, 0.12], [0.115, 0.078], [0.87, 0.088], [0.92, 0.13], [0.97, 0.085]];
    for (const p of pineData) {
      const h = H * p[1];
      drawPineInto(b, W * p[0], horizon + H * 0.011, h, "rgba(5,8,24,.97)");
    }

    // Tiny town lights at the shoreline
    b.save();
    b.globalCompositeOperation = "lighter";
    for (let i = 0; i < 34; i++) {
      const leftSide = i < 17;
      const x = leftSide ? W * (0.015 + rng() * 0.13) : W * (0.855 + rng() * 0.13);
      const y = horizon + (rng() - 0.5) * 5;
      const a = 0.35 + rng() * 0.5;
      b.fillStyle = "rgba(255,213,164," + a.toFixed(3) + ")";
      b.beginPath();
      b.arc(x, y, 0.65 + rng() * 0.9, 0, TAU);
      b.fill();
      b.fillStyle = "rgba(255,207,170," + (a * 0.25).toFixed(3) + ")";
      b.fillRect(x - 1, y + 3, 2, 5 + rng() * 7);
    }
    b.restore();

    S.backdrop = c;
  }

  function rebuildData() {
    const W = S.W;
    const H = S.H;
    const horizon = S.horizon;
    const rng = WS.util.mulberry32(1082606);

    S.twinkle = [];
    for (let i = 0; i < 44; i++) {
      S.twinkle.push({
        x: rng() * W,
        y: rng() * horizon * 0.88,
        size: 7 + Math.pow(rng(), 2) * 13,
        ph: rng() * TAU,
        sp: 0.5 + rng() * 1.5,
        warm: rng() < 0.3,
      });
    }

    S.ripples = [];
    const lakeH = H - horizon;
    for (let i = 0; i < 30; i++) {
      const t = Math.pow(rng(), 1.25);
      S.ripples.push({
        x: rng() * W,
        y: horizon + 6 + t * lakeH * 0.86,
        w: 18 + rng() * 115 * (0.65 + t),
        h: 0.7 + rng() * 1.2,
        ph: rng() * TAU,
        sp: 0.35 + rng() * 0.7,
        amp: 4 + rng() * 12,
        col: rng() < 0.36 ? "255,211,178" : rng() < 0.66 ? "255,160,207" : rng() < 0.86 ? "177,194,255" : "214,191,255",
        a: 0.05 + rng() * 0.13,
      });
    }

    if (!S.snow.length) {
      for (let i = 0; i < 115; i++) {
        S.snow.push({
          x: rng(),
          y: rng(),
          size: 1.3 + Math.pow(rng(), 1.8) * 4.2,
          speed: 0.012 + rng() * 0.028,
          drift: 0.006 + rng() * 0.014,
          ph: rng() * TAU,
          sp: 0.35 + rng() * 0.8,
          a: 0.28 + rng() * 0.58,
          star: rng() < 0.1,
        });
      }
    }

    const ctx = S.ctx;
    S.reflectionGradient = ctx.createLinearGradient(0, horizon, 0, Math.min(H, horizon + lakeH * 0.95));
    S.reflectionGradient.addColorStop(0, "rgba(255,207,224,.14)");
    S.reflectionGradient.addColorStop(0.32, "rgba(255,169,206,.08)");
    S.reflectionGradient.addColorStop(0.72, "rgba(182,153,255,.035)");
    S.reflectionGradient.addColorStop(1, "rgba(160,142,255,0)");
  }

  function rebuild() {
    S.W = window.innerWidth || document.documentElement.clientWidth || 390;
    S.H = window.innerHeight || document.documentElement.clientHeight || 844;
    // Guard against the initial mobile URL-bar height being zero.
    if (S.H < 300) S.H = 844;
    S.dpr = dpc();
    S.canvas.width = Math.round(S.W * S.dpr);
    S.canvas.height = Math.round(S.H * S.dpr);
    S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    S.ctx.imageSmoothingEnabled = true;
    layout();
    buildBackdrop();
    rebuildData();
    const budget = S.isMobile ? 4350 : S.isLandscapePhone ? 3900 : 5800;
    if (
      !S.points.length ||
      (S.isMobile && S.points.length > 4700) ||
      (!S.isMobile && !S.isLandscapePhone && S.points.length < 4700)
    ) {
      S.points = pointsForBudget(budget);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Cards                                                                  */
  /* ---------------------------------------------------------------------- */

  function createCards() {
    const layer = document.getElementById("cardsLayer");
    if (!layer) return;
    layer.innerHTML = "";
    S.cards = [];
    WS.CARD_META.forEach((meta, i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "memory-card";
      card.dataset.slot = String(i);
      card.setAttribute("aria-label", meta.label + "，点按挂上照片");
      card.innerHTML =
        '<span class="frame-inner">' +
        WS.renderCardArt(i) +
        '</span><span class="card-caption">' +
        meta.label +
        "</span>";
      card.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (S.options.onCardClick) S.options.onCardClick(i);
      });
      layer.appendChild(card);
      S.cards.push(card);
    });
  }

  function updatePhotos(photos) {
    const next = [null, null, null, null, null];
    if (Array.isArray(photos)) {
      for (let i = 0; i < 5; i++) {
        const v = photos[i];
        if (typeof v === "string" && v.indexOf("data:image/") === 0) next[i] = v;
      }
    }
    S.photos = next;
    S.cards.forEach((card, i) => {
      const meta = WS.CARD_META[i];
      const frame = card.querySelector(".frame-inner");
      if (next[i]) {
        const img = document.createElement("img");
        img.alt = "";
        img.draggable = false;
        img.src = next[i];
        frame.replaceChildren(img);
        card.classList.add("is-uploaded");
        card.setAttribute("aria-label", meta.label + "，已换成照片，点按更换");
      } else {
        frame.innerHTML = WS.renderCardArt(i);
        card.classList.remove("is-uploaded");
        card.setAttribute("aria-label", meta.label + "，点按挂上照片");
      }
    });
  }

  function updateCards(t) {
    if (!S.cards.length) return;
    const e = smooth(clamp(S.dissolve, 0, 1));
    const introAlpha = S.started
      ? clamp((S.introAge - 1.25) / 0.75, 0, 1) * (0.72 + 0.28 * clamp(S.introAge / 2.2, 0, 1))
      : 0.2;
    const cardAlpha = introAlpha * (1 - clamp(S.dissolve * 4.5, 0, 1)) * (S.lowPower ? 0.86 : 1);
    for (let i = 0; i < S.cards.length; i++) {
      const a = CARD_ANCHORS[i];
      const ry = a.y + Math.sin(t * 0.62 + a.ph) * 0.012;
      // Cards float gently and answer the tree's momentum, but never bunch
      // together on one side the way a rigid full orbit would make them.
      const sway =
        Math.sin(t * 0.34 + a.ph) * 0.1 +
        Math.sin(t * 0.13 + a.ph * 2.1) * 0.055 +
        clamp(S.rotationVel * 0.065, -0.17, 0.17);
      const c = Math.cos(sway);
      const s = Math.sin(sway);
      const rx = a.x * c + a.z * s;
      const rz = -a.x * s + a.z * c;
      const p = CAM / (CAM - rz);
      const sx = S.cx + rx * S.unit * p;
      const sy = S.cy - ry * S.unit * p - rz * 0.022 * S.unit;
      const pz = clamp((rz + 0.9) / 1.8, 0, 1);
      let alpha = (0.72 + 0.28 * pz) * cardAlpha;
      if (e > 0.01) alpha *= 1 - e * 0.8;
      const scale = 0.93 + 0.095 * pz;
      const tilt = a.tilt + Math.sin(t * 0.52 + a.ph) * 1.1;
      const card = S.cards[i];
      card.style.transform =
        "translate3d(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px,0) translate(-50%,-50%) rotate(" + tilt.toFixed(2) + "deg) scale(" + scale.toFixed(3) + ")";
      card.style.opacity = clamp(alpha, 0, 1).toFixed(3);
      card.style.zIndex = String(200 + Math.round(rz * 100));
      card.style.visibility = alpha < 0.02 ? "hidden" : "visible";
      card.style.pointerEvents = alpha > 0.48 ? "auto" : "none";
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Light bursts (tap + intro)                                             */
  /* ---------------------------------------------------------------------- */

  function burstAt(x, y, count, power) {
    count = count || 18;
    power = power || 1;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = (18 + Math.random() * 70) * power;
      S.bursts.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 10,
        age: 0,
        life: 0.65 + Math.random() * 0.7,
        size: 2.6 + Math.random() * 4.2,
        c: Math.floor(Math.random() * 6),
        spark: Math.random() < 0.24,
        drag: 2.1 + Math.random() * 1.2,
        grav: 16 + Math.random() * 18,
      });
    }
  }

  function updateBursts(dt) {
    for (let i = S.bursts.length - 1; i >= 0; i--) {
      const p = S.bursts[i];
      p.age += dt;
      if (p.age >= p.life) {
        S.bursts.splice(i, 1);
        continue;
      }
      p.px = p.x;
      p.py = p.y;
      p.vx *= Math.exp(-p.drag * dt);
      p.vy = p.vy * Math.exp(-p.drag * dt) + p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function drawBursts() {
    if (!S.bursts.length) return;
    const ctx = S.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of S.bursts) {
      const k = p.age / p.life;
      const a = Math.pow(1 - k, 1.25);
      const size = p.size * (0.55 + 0.45 * (1 - k));
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.strokeStyle = "rgba(" + PALETTE[p.c].join(",") + "," + (a * 0.8).toFixed(3) + ")";
      ctx.lineWidth = Math.max(0.6, size * 0.16);
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      if (p.spark) ctx.drawImage(spr.sparkle, p.x - size * 1.45, p.y - size * 1.45, size * 2.9, size * 2.9);
      else ctx.drawImage(spr.dots[p.c], p.x - size * 0.62, p.y - size * 0.62, size * 1.24, size * 1.24);
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------------- */
  /*  Frame                                                                  */
  /* ---------------------------------------------------------------------- */

  function update(dt, t) {
    S.time = t;

    if (S.started) S.introAge += dt;
    if (S.started && !S.introDone && S.introAge >= 2.22) {
      S.introDone = true;
      burstAt(S.starX, S.starY, 28, 1.45);
      if (S.options.onIntroComplete) S.options.onIntroComplete();
    }

    if (!S.dragging) {
      const auto = S.started ? (S.lowPower ? 0.034 : 0.046) : 0.02;
      S.rotation += (auto + S.rotationVel) * dt;
      S.rotationVel *= Math.exp(-2.1 * dt);
      if (Math.abs(S.rotationVel) < 0.002) S.rotationVel = 0;
    }

    if (S.dissolve !== S.dissolveTarget) {
      const dir = S.dissolveTarget > S.dissolve ? 1 : -1;
      const step = S.dissolveSpeed * dt;
      if (Math.abs(S.dissolveTarget - S.dissolve) <= step) S.dissolve = S.dissolveTarget;
      else S.dissolve += dir * step;
      S.dissolve = clamp(S.dissolve, 0, 1);
    }

    S.energy += (S.energyTarget - S.energy) * Math.min(1, dt * 2.4);
    updateBursts(dt);

    for (const f of S.snow) {
      f.y += f.speed * dt;
      f.x += (f.drift + Math.sin(t * f.sp + f.ph) * 0.006) * dt;
      if (f.y > 1.05) {
        f.y = -0.05;
        f.x = Math.random();
      }
      if (f.x > 1.05) f.x -= 1.1;
      if (f.x < -0.05) f.x += 1.1;
    }
  }

  function drawTwinkles(t) {
    const ctx = S.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const st of S.twinkle) {
      const a = 0.2 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(t * st.sp + st.ph), 2.1);
      const sz = st.size * (0.85 + 0.15 * Math.sin(t * st.sp * 0.7 + st.ph));
      ctx.globalAlpha = a;
      if (st.warm) {
        ctx.drawImage(spr.dots[3], st.x - sz / 2, st.y - sz / 2, sz, sz);
      } else {
        ctx.drawImage(spr.sparkle, st.x - sz * 0.8, st.y - sz * 0.8, sz * 1.6, sz * 1.6);
      }
    }
    ctx.restore();
  }

  function drawLake(t) {
    const ctx = S.ctx;
    const horizon = S.horizon;
    const H = S.H;
    const e = smooth(clamp(S.dissolve, 0, 1));
    const intro = S.started ? clamp(S.introAge / 1.5, 0, 1) : 0.2;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // A warm column of reflected tree light on the water.
    if (S.reflectionGradient && intro > 0.01) {
      ctx.globalAlpha = (0.5 + S.energy * 0.4) * (1 - e * 0.65) * (0.45 + 0.55 * intro);
      ctx.fillStyle = S.reflectionGradient;
      ctx.beginPath();
      ctx.moveTo(S.cx - S.unit * 0.52, horizon + 1);
      ctx.lineTo(S.cx + S.unit * 0.52, horizon + 1);
      ctx.lineTo(S.cx + S.unit * 1.25, H);
      ctx.lineTo(S.cx - S.unit * 1.25, H);
      ctx.closePath();
      ctx.fill();
    }
    for (const r of S.ripples) {
      const wave = Math.sin(t * r.sp + r.ph);
      const x = r.x + wave * r.amp;
      const a = r.a * (0.55 + 0.45 * Math.sin(t * r.sp * 0.82 + r.ph + 1.3));
      if (a <= 0.008) continue;
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(" + r.col + "," + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.ellipse(x, r.y + Math.sin(t * r.sp * 0.4 + r.ph) * 1.5, r.w * (0.7 + 0.3 * wave), r.h, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGround(t) {
    const ctx = S.ctx;
    const unit = S.unit;
    const e = smooth(clamp(S.dissolve, 0, 1));
    const intro = S.started ? clamp((S.introAge - 0.05) / 1.5, 0, 1) : 0.25;
    const alpha = (1 - e) * (0.25 + 0.75 * intro);
    if (alpha <= 0.01) return;

    const ringY = S.cy + 0.962 * unit;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Soft light pooled on the snow
    ctx.save();
    ctx.translate(S.cx, ringY + unit * 0.035);
    ctx.scale(1, 0.26);
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 1.42);
    rg.addColorStop(0, "rgba(255,228,222," + (0.32 * alpha).toFixed(3) + ")");
    rg.addColorStop(0.24, "rgba(255,193,213," + (0.2 * alpha).toFixed(3) + ")");
    rg.addColorStop(0.58, "rgba(167,137,255," + (0.075 * alpha).toFixed(3) + ")");
    rg.addColorStop(1, "rgba(111,87,207,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 1.42, 0, TAU);
    ctx.fill();
    ctx.restore();

    // A snow-white mound directly under the lowest branches
    ctx.save();
    ctx.translate(S.cx, ringY);
    ctx.scale(1, 0.2);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 0.88);
    sg.addColorStop(0, "rgba(255,242,234," + (0.34 * alpha).toFixed(3) + ")");
    sg.addColorStop(0.5, "rgba(255,214,229," + (0.13 * alpha).toFixed(3) + ")");
    sg.addColorStop(1, "rgba(255,190,217,0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 0.88, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Two beaded light rings circling the tree
    const drawRing = (rx, ry, alphaMul, dotN, speed, seed) => {
      ctx.save();
      ctx.translate(S.cx, ringY);
      ctx.scale(1, ry / rx);
      ctx.globalAlpha = alpha * alphaMul;
      ctx.strokeStyle = "rgba(255,224,205,.5)";
      ctx.lineWidth = 0.75;
      ctx.setLineDash([0.65, unit * 0.075]);
      ctx.lineDashOffset = -t * speed * unit * 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < dotN; i++) {
        const a = (i / dotN) * TAU + t * speed + seed;
        const tw = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.31), 1.5);
        const x = Math.cos(a) * rx;
        const y = Math.sin(a) * rx; // the parent scale squashes this into an ellipse
        const ds = unit * (0.032 + 0.022 * tw);
        ctx.globalAlpha = alpha * alphaMul * (0.48 + 0.52 * tw);
        ctx.drawImage(spr.dots[i % 3 === 0 ? 3 : i % 3 === 1 ? 2 : 1], x - ds / 2, y - ds / 2, ds, ds);
      }
      ctx.restore();
    };
    drawRing(unit * 0.94, unit * 0.18, 0.74, 46, 0.32, 0.2);
    drawRing(unit * 1.16, unit * 0.225, 0.36, 34, -0.18, 1.3);

    // Slow orbiting comet of light along the outer ring
    const ca = t * 0.24 + 0.6;
    ctx.globalAlpha = alpha * 0.6;
    const cd = unit * 0.055;
    ctx.drawImage(spr.sparkle, S.cx + Math.cos(ca) * unit * 1.16 - cd * 2, ringY + Math.sin(ca) * unit * 0.225 - cd * 2, cd * 4, cd * 4);
    ctx.restore();
  }

  function drawTree(t) {
    const ctx = S.ctx;
    const points = S.points;
    if (!points.length) return;
    const W = S.W;
    const H = S.H;
    const c = Math.cos(S.rotation);
    const s = Math.sin(S.rotation);
    const e = smooth(clamp(S.dissolve, 0, 1));
    const scatter = Math.pow(e, 1.18);
    const unit = S.unit;
    const introT = S.started ? S.introAge / 2.05 : 0;
    const intro = clamp(introT, 0, 1);
    const bright = 1 + S.energy * 0.22;
    const unitScale = unit / 200;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = 0, len = points.length; i < len; i++) {
      const p = points[i];
      let wx;
      let wy;
      let wz;
      const x0 = p.x * c + p.z * s;
      const z0 = -p.x * s + p.z * c;
      if (scatter > 0) {
        const wob = Math.sin(t * 0.85 + p.tw) * 0.05 * scatter;
        wx = x0 + p.sx * scatter + wob;
        wy = p.y + p.sy * scatter + Math.cos(t * 0.62 + p.tw) * 0.045 * scatter;
        wz = z0 + p.sz * scatter;
      } else {
        wx = x0;
        wy = p.y;
        wz = z0;
      }
      const persp = CAM / (CAM - wz);
      if (persp <= 0.12) continue;
      const sx = S.cx + wx * unit * persp;
      const sy = S.cy - wy * unit * persp - wz * 0.022 * unit;
      if (sx < -36 || sx > W + 36 || sy < -36 || sy > H + 36) continue;

      let a;
      if (S.started) {
        const wave = intro * 1.215 - p.order * 1.075;
        a = clamp(wave * 7.5, 0, 1);
        if (a <= 0.003) continue;
      } else {
        a = 0.27;
      }

      a *= p.a * bright;
      a *= 0.55 + 0.45 * clamp((z0 + 0.95) / 1.9, 0, 1);
      if (p.ts > 0) a *= 0.58 + 0.42 * Math.sin(t * p.ts + p.tw);
      if (e > 0) {
        a *= 1 - 0.6 * e;
        if (p.kind === 1) a *= 0.85 + 0.15 * Math.sin(t * 2.4 + p.tw);
      }
      if (a <= 0.01) continue;
      const size = p.s * unitScale * persp * (1 + S.energy * 0.11) * (e > 0.04 ? 1 + e * 0.06 : 1);
      ctx.globalAlpha = clamp(a, 0, 0.98);
      if (e > 0.4 && (i % 13 === 0 || p.kind === 1)) {
        const ss = size * (p.kind === 1 ? 1.7 : 1.5);
        ctx.drawImage(spr.sparkle, sx - ss * 0.5, sy - ss * 0.5, ss, ss);
      } else {
        ctx.drawImage(spr.dots[p.c], sx - size * 0.5, sy - size * 0.5, size, size);
      }
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawStar(t) {
    const introK = S.started ? clamp((S.introAge - 1.7) / 0.62, 0, 1) : 0;
    if (S.started && introK <= 0) return;
    let alpha = S.started ? smooth(introK) : 0.22;
    alpha *= 1 - clamp(S.dissolve * 6, 0, 1);
    if (alpha <= 0.004) return;
    const ctx = S.ctx;
    const scale = 0.4 + 0.6 * easeOut(introK);
    const pulse = 1 + Math.sin(t * 2.15) * 0.032 + S.energy * 0.13;
    const size = clamp(S.unit * 1.36 * scale * pulse, 120, 390);
    ctx.save();
    ctx.translate(S.starX, S.starY);
    ctx.rotate(Math.sin(t * 0.3) * 0.015);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(spr.star, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function drawSnow(t) {
    const ctx = S.ctx;
    const W = S.W;
    const H = S.H;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const f of S.snow) {
      const x = f.x * W;
      const y = f.y * H;
      const tw = 0.72 + 0.28 * Math.sin(t * f.sp + f.ph);
      const size = f.size * (0.85 + 0.15 * Math.sin(t * f.sp * 0.7 + f.ph));
      ctx.globalAlpha = clamp(f.a * tw * (S.lowPower ? 0.7 : 1), 0, 1);
      if (f.star) ctx.drawImage(spr.sparkle, x - size * 2.4, y - size * 2.4, size * 4.8, size * 4.8);
      else ctx.drawImage(spr.snow, x - size, y - size, size * 2, size * 2);
    }
    ctx.restore();
  }

  function draw(t) {
    const ctx = S.ctx;
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(S.backdrop, 0, 0, S.W, S.H);
    drawTwinkles(t);
    drawLake(t);
    drawGround(t);
    drawTree(t);
    drawStar(t);
    drawSnow(t);
    drawBursts();
    updateCards(t);
  }

  let fpsFrames = 0;
  let fpsWindowStart = 0;

  function frame(now) {
    if (!S.running) return;
    if (!S.lastFrame) S.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0, (now - S.lastFrame) / 1000));
    S.lastFrame = now;
    update(dt, now / 1000);
    const startDraw = performance.now();
    draw(now / 1000);
    const cost = performance.now() - startDraw;
    S.drawCostAvg = S.drawCostAvg * 0.96 + cost * 0.04;
    S.drawSamples++;

    // If a low-end phone is visibly choking on the particle field, gracefully
    // shed a few decorative details instead of dropping the whole experience.
    if (S.drawSamples === 140 && S.drawCostAvg > 14) {
      S.lowPower = true;
      S.dpr = Math.min(S.dpr, 1.5);
      S.canvas.width = Math.round(S.W * S.dpr);
      S.canvas.height = Math.round(S.H * S.dpr);
      S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      buildBackdrop();
      S.drawSamples = 141;
    }

    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------------------- */
  /*  Events                                                                 */
  /* ---------------------------------------------------------------------- */

  function bindEvents() {
    const canvas = S.canvas;
    const endDrag = (ev, cancelled) => {
      if (!S.dragging || ev.pointerId !== S.pointerId) return;
      S.dragging = false;
      S.pointerId = null;
      canvas.classList.remove("is-dragging");
      try {
        canvas.releasePointerCapture(ev.pointerId);
      } catch (_) {}
      const duration = performance.now() - S.lastT;
      const total = S.moved + Math.hypot(ev.clientX - S.startX, ev.clientY - S.startY);
      if (!cancelled && total < 9 && duration < 420) {
        burstAt(ev.clientX, ev.clientY, S.lowPower ? 13 : 18, 1);
        if (S.options.onSparkle) S.options.onSparkle(ev.clientX, ev.clientY);
      }
      S.rotationVel = clamp(S.dragVel * 0.54, -3.6, 3.6);
    };

    canvas.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (S.pointerId !== null) return;
      S.dragging = true;
      S.pointerId = ev.pointerId;
      S.startX = ev.clientX;
      S.startY = ev.clientY;
      S.lastX = ev.clientX;
      S.lastY = ev.clientY;
      S.lastT = performance.now();
      S.moved = 0;
      S.dragVel = 0;
      canvas.classList.add("is-dragging");
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch (_) {}
    });

    canvas.addEventListener("pointermove", (ev) => {
      if (!S.dragging || ev.pointerId !== S.pointerId) return;
      const now = performance.now();
      const dx = ev.clientX - S.lastX;
      const dy = ev.clientY - (S.lastY || ev.clientY);
      const dt = Math.max(0.008, (now - S.lastT) / 1000);
      S.moved += Math.abs(dx) + Math.abs(dy) * 0.3;
      S.rotation += dx * 0.0065;
      S.dragVel = S.dragVel * 0.68 + (dx * 0.0065) / dt * 0.32;
      S.lastX = ev.clientX;
      S.lastY = ev.clientY;
      S.lastT = now;
    });

    canvas.addEventListener("pointerup", (ev) => endDrag(ev, false));
    canvas.addEventListener("pointercancel", (ev) => endDrag(ev, true));
    canvas.addEventListener("lostpointercapture", (ev) => {
      if (S.dragging && ev.pointerId === S.pointerId) {
        S.dragging = false;
        S.pointerId = null;
        canvas.classList.remove("is-dragging");
      }
    });

    window.addEventListener("keydown", (ev) => {
      if (!document.body.classList.contains("is-open") || document.querySelector("dialog[open]")) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (ev.key === "ArrowLeft") {
        S.rotation -= 0.16;
        S.rotationVel = -0.35;
      } else if (ev.key === "ArrowRight") {
        S.rotation += 0.16;
        S.rotationVel = 0.35;
      }
    });

    window.addEventListener("resize", () => {
      clearTimeout(S.refreshTimer);
      S.refreshTimer = setTimeout(() => {
        rebuild();
      }, 90);
    });

    window.addEventListener("orientationchange", () => {
      setTimeout(rebuild, 220);
    });
  }

  /* ---------------------------------------------------------------------- */
  /*  Public controls                                                        */
  /* ---------------------------------------------------------------------- */

  function init(canvas, options) {
    if (S.canvas) return;
    S.canvas = canvas;
    S.ctx = canvas.getContext("2d", { alpha: false });
    S.options = options || {};
    buildSprites();
    createCards();
    rebuild();
    if (options && options.photos) updatePhotos(options.photos);
    bindEvents();
    S.running = true;
    S.lastFrame = 0;
    requestAnimationFrame(frame);
  }

  function startIntro() {
    S.started = true;
    S.introAge = 0;
    S.introDone = false;
    S.rotationVel = 0.65;
  }

  function setDissolve(target, speed) {
    S.dissolveTarget = clamp(target, 0, 1);
    S.dissolveSpeed = speed || 1;
  }

  function setEnergy(value) {
    S.energyTarget = clamp(value, 0, 1);
  }

  function celebrate() {
    burstAt(S.starX, S.starY + 6, S.lowPower ? 20 : 32, 1.55);
  }

  /* ---------------------------------------------------------------------- */
  /*  Share poster (Canvas 2D, rendered in-page — no html2canvas dependency)  */
  /* ---------------------------------------------------------------------- */

  function drawSpaced(ctx, text, x, y, spacing) {
    const chars = Array.from(text);
    let total = 0;
    const widths = chars.map((ch) => {
      const w = ctx.measureText(ch).width;
      total += w;
      return w;
    });
    total += spacing * Math.max(0, chars.length - 1);
    let cur = x - total / 2;
    ctx.textAlign = "left";
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cur, y);
      cur += widths[i] + spacing;
    }
  }

  function drawImageCover(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }

  function drawPolaroid(ctx, img, cx, cy, width, height, angle, caption) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#fbf4ec";
    const pad = 16;
    const bottom = 58;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    drawImageCover(ctx, img, -width / 2 + pad, -height / 2 + pad, width - pad * 2, height - pad - bottom);
    ctx.fillStyle = "#51354f";
    ctx.font = '500 25px "WenShu Serif", serif';
    ctx.textAlign = "center";
    ctx.fillText(caption, 0, height / 2 - 22);
    // little tape
    ctx.fillStyle = "rgba(249,222,186,.86)";
    ctx.fillRect(-40, -height / 2 - 13, 80, 27);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function renderPoster(ctx, W, H, opts) {
    opts = opts || {};
    buildSprites();
    const rng = WS.util.mulberry32(12252026);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";

    // Background
    let bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#040611");
    bg.addColorStop(0.32, "#0b0f2d");
    bg.addColorStop(0.58, "#17143e");
    bg.addColorStop(0.77, "#2b183c");
    bg.addColorStop(1, "#060816");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const halo = (x, y, r, c0, c1) => {
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, c0);
      gr.addColorStop(0.5, c1);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    halo(W * 0.52, H * 0.54, W * 0.8, "rgba(111,69,196,.35)", "rgba(63,48,145,.12)");
    halo(W * 0.88, H * 0.16, W * 0.55, "rgba(93,110,232,.25)", "rgba(71,67,170,.08)");
    halo(W * 0.1, H * 0.43, W * 0.48, "rgba(223,107,169,.2)", "rgba(132,62,141,.06)");

    // Static starfield
    ctx.save();
    for (let i = 0; i < 260; i++) {
      const x = rng() * W;
      const y = rng() * H * 0.82;
      const r = 0.8 + Math.pow(rng(), 2.1) * 2.7;
      const a = 0.17 + rng() * 0.62;
      ctx.fillStyle = rng() < 0.28 ? "rgba(255,228,192," + a + ")" : "rgba(220,229,255," + a + ")";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      if (i < 16 && r > 2) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.72;
        ctx.drawImage(spr.sparkle, x - 23, y - 23, 46, 46);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
    }
    ctx.restore();

    // Top frame marks
    ctx.strokeStyle = "rgba(255,232,215,.28)";
    ctx.lineWidth = 1.2;
    const bx = 42;
    const by = 42;
    const tick = 30;
    ctx.beginPath();
    ctx.moveTo(bx, by + tick);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + tick, by);
    ctx.moveTo(W - bx - tick, by);
    ctx.lineTo(W - bx, by);
    ctx.lineTo(W - bx, by + tick);
    ctx.moveTo(bx, H - by - tick);
    ctx.lineTo(bx, H - by);
    ctx.lineTo(bx + tick, H - by);
    ctx.moveTo(W - bx - tick, H - by);
    ctx.lineTo(W - bx, H - by);
    ctx.lineTo(W - bx, H - by - tick);
    ctx.stroke();

    // Header
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,237,226,.66)";
    ctx.font = '500 20px "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif';
    drawSpaced(ctx, "A CHRISTMAS GIFT FOR", W / 2, 88, 8);

    ctx.fillStyle = "#fff9f1";
    ctx.font = '600 100px "WenShu Serif", "Songti SC", serif';
    ctx.shadowColor = "rgba(255,151,200,.35)";
    ctx.shadowBlur = 34;
    drawSpaced(ctx, "谢雯姝", W / 2, 218, 9);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;

    ctx.save();
    ctx.translate(W / 2, 294);
    ctx.rotate(-0.06);
    ctx.fillStyle = "#f5d1ae";
    ctx.font = '400 84px "WenShu Script", cursive';
    ctx.textAlign = "center";
    ctx.fillText("Merry Christmas", 0, 0);
    ctx.restore();

    // Little divider
    ctx.strokeStyle = "rgba(255,223,202,.34)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 128, 342);
    ctx.lineTo(W / 2 - 18, 342);
    ctx.moveTo(W / 2 + 18, 342);
    ctx.lineTo(W / 2 + 128, 342);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,225,185,.9)";
    ctx.font = '400 24px "WenShu Serif", serif';
    ctx.fillText("✦", W / 2, 350);

    // Tree geometry
    const treeBase = 1134;
    const treeH = 600;
    const unit = treeH / 1.9;
    const treeCx = 540;
    const treeCy = treeBase - 0.95 * unit;
    const rot = 0.34;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const t = 1.13;

    // Lake glow & reflection
    const lakeY = treeBase - 6;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const lg = ctx.createLinearGradient(0, lakeY, 0, lakeY + 220);
    lg.addColorStop(0, "rgba(255,207,224,.24)");
    lg.addColorStop(0.45, "rgba(242,164,211,.11)");
    lg.addColorStop(1, "rgba(160,140,255,0)");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(treeCx - unit * 0.58, lakeY);
    ctx.lineTo(treeCx + unit * 0.58, lakeY);
    ctx.lineTo(treeCx + unit * 1.35, lakeY + 225);
    ctx.lineTo(treeCx - unit * 1.35, lakeY + 225);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 22; i++) {
      const yy = lakeY + 12 + rng() * 190;
      const ww = 40 + rng() * 190;
      ctx.fillStyle = i % 3 === 0 ? "rgba(255,218,186,.18)" : "rgba(255,174,216,.15)";
      ctx.beginPath();
      ctx.ellipse(treeCx + (rng() - 0.5) * 280, yy, ww, 1.6 + rng() * 2.2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Tree pooled light
    ctx.save();
    ctx.translate(treeCx, treeBase + 4);
    ctx.scale(1, 0.23);
    const tg = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 1.32);
    tg.addColorStop(0, "rgba(255,232,224,.42)");
    tg.addColorStop(0.28, "rgba(255,191,217,.24)");
    tg.addColorStop(0.65, "rgba(177,143,255,.08)");
    tg.addColorStop(1, "rgba(130,100,235,0)");
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 1.32, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Beaded ring
    ctx.save();
    ctx.translate(treeCx, treeBase + 6);
    ctx.scale(1, 0.19);
    ctx.strokeStyle = "rgba(255,226,204,.46)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2, 18]);
    ctx.beginPath();
    ctx.arc(0, 0, unit * 0.98, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Tree particles
    const all = allPointsCache.needles
      .filter((_, i) => i % 3 !== 2)
      .concat(allPointsCache.lights.filter((_, i) => i % 2 === 0));
    const unitScale = unit / 200;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      const rx = p.x * cs + p.z * sn;
      const rz = -p.x * sn + p.z * cs;
      const persp = CAM / (CAM - rz);
      const sx = treeCx + rx * unit * persp;
      const sy = treeCy - p.y * unit * persp - rz * 0.022 * unit;
      let a = p.a * (0.56 + 0.44 * clamp((rz + 0.95) / 1.9, 0, 1));
      if (p.ts > 0) a *= 0.62 + 0.38 * Math.sin(t * p.ts + p.tw);
      const sz = p.s * unitScale * persp * 1.28;
      ctx.globalAlpha = clamp(a, 0, 0.98);
      ctx.drawImage(spr.dots[p.c], sx - sz / 2, sy - sz / 2, sz, sz);
    }
    ctx.restore();

    // Star at the tip
    const starS = 390;
    const starX = treeCx - Math.sin(rot) * 7;
    const starY = treeCy - 1.108 * unit;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(starX, starY);
    ctx.rotate(-0.03);
    ctx.drawImage(spr.star, -starS / 2, -starS / 2, starS, starS);
    ctx.restore();

    // Optional photos: up to two polaroids anchored at the sides of the tree.
    const imgs = (opts.photoImages || []).slice(0, 2);
    if (imgs[0]) drawPolaroid(ctx, imgs[0].img || imgs[0], 152, 842, 190, 242, -0.115, imgs[0].label || "致 · 雯姝");
    if (imgs[1]) drawPolaroid(ctx, imgs[1].img || imgs[1], 914, 798, 178, 226, 0.1, imgs[1].label || "圣诞快乐");

    // Snow dusting across the poster
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 95; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const size = 3 + rng() * 11;
      ctx.globalAlpha = 0.16 + rng() * 0.48;
      ctx.drawImage(rng() < 0.12 ? spr.sparkle : spr.snow, x - size / 2, y - size / 2, size, size);
    }
    ctx.restore();

    // Bottom veil for legibility
    const veil = ctx.createLinearGradient(0, 1280, 0, H);
    veil.addColorStop(0, "rgba(5,7,20,0)");
    veil.addColorStop(0.45, "rgba(5,7,20,.65)");
    veil.addColorStop(1, "rgba(4,6,18,.94)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, 1260, W, H - 1260);

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,243,235,.94)";
    ctx.font = '500 35px "WenShu Serif", "Songti SC", serif';
    ctx.shadowColor = "rgba(255,170,205,.3)";
    ctx.shadowBlur = 20;
    drawSpaced(ctx, "愿今晚的每一束光，都奔你而来", W / 2, 1318, 3);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,226,201,.58)";
    ctx.font = '500 17px "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif';
    drawSpaced(ctx, "MERRY CHRISTMAS  ·  2026.12.25", W / 2, 1364, 5);

    // Footer panel with optional QR
    if (opts.qr && opts.qr.width) {
      const px = 210;
      const py = 1400;
      const pw = 660;
      const ph = 176;
      roundRect(ctx, px, py, pw, ph, 28);
      ctx.fillStyle = "rgba(255,255,255,.07)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,233,216,.19)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.save();
      roundRect(ctx, px + 15, py + 13, 150, 150, 14);
      ctx.fillStyle = "#fffaf3";
      ctx.fill();
      ctx.clip();
      ctx.drawImage(opts.qr, px + 20, py + 18, 140, 140);
      ctx.restore();
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255,244,235,.92)";
      ctx.font = '500 32px "WenShu Serif", "Songti SC", serif';
      ctx.fillText("扫码拆开这份礼物", px + 190, py + 76);
      ctx.fillStyle = "rgba(255,237,229,.5)";
      ctx.font = '400 20px "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText("把今晚的星光，分享给重要的人", px + 190, py + 114);
      ctx.fillStyle = "rgba(255,226,203,.35)";
      ctx.font = '500 14px "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText("FOR WENSHU  ·  2026", px + 190, py + 147);
    } else {
      ctx.fillStyle = "rgba(255,234,215,.38)";
      ctx.font = '500 16px "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif';
      drawSpaced(ctx, "FOR WENSHU  ·  MADE OF CODE & STARLIGHT", W / 2, 1514, 4);
    }

    ctx.fillStyle = "rgba(255,239,228,.28)";
    ctx.font = '500 14px "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif';
    drawSpaced(ctx, "A LITTLE CHRISTMAS GIFT", W / 2, H - 24, 4);

    ctx.restore();
  }

  WS.scene = {
    init,
    startIntro,
    setDissolve,
    setEnergy,
    celebrate,
    updatePhotos,
    renderPoster,
    getView() {
      return {
        W: S.W,
        H: S.H,
        cx: S.cx,
        cy: S.cy,
        baseY: S.baseY,
        horizon: S.horizon,
        unit: S.unit,
        treeH: S.treeH,
        starX: S.starX,
        starY: S.starY,
      };
    },
    getDebug() {
      return {
        points: S.points.length,
        lowPower: S.lowPower,
        dpr: S.dpr,
        drawCostAvg: S.drawCostAvg,
        dissolve: S.dissolve,
        rotation: S.rotation,
        introAge: S.introAge,
        started: S.started,
      };
    },
  };
})();
