/*!
 * Just for You — fireworks.js
 * A single, continuous star-snow premiere told in four movements.
 * Thin long-exposure sparks, layered chrysanthemums, falling gold willows,
 * crossettes, heart & ring shells, lake reflections, and wishes written in
 * embers. The three characters at the end are the only place a name appears.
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
  const rand = Math.random;

  const COLORS = {
    gold: [40, 44, 48, 36],
    ivory: [42, 46, 38, 50],
    blush: [344, 350, 4, 336],
    rose: [332, 338, 344, 350],
    lav: [270, 277, 284, 291],
    ice: [190, 197, 203, 185],
    coral: [6, 12, 18, 22],
  };

  const REVEAL_NAME = "谢雯姝";

  const E = {
    canvas: null,
    ctx: null,
    W: 0,
    H: 0,
    dpr: 1,
    hooks: {},
    particles: [],
    flashes: [],
    glows: [],
    events: [],
    active: null,
    running: false,
    raf: null,
    lastTs: 0,
    finishAt: 0,
    clock: 0,
    renderCostAvg: 0,
    lowPower: false,
    resizeTimer: 0,
  };

  /* ---------------------------------------------------------------------- */
  /*  Colour helpers / pre-rendered light halos                              */
  /* ---------------------------------------------------------------------- */

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 100) / 100;
    l = clamp(l, 0, 100) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0;
    let g = 0;
    let b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  }

  function rgbCss(rgb) {
    return "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
  }

  function hslCss(h, s, l, a) {
    return "hsla(" + (((h % 360) + 360) % 360).toFixed(1) + "," + clamp(s, 0, 100) + "%," + clamp(l, 0, 100) + "%," + clamp(a === undefined ? 1 : a, 0, 1).toFixed(3) + ")";
  }

  function mixHue(a, b, t) {
    const delta = ((b - a + 540) % 360) - 180;
    return a + delta * clamp(t, 0, 1);
  }

  function pickHue(hues) {
    const arr = hues && hues.length ? hues : COLORS.gold;
    return arr[Math.floor(rand() * arr.length)] + (rand() - 0.5) * 5;
  }

  function bucketOf(hue) {
    return Math.floor((((hue % 360) + 360) % 360) / 30) % 12;
  }

  const GLOW_SPRITES = new Array(12).fill(null);

  function glowSprite(hue) {
    const bucket = bucketOf(hue);
    if (GLOW_SPRITES[bucket]) return GLOW_SPRITES[bucket];
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const x = c.getContext("2d");
    const h = bucket * 30 + 14;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,.95)");
    g.addColorStop(0.07, hslCss(h, 96, 86, 0.8));
    g.addColorStop(0.22, hslCss(h, 96, 68, 0.4));
    g.addColorStop(0.46, hslCss(h, 95, 61, 0.13));
    g.addColorStop(0.72, hslCss(h, 95, 58, 0.03));
    g.addColorStop(1, hslCss(h, 95, 55, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    GLOW_SPRITES[bucket] = c;
    return c;
  }

  /* ---------------------------------------------------------------------- */
  /*  Particles                                                              */
  /* ---------------------------------------------------------------------- */

  function addSpark(o) {
    const hue = o.hue === undefined ? 44 : o.hue;
    const sat = o.sat === undefined ? 92 : o.sat;
    const light = o.light === undefined ? 63 : o.light;
    const rgb = hslToRgb(hue, sat, light);
    const rgbHi = hslToRgb(hue, Math.min(100, sat + 3), Math.min(96, light + 18));
    const p = Object.assign(
      {
        type: "spark",
        age: 0,
        x: 0,
        y: 0,
        px: o.x || 0,
        py: o.y || 0,
        vx: 0,
        vy: 0,
        drag: 1.35,
        grav: 28,
        size: 1.55,
        alpha: 0.92,
        tw: rand() * TAU,
        twS: 2.2 + rand() * 3.5,
        glitter: false,
        reflect: true,
        kind: "spark",
        splitAt: 0,
        splitSpeed: 0,
        splitHues: null,
        didSplit: false,
      },
      o
    );
    p.px = o.px === undefined ? p.x : o.px;
    p.py = o.py === undefined ? p.y : o.py;
    p.hue = hue;
    p.sat = sat;
    p.light = light;
    p.rgb = rgbCss(rgb);
    p.rgbHi = rgbCss(rgbHi);
    p.bucket = bucketOf(hue);
    E.particles.push(p);
    return p;
  }

  function addFlash(x, y, r, hue, alpha, life) {
    E.flashes.push({
      x,
      y,
      r,
      hue,
      alpha: (alpha === undefined ? 0.5 : alpha) * 0.6,
      age: 0,
      life: life || 0.32,
    });
  }

  /* ---------------------------------------------------------------------- */
  /*  Sparkler writing: glyph sampling, ember particles, soft halo texture    */
  /* ---------------------------------------------------------------------- */

  const glyphCache = new Map();
  const TEXT_SAMPLER_W = 1800;
  const TEXT_SAMPLER_H = 460;
  const TEXT_FONT_SIZE = 220;

  function glyphSet(text, fontKey) {
    const key = fontKey + "|" + text;
    if (glyphCache.has(key)) return glyphCache.get(key);
    const isScript = fontKey === "script";
    const chars = Array.from(text);
    const c = document.createElement("canvas");
    c.width = TEXT_SAMPLER_W;
    c.height = TEXT_SAMPLER_H;
    const x = c.getContext("2d", { willReadFrequently: true });
    const fontFamily = isScript
      ? '"WenShu Script", "Snell Roundhand", cursive'
      : '"WenShu Serif", "Songti SC", "STSong", serif';
    const font = (isScript ? "400 " : "700 ") + TEXT_FONT_SIZE + "px " + fontFamily;
    x.font = font;
    x.textAlign = "left";
    x.textBaseline = "middle";
    x.fillStyle = "#fff";
    let drawParts;
    if (isScript) {
      const w = x.measureText(text).width;
      drawParts = [{ text, x: (TEXT_SAMPLER_W - w) / 2, y: TEXT_SAMPLER_H / 2 + 4 }];
    } else {
      const spacing = chars.length > 3 ? 22 : 30;
      const widths = chars.map((ch) => x.measureText(ch).width);
      const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
      let cur = (TEXT_SAMPLER_W - total) / 2;
      drawParts = [];
      for (let i = 0; i < chars.length; i++) {
        drawParts.push({ text: chars[i], x: cur, y: TEXT_SAMPLER_H / 2 + 4 });
        cur += widths[i] + spacing;
      }
    }
    for (const part of drawParts) x.fillText(part.text, part.x, part.y);

    const img = x.getImageData(0, 0, TEXT_SAMPLER_W, TEXT_SAMPLER_H).data;
    const grid = [];
    let minX = TEXT_SAMPLER_W;
    let maxX = 0;
    let minY = TEXT_SAMPLER_H;
    let maxY = 0;
    const step = 3;
    for (let py = 0; py < TEXT_SAMPLER_H; py += step) {
      for (let px = 0; px < TEXT_SAMPLER_W; px += step) {
        const alpha = img[(py * TEXT_SAMPLER_W + px) * 4 + 3];
        if (alpha > 100) {
          grid.push(px * 65536 + py);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
    const inkW = Math.max(1, maxX - minX + step);
    const inkH = Math.max(1, maxY - minY + step);
    const midX = minX + inkW / 2;
    const midY = minY + inkH / 2;
    const aspect = inkH / inkW;
    const gridPts = grid.map((v) => ({
      nx: (Math.floor(v / 65536) + 1.5 - midX) / inkW,
      ny: ((v % 65536) + 1.5 - midY) / inkW,
    }));
    const seed = WS.util.mulberry32(text.length * 7919 + fontKey.length * 131 + text.charCodeAt(0) * 17);
    const order = Array.from({ length: gridPts.length }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(seed() * (i + 1));
      const t = order[i];
      order[i] = order[j];
      order[j] = t;
    }

    // Build a softly glowing coloured glyph texture in the same coordinate
    // frame as the sampling canvas. During the hold it is drawn at a very low
    // per-frame alpha so the afterglow builds a gentle halo behind the sparks.
    const tx = document.createElement("canvas");
    tx.width = TEXT_SAMPLER_W;
    tx.height = TEXT_SAMPLER_H;
    const d = tx.getContext("2d");
    d.font = font;
    d.textAlign = "left";
    d.textBaseline = "middle";
    const g = d.createLinearGradient(minX, 0, maxX, 0);
    g.addColorStop(0, "rgba(255,255,255,.95)");
    g.addColorStop(0.45, "rgba(255,255,255,.85)");
    g.addColorStop(1, "rgba(255,255,255,.95)");
    d.fillStyle = g;
    d.shadowColor = "rgba(255,204,180,.95)";
    d.shadowBlur = 38;
    for (const part of drawParts) d.fillText(part.text, part.x, part.y);
    d.shadowBlur = 16;
    for (const part of drawParts) d.fillText(part.text, part.x, part.y);
    d.shadowBlur = 0;
    d.globalCompositeOperation = "source-in";
    const cg = d.createLinearGradient(minX, 0, maxX, 0);
    cg.addColorStop(0, "rgba(255,229,188,.95)");
    cg.addColorStop(0.5, "rgba(255,207,224,.9)");
    cg.addColorStop(1, "rgba(248,210,170,.95)");
    d.fillStyle = cg;
    d.fillRect(0, 0, TEXT_SAMPLER_W, TEXT_SAMPLER_H);

    const out = {
      gridPts,
      order,
      inkW,
      inkH,
      midX,
      midY,
      aspect,
      tex: tx,
      sampleW: TEXT_SAMPLER_W,
      sampleH: TEXT_SAMPLER_H,
    };
    glyphCache.set(key, out);
    return out;
  }

  function launchText(text, opts) {
    opts = opts || {};
    const isMobile = E.W < 760;
    const fontKey = opts.font || "serif";
    const set = glyphSet(text, fontKey);
    if (!set.gridPts.length) return;
    const width = E.W * (opts.widthFrac || (fontKey === "script" ? 0.66 : isMobile ? 0.86 : 0.5));
    const cx = E.W * 0.5;
    const cy = E.H * (opts.y === undefined ? 0.32 : opts.y);
    const targetH = width * set.aspect;
    const want =
      opts.count ||
      Math.round((fontKey === "script" ? 1580 : 1320) * (isMobile ? 1 : 1.24) * (E.lowPower ? 0.78 : 1));
    const count = Math.min(want, set.gridPts.length);
    const hues = opts.hues || COLORS.gold;
    const travelBase = opts.travel || (fontKey === "script" ? 0.78 : 0.9);
    const hold = opts.hold === undefined ? (fontKey === "script" ? 2.55 : fontKey === "peony" ? 1.8 : 1.9) : opts.hold;
    const fade = opts.fade === undefined ? 1.0 : opts.fade;
    const rng = WS.util.mulberry32((text.length * 976369 + Math.round(cy * 13)) | 0);

    for (let n = 0; n < count; n++) {
      const pt = set.gridPts[set.order[n]];
      const s1 = rng();
      const s2 = rng();
      const tx = cx + pt.nx * width;
      const ty = cy + pt.ny * width;
      const fromX = cx + pt.nx * width * 0.17 + (s1 - 0.5) * width * 0.16;
      const fromY = cy + pt.ny * width * 0.17 + (s2 - 0.5) * targetH * 0.52;
      const hue = mixHue(hues[0], hues[hues.length - 1], clamp(pt.nx * 0.65 + 0.5, 0, 1)) + (s2 - 0.5) * 8;
      const travel = travelBase * (0.82 + s1 * 0.32);
      addSpark({
        type: "text",
        fromX,
        fromY,
        x: fromX,
        y: fromY,
        tx,
        ty,
        nx: pt.nx,
        ny: pt.ny,
        age: 0,
        travel,
        hold,
        fade,
        life: travel + hold + fade,
        phase: s1 * TAU,
        ox: pt.nx * 1.9 + (s1 - 0.5) * 0.85,
        oy: pt.ny * 1.9 + (s2 - 0.5) * 0.85 - 0.12,
        jitter: 2.1 + s2 * 3.3,
        hue,
        sat: 88 + s2 * 9,
        light: 66 + s1 * 12,
        size:
          (fontKey === "script" ? (isMobile ? 0.56 : 0.86) : isMobile ? 0.84 : 1.2) +
          s2 * (fontKey === "script" ? 0.36 : 0.58),
        alpha: 0.84 + s1 * 0.14,
        tw: s1 * TAU,
        twS: 1.7 + s2 * 2.4,
        spark: s2 > 0.977,
        reflect: s1 < 0.16,
        kind: "text",
      });
    }

    E.glows.push({
      tex: set.tex,
      birth: E.clock,
      travel: travelBase,
      hold,
      fade,
      x: cx + ((TEXT_SAMPLER_W / 2 - set.midX) / set.inkW) * width,
      y: cy + ((TEXT_SAMPLER_H / 2 - set.midY) / set.inkW) * width,
      w: (set.sampleW / set.inkW) * width,
      h: (set.sampleH / set.inkW) * width,
    });
    addFlash(cx, cy, width * 0.24, hues[0], 0.22, 0.65);
    if (WS.audio && WS.audio.swoon) WS.audio.swoon();
  }

  /* ---------------------------------------------------------------------- */
  /*  Rocket + shells                                                        */
  /* ---------------------------------------------------------------------- */

  function launchShell(spec) {
    const W = E.W;
    const H = E.H;
    const view = WS.scene.getView ? WS.scene.getView() : { horizon: H * 0.75 };
    const tx = spec.x * W;
    const ty = spec.y * H;
    const sx = (spec.sx === undefined ? 0.5 + (spec.x - 0.5) * 0.34 : spec.sx) * W + (rand() - 0.5) * W * 0.04;
    const sy = (spec.sy === undefined ? (view.horizon + 8) / H : spec.sy) * H;
    const T = spec.flight || 0.86;
    const g = 38;
    const vx = (tx - sx) / T;
    const vy = (ty - sy - 0.5 * g * T * T) / T;
    const hue = pickHue(spec.hues);
    const rgb = hslToRgb(hue, 90, 76);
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
      spec,
      hue,
      rgb: rgbCss(rgb),
      rgbHi: rgbCss(hslToRgb(hue, 95, 90)),
      bucket: bucketOf(hue),
      trail: [],
      sparkTimer: 0,
    });
    if (WS.audio && WS.audio.launch) WS.audio.launch();
  }

  function explode(spec, x, y) {
    const isMobile = E.W < 760;
    const scale = clamp(E.W / 390, 0.86, 1.95);
    const R = (spec.radius || 110) * scale;
    const G = 29 * scale;
    const count = Math.round((spec.count || 140) * (isMobile ? 0.88 : 1.32) * (E.lowPower ? 0.75 : 1));
    const primary = spec.hues || COLORS.gold;
    const secondary = spec.hues2 || primary;
    const lifeScale = spec.lifeScale || 1;
    const type = spec.type || "peony";
    let boomScale = 0.9;
    const S = (o) => addSpark(Object.assign({ x, y, grav: G * 1.02 }, o));

    addFlash(x, y, R * 1.06, pickHue(primary), 0.4, 0.26);

    if (type === "peony") {
      const outer = Math.round(count * 0.62);
      const inner = count - outer;
      for (let i = 0; i < outer; i++) {
        const a = (i / outer) * TAU + (rand() - 0.5) * 0.1;
        const sp = R * (0.89 + rand() * 0.15);
        S({
          x: x + (rand() - 0.5) * 4,
          y: y + (rand() - 0.5) * 4,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.18 + rand() * 0.74) * lifeScale,
          drag: 1.25 + rand() * 0.17,
          grav: G * (0.92 + rand() * 0.2),
          hue: pickHue(i % 5 === 0 ? secondary : primary),
          sat: 93,
          light: 56 + rand() * 15,
          size: 1.2 + rand() * 0.76,
          alpha: 0.93,
        });
      }
      for (let i = 0; i < inner; i++) {
        const a = rand() * TAU;
        const sp = R * (0.34 + rand() * 0.32);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (0.88 + rand() * 0.56) * lifeScale,
          drag: 1.38 + rand() * 0.16,
          grav: G * 0.9,
          hue: pickHue(primary),
          sat: 92,
          light: 63 + rand() * 18,
          size: 1.05 + rand() * 0.62,
          alpha: 0.9,
        });
      }
      for (let i = 0; i < 20; i++) {
        const a = rand() * TAU;
        const sp = R * (0.15 + rand() * 0.46);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.8 + rand() * 1.1) * lifeScale,
          drag: 2.15,
          grav: G * 0.68,
          hue: 46,
          sat: 95,
          light: 74 + rand() * 12,
          size: 0.68 + rand() * 0.45,
          alpha: 0.86,
          glitter: true,
        });
      }
    } else if (type === "chrysanthemum") {
      boomScale = 1.1;
      const outer = Math.round(count * 0.57);
      const inner = count - outer;
      for (let i = 0; i < outer; i++) {
        const a = (i / outer) * TAU + (rand() - 0.5) * 0.16;
        const sp = R * (0.91 + rand() * 0.12) * (i % 6 === 0 ? 1.07 : 1);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (2.15 + rand() * 0.92) * lifeScale,
          drag: 0.91 + rand() * 0.1,
          grav: G * 1.03,
          hue: pickHue(i % 5 === 0 ? secondary : primary),
          sat: 93,
          light: 55 + rand() * 16,
          size: 1.38 + rand() * 0.72,
          alpha: 0.9,
        });
      }
      for (let i = 0; i < inner; i++) {
        const a = (i / inner) * TAU + 0.22 + (rand() - 0.5) * 0.22;
        const sp = R * (0.4 + rand() * 0.15);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.65 + rand() * 0.75) * lifeScale,
          drag: 1.13 + rand() * 0.12,
          grav: G * 0.96,
          hue: pickHue(secondary),
          sat: 92,
          light: 62 + rand() * 17,
          size: 1.12 + rand() * 0.65,
          alpha: 0.9,
        });
      }
      for (let i = 0; i < 22; i++) {
        const a = rand() * TAU;
        const sp = R * (0.24 + rand() * 0.48);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.7 + rand() * 1.2) * lifeScale,
          drag: 2.05,
          grav: G * 0.7,
          hue: pickHue(secondary),
          sat: 94,
          light: 76 + rand() * 12,
          size: 0.7 + rand() * 0.42,
          alpha: 0.86,
          glitter: true,
        });
      }
    } else if (type === "willow") {
      boomScale = 0.8;
      const n = Math.round(count * 0.68);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (rand() - 0.5) * 0.13;
        const sp = R * (0.34 + rand() * 0.45);
        S({
          vx: Math.cos(a) * sp * 1.04,
          vy: Math.sin(a) * sp * 0.72 - R * 0.018,
          life: (3.05 + rand() * 1.22) * lifeScale,
          drag: 1.9 + rand() * 0.16,
          grav: G * 1.58,
          hue: pickHue(primary),
          sat: 93,
          light: 58 + rand() * 16,
          size: 1.28 + rand() * 0.66,
          alpha: 0.82,
        });
      }
      for (let i = 0; i < 22; i++) {
        const a = rand() * TAU;
        const sp = R * (0.25 + rand() * 0.28);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.1 + rand() * 0.6) * lifeScale,
          drag: 1.75,
          grav: G * 1.1,
          hue: pickHue(secondary),
          sat: 92,
          light: 68 + rand() * 16,
          size: 1.1 + rand() * 0.55,
          alpha: 0.9,
        });
      }
      for (let i = 0; i < 26; i++) {
        const a = rand() * TAU;
        const sp = R * (0.18 + rand() * 0.42);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (2.3 + rand() * 1.4) * lifeScale,
          drag: 2.05,
          grav: G * 1.05,
          hue: 45,
          sat: 95,
          light: 76 + rand() * 10,
          size: 0.68 + rand() * 0.42,
          alpha: 0.86,
          glitter: true,
        });
      }
    } else if (type === "palm") {
      boomScale = 0.92;
      const arms = 11;
      for (let arm = 0; arm < arms; arm++) {
        const a = (arm / arms) * TAU + 0.18 + (rand() - 0.5) * 0.14;
        for (let k = 0; k < 3; k++) {
          const sp = R * (0.9 + rand() * 0.22) * (1 - k * 0.055);
          const aa = a + (k - 1) * 0.035;
          S({
            vx: Math.cos(aa) * sp,
            vy: Math.sin(aa) * sp,
            life: (2.15 + rand() * 0.86) * lifeScale,
            drag: 1.12 + rand() * 0.16,
            grav: G * 1.47,
            hue: pickHue(k === 1 ? secondary : primary),
            sat: 93,
            light: 61 + rand() * 15,
            size: 1.95 + rand() * 0.62,
            alpha: 0.95,
          });
        }
      }
      for (let i = 0; i < 26; i++) {
        const a = rand() * TAU;
        const sp = R * (0.25 + rand() * 0.33);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.2 + rand() * 0.7) * lifeScale,
          drag: 1.6,
          grav: G * 1.05,
          hue: pickHue(secondary),
          sat: 92,
          light: 68 + rand() * 16,
          size: 1.1 + rand() * 0.55,
          alpha: 0.9,
        });
      }
      for (let i = 0; i < 22; i++) {
        const a = rand() * TAU;
        const sp = R * (0.18 + rand() * 0.36);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (2.1 + rand() * 1.25) * lifeScale,
          drag: 2.1,
          grav: G * 0.9,
          hue: 46,
          sat: 95,
          light: 75 + rand() * 12,
          size: 0.68 + rand() * 0.42,
          alpha: 0.86,
          glitter: true,
        });
      }
    } else if (type === "ring") {
      boomScale = 0.88;
      const tilt = spec.tilt === undefined ? -0.32 : spec.tilt;
      const flat = spec.flat === undefined ? 0.46 : spec.flat;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const ringAt = (n, mag, sizeMul, lifeMul) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + (rand() - 0.5) * 0.03;
          const rx = Math.cos(a) * R * mag;
          const ry = Math.sin(a) * R * mag * flat;
          S({
            vx: rx * ct - ry * st,
            vy: rx * st + ry * ct,
            life: (1.45 + rand() * 0.6) * lifeMul * lifeScale,
            drag: 1.24 + rand() * 0.16,
            grav: G * 0.88,
            hue: pickHue(primary),
            sat: 93,
            light: 61 + rand() * 18,
            size: (1.28 + rand() * 0.68) * sizeMul,
            alpha: 0.94,
          });
        }
      };
      ringAt(Math.round(count * 0.52), 0.95, 1, 1);
      ringAt(Math.round(count * 0.21), 0.57, 0.86, 0.86);
      // four little satellite blossoms sitting on the outer ring
      for (let s = 0; s < 4; s++) {
        const ang = (s / 4) * TAU + Math.PI / 4;
        const rx = Math.cos(ang) * R * 0.95;
        const ry = Math.sin(ang) * R * 0.95 * flat;
        const bx = x + rx * ct - ry * st;
        const by = y + rx * st + ry * ct;
        for (let i = 0; i < 13; i++) {
          const a = rand() * TAU;
          const sp = R * (0.045 + rand() * 0.085);
          S({
            x: bx,
            y: by,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: (0.72 + rand() * 0.44) * lifeScale,
            drag: 1.8,
            grav: G * 0.8,
            hue: pickHue(secondary),
            sat: 92,
            light: 68 + rand() * 15,
            size: 1.05 + rand() * 0.45,
            alpha: 0.92,
          });
        }
      }
      for (let i = 0; i < 16; i++) {
        const a = rand() * TAU;
        const sp = R * (0.22 + rand() * 0.4);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.7 + rand() * 1.1) * lifeScale,
          drag: 2.05,
          grav: G * 0.68,
          hue: 46,
          sat: 94,
          light: 76 + rand() * 10,
          size: 0.68 + rand() * 0.4,
          alpha: 0.86,
          glitter: true,
        });
      }
    } else if (type === "heart") {
      boomScale = 0.9;
      const n = Math.round(count * 0.83);
      const heartLayer = (cnt, mag, offset) => {
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * TAU;
          const hx = 16 * Math.pow(Math.sin(a), 3);
          const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
          const jitter = 1 + (rand() - 0.5) * 0.055;
          const sp = R * 0.9 * mag * jitter;
          S({
            vx: (hx / 17) * sp,
            vy: (hy / 17) * sp,
            life: (1.4 + rand() * 0.62) * lifeScale,
            drag: 1.31 + rand() * 0.16,
            grav: G * 0.83,
            hue: pickHue(primary),
            sat: 93,
            light: 61 + rand() * 17,
            size: 1.15 + rand() * 0.68,
            alpha: 0.94,
            tw: rand() * TAU + offset,
          });
        }
      };
      heartLayer(n, 1, 0);
      heartLayer(Math.round(n * 0.29), 0.55, 1.7);
      for (let i = 0; i < 18; i++) {
        const a = rand() * TAU;
        const sp = R * (0.18 + rand() * 0.38);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.8 + rand() * 1.05) * lifeScale,
          drag: 2.05,
          grav: G * 0.68,
          hue: pickHue(secondary),
          sat: 94,
          light: 75 + rand() * 12,
          size: 0.68 + rand() * 0.45,
          alpha: 0.86,
          glitter: true,
        });
      }
    } else if (type === "crossette") {
      boomScale = 0.9;
      const n = Math.max(14, Math.round(count * 0.19));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (rand() - 0.5) * 0.22;
        const sp = R * (0.77 + rand() * 0.26);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.62 + rand() * 0.26) * lifeScale,
          drag: 0.84 + rand() * 0.1,
          grav: G * 0.76,
          hue: pickHue(primary),
          sat: 93,
          light: 64 + rand() * 14,
          size: 1.9 + rand() * 0.5,
          alpha: 0.96,
          twS: 3.6,
          splitAt: 0.52 + rand() * 0.16,
          splitSpeed: sp * 0.52,
          splitHues: secondary,
        });
      }
      for (let i = 0; i < 18; i++) {
        const a = rand() * TAU;
        const sp = R * (0.2 + rand() * 0.34);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.1 + rand() * 0.6) * lifeScale,
          drag: 1.6,
          grav: G * 0.8,
          hue: pickHue(secondary),
          sat: 92,
          light: 68 + rand() * 15,
          size: 1.05 + rand() * 0.5,
          alpha: 0.9,
        });
      }
    } else if (type === "crackle") {
      boomScale = 0.72;
      const n = Math.round(count * 0.82);
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU;
        const sp = R * (0.12 + Math.pow(rand(), 0.7) * 0.4);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (1.7 + rand() * 1.35) * lifeScale,
          drag: 2.25,
          grav: G * 0.92,
          hue: pickHue(i % 7 === 0 ? secondary : primary),
          sat: 93,
          light: 70 + rand() * 17,
          size: 0.68 + rand() * 0.48,
          alpha: 0.92,
          glitter: true,
        });
      }
      for (let i = 0; i < 22; i++) {
        const a = rand() * TAU;
        const sp = R * (0.28 + rand() * 0.34);
        S({
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: (0.85 + rand() * 0.5) * lifeScale,
          drag: 1.55,
          grav: G * 0.86,
          hue: pickHue(primary),
          sat: 92,
          light: 66 + rand() * 16,
          size: 1.1 + rand() * 0.5,
          alpha: 0.9,
        });
      }
    }

    if (WS.audio && WS.audio.boom) WS.audio.boom(boomScale * clamp(scale, 0.72, 1.25), pickHue(primary));
  }

  function splitCrossette(p) {
    const scale = clamp(E.W / 390, 0.86, 1.95);
    const base = rand() * TAU;
    for (let k = 0; k < 4; k++) {
      const a = base + (k / 4) * TAU + (rand() - 0.5) * 0.12;
      const sp = p.splitSpeed * (0.8 + rand() * 0.3);
      addSpark({
        x: p.x,
        y: p.y,
        px: p.x,
        py: p.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.66 + rand() * 0.23,
        drag: 1.72,
        grav: 33 * scale,
        hue: pickHue(p.splitHues),
        sat: 93,
        light: 64 + rand() * 15,
        size: 1.45 + rand() * 0.46,
        alpha: 0.95,
        twS: 4.5,
        kind: "cross-child",
      });
    }
    addFlash(p.x, p.y, 21 * scale, p.hue, 0.34, 0.17);
    if (WS.audio && WS.audio.sparkle && rand() < 0.4) WS.audio.sparkle(0.32);
  }

  /* ---------------------------------------------------------------------- */
  /*  Simulation                                                             */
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
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 21) p.trail.shift();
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
          const k = easeOut(age / p.travel);
          p.x = lerp(p.fromX, p.tx, k) + Math.sin(age * 8 + p.phase) * p.jitter * (1 - k);
          p.y = lerp(p.fromY, p.ty, k) + Math.cos(age * 7.2 + p.phase) * p.jitter * (1 - k);
        } else if (age < p.travel + p.hold) {
          p.x = p.tx + Math.sin(age * 1.5 + p.phase) * 0.2;
          p.y = p.ty + Math.cos(age * 1.25 + p.phase) * 0.2;
        } else {
          const u = clamp((age - p.travel - p.hold) / p.fade, 0, 1);
          const e = easeOut(u);
          p.x = p.tx + p.ox * e * 44;
          p.y = p.ty + p.oy * e * 36 - 24 * u * u;
        }
      }
    }

    for (let i = E.flashes.length - 1; i >= 0; i--) {
      const f = E.flashes[i];
      f.age += dt;
      if (f.age >= f.life) E.flashes.splice(i, 1);
    }
    for (let i = E.glows.length - 1; i >= 0; i--) {
      const g = E.glows[i];
      if (E.clock - g.birth > g.travel + g.hold + g.fade) E.glows.splice(i, 1);
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Rendering                                                              */
  /* ---------------------------------------------------------------------- */

  // Draws a mirror image of one ember in the lake, with a gentle shimmer.
  function mirrorEmber(ctx, x, y, px, py, p, a) {
    const view = WS.scene.getView ? WS.scene.getView() : { horizon: E.H * 0.75 };
    const refY = view.horizon + 4;
    const ry = refY + (refY - y) * 0.185;
    const rpy = refY + (refY - py) * 0.185;
    if (ry > E.H + 30 || rpy > E.H + 30) return;
    const wave = Math.sin(y * 0.04 + E.clock * 1.5) * 5 + Math.sin(x * 0.02 - E.clock * 0.8) * 2;
    const rx = E.W * 0.5 + (x - E.W * 0.5) * 0.86 + wave;
    const rpx = E.W * 0.5 + (px - E.W * 0.5) * 0.86 + wave;
    ctx.globalAlpha = a * 0.21;
    ctx.strokeStyle = p.rgb;
    ctx.lineWidth = Math.max(0.55, p.size * 0.85);
    ctx.beginPath();
    ctx.moveTo(rpx, rpy);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.globalAlpha = a * 0.26;
    ctx.fillStyle = p.rgbHi;
    ctx.fillRect(rx - p.size * 0.4, ry - p.size * 0.4, p.size * 0.8, p.size * 0.8);
  }

  function render(dt, time) {
    const renderStart = performance.now();
    const ctx = E.ctx;
    ctx.setTransform(E.dpr, 0, 0, E.dpr, 0, 0);

    // Long-exposure afterglow
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    const fade = 1 - Math.exp(-dt * (E.lowPower ? 2.2 : 2.85));
    ctx.fillStyle = "rgba(0,0,0," + fade.toFixed(4) + ")";
    ctx.fillRect(0, 0, E.W, E.H);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // soft flashes
    for (let i = 0; i < E.flashes.length; i++) {
      const f = E.flashes[i];
      const u = clamp(f.age / f.life, 0, 1);
      const a = Math.pow(1 - u, 1.8) * f.alpha;
      const rad = f.r * (0.58 + 0.52 * easeOut(u));
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
      g.addColorStop(0, hslCss(f.hue, 86, 92, a));
      g.addColorStop(0.28, hslCss(f.hue, 92, 75, a * 0.52));
      g.addColorStop(1, hslCss(f.hue, 88, 62, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rad, 0, TAU);
      ctx.fill();
    }

    // whisper-soft glow texture behind the written wishes
    for (let i = 0; i < E.glows.length; i++) {
      const g = E.glows[i];
      const age = E.clock - g.birth;
      if (age < g.travel * 0.5) continue;
      let ga = 1;
      if (age < g.travel + 0.25) ga = smooth((age - g.travel * 0.5) / (g.travel * 0.5 + 0.25));
      const end = g.travel + g.hold + g.fade;
      if (age > g.travel + g.hold) ga *= 1 - smooth((age - g.travel - g.hold) / g.fade);
      if (age > end) continue;
      ctx.globalAlpha = ga * 0.0045;
      ctx.drawImage(g.tex, g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
    }
    ctx.globalAlpha = 1;

    const ps = E.particles;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.x < -90 || p.x > E.W + 90 || p.y < -110 || p.y > E.H + 110) continue;
      if (p.type === "rocket") {
        const tr = p.trail;
        const glow = glowSprite(p.hue);
        ctx.globalAlpha = 0.42;
        ctx.drawImage(glow, p.x - 20, p.y - 20, 40, 40);
        ctx.globalAlpha = 1;
        for (let k = 1; k < tr.length; k++) {
          const a = Math.pow(k / tr.length, 1.45);
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = p.rgb;
          ctx.lineWidth = 0.75 + a * 1.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(tr[k - 1].x, tr[k - 1].y);
          ctx.lineTo(tr[k].x, tr[k].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = p.rgbHi;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.85, 0, TAU);
        ctx.fill();
        continue;
      }

      if (p.type === "text") {
        const age = p.age;
        let a;
        if (age < p.travel) a = smooth(age / 0.16);
        else if (age < p.travel + p.hold) a = 1;
        else a = 1 - smooth((age - p.travel - p.hold) / p.fade);
        const tw = 0.91 + 0.09 * Math.sin(time * p.twS + p.tw);
        a *= tw * p.alpha * 0.074;
        if (a <= 0.001) continue;
        const dx = p.x - p.px;
        const dy = p.y - p.py;
        const moving = dx * dx + dy * dy > 0.7;
        if (moving) {
          ctx.globalAlpha = a * 0.6;
          ctx.strokeStyle = p.rgb;
          ctx.lineWidth = p.size * 0.9;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = p.rgbHi;
        const hs = p.size * 0.6;
        if (p.spark) {
          ctx.fillRect(p.x - hs * 2.6, p.y - 0.5, hs * 5.2, 1);
          ctx.fillRect(p.x - 0.5, p.y - hs * 2.6, 1, hs * 5.2);
          ctx.fillRect(p.x - hs * 0.8, p.y - hs * 0.8, hs * 1.6, hs * 1.6);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, hs, 0, TAU);
          ctx.fill();
        }
        if (p.reflect && !E.lowPower && i % 3 === 0) {
          ctx.globalAlpha = a * 0.22;
          ctx.strokeStyle = p.rgb;
          ctx.lineWidth = p.size * 0.9;
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        continue;
      }

      const u = p.age / p.life;
      const fadeIn = clamp(p.age / 0.03, 0, 1);
      const tail = clamp((p.life - p.age) / Math.min(0.48, p.life * 0.3), 0, 1);
      let tw;
      if (p.glitter) {
        tw = 0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(time * p.twS * 3.2 + p.tw), 3.2);
      } else {
        tw = 0.76 + 0.24 * Math.sin(time * p.twS + p.tw);
      }
      const a = p.alpha * fadeIn * tail * tw;
      if (a <= 0.006) continue;
      const dx = p.x - p.px;
      const dy = p.y - p.py;
      const speed2 = dx * dx + dy * dy;

      if (p.kind !== "trail") {
        const gs = Math.max(8, p.size * 6.0);
        ctx.globalAlpha = Math.min(1, a * 0.23);
        ctx.drawImage(glowSprite(p.hue), p.x - gs / 2, p.y - gs / 2, gs, gs);
      }
      if (speed2 > 0.035) {
        ctx.globalAlpha = Math.min(1, a * 0.84);
        ctx.strokeStyle = p.rgb;
        ctx.lineWidth = p.size * 0.9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = p.rgbHi;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.45, p.size * (0.46 + 0.16 * (1 - u))), 0, TAU);
      ctx.fill();

      if (p.reflect && !E.lowPower && p.kind !== "trail" && i % 2 === 0 && p.x > 20 && p.x < E.W - 20) {
        mirrorEmber(ctx, p.x, p.y, p.px, p.py, p, a);
      }
    }
    ctx.restore();
    E.renderCostAvg = E.renderCostAvg * 0.95 + (performance.now() - renderStart) * 0.05;
  }

  /* ---------------------------------------------------------------------- */
  /*  One continuous premiere                                                */
  /* ---------------------------------------------------------------------- */

  const SHOW = {
    id: "starlight-premiere",
    name: "星雪终章",
    duration: 32.3,
    build(api) {
      const shell = (t, spec) => api.shell(t, spec);

      /* ── Prologue: the tree opens into a galaxy ─────────────────────── */
      api.caption(0.0, "PROLOGUE", "序章 · 星光为你而来");
      shell(0.08, { type: "peony", x: 0.25, y: 0.2, hues: COLORS.gold, hues2: COLORS.ivory, radius: 126, count: 152, flight: 0.92 });
      shell(0.22, { type: "peony", x: 0.74, y: 0.2, hues: COLORS.blush, hues2: COLORS.gold, radius: 118, count: 144, flight: 0.92 });
      shell(0.38, { type: "chrysanthemum", x: 0.5, y: 0.238, hues: COLORS.gold, hues2: COLORS.rose, radius: 148, count: 184, flight: 0.96 });
      shell(0.62, { type: "ring", x: 0.18, y: 0.355, hues: COLORS.lav, hues2: COLORS.ice, radius: 90, count: 100, flight: 0.88, tilt: -0.38 });
      shell(0.8, { type: "heart", x: 0.82, y: 0.33, hues: COLORS.rose, hues2: COLORS.gold, radius: 84, count: 106, flight: 0.86 });
      shell(0.98, { type: "crossette", x: 0.5, y: 0.255, hues: COLORS.gold, hues2: COLORS.lav, radius: 118, count: 114, flight: 0.86 });
      shell(1.12, { type: "palm", x: 0.72, y: 0.285, hues: COLORS.gold, hues2: COLORS.blush, radius: 88, count: 86, flight: 0.82 });
      shell(1.12, { type: "palm", x: 0.265, y: 0.3, hues: COLORS.gold, hues2: COLORS.ivory, radius: 84, count: 82, flight: 0.8 });
      api.dissolve(1.24, 1, 0.92, true);
      shell(1.55, { type: "crackle", x: 0.24, y: 0.44, hues: COLORS.gold, hues2: COLORS.blush, radius: 66, count: 146, flight: 0.82 });
      shell(1.65, { type: "crackle", x: 0.76, y: 0.43, hues: COLORS.blush, hues2: COLORS.gold, radius: 64, count: 146, flight: 0.8 });
      shell(1.9, { type: "heart", x: 0.5, y: 0.445, hues: COLORS.lav, hues2: COLORS.ice, radius: 62, count: 78, flight: 0.74 });

      /* ── Chapter I: 平安喜乐 ──────────────────────────────────────────── */
      api.caption(4.72, "CHAPTER I", "第一章 · 平安喜乐");
      api.text(4.95, "平安喜乐", { y: 0.318, hues: [338, 44], hold: 1.9, travel: 0.9, fade: 0.96, count: 1280 });
      shell(5.55, { type: "peony", x: 0.14, y: 0.5, hues: COLORS.lav, hues2: COLORS.ice, radius: 52, count: 56, flight: 0.7 });
      shell(5.78, { type: "peony", x: 0.86, y: 0.49, hues: COLORS.gold, hues2: COLORS.blush, radius: 52, count: 56, flight: 0.7 });
      shell(6.42, { type: "ring", x: 0.115, y: 0.46, hues: COLORS.rose, hues2: COLORS.gold, radius: 48, count: 54, flight: 0.67, flat: 0.42 });
      shell(6.6, { type: "ring", x: 0.885, y: 0.46, hues: COLORS.ice, hues2: COLORS.lav, radius: 48, count: 54, flight: 0.67, flat: 0.42 });
      shell(7.2, { type: "peony", x: 0.155, y: 0.515, hues: COLORS.gold, hues2: COLORS.gold, radius: 50, count: 58, flight: 0.68 });
      shell(7.38, { type: "peony", x: 0.845, y: 0.515, hues: COLORS.blush, hues2: COLORS.gold, radius: 50, count: 58, flight: 0.68 });

      /* ── Chapter II: 万事胜意 ─────────────────────────────────────────── */
      shell(8.68, { type: "chrysanthemum", x: 0.3, y: 0.25, hues: COLORS.ice, hues2: COLORS.lav, radius: 126, count: 156, flight: 0.86 });
      shell(8.84, { type: "chrysanthemum", x: 0.7, y: 0.25, hues: COLORS.rose, hues2: COLORS.lav, radius: 124, count: 152, flight: 0.86 });
      shell(9.1, { type: "ring", x: 0.5, y: 0.295, hues: COLORS.lav, hues2: COLORS.ice, radius: 116, count: 116, flight: 0.86, tilt: 0.52 });
      shell(9.2, { type: "crossette", x: 0.18, y: 0.34, hues: COLORS.gold, hues2: COLORS.rose, radius: 88, count: 90, flight: 0.82 });
      shell(9.32, { type: "crossette", x: 0.82, y: 0.34, hues: COLORS.ice, hues2: COLORS.lav, radius: 88, count: 90, flight: 0.82 });
      shell(9.38, { type: "palm", x: 0.29, y: 0.365, hues: COLORS.gold, hues2: COLORS.ivory, radius: 88, count: 76, flight: 0.8, lifeScale: 0.86 });
      shell(9.5, { type: "peony", x: 0.5, y: 0.22, hues: COLORS.coral, hues2: COLORS.rose, radius: 104, count: 124, flight: 0.82 });
      shell(9.62, { type: "palm", x: 0.71, y: 0.36, hues: COLORS.gold, hues2: COLORS.blush, radius: 88, count: 76, flight: 0.82, lifeScale: 0.86 });

      api.caption(12.35, "CHAPTER II", "第二章 · 万事胜意");
      api.text(12.6, "万事胜意", { y: 0.318, hues: [278, 44], hold: 1.9, travel: 0.88, fade: 0.96, count: 1280 });
      shell(13.2, { type: "peony", x: 0.14, y: 0.5, hues: COLORS.lav, hues2: COLORS.ice, radius: 52, count: 56, flight: 0.68 });
      shell(13.4, { type: "peony", x: 0.86, y: 0.49, hues: COLORS.rose, hues2: COLORS.gold, radius: 52, count: 56, flight: 0.68 });
      shell(14.05, { type: "heart", x: 0.155, y: 0.505, hues: COLORS.rose, hues2: COLORS.blush, radius: 32, count: 46, flight: 0.68 });
      shell(14.22, { type: "heart", x: 0.845, y: 0.505, hues: COLORS.gold, hues2: COLORS.blush, radius: 32, count: 46, flight: 0.68 });
      shell(14.9, { type: "ring", x: 0.12, y: 0.46, hues: COLORS.ice, hues2: COLORS.lav, radius: 48, count: 54, flight: 0.66, flat: 0.42 });
      shell(15.07, { type: "ring", x: 0.88, y: 0.46, hues: COLORS.lav, hues2: COLORS.rose, radius: 48, count: 54, flight: 0.66, flat: 0.42 });
      shell(15.52, { type: "peony", x: 0.15, y: 0.515, hues: COLORS.gold, hues2: COLORS.gold, radius: 52, count: 58, flight: 0.68 });
      shell(15.68, { type: "peony", x: 0.85, y: 0.515, hues: COLORS.coral, hues2: COLORS.rose, radius: 52, count: 58, flight: 0.68 });

      /* ── Interlude: a star-river of shells ───────────────────────────── */
      api.caption(16.05, "INTERLUDE", "第三章 · 星河献礼");
      shell(16.1, { type: "palm", x: 0.22, y: 0.27, hues: COLORS.gold, hues2: COLORS.ivory, radius: 92, count: 80, flight: 0.86, lifeScale: 0.86 });
      shell(16.22, { type: "palm", x: 0.78, y: 0.27, hues: COLORS.gold, hues2: COLORS.blush, radius: 92, count: 80, flight: 0.86, lifeScale: 0.86 });
      shell(16.36, { type: "chrysanthemum", x: 0.5, y: 0.26, hues: COLORS.gold, hues2: COLORS.rose, radius: 148, count: 178, flight: 0.9, lifeScale: 0.82 });
      shell(16.56, { type: "crossette", x: 0.28, y: 0.36, hues: COLORS.lav, hues2: COLORS.ice, radius: 92, count: 94, flight: 0.82 });
      shell(16.68, { type: "crossette", x: 0.72, y: 0.36, hues: COLORS.rose, hues2: COLORS.gold, radius: 92, count: 94, flight: 0.82 });
      shell(16.88, { type: "ring", x: 0.5, y: 0.36, hues: COLORS.ice, hues2: COLORS.lav, radius: 106, count: 110, flight: 0.82, tilt: -0.46 });
      shell(17.02, { type: "peony", x: 0.5, y: 0.205, hues: COLORS.rose, hues2: COLORS.blush, radius: 112, count: 126, flight: 0.82 });
      shell(17.2, { type: "crackle", x: 0.22, y: 0.43, hues: COLORS.gold, hues2: COLORS.blush, radius: 62, count: 130, flight: 0.76, lifeScale: 0.88 });
      shell(17.32, { type: "crackle", x: 0.78, y: 0.43, hues: COLORS.blush, hues2: COLORS.gold, radius: 62, count: 130, flight: 0.76, lifeScale: 0.88 });

      /* ── Finale I: 圣诞快乐 ───────────────────────────────────────────── */
      api.caption(19.72, "FINALE", "终章 · 最后一束光");
      api.text(20.0, "圣诞快乐", { y: 0.322, hues: [44, 338], hold: 1.55, travel: 0.86, fade: 0.94, count: 1240 });
      shell(20.85, { type: "peony", x: 0.14, y: 0.5, hues: COLORS.gold, hues2: COLORS.blush, radius: 52, count: 56, flight: 0.68 });
      shell(21.08, { type: "peony", x: 0.86, y: 0.49, hues: COLORS.rose, hues2: COLORS.gold, radius: 52, count: 56, flight: 0.68 });
      shell(21.75, { type: "ring", x: 0.12, y: 0.46, hues: COLORS.rose, hues2: COLORS.blush, radius: 46, count: 52, flight: 0.65, flat: 0.42 });
      shell(21.92, { type: "ring", x: 0.88, y: 0.46, hues: COLORS.ice, hues2: COLORS.lav, radius: 46, count: 52, flight: 0.65, flat: 0.42 });
      shell(22.55, { type: "heart", x: 0.16, y: 0.515, hues: COLORS.rose, hues2: COLORS.blush, radius: 30, count: 44, flight: 0.64 });
      shell(22.72, { type: "heart", x: 0.84, y: 0.515, hues: COLORS.gold, hues2: COLORS.blush, radius: 30, count: 44, flight: 0.64 });
      shell(23.15, { type: "peony", x: 0.15, y: 0.53, hues: COLORS.gold, hues2: COLORS.gold, radius: 46, count: 50, flight: 0.62 });
      shell(23.3, { type: "peony", x: 0.85, y: 0.53, hues: COLORS.rose, hues2: COLORS.gold, radius: 46, count: 50, flight: 0.62 });

      /* ── Finale II: the only name, the only dedication ───────────────── */
      api.caption(23.72, "FINALE", "终章 · 所有星光都指向你");
      api.text(23.95, REVEAL_NAME, { y: 0.274, hues: [44, 338], hold: 2.65, travel: 0.9, fade: 1.05, count: 1320, widthFrac: 0.76 });
      api.text(24.85, "just for you", { font: "script", y: 0.386, hues: [42, 348], hold: 2.6, travel: 0.78, fade: 1.0, count: 1620, widthFrac: 0.7 });
      shell(24.25, { type: "peony", x: 0.065, y: 0.52, hues: COLORS.gold, hues2: COLORS.gold, radius: 38, count: 42, flight: 0.62 });
      shell(24.42, { type: "peony", x: 0.935, y: 0.52, hues: COLORS.blush, hues2: COLORS.gold, radius: 38, count: 42, flight: 0.62 });
      shell(25.55, { type: "peony", x: 0.07, y: 0.53, hues: COLORS.lav, hues2: COLORS.rose, radius: 36, count: 40, flight: 0.62 });
      shell(25.7, { type: "peony", x: 0.93, y: 0.53, hues: COLORS.rose, hues2: COLORS.gold, radius: 36, count: 40, flight: 0.62 });
      shell(26.85, { type: "ring", x: 0.08, y: 0.52, hues: COLORS.lav, hues2: COLORS.ice, radius: 36, count: 42, flight: 0.6, flat: 0.42 });
      shell(27.0, { type: "ring", x: 0.92, y: 0.52, hues: COLORS.gold, hues2: COLORS.blush, radius: 36, count: 42, flight: 0.6, flat: 0.42 });

      /* ── Epilogue: the tree comes home ────────────────────────────────── */
      api.dissolve(28.55, 0, 1.3, false);
      api.pulse(29.25);
      api.caption(29.55, "EPILOGUE", "尾声 · 星光归位");
      api.reveal(29.55);
      shell(29.3, { type: "peony", x: 0.16, y: 0.32, hues: COLORS.gold, hues2: COLORS.blush, radius: 58, count: 66, flight: 0.68 });
      shell(29.46, { type: "peony", x: 0.84, y: 0.32, hues: COLORS.rose, hues2: COLORS.gold, radius: 58, count: 66, flight: 0.68 });
      shell(29.74, { type: "palm", x: 0.1, y: 0.36, hues: COLORS.gold, hues2: COLORS.gold, radius: 64, count: 60, flight: 0.68, lifeScale: 0.78 });
      shell(29.88, { type: "palm", x: 0.9, y: 0.36, hues: COLORS.blush, hues2: COLORS.gold, radius: 64, count: 60, flight: 0.68, lifeScale: 0.78 });
      shell(30.18, { type: "ring", x: 0.24, y: 0.5, hues: COLORS.lav, hues2: COLORS.ice, radius: 44, count: 52, flight: 0.64, flat: 0.42 });
      shell(30.32, { type: "ring", x: 0.76, y: 0.5, hues: COLORS.gold, hues2: COLORS.blush, radius: 44, count: 52, flight: 0.64, flat: 0.42 });
      shell(30.58, { type: "peony", x: 0.2, y: 0.22, hues: COLORS.blush, hues2: COLORS.gold, radius: 46, count: 54, flight: 0.62 });
      shell(30.72, { type: "peony", x: 0.8, y: 0.22, hues: COLORS.gold, hues2: COLORS.ivory, radius: 46, count: 54, flight: 0.62 });
      shell(31.0, { type: "heart", x: 0.25, y: 0.52, hues: COLORS.rose, hues2: COLORS.blush, radius: 34, count: 48, flight: 0.62 });
      shell(31.14, { type: "heart", x: 0.75, y: 0.52, hues: COLORS.gold, hues2: COLORS.blush, radius: 34, count: 48, flight: 0.62 });
    },
  };

  /* ---------------------------------------------------------------------- */
  /*  Timeline                                                               */
  /* ---------------------------------------------------------------------- */

  function makeApi() {
    const active = E.active;
    const push = (t, fn) => active.events.push({ t, fn });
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
      reveal(t) {
        push(t, () => {
          if (E.hooks.onReveal) E.hooks.onReveal({ name: REVEAL_NAME });
          if (WS.audio && WS.audio.swoon) WS.audio.swoon();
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
    E.clock += dt;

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
        E.finishAt = ts + 2600;
      }
    }

    updateParticles(dt);
    render(dt, ts / 1000);

    const hasLife = E.active || E.particles.length > 0 || E.flashes.length > 0 || E.glows.length > 0;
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
    E.particles.length = 0;
    E.flashes.length = 0;
    E.glows.length = 0;
    const fx = E.ctx;
    if (fx && E.canvas) {
      fx.save();
      fx.setTransform(1, 0, 0, 1, 0, 0);
      fx.clearRect(0, 0, E.canvas.width, E.canvas.height);
      fx.restore();
    }
    const def = SHOW;
    const number = 1;
    E.active = { def, number, elapsed: 0, events: [], ei: 0, ended: false };
    SHOW.build(makeApi());
    E.active.events.sort((a, b) => a.t - b.t);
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
        if (p.trail) for (const pt of p.trail) {
          pt.x *= sx;
          pt.y *= sy;
        }
      }
      for (const f of E.flashes) {
        f.x *= sx;
        f.y *= sy;
        f.r *= Math.min(sx, sy);
      }
      for (const g of E.glows) {
        g.x *= sx;
        g.y *= sy;
        g.w *= sx;
        g.h *= sy;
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
      const tp = E.particles.find((p) => p.type === "text");
      return {
        active: E.active ? { name: E.active.def.name, elapsed: E.active.elapsed, number: E.active.number } : null,
        particles: E.particles.length,
        flashes: E.flashes.length,
        glows: E.glows.length,
        running: E.running,
        clock: E.clock,
        width: E.W,
        height: E.H,
        renderCostAvg: E.renderCostAvg,
        textSample: tp
          ? {
              x: tp.x,
              y: tp.y,
              tx: tp.tx,
              ty: tp.ty,
              size: tp.size,
              alpha: tp.alpha,
              age: tp.age,
              travel: tp.travel,
              hold: tp.hold,
              rgbHi: tp.rgbHi,
            }
          : null,
      };
    },
  };
})();
