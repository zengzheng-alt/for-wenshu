/*!
 * Just for You — scene.js
 * A snow-quiet lake at midnight and a hand-built conifer made from more than
 * seven thousand points of light. Canvas 2D, additive light and a thin crescent
 * moon. Everything is drawn locally; no images, libraries or trackers.
 */
(function () {
  "use strict";

  const WS = (window.WenShu = window.WenShu || {});
  const TAU = Math.PI * 2;
  const CAM = 4.7;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  WS.util = WS.util || {};
  WS.util.clamp = clamp;
  WS.util.lerp = lerp;
  WS.util.smooth = smooth;
  WS.util.easeOut = easeOut;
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
  /*  Pre-rendered light sprites                                             */
  /* ---------------------------------------------------------------------- */

  // warm white · blush · rose · champagne · ice · lilac
  const PALETTE = [
    [255, 245, 231],
    [255, 223, 234],
    [255, 186, 215],
    [255, 219, 173],
    [183, 219, 255],
    [221, 195, 255],
  ];

  const spr = { dots: [], snow: null, sparkle: null, star: null, ready: false };

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function makeDotSprite(rgb) {
    const c = makeCanvas(64, 64);
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.07, "rgba(255,255,255,.98)");
    g.addColorStop(0.17, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",.93)");
    g.addColorStop(0.32, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",.48)");
    g.addColorStop(0.56, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",.14)");
    g.addColorStop(0.8, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",.025)");
    g.addColorStop(1, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return c;
  }

  function makeSnowSprite() {
    const c = makeCanvas(32, 32);
    const x = c.getContext("2d");
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,251,248,1)");
    g.addColorStop(0.2, "rgba(247,241,255,.86)");
    g.addColorStop(0.56, "rgba(223,226,255,.2)");
    g.addColorStop(1, "rgba(209,222,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    return c;
  }

  function makeSparkleSprite() {
    const c = makeCanvas(96, 96);
    const x = c.getContext("2d");
    x.translate(48, 48);
    let g = x.createRadialGradient(0, 0, 0, 0, 0, 44);
    g.addColorStop(0, "rgba(255,255,255,.82)");
    g.addColorStop(0.27, "rgba(255,237,220,.3)");
    g.addColorStop(1, "rgba(255,220,220,0)");
    x.fillStyle = g;
    x.fillRect(-48, -48, 96, 96);
    const star = (long, short) => {
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU - Math.PI / 2;
        const r = i % 2 === 0 ? long : short;
        x[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath();
      x.fillStyle = "rgba(255,248,236,.96)";
      x.fill();
    };
    star(43, 1.8);
    x.rotate(Math.PI / 4);
    star(20, 1.5);
    x.rotate(-Math.PI / 4);
    const core = x.createRadialGradient(0, 0, 0, 0, 0, 10);
    core.addColorStop(0, "rgba(255,255,255,1)");
    core.addColorStop(0.4, "rgba(255,245,230,.6)");
    core.addColorStop(1, "rgba(255,231,206,0)");
    x.fillStyle = core;
    x.beginPath();
    x.arc(0, 0, 10, 0, TAU);
    x.fill();
    return c;
  }

  function makeStarSprite() {
    const c = makeCanvas(420, 420);
    const x = c.getContext("2d");
    x.translate(210, 210);
    x.globalCompositeOperation = "lighter";

    let g = x.createRadialGradient(0, 0, 0, 0, 0, 202);
    g.addColorStop(0, "rgba(255,250,239,.72)");
    g.addColorStop(0.08, "rgba(255,229,214,.4)");
    g.addColorStop(0.23, "rgba(249,189,221,.15)");
    g.addColorStop(0.55, "rgba(170,158,255,.05)");
    g.addColorStop(1, "rgba(129,123,255,0)");
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, 202, 0, TAU);
    x.fill();

    // Anamorphic light streak: broad, faint glow first, then a fine bright core.
    const streak = (angle, inner, outer, width, alpha, soft) => {
      x.save();
      x.rotate(angle);
      const lg = x.createLinearGradient(inner, 0, outer, 0);
      lg.addColorStop(0, "rgba(255,250,240," + alpha + ")");
      lg.addColorStop(0.26, "rgba(255,224,209," + alpha * 0.58 + ")");
      lg.addColorStop(0.64, "rgba(255,208,225," + alpha * 0.16 + ")");
      lg.addColorStop(1, "rgba(255,204,224,0)");
      x.strokeStyle = lg;
      x.lineCap = "round";
      if (soft) {
        x.lineWidth = width * 6;
        x.globalAlpha = 0.16;
        x.beginPath();
        x.moveTo(inner, 0);
        x.lineTo(outer * 0.64, 0);
        x.stroke();
        x.globalAlpha = 1;
      } else {
        x.lineWidth = width;
        x.beginPath();
        x.moveTo(inner, 0);
        x.lineTo(outer, 0);
        x.stroke();
      }
      x.restore();
    };
    streak(0, 8, 204, 2.2, 0.9, true);
    streak(Math.PI, 8, 204, 2.2, 0.9, true);
    streak(Math.PI / 2, 8, 152, 1.9, 0.86, true);
    streak(-Math.PI / 2, 8, 152, 1.9, 0.86, true);
    streak(0, 8, 204, 1.25, 0.95, false);
    streak(Math.PI, 8, 204, 1.25, 0.95, false);
    streak(Math.PI / 2, 8, 152, 1.1, 0.9, false);
    streak(-Math.PI / 2, 8, 152, 1.1, 0.9, false);
    streak(Math.PI / 4, 6, 82, 0.85, 0.46, false);
    streak(-Math.PI / 4, 6, 82, 0.85, 0.46, false);
    streak((3 * Math.PI) / 4, 6, 66, 0.8, 0.34, false);
    streak((-3 * Math.PI) / 4, 6, 66, 0.8, 0.34, false);

    // A slender four-point "star of wonder" rather than a cartoon sticker.
    const sg = x.createRadialGradient(0, -6, 1, 0, 0, 53);
    sg.addColorStop(0, "rgba(255,255,250,1)");
    sg.addColorStop(0.42, "rgba(255,244,225,.96)");
    sg.addColorStop(1, "rgba(255,212,188,.36)");
    x.fillStyle = sg;
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU - Math.PI / 2;
      const major = i % 4 === 0;
      const r = major ? (i % 8 === 0 ? 51 : 47) : i % 2 === 0 ? 7 : 3.6;
      x[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    x.closePath();
    x.fill();

    const core = x.createRadialGradient(0, 0, 0, 0, 0, 42);
    core.addColorStop(0, "rgba(255,255,255,1)");
    core.addColorStop(0.27, "rgba(255,249,235,.82)");
    core.addColorStop(1, "rgba(255,229,207,0)");
    x.fillStyle = core;
    x.beginPath();
    x.arc(0, 0, 42, 0, TAU);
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
    if (r < 0.31) return 0;
    if (r < 0.56) return 1;
    if (r < 0.73) return 2;
    if (r < 0.86) return 3;
    if (r < 0.94) return 4;
    return 5;
  }

  function pickLightColor(rng) {
    const r = rng();
    if (r < 0.5) return 3; // champagne gold
    if (r < 0.7) return 0; // warm white
    if (r < 0.84) return 1; // blush
    if (r < 0.92) return 2; // rose
    if (r < 0.97) return 4; // ice
    return 5; // lilac
  }

  /* ---------------------------------------------------------------------- */
  /*  A hand-built spruce: curved fronds, feathered side sprays, a warm core */
  /* ---------------------------------------------------------------------- */

  const WHORLS = 17;

  function makeNeedle(rng, x, y, z, forceKind) {
    let kind = forceKind || 0;
    if (!forceKind && rng() < 0.052) kind = 2; // glint
    const glint = kind === 2;
    const spine = kind === 5;
    return {
      x,
      y,
      z,
      c: pickColor(rng),
      a: glint ? 0.55 + rng() * 0.38 : spine ? 0.58 + rng() * 0.32 : 0.25 + rng() * 0.48,
      s: glint ? 3.0 + rng() * 2.2 : spine ? 2.55 + Math.pow(rng(), 1.4) * 2.0 : 1.55 + Math.pow(rng(), 1.75) * 2.15,
      tw: rng() * TAU,
      ts: glint || spine || rng() < 0.12 ? 0.55 + rng() * 1.9 : 0,
      kind,
      fold: rng() < 0.36,
      order: 0,
      dx: 0,
      dy: 0,
      dz: 0,
    };
  }

  function generateTreeCache() {
    const rng = WS.util.mulberry32(2026122510);
    const needles = [];
    const lights = [];
    const garland = [];

    for (let i = 0; i < WHORLS; i++) {
      const f = (i + 0.55) / WHORLS;
      const tierY = -0.94 + f * 1.87;
      const tierR = 0.88 * Math.pow(1 - f, 0.88) + 0.022;
      const branches = Math.max(8, Math.round(21 - 10 * f));
      const phase = i * 0.71 + i * i * 0.016;
      for (let j = 0; j < branches; j++) {
        const az0 = (j / branches) * TAU + phase + (rng() - 0.5) * 0.22;
        const len = tierR * (0.76 + rng() * 0.24);
        const startR = 0.012 + rng() * 0.022;
        const drop = (0.065 + 0.078 * (1 - f)) * (0.82 + rng() * 0.38);
        const spineN = Math.max(7, Math.round(8 + 9 * tierR));
        const spine = [];

        for (let k = 0; k < spineN; k++) {
          let s = 0.08 + 0.92 * (k / (spineN - 1)) + (rng() - 0.5) * 0.025;
          s = clamp(s, 0.03, 1);
          const r = startR + (len - startR) * s;
          const y = tierY - drop * Math.pow(s, 1.68) + 0.024 * Math.pow(s, 4);
          const az = az0 + Math.sin(s * Math.PI) * (rng() - 0.5) * 0.075;
          const x = Math.cos(az) * r;
          const z = Math.sin(az) * r;
          spine.push({ x, y, z, r, az, s });
          needles.push(makeNeedle(rng, x, y + (rng() - 0.5) * 0.018, z, 5));
          if (rng() < 0.62) {
            const rr = r + (rng() - 0.5) * 0.06;
            const aa = az + (rng() - 0.5) * 0.085;
            needles.push(
              makeNeedle(rng, Math.cos(aa) * rr, y + (rng() - 0.5) * 0.05, Math.sin(aa) * rr)
            );
          }
        }
        if (spine.length && rng() < 0.32) {
          const tip = spine[spine.length - 1];
          needles.push(makeNeedle(rng, tip.x, tip.y, tip.z, 2));
        }

        // Feathered side sprays fan out and down like real fir fronds.
        const sideCount = f < 0.78 ? 4 : 3;
        for (let q = 1; q <= sideCount; q++) {
          const t = (q / (sideCount + 1)) * 0.73 + 0.17 + (rng() - 0.5) * 0.06;
          const base = spine[clamp(Math.round(t * (spineN - 1)), 0, spineN - 1)];
          const sign = q % 2 === 0 ? 1 : -1;
          const az2 = az0 + sign * (0.3 + rng() * 0.28);
          const slen = len * (0.25 + rng() * 0.16) * (1.08 - base.s * 0.26);
          const sn = Math.max(4, Math.round(4 + 6 * (slen / Math.max(0.12, len))));
          const sdrop = drop * (0.3 + rng() * 0.22);
          for (let m = 0; m < sn; m++) {
            const u = 0.12 + (0.88 * m) / (sn - 1) + (rng() - 0.5) * 0.035;
            const rr = base.r * 0.93 + slen * u;
            const y = base.y - sdrop * Math.pow(u, 1.5) + 0.018 * u;
            const aa = az2 + (rng() - 0.5) * 0.055;
            const x = Math.cos(aa) * rr;
            const z = Math.sin(aa) * rr;
            needles.push(makeNeedle(rng, x, y + (rng() - 0.5) * 0.022, z));
            if (rng() < 0.5) {
              const rr2 = rr + (rng() - 0.5) * 0.05;
              needles.push(
                makeNeedle(rng, Math.cos(aa + 0.05 * sign) * rr2, y + (rng() - 0.5) * 0.04, Math.sin(aa + 0.05 * sign) * rr2)
              );
            }
          }
        }

        // Glowing bulbs: tips, shoulders and a few larger out-of-focus bokeh orbs.
        if (j % 3 === 0) {
          const lr = len * (0.955 + rng() * 0.065);
          lights.push({
            x: Math.cos(az0) * lr,
            y: tierY - drop * 0.95 + 0.024 + (rng() - 0.5) * 0.028,
            z: Math.sin(az0) * lr,
            c: pickLightColor(rng),
            a: 0.66 + rng() * 0.27,
            s: 7.4 + rng() * 7.8,
            tw: rng() * TAU,
            ts: 1.0 + rng() * 1.8,
            kind: 1,
            fold: false,
            order: 0,
          });
        }
        if (j % 4 === 2) {
          const mid = spine[Math.round((spineN - 1) * 0.55)];
          lights.push({
            x: mid.x * 1.04,
            y: mid.y + 0.012,
            z: mid.z * 1.04,
            c: pickLightColor(rng),
            a: 0.58 + rng() * 0.25,
            s: 6.0 + rng() * 5.2,
            tw: rng() * TAU,
            ts: 1.1 + rng() * 1.9,
            kind: 1,
            fold: false,
            order: 0,
          });
        }
        if (j % 7 === 3 && i > 1 && i < WHORLS - 2) {
          const outer = len * (0.66 + rng() * 0.15);
          lights.push({
            x: Math.cos(az0 + 0.08) * outer,
            y: tierY - drop * 0.43 + (rng() - 0.5) * 0.05,
            z: Math.sin(az0 + 0.08) * outer,
            c: pickLightColor(rng),
            a: 0.16 + rng() * 0.17,
            s: 21 + rng() * 15,
            tw: rng() * TAU,
            ts: 0.45 + rng() * 0.7,
            kind: 3,
            fold: false,
            order: 0,
          });
        }
      }
    }

    // A denser heart gives the tree body when it turns.
    for (let i = 0; i < 1500; i++) {
      const f = Math.pow(rng(), 0.87);
      const y = -0.935 + f * 1.82;
      const rr = (0.88 * Math.pow(Math.max(0.03, 1 - f), 0.88) + 0.012) * 0.57 * Math.sqrt(rng());
      const az = rng() * TAU;
      const p = makeNeedle(rng, Math.cos(az) * rr, y, Math.sin(az) * rr);
      p.a *= 0.72;
      p.s *= 0.88;
      needles.push(p);
    }

    // A fine garland of gold winds loosely around the tree.
    const turns = 4.4;
    const gCount = 210;
    for (let i = 0; i < gCount; i++) {
      const u = i / (gCount - 1);
      const y = -0.845 + u * 1.69;
      const f = clamp((y + 0.93) / 1.86, 0, 1);
      const rf = 0.88 * Math.pow(1 - f, 0.88) + 0.022;
      const az = u * turns * TAU + 0.45 + Math.sin(u * 19) * 0.07;
      const r = rf * (0.93 + rng() * 0.07);
      garland.push({
        x: Math.cos(az) * r,
        y: y + (rng() - 0.5) * 0.014,
        z: Math.sin(az) * r,
        c: rng() < 0.82 ? 3 : 1,
        a: 0.28 + rng() * 0.42,
        s: 2.3 + rng() * 2.6,
        tw: rng() * TAU,
        ts: 0.8 + rng() * 1.8,
        kind: 4,
        fold: false,
        order: 0,
      });
      if (i % 15 === 4 && garland.length) {
        const p = garland[garland.length - 1];
        lights.push({
          x: p.x,
          y: p.y,
          z: p.z,
          c: pickLightColor(rng),
          a: 0.64 + rng() * 0.24,
          s: 7 + rng() * 5.8,
          tw: rng() * TAU,
          ts: 1.0 + rng() * 1.6,
          kind: 1,
          fold: false,
          order: 0,
        });
      }
    }

    const scatter = (arr, reach) => {
      for (const p of arr) {
        const ang = rng() * TAU;
        const rad = 0.62 + Math.pow(rng(), 0.72) * reach;
        p.dx = Math.cos(ang) * rad;
        p.dz = Math.sin(ang) * rad;
        p.dy = -0.06 + Math.pow(rng(), 1.28) * 2.65;
      }
    };
    scatter(needles, 3.1);
    scatter(lights, 1.5);
    scatter(garland, 3.25);

    return { needles, lights, garland };
  }

  let treeCache = null;

  function pointsForBudget(budget) {
    if (!treeCache) {
      treeCache = generateTreeCache();
      treeCache.needles.sort((a, b) => a.y - b.y);
    }
    const raw = treeCache.needles;
    const rng = WS.util.mulberry32(6102026);
    const needles = [];
    if (raw.length <= budget) {
      for (let i = 0; i < raw.length; i++) needles.push(raw[i]);
    } else {
      const step = raw.length / budget;
      for (let i = 0; i < budget; i++) {
        const idx = clamp(Math.floor(i * step + rng() * step * 0.76), 0, raw.length - 1);
        needles.push(raw[idx]);
      }
    }
    const points = needles.concat(treeCache.lights, treeCache.garland);
    for (const p of points) p.order = clamp((p.y + 0.94) / 1.88, 0, 1);
    return points;
  }

  /* ---------------------------------------------------------------------- */
  /*  Scene state                                                            */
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
    layoutMode: "",
    options: {},
    points: [],
    backdrop: null,
    reflectionGradient: null,
    twinkle: [],
    ripples: [],
    snow: [],
    bursts: [],
    motes: [],
    rotation: 0.28,
    rotationVel: 0,
    dragging: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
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
    nextShoot: 4.5,
    shoot: null,
  };

  function layout() {
    const W = S.W;
    const H = S.H;
    const isMobile = W < 760;
    const isLandscapePhone = W > H && H < 620 && W < 1080;
    S.isMobile = isMobile;
    S.isLandscapePhone = isLandscapePhone;
    S.layoutMode = isLandscapePhone ? "landscape" : isMobile ? "portrait" : "desktop";

    if (isLandscapePhone) {
      S.cx = W * 0.7;
      S.treeH = clamp(Math.min(H * 0.65, W * 0.32), 210, 330);
      S.baseY = H * 0.885;
      S.horizon = H * 0.752;
    } else if (isMobile) {
      S.cx = W * 0.5;
      const short = H < 720;
      S.treeH = clamp(Math.min(W * 0.98, H * (short ? 0.41 : 0.45)), 225, 430);
      S.baseY = H * (short ? 0.735 : 0.765);
      S.horizon = S.baseY - H * 0.008;
    } else {
      S.cx = W * 0.59;
      S.treeH = clamp(Math.min(W * 0.36, H * 0.58), 300, 570);
      S.baseY = H * 0.79;
      S.horizon = H * 0.752;
    }
    S.unit = S.treeH / 1.9;
    S.cy = S.baseY - 0.95 * S.unit;
    S.starX = S.cx;
    S.starY = S.cy - 1.108 * S.unit;
  }

  function getDpr() {
    const W = Math.max(280, window.innerWidth || 390);
    const H = Math.max(420, window.innerHeight || 844);
    let dpr = Math.min(window.devicePixelRatio || 1, W < 760 ? 2 : 1.5);
    const maxPixels = W < 760 ? 3600000 : 4600000;
    dpr = Math.min(dpr, Math.sqrt(maxPixels / (W * H)));
    return Math.max(1, dpr);
  }

  /* ---------------------------------------------------------------------- */
  /*  Midnight backdrop                                                      */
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

  function makeCrescent(size, radius) {
    const c = makeCanvas(size, size);
    const x = c.getContext("2d");
    const ctr = size / 2;
    const g = x.createRadialGradient(ctr - radius * 0.28, ctr - radius * 0.25, 0, ctr, ctr, radius);
    g.addColorStop(0, "rgba(255,252,235,1)");
    g.addColorStop(0.64, "rgba(255,236,211,.96)");
    g.addColorStop(1, "rgba(246,204,206,.7)");
    x.fillStyle = g;
    x.beginPath();
    x.arc(ctr, ctr, radius, 0, TAU);
    x.fill();
    x.globalCompositeOperation = "destination-out";
    x.beginPath();
    x.arc(ctr - radius * 0.43, ctr - radius * 0.17, radius * 0.94, 0, TAU);
    x.fill();
    return c;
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

    let g = b.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#030510");
    g.addColorStop(0.27, "#060b22");
    g.addColorStop(0.5, "#0d1233");
    g.addColorStop(0.68, "#1a163d");
    g.addColorStop(0.79, "#11132e");
    g.addColorStop(1, "#050713");
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);

    const glow = (x, y, r, stops) => {
      const gr = b.createRadialGradient(x, y, 0, x, y, r);
      for (const s of stops) gr.addColorStop(s[0], s[1]);
      b.fillStyle = gr;
      b.fillRect(x - r, y - r, r * 2, r * 2);
    };
    glow(W * 0.52, horizon - H * 0.04, W * 0.82, [
      [0, "rgba(105,72,172,.28)"],
      [0.42, "rgba(69,53,143,.12)"],
      [1, "rgba(37,40,100,0)"],
    ]);
    glow(W * 0.84, H * 0.25, W * 0.5, [
      [0, "rgba(101,87,214,.22)"],
      [0.54, "rgba(71,57,160,.08)"],
      [1, "rgba(55,55,120,0)"],
    ]);
    glow(W * 0.12, H * 0.31, W * 0.42, [
      [0, "rgba(39,112,166,.17)"],
      [0.55, "rgba(35,76,137,.06)"],
      [1, "rgba(20,25,80,0)"],
    ]);
    glow(W * 0.46, H * 0.63, W * 0.36, [
      [0, "rgba(215,105,168,.11)"],
      [1, "rgba(100,43,111,0)"],
    ]);

    // Milky way dusting along a diagonal
    b.save();
    b.globalCompositeOperation = "lighter";
    for (let i = 0; i < 320; i++) {
      const t = rng();
      const bx = W * (-0.12 + t * 1.28);
      const by = H * (0.485 - 0.33 * t);
      const spread = H * (0.034 + 0.048 * rng());
      const x = bx + (rng() - 0.5) * spread * 2.9;
      const y = by + (rng() + rng() - 1) * spread / 2;
      if (y > horizon - 20) continue;
      const rad = 0.3 + Math.pow(rng(), 2.4) * 0.85;
      const a = 0.12 + rng() * 0.33;
      const col = rng() < 0.38 ? "183,188,255" : rng() < 0.64 ? "255,222,235" : "209,220,255";
      b.fillStyle = "rgba(" + col + "," + a.toFixed(3) + ")";
      b.beginPath();
      b.arc(x, y, rad, 0, TAU);
      b.fill();
    }
    b.restore();

    // Static pinprick stars
    for (let i = 0; i < 170; i++) {
      const x = rng() * W;
      const y = rng() * horizon * 0.94;
      const r = 0.3 + Math.pow(rng(), 2.2) * 1.2;
      const a = 0.2 + rng() * 0.56;
      const warm = rng() < 0.27;
      b.fillStyle = warm ? "rgba(255,229,194," + a + ")" : "rgba(223,231,255," + a + ")";
      b.beginPath();
      b.arc(x, y, r, 0, TAU);
      b.fill();
      if (i < 8 && r > 0.95) {
        b.save();
        b.globalCompositeOperation = "lighter";
        b.globalAlpha = 0.55;
        const sz = 8 + r * 7;
        b.drawImage(spr.sparkle, x - sz / 2, y - sz / 2, sz, sz);
        b.restore();
      }
    }

    // Crescent moon — a thin lamp rather than a flat white disc
    const moonX = S.isLandscapePhone ? W * 0.905 : W * (S.isMobile ? 0.84 : 0.825);
    const moonY = S.isLandscapePhone ? H * 0.25 : S.isMobile ? H * 0.17 : H * 0.22;
    const moonR = S.isLandscapePhone ? 12 : S.isMobile ? Math.max(12, Math.min(17, W * 0.036)) : Math.min(30, W * 0.024);
    b.save();
    b.globalCompositeOperation = "lighter";
    let mg = b.createRadialGradient(moonX, moonY, 0, moonX, moonY, moonR * 6.2);
    mg.addColorStop(0, "rgba(255,240,211,.26)");
    mg.addColorStop(0.22, "rgba(255,223,206,.11)");
    mg.addColorStop(0.58, "rgba(198,161,255,.04)");
    mg.addColorStop(1, "rgba(160,130,255,0)");
    b.fillStyle = mg;
    b.beginPath();
    b.arc(moonX, moonY, moonR * 6.2, 0, TAU);
    b.fill();
    b.restore();
    const mc = makeCrescent(256, 83);
    const mSize = (moonR / 83) * 256;
    b.save();
    b.translate(moonX, moonY);
    b.rotate(-0.16);
    b.globalCompositeOperation = "lighter";
    b.drawImage(mc, -mSize / 2, -mSize / 2, mSize, mSize);
    b.restore();

    // Layered mountain ridges
    const ridges = [
      {
        peaks: [
          { x: -0.02, h: 0.062, w: 0.26 },
          { x: 0.21, h: 0.08, w: 0.25 },
          { x: 0.47, h: 0.036, w: 0.22 },
          { x: 0.76, h: 0.082, w: 0.25 },
          { x: 1.03, h: 0.058, w: 0.27 },
        ],
        top: "rgba(29,28,69,.8)",
        bottom: "rgba(11,12,35,.96)",
        line: "rgba(219,178,233,.16)",
        lift: 0,
      },
      {
        peaks: [
          { x: 0.015, h: 0.039, w: 0.1 },
          { x: 0.105, h: 0.062, w: 0.085 },
          { x: 0.27, h: 0.034, w: 0.11 },
          { x: 0.42, h: 0.021, w: 0.16 },
          { x: 0.65, h: 0.029, w: 0.14 },
          { x: 0.835, h: 0.056, w: 0.1 },
          { x: 0.95, h: 0.068, w: 0.105 },
        ],
        top: "rgba(15,17,45,.985)",
        bottom: "rgba(7,9,27,1)",
        line: "rgba(255,192,221,.18)",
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

    // Soft mist at the waterline
    let hg = b.createLinearGradient(0, horizon - 44, 0, horizon + 24);
    hg.addColorStop(0, "rgba(255,197,222,0)");
    hg.addColorStop(0.64, "rgba(255,194,218,.065)");
    hg.addColorStop(1, "rgba(255,196,224,0)");
    b.fillStyle = hg;
    b.fillRect(0, horizon - 44, W, 68);

    let lg = b.createLinearGradient(0, horizon, 0, H);
    lg.addColorStop(0, "#171433");
    lg.addColorStop(0.28, "#0c0e27");
    lg.addColorStop(0.72, "#070a1c");
    lg.addColorStop(1, "#050713");
    b.fillStyle = lg;
    b.fillRect(0, horizon, W, H - horizon);

    const hl = b.createLinearGradient(0, 0, W, 0);
    hl.addColorStop(0, "rgba(255,221,211,0)");
    hl.addColorStop(0.24, "rgba(255,220,215,.2)");
    hl.addColorStop(0.55, "rgba(255,215,229,.42)");
    hl.addColorStop(0.85, "rgba(255,220,215,.2)");
    hl.addColorStop(1, "rgba(255,221,211,0)");
    b.fillStyle = hl;
    b.fillRect(0, horizon - 0.5, W, 1.1);

    b.save();
    b.globalCompositeOperation = "lighter";
    const lakeH = H - horizon;
    for (let i = 0; i < 34; i++) {
      const t = Math.pow(rng(), 1.35);
      const y = horizon + 7 + t * lakeH * 0.78;
      const center = i % 5 === 0 ? moonX : S.cx;
      const spread = W * (0.16 + t * 0.36);
      const x = center + (rng() - 0.5) * spread * 2;
      const w = W * (0.024 + rng() * 0.085) * (0.5 + t);
      const h = 0.6 + rng() * 1.05;
      const warm = i % 3 === 0;
      b.fillStyle = warm
        ? "rgba(255,216,180," + (0.055 + (1 - t) * 0.11).toFixed(3) + ")"
        : "rgba(255,164,207," + (0.045 + (1 - t) * 0.1).toFixed(3) + ")";
      b.beginPath();
      b.ellipse(x, y, w, h, 0, 0, TAU);
      b.fill();
    }
    b.restore();

    // Shoreline pines
    const pineData = S.isLandscapePhone
      ? [[0.035, 0.13], [0.085, 0.18], [0.95, 0.17], [0.985, 0.11]]
      : S.isMobile
        ? [[0.034, 0.076], [0.085, 0.112], [0.137, 0.07], [0.875, 0.074], [0.925, 0.118], [0.971, 0.075]]
        : [[0.035, 0.085], [0.074, 0.12], [0.115, 0.078], [0.87, 0.088], [0.92, 0.13], [0.97, 0.085]];
    for (const p of pineData) drawPineInto(b, W * p[0], horizon + H * 0.011, H * p[1], "rgba(5,8,24,.975)");

    // Shoreline lanterns, tiny and warm
    b.save();
    b.globalCompositeOperation = "lighter";
    for (let i = 0; i < 34; i++) {
      const left = i < 17;
      const x = left ? W * (0.015 + rng() * 0.13) : W * (0.855 + rng() * 0.13);
      const y = horizon + (rng() - 0.5) * 5;
      const a = 0.32 + rng() * 0.46;
      b.fillStyle = "rgba(255,213,164," + a.toFixed(3) + ")";
      b.beginPath();
      b.arc(x, y, 0.6 + rng() * 0.85, 0, TAU);
      b.fill();
      b.fillStyle = "rgba(255,207,170," + (a * 0.24).toFixed(3) + ")";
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
    for (let i = 0; i < 30; i++) {
      S.twinkle.push({
        x: rng() * W,
        y: rng() * horizon * 0.82,
        size: 6 + Math.pow(rng(), 2) * 11,
        ph: rng() * TAU,
        sp: 0.45 + rng() * 1.35,
        warm: rng() < 0.3,
      });
    }

    S.ripples = [];
    const lakeH = H - horizon;
    for (let i = 0; i < 26; i++) {
      const t = Math.pow(rng(), 1.25);
      S.ripples.push({
        x: rng() * W,
        y: horizon + 6 + t * lakeH * 0.86,
        w: 18 + rng() * 100 * (0.65 + t),
        h: 0.65 + rng() * 1.08,
        ph: rng() * TAU,
        sp: 0.3 + rng() * 0.62,
        amp: 4 + rng() * 11,
        col: rng() < 0.36 ? "255,211,178" : rng() < 0.66 ? "255,160,207" : rng() < 0.86 ? "177,194,255" : "214,191,255",
        a: 0.035 + rng() * 0.095,
      });
    }

    if (!S.snow.length) {
      for (let i = 0; i < 125; i++) {
        S.snow.push({
          x: rng(),
          y: rng(),
          size: 1.15 + Math.pow(rng(), 2.1) * 4.6,
          speed: 0.011 + rng() * 0.028,
          drift: 0.005 + rng() * 0.013,
          ph: rng() * TAU,
          sp: 0.3 + rng() * 0.75,
          a: 0.24 + rng() * 0.56,
          star: rng() < 0.085,
        });
      }
    }

    S.motes = [];
    for (let i = 0; i < 26; i++) {
      S.motes.push({
        x: (rng() - 0.5) * 2.3,
        y: -0.6 + rng() * 2.25,
        ph: rng() * TAU,
        sp: 0.2 + rng() * 0.45,
        size: 2.8 + rng() * 4.2,
        c: rng() < 0.55 ? 3 : rng() < 0.8 ? 1 : 4,
        ry: 0.2 + rng() * 0.26,
      });
    }

    const ctx = S.ctx;
    S.reflectionGradient = ctx.createLinearGradient(0, horizon, 0, Math.min(H, horizon + lakeH * 0.95));
    S.reflectionGradient.addColorStop(0, "rgba(255,207,224,.125)");
    S.reflectionGradient.addColorStop(0.32, "rgba(255,169,206,.068)");
    S.reflectionGradient.addColorStop(0.72, "rgba(182,153,255,.03)");
    S.reflectionGradient.addColorStop(1, "rgba(160,142,255,0)");
  }

  function rebuild() {
    S.W = window.innerWidth || document.documentElement.clientWidth || 390;
    S.H = window.innerHeight || document.documentElement.clientHeight || 844;
    if (S.H < 300) S.H = 844;
    S.dpr = getDpr();
    S.canvas.width = Math.round(S.W * S.dpr);
    S.canvas.height = Math.round(S.H * S.dpr);
    S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    S.ctx.imageSmoothingEnabled = true;
    layout();
    buildBackdrop();
    rebuildData();
    const budget = S.isMobile ? 7000 : S.isLandscapePhone ? 4800 : 6200;
    const mode = S.layoutMode;
    if (!S.points.length || S._pointsMode !== mode) {
      S.points = pointsForBudget(budget);
      S._pointsMode = mode;
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Stardust bursts (tap / star celebrate)                                 */
  /* ---------------------------------------------------------------------- */

  function burstAt(x, y, count, power) {
    count = count || 18;
    power = power || 1;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = (16 + Math.random() * 68) * power;
      S.bursts.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12,
        age: 0,
        life: 0.65 + Math.random() * 0.85,
        size: 2.4 + Math.random() * 4.4,
        c: Math.floor(Math.random() * 6),
        spark: Math.random() < 0.26,
        drag: 2.1 + Math.random() * 1.2,
        grav: 14 + Math.random() * 18,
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
      ctx.strokeStyle = "rgb(" + PALETTE[p.c].join(",") + ")";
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
  /*  Update & draw                                                          */
  /* ---------------------------------------------------------------------- */

  function update(dt, t) {
    S.time = t;
    if (S.started) S.introAge += dt;
    if (S.started && !S.introDone && S.introAge >= 2.3) {
      S.introDone = true;
      burstAt(S.starX, S.starY, 30, 1.48);
      if (S.options.onIntroComplete) S.options.onIntroComplete();
    }

    if (!S.dragging) {
      const auto = S.started ? (S.lowPower ? 0.024 : 0.036) : 0.016;
      S.rotation += (auto + S.rotationVel) * dt;
      S.rotationVel *= Math.exp(-2.05 * dt);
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
      f.x += (f.drift + Math.sin(t * f.sp + f.ph) * 0.0055) * dt;
      if (f.y > 1.05) {
        f.y = -0.05;
        f.x = Math.random();
      }
      if (f.x > 1.05) f.x -= 1.1;
      if (f.x < -0.05) f.x += 1.1;
    }

    // A rare, slow shooting star
    if (!S.shoot && S.started && t > S.nextShoot) {
      S.shoot = {
        x: S.W * (0.1 + Math.random() * 0.25),
        y: S.H * (0.08 + Math.random() * 0.18),
        vx: S.W * (0.3 + Math.random() * 0.08),
        vy: S.H * (0.1 + Math.random() * 0.05),
        age: 0,
        life: 0.95,
      };
      S.nextShoot = t + 7 + Math.random() * 7;
    }
    if (S.shoot) {
      S.shoot.age += dt;
      if (S.shoot.age >= S.shoot.life) S.shoot = null;
    }
  }

  function drawTwinkles(t) {
    const ctx = S.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const st of S.twinkle) {
      const a = 0.16 + 0.46 * Math.pow(0.5 + 0.5 * Math.sin(t * st.sp + st.ph), 2.1);
      const sz = st.size * (0.85 + 0.15 * Math.sin(t * st.sp * 0.7 + st.ph));
      ctx.globalAlpha = a;
      if (st.warm) ctx.drawImage(spr.dots[3], st.x - sz / 2, st.y - sz / 2, sz, sz);
      else ctx.drawImage(spr.sparkle, st.x - sz * 0.8, st.y - sz * 0.8, sz * 1.6, sz * 1.6);
    }
    ctx.restore();
  }

  function drawShootingStar(t) {
    if (!S.shoot) return;
    const sh = S.shoot;
    const k = sh.age / sh.life;
    const x = sh.x + sh.vx * k;
    const y = sh.y + sh.vy * k;
    const len = 0.2;
    const tx = x - sh.vx * len;
    const ty = y - sh.vy * len;
    const a = Math.sin(Math.PI * clamp(k, 0, 1));
    const ctx = S.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(x, y, tx, ty);
    g.addColorStop(0, "rgba(255,248,232," + (0.86 * a).toFixed(3) + ")");
    g.addColorStop(0.3, "rgba(255,222,227," + (0.36 * a).toFixed(3) + ")");
    g.addColorStop(1, "rgba(255,206,235,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.drawImage(spr.sparkle, x - 8, y - 8, 16, 16);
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
    if (S.reflectionGradient && intro > 0.01) {
      ctx.globalAlpha = (0.42 + S.energy * 0.42) * (1 - e * 0.68) * (0.42 + 0.58 * intro);
      ctx.fillStyle = S.reflectionGradient;
      ctx.beginPath();
      ctx.moveTo(S.cx - S.unit * 0.5, horizon + 1);
      ctx.lineTo(S.cx + S.unit * 0.5, horizon + 1);
      ctx.lineTo(S.cx + S.unit * 1.28, H);
      ctx.lineTo(S.cx - S.unit * 1.28, H);
      ctx.closePath();
      ctx.fill();
    }
    for (const r of S.ripples) {
      const wave = Math.sin(t * r.sp + r.ph);
      const x = r.x + wave * r.amp;
      const a = r.a * (0.55 + 0.45 * Math.sin(t * r.sp * 0.82 + r.ph + 1.3));
      if (a <= 0.006) continue;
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
    const alpha = (1 - e) * (0.24 + 0.76 * intro);
    if (alpha <= 0.01) return;
    const ringY = S.cy + 0.962 * unit;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Pool of warm light on packed snow
    ctx.save();
    ctx.translate(S.cx, ringY + unit * 0.035);
    ctx.scale(1, 0.25);
    let rg = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 1.45);
    rg.addColorStop(0, "rgba(255,228,222," + (0.27 * alpha).toFixed(3) + ")");
    rg.addColorStop(0.24, "rgba(255,193,213," + (0.165 * alpha).toFixed(3) + ")");
    rg.addColorStop(0.58, "rgba(167,137,255," + (0.06 * alpha).toFixed(3) + ")");
    rg.addColorStop(1, "rgba(111,87,207,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 1.45, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Snowbank
    ctx.save();
    ctx.translate(S.cx, ringY);
    ctx.scale(1, 0.185);
    let sg = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 0.84);
    sg.addColorStop(0, "rgba(255,242,234," + (0.29 * alpha).toFixed(3) + ")");
    sg.addColorStop(0.52, "rgba(255,214,229," + (0.105 * alpha).toFixed(3) + ")");
    sg.addColorStop(1, "rgba(255,190,217,0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 0.84, 0, TAU);
    ctx.fill();
    ctx.restore();

    // One delicate fairy ring — tiny gold and rose lamps circling the snow
    const rx = unit * 1.03;
    ctx.save();
    ctx.translate(S.cx, ringY);
    ctx.scale(1, 0.185);
    ctx.globalAlpha = alpha * 0.46;
    ctx.strokeStyle = "rgba(255,224,205,.5)";
    ctx.lineWidth = 0.7;
    ctx.setLineDash([0.55, unit * 0.082]);
    ctx.lineDashOffset = -t * unit * 0.032;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + t * 0.085;
      const tw = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.9 + i * 2.37), 1.6);
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * rx;
      const ds = unit * (0.025 + 0.024 * tw);
      ctx.globalAlpha = alpha * (0.36 + 0.54 * tw);
      ctx.drawImage(spr.dots[i % 4 === 0 ? 1 : 3], x - ds / 2, y - ds / 2, ds, ds);
      if (i % 7 === 0) {
        ctx.globalAlpha = alpha * 0.22 * tw;
        const hs = ds * 3.4;
        ctx.drawImage(spr.dots[i % 2 ? 1 : 3], x - hs / 2, y - hs / 2, hs, hs);
      }
    }
    ctx.restore();

    // Slow beads of light travelling around the ring
    const ca = t * 0.17 + 0.7;
    const cx = S.cx + Math.cos(ca) * unit * 1.03;
    const cy = ringY + Math.sin(ca) * unit * 0.19;
    ctx.globalAlpha = alpha * 0.75;
    ctx.drawImage(spr.sparkle, cx - unit * 0.065, cy - unit * 0.065, unit * 0.13, unit * 0.13);
    ctx.restore();
  }

  function drawTree(t) {
    const ctx = S.ctx;
    const W = S.W;
    const H = S.H;
    const unit = S.unit;
    const c = Math.cos(S.rotation);
    const s = Math.sin(S.rotation);
    const e = smooth(clamp(S.dissolve, 0, 1));
    const scatter = Math.pow(e, 1.16);
    const intro = S.started ? clamp(S.introAge / 2.08, 0, 1) : 0;
    const bright = 1 + S.energy * 0.2;
    const unitScale = unit / 200;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // A soft, tall aura behind the fir
    if (e < 0.9) {
      ctx.save();
      ctx.globalAlpha = (S.started ? 0.75 : 0.14) * (1 - e) * (0.45 + 0.55 * intro);
      const ag = ctx.createRadialGradient(S.cx, S.cy + unit * 0.08, 0, S.cx, S.cy + unit * 0.08, unit * 1.5);
      ag.addColorStop(0, "rgba(255,201,224,.16)");
      ag.addColorStop(0.35, "rgba(188,155,255,.09)");
      ag.addColorStop(0.72, "rgba(106,108,231,.025)");
      ag.addColorStop(1, "rgba(87,96,200,0)");
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(S.cx, S.cy + unit * 0.08, unit * 1.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0, len = S.points.length; i < len; i++) {
      const p = S.points[i];
      const x0 = p.x * c + p.z * s;
      const z0 = -p.x * s + p.z * c;
      let wx;
      let wy;
      let wz;
      if (scatter > 0) {
        wx = x0 + p.dx * scatter + Math.sin(t * 0.82 + p.tw) * 0.045 * scatter;
        wy = p.y + p.dy * scatter + Math.cos(t * 0.58 + p.tw) * 0.04 * scatter;
        wz = z0 + p.dz * scatter;
      } else {
        wx = x0;
        wy = p.y;
        wz = z0;
      }
      const persp = CAM / (CAM - wz);
      if (persp <= 0.12) continue;
      const sx = S.cx + wx * unit * persp;
      const sy = S.cy - wy * unit * persp - wz * 0.022 * unit;
      if (sx < -38 || sx > W + 38 || sy < -38 || sy > H + 38) continue;

      let a;
      if (S.started) {
        const wave = intro * 1.22 - p.order * 1.055;
        a = clamp(wave * 7.3, 0, 1);
        if (a <= 0.003) continue;
      } else {
        a = 0.16;
      }

      a *= p.a * bright;
      a *= 0.48 + 0.52 * clamp((z0 + 0.98) / 1.96, 0, 1);
      if (p.ts > 0) a *= 0.56 + 0.44 * Math.sin(t * p.ts + p.tw);

      if (scatter > 0) {
        a *= 1 - 0.56 * scatter;
        if (p.fold) {
          const k = clamp((scatter - 0.31) / 0.3, 0, 1);
          a *= 1 - k * k * (3 - 2 * k);
        }
        if (p.kind === 3) a *= 0.8;
      }
      if (a <= 0.008) continue;

      const size = p.s * unitScale * persp * (1 + S.energy * 0.09) * (1 + scatter * 0.08);
      ctx.globalAlpha = clamp(a, 0, 0.96);

      if (p.kind === 2) {
        const ss = size * (2.15 + (scatter > 0.4 ? scatter * 1.5 : 0));
        ctx.drawImage(spr.sparkle, sx - ss * 0.5, sy - ss * 0.5, ss, ss);
      } else if (p.kind === 3) {
        // soft, blurred bokeh orb + a tiny core
        ctx.drawImage(spr.dots[p.c], sx - size * 0.7, sy - size * 0.7, size * 1.4, size * 1.4);
        ctx.globalAlpha = clamp(a * 1.1, 0, 0.96);
        ctx.drawImage(spr.dots[p.c], sx - size * 0.21, sy - size * 0.21, size * 0.42, size * 0.42);
      } else if (p.kind === 1) {
        ctx.drawImage(spr.dots[p.c], sx - size * 0.5, sy - size * 0.5, size, size);
        // gentle halo around larger lamps
        if (p.s > 10.5) {
          ctx.globalAlpha = clamp(a * 0.26, 0, 0.3);
          ctx.drawImage(spr.dots[p.c], sx - size * 1.15, sy - size * 1.15, size * 2.3, size * 2.3);
        }
      } else if (scatter > 0.4 && i % 11 === 0) {
        const ss = size * 1.7;
        ctx.drawImage(spr.sparkle, sx - ss * 0.5, sy - ss * 0.5, ss, ss);
      } else {
        ctx.drawImage(spr.dots[p.c], sx - size * 0.5, sy - size * 0.5, size, size);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawStar(t) {
    const introK = S.started ? clamp((S.introAge - 1.7) / 0.65, 0, 1) : 0;
    if (S.started && introK <= 0) return;
    let alpha = S.started ? smooth(introK) : 0.16;
    alpha *= 1 - clamp(S.dissolve * 7, 0, 1);
    if (alpha <= 0.004) return;
    const ctx = S.ctx;
    const scale = 0.42 + 0.58 * easeOut(introK);
    const pulse = 1 + Math.sin(t * 1.9) * 0.026 + S.energy * 0.12;
    const size = clamp(S.unit * 1.27 * scale * pulse, 120, 380);
    ctx.save();
    ctx.translate(S.starX, S.starY);
    ctx.rotate(Math.sin(t * 0.24) * 0.012);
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
      ctx.globalAlpha = clamp(f.a * tw * (S.lowPower ? 0.74 : 1), 0, 1);
      if (f.star) ctx.drawImage(spr.sparkle, x - size * 2.4, y - size * 2.4, size * 4.8, size * 4.8);
      else ctx.drawImage(spr.snow, x - size, y - size, size * 2, size * 2);
    }
    // Warm motes drifting up around the lower branches
    const unit = S.unit;
    const e = smooth(clamp(S.dissolve, 0, 1));
    for (const m of S.motes) {
      const yy = ((m.y + t * 0.026 * (0.5 + m.sp)) % 2.3);
      const wx = m.x + Math.sin(t * (0.22 + m.sp * 0.2) + m.ph) * 0.12;
      const p = CAM / (CAM - Math.sin(t * 0.3 + m.ph) * m.ry);
      const sx = S.cx + wx * unit * p;
      const sy = S.cy - (yy - 0.72) * unit * p;
      const a = (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(t * (0.9 + m.sp) + m.ph))) * (1 - e * 0.7);
      ctx.globalAlpha = a;
      ctx.drawImage(spr.dots[m.c], sx - m.size, sy - m.size, m.size * 2, m.size * 2);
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
    drawShootingStar(t);
    drawLake(t);
    drawGround(t);
    drawTree(t);
    drawStar(t);
    drawSnow(t);
    drawBursts();
  }

  function frame(now) {
    if (!S.running) return;
    if (!S.lastFrame) S.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0, (now - S.lastFrame) / 1000));
    S.lastFrame = now;
    const tv = now / 1000;
    update(dt, tv);
    const startDraw = performance.now();
    draw(tv);
    const cost = performance.now() - startDraw;
    S.drawCostAvg = S.drawCostAvg * 0.96 + cost * 0.04;
    S.drawSamples++;

    if (S.drawSamples === 170 && S.drawCostAvg > 14) {
      S.lowPower = true;
      S.dpr = Math.min(S.dpr, 1.5);
      S.canvas.width = Math.round(S.W * S.dpr);
      S.canvas.height = Math.round(S.H * S.dpr);
      S.ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      buildBackdrop();
      if (S.points.length > 5200) S.points = S.points.filter((_, i) => i % 5 !== 0);
      S.drawSamples = 171;
    }
    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------------------- */
  /*  Pointer interaction                                                    */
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
      if (!cancelled && total < 9 && duration < 430) {
        burstAt(ev.clientX, ev.clientY, S.lowPower ? 13 : 18, 1);
        if (S.options.onSparkle) S.options.onSparkle(ev.clientX, ev.clientY);
      }
      S.rotationVel = clamp(S.dragVel * 0.52, -3.5, 3.5);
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
      const dy = ev.clientY - S.lastY;
      const dt = Math.max(0.008, (now - S.lastT) / 1000);
      S.moved += Math.abs(dx) + Math.abs(dy) * 0.3;
      S.rotation += dx * 0.0065;
      S.dragVel = S.dragVel * 0.68 + ((dx * 0.0065) / dt) * 0.32;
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
      S.refreshTimer = setTimeout(rebuild, 100);
    });
    window.addEventListener("orientationchange", () => setTimeout(rebuild, 230));
  }

  /* ---------------------------------------------------------------------- */
  /*  Public lifecycle                                                       */
  /* ---------------------------------------------------------------------- */

  function init(canvas, options) {
    if (S.canvas) return;
    S.canvas = canvas;
    S.ctx = canvas.getContext("2d", { alpha: false });
    S.options = options || {};
    buildSprites();
    rebuild();
    bindEvents();
    S.running = true;
    S.lastFrame = 0;
    requestAnimationFrame(frame);
  }

  function startIntro() {
    S.started = true;
    S.introAge = 0;
    S.introDone = false;
    S.rotationVel = 0.55;
  }

  function setDissolve(target, speed) {
    S.dissolveTarget = clamp(target, 0, 1);
    S.dissolveSpeed = speed || 1;
  }

  function setEnergy(value) {
    S.energyTarget = clamp(value, 0, 1);
  }

  function celebrate() {
    burstAt(S.starX, S.starY + 5, S.lowPower ? 20 : 34, 1.55);
  }

  WS.scene = {
    init,
    startIntro,
    setDissolve,
    setEnergy,
    celebrate,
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
        mode: S.layoutMode,
      };
    },
  };
})();
