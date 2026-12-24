/*!
 * For Wenshu — fireworks.js
 * A small choreography engine: rockets, peonies, chrysanthemums, willows,
 * rings, hearts, crossettes and text written in embers. Canvas 2D, additive.
 */
(function () {
  "use strict";

  const WS = (window.WenShu = window.WenShu || {});
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeOutCubic = easeOut;
  const rand = Math.random;

  const HUES = {
    gold: [39, 43, 47, 36],
    rose: [332, 338, 344, 350],
    lav: [270, 277, 284, 291],
    ice: [190, 197, 203, 185],
    coral: [5, 11, 17, 22],
    blush: [344, 350, 4, 354],
  };

  const E = {
    canvas: null,
    ctx: null,
    W: 0,
    H: 0,
    dpr: 1,
    hooks: {},
    particles: [],
    flashes: [],
    events: [],
    active: null,
    showCounter: 0,
    running: false,
    raf: null,
    lastTs: 0,
    finishAt: 0,
    lowPower: false,
    time: 0,
    renderCostAvg: 0,
  };

  /* ---------------------------------------------------------------------- */
  /*  Helpers                                                                */
  /* ---------------------------------------------------------------------- */

  function pickHue(hues) {
    const arr = hues && hues.length ? hues : HUES.gold;
    return arr[Math.floor(rand() * arr.length)] + (rand() - 0.5) * 5;
  }

  function hsl(h, s, l, a) {
    return "hsla(" + h.toFixed(1) + "," + s + "%," + l + "%," + clamp(a, 0, 1).toFixed(3) + ")";
  }

  function mixHue(a, b, t) {
    const delta = ((b - a + 540) % 360) - 180;
    return a + delta * clamp(t, 0, 1);
  }

  function addFlash(x, y, r, hue, alpha, life) {
    E.flashes.push({
      x,
      y,
      r,
      hue,
      alpha: (alpha === undefined ? 0.66 : alpha) * 0.62,
      age: 0,
      life: life || 0.34,
    });
  }

  const GLOW_SPRITES = new Array(12).fill(null);

  function glowSprite(hue) {
    const bucket = ((Math.round((((hue % 360) + 360) % 360) / 30) % 12) + 12) % 12;
    if (GLOW_SPRITES[bucket]) return GLOW_SPRITES[bucket];
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    const h = bucket * 30;
    g.addColorStop(0, hsl(h, 98, 88, 0.9));
    g.addColorStop(0.16, hsl(h, 97, 74, 0.62));
    g.addColorStop(0.48, hsl(h, 95, 62, 0.17));
    g.addColorStop(1, hsl(h, 95, 55, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    GLOW_SPRITES[bucket] = c;
    return c;
  }

  function addSpark(o) {
    E.particles.push(
      Object.assign(
        {
          type: "spark",
          age: 0,
          px: o.x,
          py: o.y,
          drag: 1.35,
          grav: 30,
          size: 1.8,
          alpha: 0.95,
          tw: rand() * TAU,
          twS: 3 + rand() * 4,
          reflect: true,
          didSplit: false,
          split: null,
        },
        o
      )
    );
  }

  function addTrail(x, y, vx, vy, hue, life, size, alpha) {
    E.particles.push({
      type: "spark",
      kind: "trail",
      x,
      y,
      px: x,
      py: y,
      vx,
      vy,
      age: 0,
      life,
      drag: 1.25,
      grav: 22,
      hue,
      sat: 92,
      light: 76,
      size,
      alpha: alpha === undefined ? 0.72 : alpha,
      tw: rand() * TAU,
      twS: 6 + rand() * 4,
      reflect: false,
      didSplit: false,
    });
  }

  /* ---------------------------------------------------------------------- */
  /*  Text sampling: real glyphs rendered offscreen → ember coordinates      */
  /* ---------------------------------------------------------------------- */

  const textCache = new Map();

  function sampleText(text, wantCount) {
    const key = text + "|" + wantCount + "|" + E.W;
    if (textCache.has(key)) return textCache.get(key);
    const chars = Array.from(text);
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 440;
    const x = c.getContext("2d", { willReadFrequently: true });
    const fontSize = 220;
    const spacing = chars.length > 3 ? 30 : 40;
    x.font = '900 ' + fontSize + 'px "WenShu Serif", "Songti SC", "STSong", serif';
    x.textBaseline = "middle";
    x.textAlign = "left";
    const widths = chars.map((ch) => x.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
    let cur = (c.width - total) / 2;
    x.fillStyle = "#fff";
    for (let i = 0; i < chars.length; i++) {
      x.fillText(chars[i], cur, c.height / 2 + 10);
      cur += widths[i] + spacing;
    }
    const img = x.getImageData(0, 0, c.width, c.height).data;
    const pixels = [];
    let minX = c.width;
    let maxX = 0;
    let minY = c.height;
    let maxY = 0;
    const step = 3;
    for (let py = 0; py < c.height; py += step) {
      for (let px = 0; px < c.width; px += step) {
        const idx = (py * c.width + px) * 4 + 3;
        if (img[idx] > 110) {
          pixels.push(px, py);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
    const inkW = Math.max(1, maxX - minX);
    const inkH = Math.max(1, maxY - minY);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const n = pixels.length / 2;
    const count = Math.min(wantCount, n);

    // Shuffle a deterministic copy so every glyph gets even representation.
    const order = new Uint32Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    let seed = 0x9e3779b9;
    const rnd = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) / 4294967296;
    };
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    const pts = [];
    for (let i = 0; i < count; i++) {
      const k = order[i];
      pts.push({
        nx: (pixels[k * 2] - midX) / inkW,
        ny: (pixels[k * 2 + 1] - midY) / inkW,
        seed: rnd(),
        seed2: rnd(),
      });
    }
    const out = { points: pts, aspect: inkH / inkW, count: pts.length };
    textCache.set(key, out);
    return out;
  }

  function launchText(text, opts) {
    opts = opts || {};
    const isMobile = E.W < 760;
    const want = isMobile ? (E.lowPower ? 560 : 820) : 1040;
    const sample = sampleText(text, want);
    if (!sample.points.length) return;
    const width = Math.min(E.W * (isMobile ? 0.885 : 0.5), opts.maxWidth || 720);
    const cx = E.W * 0.5;
    const cy = E.H * (opts.y !== undefined ? opts.y : isMobile ? 0.325 : 0.33);
    const height = width * sample.aspect;
    const hues = opts.hues || HUES.gold;
    const travelBase = opts.travel || 0.72;
    const hold = opts.hold || 1.55;
    const fade = 0.78;
    for (let i = 0; i < sample.points.length; i++) {
      const p = sample.points[i];
      const nx = p.nx;
      const ny = p.ny;
      const tx = cx + nx * width;
      const ty = cy + ny * width;
      const fromX = cx + nx * width * 0.17 + (p.seed - 0.5) * width * 0.2;
      const fromY = cy + ny * width * 0.17 + (p.seed2 - 0.5) * height * 0.5;
      const hue = mixHue(hues[0], hues[hues.length - 1], clamp(nx + 0.5, 0, 1));
      const colorHue = hue + (p.seed2 - 0.5) * 9;
      const travel = travelBase * (0.82 + p.seed * 0.34);
      E.particles.push({
        type: "text",
        x: fromX,
        y: fromY,
        px: fromX,
        py: fromY,
        fromX,
        fromY,
        tx,
        ty,
        nx,
        ny,
        age: 0,
        travel,
        hold,
        fade,
        life: travel + hold + fade,
        phase: p.seed * TAU,
        ox: nx * 1.9 + (p.seed - 0.5) * 0.9,
        oy: ny * 1.9 + (p.seed2 - 0.5) * 0.9 - 0.12,
        jitter: 2.2 + p.seed * 3.4,
        hue: colorHue,
        sat: 88 + p.seed2 * 10,
        light: 68 + p.seed * 10,
        size: (isMobile ? 1.66 : 2.25) + p.seed2 * 0.86,
        alpha: 0.84 + p.seed * 0.14,
        tw: p.seed * TAU,
        twS: 2.6 + p.seed2 * 3.3,
        spark: p.seed2 > 0.978,
        reflect: p.seed < 0.36,
        kind: "text",
      });
    }
    addFlash(cx, cy, width * 0.24, hues[0], 0.24, 0.6);
    addFlash(cx, cy, width * 0.45, hues[hues.length - 1], 0.08, 0.9);
    if (WS.audio) {
      if (WS.audio.swoon) WS.audio.swoon();
      else if (WS.audio.sparkle) WS.audio.sparkle(1.1);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Shells                                                                 */
  /* ---------------------------------------------------------------------- */

  function launchShell(spec) {
    const W = E.W;
    const H = E.H;
    const view = WS.scene && WS.scene.getView ? WS.scene.getView() : { horizon: H * 0.75 };
    const tx = spec.x * W;
    const ty = spec.y * H;
    const sx = (spec.sx !== undefined ? spec.sx : 0.5 + (spec.x - 0.5) * 0.36) * W + (rand() - 0.5) * W * 0.045;
    const sy = (spec.sy !== undefined ? spec.sy : (view.horizon + 7) / H) * H;
    const T = spec.flight || 0.86;
    const g = 46;
    const vx = (tx - sx) / T;
    const vy = (ty - sy - 0.5 * g * T * T) / T;
    const hue = pickHue(spec.hues);
    E.particles.push({
      type: "rocket",
      x: sx,
      y: sy,
      px: sx,
      py: sy,
      vx,
      vy,
      g,
      age: 0,
      life: T,
      trailTimer: 0,
      spec,
      hue,
      sat: 88,
      light: 80,
      reflect: false,
    });
    if (WS.audio && WS.audio.launch) WS.audio.launch();
  }

  function explode(spec, x, y) {
    const W = E.W;
    const isMobile = W < 760;
    const scale = clamp(W / 390, 0.86, 1.95);
    const R = (spec.radius || 100) * scale * 1.12;
    const G = scale;
    const baseCount = Math.round((spec.count || 110) * (isMobile ? 0.96 : 1.35) * (E.lowPower ? 0.76 : 1));
    const type = spec.type || "peony";
    const primary = spec.hues || HUES.gold;
    let boomScale = 0.95;

    if (type === "peony") {
      addFlash(x, y, R * 1.45, pickHue(primary), 0.55, 0.3);
      for (let i = 0; i < baseCount; i++) {
        const a = rand() * TAU;
        const rim = i % 4 === 0;
        const mag = rim ? 0.92 + rand() * 0.1 : Math.sqrt(rand()) * 0.83;
        const sp = R * (0.36 + mag * 0.7);
        addSpark({
          x: x + (rand() - 0.5) * 5,
          y: y + (rand() - 0.5) * 5,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.92 + rand() * 0.82,
          drag: 1.4 + rand() * 0.25,
          grav: 31 * G,
          hue: pickHue(primary),
          sat: 88 + rand() * 11,
          light: 63 + rand() * 18,
          size: 1.4 + rand() * 1.1,
          alpha: 0.86 + rand() * 0.13,
        });
      }
    } else if (type === "chrysanthemum") {
      addFlash(x, y, R * 1.6, pickHue(primary), 0.62, 0.32);
      const n1 = Math.round(baseCount * 0.6);
      const n2 = Math.round(baseCount * 0.4);
      for (let i = 0; i < n1; i++) {
        const a = (i / n1) * TAU + (rand() - 0.5) * 0.14;
        const sp = R * (0.9 + rand() * 0.1);
        addSpark({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 1.85 + rand() * 1.05,
          drag: 1.03 + rand() * 0.12,
          grav: 33 * G,
          hue: i % 7 === 0 && spec.hues2 ? pickHue(spec.hues2) : pickHue(primary),
          sat: 88 + rand() * 9,
          light: 64 + rand() * 17,
          size: 1.6 + rand() * 1.1,
          alpha: 0.86 + rand() * 0.13,
        });
      }
      for (let i = 0; i < n2; i++) {
        const a = (i / n2) * TAU + 0.34 + (rand() - 0.5) * 0.2;
        const sp = R * (0.43 + rand() * 0.14);
        addSpark({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 1.5 + rand() * 0.8,
          drag: 1.22,
          grav: 30 * G,
          hue: spec.hues2 ? pickHue(spec.hues2) : pickHue(primary),
          sat: 86 + rand() * 10,
          light: 68 + rand() * 15,
          size: 1.35 + rand() * 0.9,
          alpha: 0.84 + rand() * 0.12,
        });
      }
      boomScale = 1.12;
    } else if (type === "willow") {
      addFlash(x, y, R * 1.25, pickHue(primary), 0.45, 0.34);
      const n = Math.round(baseCount * 0.64);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (rand() - 0.5) * 0.14;
        const sp = R * (0.3 + rand() * 0.46);
        addSpark({
          x,
          y,
          vx: Math.cos(a) * sp * 1.05,
          vy: Math.sin(a) * sp * 0.77 - R * 0.045,
          life: 2.45 + rand() * 1.25,
          drag: 2.05 + rand() * 0.25,
          grav: 47 * G,
          hue: pickHue(primary),
          sat: 88 + rand() * 10,
          light: 60 + rand() * 20,
          size: 1.35 + rand() * 1.0,
          alpha: 0.8 + rand() * 0.16,
          twS: 3 + rand() * 3,
        });
      }
      boomScale = 0.82;
    } else if (type === "ring") {
      addFlash(x, y, R * 1.15, pickHue(primary), 0.42, 0.28);
      const tilt = spec.tilt === undefined ? -0.32 : spec.tilt;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const addRing = (count, mag, sizeMul) => {
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU + (rand() - 0.5) * 0.035;
          const rx = Math.cos(a) * R * mag;
          const ry = Math.sin(a) * R * mag * (spec.flat === undefined ? 0.43 : spec.flat);
          const vx = rx * ct - ry * st;
          const vy = rx * st + ry * ct;
          addSpark({
            x,
            y,
            vx,
            vy,
            life: 1.25 + rand() * 0.65,
            drag: 1.45 + rand() * 0.2,
            grav: 26 * G,
            hue: pickHue(primary),
            sat: 90 + rand() * 8,
            light: 66 + rand() * 16,
            size: (1.45 + rand() * 0.9) * sizeMul,
            alpha: 0.85 + rand() * 0.12,
          });
        }
      };
      addRing(Math.round(baseCount * 0.78), 0.94, 1);
      addRing(Math.round(baseCount * 0.3), 0.56, 0.86);
      boomScale = 0.86;
    } else if (type === "heart") {
      addFlash(x, y, R * 1.2, pickHue(primary), 0.45, 0.3);
      const count = Math.round(baseCount * 0.9);
      const addHeart = (n, mag, offset) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const hx = 16 * Math.pow(Math.sin(a), 3);
          const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
          const jitter = 1 + (rand() - 0.5) * 0.06;
          const sp = R * 0.9 * mag * jitter;
          addSpark({
            x,
            y,
            vx: (hx / 17) * sp,
            vy: (hy / 17) * sp,
            life: 1.35 + rand() * 0.65,
            drag: 1.4 + rand() * 0.2,
            grav: 25 * G,
            hue: pickHue(primary),
            sat: 90 + rand() * 8,
            light: 65 + rand() * 16,
            size: 1.5 + rand() * 1.0,
            alpha: 0.86 + rand() * 0.12,
            tw: rand() * TAU + offset,
          });
        }
      };
      addHeart(count, 1, 0);
      addHeart(Math.round(count * 0.28), 0.55, 1.7);
      boomScale = 0.9;
    } else if (type === "crossette") {
      addFlash(x, y, R * 1.15, pickHue(primary), 0.4, 0.27);
      const count = Math.round(baseCount * 0.27);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + (rand() - 0.5) * 0.18;
        const sp = R * (0.78 + rand() * 0.24);
        addSpark({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 1.72 + rand() * 0.4,
          drag: 0.88 + rand() * 0.12,
          grav: 20 * G,
          hue: pickHue(primary),
          sat: 88 + rand() * 9,
          light: 66 + rand() * 15,
          size: 2.25 + rand() * 0.6,
          alpha: 0.95,
          twS: 4,
          splitAt: 0.58 + rand() * 0.12,
          splitSpeed: sp * 0.54,
          splitHues: spec.hues2 || primary,
        });
      }
      boomScale = 0.9;
    }

    if (WS.audio && WS.audio.boom) WS.audio.boom(boomScale * clamp(scale, 0.75, 1.25), pickHue(primary));
  }

  function splitCrossette(p) {
    const scale = clamp(E.W / 390, 0.86, 1.95);
    const base = rand() * TAU;
    for (let k = 0; k < 4; k++) {
      const a = base + (k / 4) * TAU + (rand() - 0.5) * 0.12;
      const sp = p.splitSpeed * (0.82 + rand() * 0.3);
      addSpark({
        x: p.x,
        y: p.y,
        px: p.x,
        py: p.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.62 + rand() * 0.25,
        drag: 1.8,
        grav: 38 * scale,
        hue: pickHue(p.splitHues),
        sat: 90,
        light: 68 + rand() * 15,
        size: 1.65 + rand() * 0.5,
        alpha: 0.95,
        twS: 6,
        kind: "cross-child",
      });
    }
    addFlash(p.x, p.y, 22 * scale, p.hue, 0.35, 0.18);
    if (WS.audio && WS.audio.sparkle && rand() < 0.35) WS.audio.sparkle(0.38);
  }

  /* ---------------------------------------------------------------------- */
  /*  Particle updates                                                       */
  /* ---------------------------------------------------------------------- */

  function updateParticles(dt) {
    const ps = E.particles;
    const len = ps.length;
    for (let i = len - 1; i >= 0; i--) {
      const p = ps[i];
      p.age += dt;
      p.px = p.x;
      p.py = p.y;
      if (p.type === "rocket") {
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.022;
          addTrail(
            p.x + (rand() - 0.5) * 3.4,
            p.y + rand() * 4,
            (rand() - 0.5) * 15 - p.vx * 0.035,
            8 + rand() * 26,
            p.hue - 5,
            0.32 + rand() * 0.34,
            1.1 + rand() * 0.85,
            0.62
          );
        }
        if (p.age >= p.life) {
          ps.splice(i, 1);
          explode(p.spec, p.x, p.y);
        }
        continue;
      }

      if (p.type === "spark") {
        if (p.splitAt && !p.didSplit && p.age >= p.splitAt) {
          p.didSplit = true;
          ps.splice(i, 1);
          splitCrossette(p);
          continue;
        }
        if (p.age >= p.life) {
          ps.splice(i, 1);
          continue;
        }
        const d = Math.exp(-p.drag * dt);
        p.vx *= d;
        p.vy = p.vy * d + p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        continue;
      }

      if (p.type === "text") {
        if (p.age >= p.life) {
          ps.splice(i, 1);
          continue;
        }
        const age = p.age;
        if (age < p.travel) {
          const k = easeOutCubic(age / p.travel);
          p.x = lerp(p.fromX, p.tx, k) + Math.sin(age * 8 + p.phase) * p.jitter * (1 - k);
          p.y = lerp(p.fromY, p.ty, k) + Math.cos(age * 7.2 + p.phase) * p.jitter * (1 - k);
        } else if (age < p.travel + p.hold) {
          // Keep the glyph still while it is being read. A barely visible
          // breathing offset avoids a frozen look without blurring strokes.
          p.x = p.tx + Math.sin(age * 1.5 + p.phase) * 0.28;
          p.y = p.ty + Math.cos(age * 1.25 + p.phase) * 0.28;
        } else {
          const u = clamp((age - p.travel - p.hold) / p.fade, 0, 1);
          const e = easeOutCubic(u);
          p.x = p.tx + p.ox * e * 50;
          p.y = p.ty + p.oy * e * 42 - 29 * u * u;
        }
      }
    }

    for (let i = E.flashes.length - 1; i >= 0; i--) {
      const f = E.flashes[i];
      f.age += dt;
      if (f.age >= f.life) E.flashes.splice(i, 1);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Rendering                                                              */
  /* ---------------------------------------------------------------------- */

  function drawReflection(ctx, x, y, px, py, h, s, l, a, size, isFill) {
    const refY = (WS.scene && WS.scene.getView ? WS.scene.getView().horizon : E.H * 0.75) + 10;
    const ry = refY + (refY - y) * 0.26;
    const rpy = refY + (refY - py) * 0.26;
    if (ry > E.H + 30 || rpy > E.H + 30) return;
    const wave = Math.sin(y * 0.045 + E.time * 1.6) * 5.5 + Math.sin(x * 0.021 - E.time * 0.9) * 2;
    const rx = E.W * 0.5 + (x - E.W * 0.5) * 0.86 + wave;
    const rpx = E.W * 0.5 + (px - E.W * 0.5) * 0.86 + wave;
    ctx.strokeStyle = hsl(h, s, l, a * 0.16);
    ctx.lineWidth = Math.max(0.6, size * 0.75);
    ctx.beginPath();
    ctx.moveTo(rpx, rpy);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    if (isFill) {
      ctx.fillStyle = hsl(h, s, Math.min(92, l + 5), a * 0.2);
      ctx.fillRect(rx - size * 0.36, ry - size * 0.36, size * 0.72, size * 0.72);
    }
  }

  function render(dt, time) {
    const renderStart = performance.now();
    const ctx = E.ctx;
    ctx.setTransform(E.dpr, 0, 0, E.dpr, 0, 0);
    // Smooth phosphor-style afterglow: erase a little of the previous frame.
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    const fade = 1 - Math.exp(-dt * (E.lowPower ? 2.7 : 3.5));
    ctx.fillStyle = "rgba(0,0,0," + fade.toFixed(4) + ")";
    ctx.fillRect(0, 0, E.W, E.H);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < E.flashes.length; i++) {
      const f = E.flashes[i];
      const u = clamp(f.age / f.life, 0, 1);
      const a = Math.pow(1 - u, 1.8) * f.alpha;
      const rad = f.r * (0.6 + 0.55 * easeOut(u));
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
      g.addColorStop(0, hsl(f.hue, 84, 92, a));
      g.addColorStop(0.28, hsl(f.hue, 90, 76, a * 0.55));
      g.addColorStop(1, hsl(f.hue, 88, 62, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rad, 0, TAU);
      ctx.fill();
    }

    const ps = E.particles;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.x < -90 || p.x > E.W + 90 || p.y < -110 || p.y > E.H + 110) continue;

      if (p.type === "rocket") {
        const a = 0.92;
        ctx.globalAlpha = 0.38;
        const rg = glowSprite(p.hue);
        ctx.drawImage(rg, p.x - 18, p.y - 18, 36, 36);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = hsl(p.hue, 92, 80, a);
        ctx.lineWidth = 1.9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.fillStyle = hsl(p.hue, 100, 91, 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.1, 0, TAU);
        ctx.fill();
        continue;
      }

      if (p.type === "text") {
        const age = p.age;
        let a;
        if (age < p.travel) a = smooth(age / 0.16);
        else if (age < p.travel + p.hold) a = 1;
        else a = 1 - smooth((age - p.travel - p.hold) / p.fade);
        const tw = 0.9 + 0.1 * Math.sin(time * p.twS + p.tw);
        // The fx canvas fades via destination-out every frame, so stationary
        // embers accumulate. A small per-frame alpha gives a bright, crisp
        // glyph after ~0.2 s without washing its colours out to white.
        a *= tw * p.alpha * 0.105;
        if (a <= 0.01) continue;
        const dx = p.x - p.px;
        const dy = p.y - p.py;
        const moving = dx * dx + dy * dy > 0.8;
        if (moving) {
          ctx.strokeStyle = hsl(p.hue, p.sat, p.light, a * 0.52);
          ctx.lineWidth = p.size * 0.95;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.fillStyle = hsl(p.hue, p.sat, Math.min(94, p.light + 14), a);
        if (p.spark) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.tw + time * 0.3);
          ctx.fillRect(-p.size * 1.8, -0.5, p.size * 3.6, 1);
          ctx.fillRect(-0.5, -p.size * 1.8, 1, p.size * 3.6);
          ctx.fillRect(-p.size * 0.55, -p.size * 0.55, p.size * 1.1, p.size * 1.1);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.62, 0, TAU);
          ctx.fill();
        }
        if (p.reflect && !E.lowPower) drawReflection(ctx, p.x, p.y, p.px, p.py, p.hue, p.sat, p.light, a, p.size, !p.spark);
        continue;
      }

      // Ordinary ember / trail
      const u = p.age / p.life;
      const fadeIn = clamp(p.age / 0.035, 0, 1);
      const tail = clamp((p.life - p.age) / Math.min(0.38, p.life * 0.42), 0, 1);
      const tw = 0.74 + 0.26 * Math.sin(time * p.twS + p.tw);
      const a = p.alpha * fadeIn * tail * tw;
      if (a <= 0.008) continue;
      const dx = p.x - p.px;
      const dy = p.y - p.py;
      const speed2 = dx * dx + dy * dy;
      // A pre-rendered colour halo turns each streak into a little piece of
      // lit atmosphere without expensive per-particle shadowBlur.
      if (p.kind !== "trail") {
        const glow = glowSprite(p.hue);
        const gs = Math.max(8, p.size * 5.2);
        ctx.globalAlpha = a * 0.34;
        ctx.drawImage(glow, p.x - gs / 2, p.y - gs / 2, gs, gs);
        ctx.globalAlpha = 1;
      }
      if (speed2 > 0.04) {
        ctx.strokeStyle = hsl(p.hue, p.sat, p.light, a * 0.78);
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = hsl(p.hue, p.sat, Math.min(94, p.light + 12), a);
      const hs = p.size * (0.55 + 0.25 * (1 - u));
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.55, hs), 0, TAU);
      ctx.fill();
      if (p.reflect && !E.lowPower && p.x > 20 && p.x < E.W - 20) {
        drawReflection(ctx, p.x, p.y, p.px, p.py, p.hue, p.sat, p.light, a, p.size, false);
      }
    }

    ctx.restore();
    E.renderCostAvg = E.renderCostAvg * 0.95 + (performance.now() - renderStart) * 0.05;
  }

  /* ---------------------------------------------------------------------- */
  /*  Show definitions                                                       */
  /* ---------------------------------------------------------------------- */

  const peony = (x, y, hues, o) => Object.assign({ type: "peony", x, y, hues, radius: 104, count: 108 }, o);
  const chrys = (x, y, hues, o) => Object.assign({ type: "chrysanthemum", x, y, hues, radius: 132, count: 142 }, o);
  const willow = (x, y, hues, o) => Object.assign({ type: "willow", x, y, hues, radius: 126, count: 92 }, o);
  const ring = (x, y, hues, o) => Object.assign({ type: "ring", x, y, hues, radius: 92, count: 94 }, o);
  const heart = (x, y, hues, o) => Object.assign({ type: "heart", x, y, hues, radius: 88, count: 108 }, o);
  const crossette = (x, y, hues, o) => Object.assign({ type: "crossette", x, y, hues, radius: 122, count: 112 }, o);

  const SHOWS = [
    {
      id: "starfall",
      name: "星雪序曲",
      duration: 13.3,
      build(api) {
        // Opening chorus — every ember is timed to clear the stage before the
        // first line of fire-writing begins, so the wish reads cleanly.
        api.caption(0.0, "WISH · 01", "第 1 幕 · 星雪序曲");
        api.shell(0.1, peony(0.28, 0.205, HUES.rose, { radius: 104, count: 112 }));
        api.shell(0.27, peony(0.72, 0.195, HUES.gold, { radius: 100, count: 104 }));
        api.shell(0.42, chrys(0.5, 0.24, HUES.rose, { hues2: HUES.gold, radius: 132, count: 150 }));
        api.dissolve(0.96, 1, 1.04, true);
        api.shell(0.82, ring(0.22, 0.255, HUES.lav, { radius: 82, flight: 0.74, tilt: -0.42 }));
        api.shell(1.02, heart(0.78, 0.255, HUES.rose, { radius: 82, flight: 0.74 }));
        api.shell(1.18, crossette(0.5, 0.255, HUES.gold, { hues2: HUES.lav, radius: 108, count: 108, flight: 0.78 }));
        api.caption(3.4, "WISH · 02", "第 2 幕 · 平安喜乐");
        api.text(3.74, "平安喜乐", { y: 0.325, hues: [338, 44], hold: 1.52 });
        api.shell(4.3, peony(0.14, 0.49, HUES.lav, { radius: 54, count: 62, flight: 0.68 }));
        api.shell(4.52, peony(0.86, 0.48, HUES.gold, { radius: 54, count: 62, flight: 0.68 }));
        api.shell(5.28, ring(0.105, 0.44, HUES.rose, { radius: 44, count: 52, flight: 0.66 }));
        api.shell(5.45, ring(0.895, 0.44, HUES.lav, { radius: 44, count: 52, flight: 0.66 }));
        api.shell(5.98, peony(0.14, 0.5, HUES.rose, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(6.15, peony(0.86, 0.5, HUES.gold, { radius: 52, count: 60, flight: 0.68 }));
        api.caption(6.72, "WISH · 03", "第 3 幕 · 谢雯姝，圣诞快乐");
        api.text(6.9, "圣诞快乐", { y: 0.325, hues: [44, 338], hold: 1.55 });
        api.shell(7.3, ring(0.14, 0.47, HUES.rose, { radius: 46, count: 52, flight: 0.65 }));
        api.shell(7.48, ring(0.86, 0.47, HUES.lav, { radius: 46, count: 52, flight: 0.65 }));
        api.shell(8.02, peony(0.14, 0.5, HUES.gold, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(8.22, peony(0.86, 0.5, HUES.rose, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(8.55, willow(0.115, 0.49, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(8.72, willow(0.885, 0.49, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.dissolve(9.58, 0, 1.6, false);
        api.caption(9.88, "FINALE", "尾声 · 愿所有美好如约而至");
        api.pulse(10.08);
        api.shell(10.04, peony(0.15, 0.33, HUES.rose, { radius: 55, count: 64, flight: 0.68 }));
        api.shell(10.2, peony(0.85, 0.33, HUES.gold, { radius: 55, count: 64, flight: 0.68 }));
        api.shell(10.64, willow(0.1, 0.365, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(10.78, willow(0.9, 0.365, HUES.rose, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(11.1, ring(0.24, 0.51, HUES.lav, { radius: 40, count: 50, flight: 0.62 }));
        api.shell(11.24, ring(0.76, 0.51, HUES.gold, { radius: 40, count: 50, flight: 0.62 }));
        api.shell(11.5, peony(0.2, 0.225, HUES.rose, { radius: 38, count: 44, flight: 0.6 }));
        api.shell(11.62, peony(0.8, 0.225, HUES.gold, { radius: 38, count: 44, flight: 0.6 }));
      },
    },
    {
      id: "dreamriver",
      name: "星河入梦",
      duration: 13.4,
      build(api) {
        api.caption(0.0, "WISH · 01", "第 1 幕 · 星河入梦");
        api.shell(0.1, ring(0.28, 0.21, HUES.lav, { radius: 90, count: 98, flight: 0.8, tilt: 0.34 }));
        api.shell(0.27, ring(0.72, 0.195, HUES.ice, { radius: 84, count: 92, flight: 0.8, tilt: -0.3 }));
        api.shell(0.42, crossette(0.5, 0.24, HUES.rose, { hues2: HUES.gold, radius: 116, count: 112, flight: 0.82 }));
        api.dissolve(0.82, 1, 1.04, true);
        api.shell(0.72, chrys(0.22, 0.255, HUES.ice, { hues2: HUES.lav, radius: 108, count: 128, flight: 0.72 }));
        api.shell(0.88, peony(0.78, 0.255, HUES.rose, { radius: 90, count: 100, flight: 0.73 }));
        api.shell(1.05, ring(0.5, 0.255, HUES.lav, { radius: 102, count: 102, flight: 0.74, tilt: 0.55 }));
        api.shell(1.08, crossette(0.25, 0.26, HUES.ice, { hues2: HUES.rose, radius: 70, count: 74, flight: 0.74 }));
        api.shell(1.2, crossette(0.75, 0.255, HUES.gold, { hues2: HUES.lav, radius: 70, count: 74, flight: 0.74 }));
        api.caption(3.52, "WISH · 02", "第 2 幕 · 自在如风");
        api.text(3.86, "自在如风", { y: 0.325, hues: [195, 278], hold: 1.5 });
        api.shell(4.34, peony(0.14, 0.5, HUES.ice, { radius: 54, count: 62, flight: 0.68 }));
        api.shell(4.56, peony(0.86, 0.49, HUES.lav, { radius: 54, count: 62, flight: 0.68 }));
        api.shell(5.1, crossette(0.12, 0.49, HUES.rose, { hues2: HUES.gold, radius: 56, count: 60, flight: 0.66 }));
        api.shell(5.3, crossette(0.88, 0.49, HUES.ice, { hues2: HUES.lav, radius: 56, count: 60, flight: 0.66 }));
        api.shell(6.02, ring(0.12, 0.46, HUES.rose, { radius: 46, count: 52, flight: 0.66 }));
        api.shell(6.18, ring(0.88, 0.46, HUES.gold, { radius: 46, count: 52, flight: 0.66 }));
        api.caption(6.84, "WISH · 03", "第 3 幕 · 谢雯姝，得偿所愿");
        api.text(6.98, "得偿所愿", { y: 0.325, hues: [278, 44], hold: 1.55 });
        api.shell(7.35, willow(0.12, 0.49, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(7.53, willow(0.88, 0.49, HUES.ice, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(8.05, peony(0.14, 0.5, HUES.lav, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(8.24, peony(0.86, 0.5, HUES.rose, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(8.6, heart(0.22, 0.52, HUES.rose, { radius: 32, count: 48, flight: 0.66 }));
        api.shell(8.76, heart(0.78, 0.52, HUES.gold, { radius: 32, count: 48, flight: 0.66 }));
        api.dissolve(9.62, 0, 1.6, false);
        api.caption(9.92, "FINALE", "尾声 · 岁岁欢愉");
        api.pulse(10.1);
        api.shell(10.05, ring(0.17, 0.37, HUES.rose, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(10.22, ring(0.83, 0.37, HUES.gold, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(10.66, willow(0.1, 0.37, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(10.8, willow(0.9, 0.37, HUES.ice, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(11.1, peony(0.24, 0.52, HUES.lav, { radius: 42, count: 50, flight: 0.62 }));
        api.shell(11.24, peony(0.76, 0.52, HUES.rose, { radius: 42, count: 50, flight: 0.62 }));
        api.shell(11.52, ring(0.2, 0.225, HUES.lav, { radius: 38, count: 46, flight: 0.6 }));
        api.shell(11.64, ring(0.8, 0.225, HUES.rose, { radius: 38, count: 46, flight: 0.6 }));
      },
    },
    {
      id: "goldenfinale",
      name: "金色终章",
      duration: 13.45,
      build(api) {
        api.caption(0.0, "WISH · 01", "第 1 幕 · 金色终章");
        api.shell(0.1, chrys(0.5, 0.235, HUES.gold, { hues2: HUES.coral, radius: 142, count: 162, flight: 0.82 }));
        api.shell(0.28, peony(0.25, 0.22, HUES.coral, { radius: 92, count: 100, flight: 0.8 }));
        api.shell(0.44, peony(0.76, 0.2, HUES.rose, { radius: 94, count: 102, flight: 0.82 }));
        api.dissolve(0.8, 1, 1.04, true);
        api.shell(0.88, ring(0.22, 0.255, HUES.gold, { radius: 82, count: 88, flight: 0.74 }));
        api.shell(1.06, heart(0.78, 0.26, HUES.gold, { hues2: HUES.rose, radius: 92, count: 108, flight: 0.74 }));
        api.shell(1.22, crossette(0.5, 0.255, HUES.coral, { hues2: HUES.gold, radius: 108, count: 104, flight: 0.76 }));
        api.caption(3.56, "WISH · 02", "第 2 幕 · 万事胜意");
        api.text(3.92, "万事胜意", { y: 0.325, hues: [44, 8], hold: 1.5 });
        api.shell(4.34, ring(0.14, 0.49, HUES.gold, { radius: 46, count: 52, flight: 0.66 }));
        api.shell(4.56, ring(0.86, 0.49, HUES.coral, { radius: 46, count: 52, flight: 0.66 }));
        api.shell(5.12, ring(0.25, 0.47, HUES.gold, { radius: 62, count: 66, flight: 0.68 }));
        api.shell(5.3, ring(0.75, 0.47, HUES.rose, { radius: 62, count: 66, flight: 0.68 }));
        api.shell(6.0, peony(0.14, 0.5, HUES.rose, { radius: 52, count: 60, flight: 0.68 }));
        api.shell(6.17, peony(0.86, 0.5, HUES.gold, { radius: 52, count: 60, flight: 0.68 }));
        api.caption(6.88, "WISH · 03", "第 3 幕 · 谢雯姝，永远被爱");
        api.text(7.02, "圣诞快乐", { y: 0.325, hues: [338, 44], hold: 1.55 });
        api.shell(7.34, heart(0.16, 0.5, HUES.coral, { radius: 34, count: 48, flight: 0.66 }));
        api.shell(7.52, heart(0.84, 0.5, HUES.rose, { radius: 34, count: 48, flight: 0.66 }));
        api.shell(8.05, willow(0.14, 0.49, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(8.22, willow(0.86, 0.49, HUES.coral, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(8.58, heart(0.22, 0.52, HUES.rose, { radius: 30, count: 46, flight: 0.66 }));
        api.shell(8.74, heart(0.78, 0.52, HUES.coral, { radius: 30, count: 46, flight: 0.66 }));
        api.dissolve(9.64, 0, 1.6, false);
        api.caption(9.94, "FINALE", "尾声 · 祝你岁岁欢愉");
        api.pulse(10.12);
        api.shell(10.06, peony(0.18, 0.34, HUES.rose, { radius: 54, count: 62, flight: 0.68 }));
        api.shell(10.2, peony(0.82, 0.34, HUES.gold, { radius: 54, count: 62, flight: 0.68 }));
        api.shell(10.64, willow(0.1, 0.365, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(10.78, willow(0.9, 0.365, HUES.gold, { radius: 56, count: 46, flight: 0.68 }));
        api.shell(11.08, heart(0.23, 0.53, HUES.rose, { radius: 32, count: 48, flight: 0.62 }));
        api.shell(11.22, heart(0.77, 0.53, HUES.coral, { radius: 32, count: 48, flight: 0.62 }));
        api.shell(11.48, ring(0.2, 0.225, HUES.gold, { radius: 36, count: 44, flight: 0.6 }));
        api.shell(11.6, ring(0.8, 0.225, HUES.rose, { radius: 36, count: 44, flight: 0.6 }));
      },
    },
  ];

  /* ---------------------------------------------------------------------- */
  /*  Timeline                                                               */
  /* ---------------------------------------------------------------------- */

  function makeApi() {
    const active = E.active;
    const push = (t, fn) => active.events.push({ t, fn, fired: false });
    return {
      at: push,
      shell(t, spec) {
        push(t, () => launchShell(spec));
      },
      text(t, text, opts) {
        push(t, () => launchText(text, opts));
      },
      caption(t, index, label) {
        push(t, () => {
          if (E.hooks.onCaption) E.hooks.onCaption({ index, text: label, number: active.number });
        });
      },
      dissolve(t, target, speed, whoosh) {
        push(t, () => {
          if (WS.scene) WS.scene.setDissolve(target, speed);
          if (target > 0.5) {
            if (WS.audio && WS.audio.whoosh) WS.audio.whoosh();
            if (E.hooks.onDissolve) E.hooks.onDissolve(true);
          } else if (E.hooks.onDissolve) {
            E.hooks.onDissolve(false);
          }
        });
      },
      pulse(t) {
        push(t, () => {
          if (WS.scene) WS.scene.celebrate();
          if (WS.audio && WS.audio.sparkle) WS.audio.sparkle(1.12);
          if (E.hooks.onPulse) E.hooks.onPulse();
        });
      },
      energy(t, value) {
        push(t, () => {
          if (WS.scene) WS.scene.setEnergy(value);
        });
      },
    };
  }

  function tick(ts) {
    if (!E.running) return;
    E.raf = null;
    if (!E.lastTs) E.lastTs = ts;
    let dt = (ts - E.lastTs) / 1000;
    E.lastTs = ts;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(0.05, dt);
    E.time = ts / 1000;

    if (E.active) {
      const active = E.active;
      active.elapsed += dt;
      while (active.ei < active.events.length && active.events[active.ei].t <= active.elapsed) {
        const ev = active.events[active.ei++];
        try {
          ev.fn();
        } catch (err) {
          if (window.console) console.error(err);
        }
      }
      if (!active.ended && active.elapsed >= active.def.duration) {
        active.ended = true;
        const def = active.def;
        const number = active.number;
        E.active = null;
        if (WS.scene) WS.scene.setEnergy(0);
        if (E.hooks.onShowEnd) E.hooks.onShowEnd({ def, number });
        E.finishAt = ts + 2400;
      }
    }

    updateParticles(dt);
    render(dt, E.time);

    const hasLife = E.active || E.particles.length > 0 || E.flashes.length > 0;
    if (hasLife || ts < E.finishAt) {
      E.raf = requestAnimationFrame(tick);
    } else {
      E.running = false;
      E.lastTs = 0;
      const ctx = E.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, E.canvas.width, E.canvas.height);
      ctx.setTransform(E.dpr, 0, 0, E.dpr, 0, 0);
    }
  }

  function kick() {
    if (E.running) return;
    E.running = true;
    E.lastTs = 0;
    E.raf = requestAnimationFrame(tick);
  }

  function trigger() {
    if (E.active) return null;
    const def = SHOWS[E.showCounter % SHOWS.length];
    const number = E.showCounter + 1;
    E.showCounter++;
    E.active = {
      def,
      number,
      elapsed: 0,
      events: [],
      ei: 0,
      ended: false,
    };
    const api = makeApi();
    def.build(api);
    E.active.events.sort((a, b) => a.t - b.t || 0);
    if (WS.scene) WS.scene.setEnergy(1);
    if (E.hooks.onShowStart) E.hooks.onShowStart({ def, number });
    kick();
    return { def, number };
  }

  function resize() {
    const oldW = E.W;
    const oldH = E.H;
    const W = window.innerWidth || 390;
    const H = window.innerHeight || 844;
    const mobile = W < 760;
    let dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.5);
    const maxPixels = mobile ? 3000000 : 4000000;
    dpr = Math.max(1, Math.min(dpr, Math.sqrt(maxPixels / (W * H))));
    E.W = W;
    E.H = H;
    E.dpr = dpr;
    if (E.canvas) {
      E.canvas.width = Math.round(W * dpr);
      E.canvas.height = Math.round(H * dpr);
      E.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (oldW && oldH) {
      const sx = W / oldW;
      const sy = H / oldH;
      for (const p of E.particles) {
        for (const k of ["x", "px", "tx", "fromX"]) if (typeof p[k] === "number") p[k] *= sx;
        for (const k of ["y", "py", "ty", "fromY"]) if (typeof p[k] === "number") p[k] *= sy;
        if (typeof p.vx === "number") p.vx *= sx;
        if (typeof p.vy === "number") p.vy *= sy;
      }
      for (const f of E.flashes) {
        f.x *= sx;
        f.y *= sy;
        f.r *= Math.min(sx, sy);
      }
    }
  }

  function init(canvas, hooks) {
    E.canvas = canvas;
    E.ctx = canvas.getContext("2d", { alpha: true });
    E.hooks = hooks || {};
    resize();
    window.addEventListener("resize", () => {
      clearTimeout(E.resizeTimer);
      E.resizeTimer = setTimeout(() => {
        resize();
        if (E.running) kick();
      }, 100);
    });
  }

  WS.fireworks = {
    init,
    trigger,
    isShowing: () => !!E.active,
    getDebug() {
      return {
        active: E.active ? { name: E.active.def.name, elapsed: E.active.elapsed, number: E.active.number } : null,
        particles: E.particles.length,
        flashes: E.flashes.length,
        running: E.running,
        shows: SHOWS.length,
        width: E.W,
        height: E.H,
        renderCostAvg: E.renderCostAvg,
      };
    },
  };
})();
