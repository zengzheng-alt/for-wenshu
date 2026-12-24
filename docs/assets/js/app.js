/*!
 * Just for You — app.js
 * Opening ritual, one continuous star-snow premiere, the final name reveal,
 * a letter, and sound. Photos, QR codes and sharing are intentionally absent.
 */
(function () {
  "use strict";

  const WS = window.WenShu;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const MUTE_KEY = "just-for-you-sound-v1";
  const NAME = "谢雯姝";
  const GENERIC_TITLE = "Just for You · 今晚星光为你而下";
  const GENERIC_DESC = "一份只为你准备的星雪圣诞夜：会下雪，会放烟花，会在故事的最后把整片星光都送给你。";
  const REVEALED_TITLE = NAME + " · Just for You";
  const REVEALED_DESC = "今晚的星光只为你而来。谢雯姝，圣诞快乐。";

  const app = {
    soundOn: true,
    opening: false,
    opened: false,
    revealed: false,
    starting: false,
    currentShow: null,
    fontsPromise: null,
    els: {},
  };

  /* ---------------------------------------------------------------------- */
  /*  Small utilities                                                        */
  /* ---------------------------------------------------------------------- */

  function readSound() {
    try {
      return window.localStorage.getItem(MUTE_KEY) !== "0";
    } catch (_) {
      return true;
    }
  }

  function persistSound() {
    try {
      window.localStorage.setItem(MUTE_KEY, app.soundOn ? "1" : "0");
    } catch (_) {}
  }

  function setMeta(title, desc) {
    document.title = title;
    const md = $('meta[name="description"]');
    if (md) md.setAttribute("content", desc);
  }

  function toast(message, ms) {
    const el = app.els.globalToast;
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-show");
    clearTimeout(el._toastTimer);
    el._toastTimer = setTimeout(() => el.classList.remove("is-show"), ms || 2200);
  }

  function openDialog(dialog) {
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") {
      try {
        dialog.showModal();
        return;
      } catch (_) {}
    }
    dialog.setAttribute("open", "");
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
  }

  function bindDialog(dialog) {
    if (!dialog) return;
    $$("[data-close]", dialog).forEach((btn) =>
      btn.addEventListener("click", () => closeDialog(dialog))
    );
    dialog.addEventListener("click", (ev) => {
      if (ev.target === dialog) closeDialog(dialog);
    });
    dialog.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") closeDialog(dialog);
    });
  }

  function animateCaption() {
    const meta = $(".show-caption-meta", app.els.showCaption);
    if (!meta || typeof meta.animate !== "function") return;
    meta.animate(
      [
        { opacity: 0.3, transform: "translateY(4px) scale(.985)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 440, easing: "cubic-bezier(.2,.8,.2,1)" }
    );
  }

  function prepareFonts() {
    if (app.fontsPromise) return app.fontsPromise;
    app.fontsPromise = (async () => {
      if (!document.fonts) return;
      try {
        await Promise.all([
          document.fonts.load('700 220px "WenShu Serif"', "平安喜乐万事胜意圣诞快乐谢雯姝"),
          document.fonts.load('500 100px "WenShu Serif"', "今晚，星光为你而下愿每一束光都奔你而来"),
          document.fonts.load('400 126px "WenShu Script"', "just for you"),
        ]);
        await document.fonts.ready;
      } catch (_) {}
    })();
    return app.fontsPromise;
  }

  /* ---------------------------------------------------------------------- */
  /*  Opening ritual + sound                                                 */
  /* ---------------------------------------------------------------------- */

  function setSoundUi() {
    const btn = app.els.soundBtn;
    btn.setAttribute("aria-pressed", app.soundOn ? "true" : "false");
    btn.setAttribute("aria-label", app.soundOn ? "关闭声音" : "开启声音");
    btn.classList.toggle("is-on", app.soundOn);
  }

  function openGift() {
    if (app.opening || app.opened) return;
    app.opening = true;
    app.opened = true;
    prepareFonts();

    // iOS requires creation/resume of the AudioContext inside a user gesture.
    try {
      WS.audio.init({ enabled: app.soundOn });
      WS.audio.start();
      if (!app.soundOn) WS.audio.setEnabled(false);
    } catch (_) {}

    document.body.classList.add("is-open");
    app.els.ui.removeAttribute("inert");
    WS.scene.startIntro();

    setTimeout(() => {
      app.els.cover.hidden = true;
      app.els.cover.setAttribute("aria-hidden", "true");
      app.els.fireworksBtn.focus({ preventScroll: true });
    }, 1120);
    setTimeout(() => {
      app.opening = false;
    }, 1300);
  }

  function toggleSound() {
    app.soundOn = !app.soundOn;
    persistSound();
    if (!WS.audio.isStarted()) {
      WS.audio.init({ enabled: app.soundOn });
      WS.audio.start();
      if (!app.soundOn) WS.audio.setEnabled(false);
    } else {
      WS.audio.setEnabled(app.soundOn);
    }
    setSoundUi();
    toast(app.soundOn ? "声音已开启 · 今夜的音乐只为你" : "已静音", 1600);
  }

  /* ---------------------------------------------------------------------- */
  /*  The premiere + the final reveal                                        */
  /* ---------------------------------------------------------------------- */

  function resetRevealForShow() {
    app.revealed = false;
    document.body.classList.remove("is-revealed");
    app.els.heroFinal.innerHTML = "";
    app.els.hero.setAttribute("aria-label", "今晚的星光祝福");
    setMeta(GENERIC_TITLE, GENERIC_DESC);
  }

  function revealName() {
    app.revealed = true;
    document.body.classList.add("is-revealed");
    app.els.heroFinal.innerHTML =
      '<p class="hero-kicker"><span></span>A CHRISTMAS GIFT FOR YOU<span></span></p>' +
      '<h1 class="hero-name">' +
      NAME +
      "</h1>" +
      '<p class="hero-script">just for you</p>';
    app.els.hero.setAttribute("aria-label", NAME + "，just for you");
    setMeta(REVEALED_TITLE, REVEALED_DESC);
  }

  async function startFireworks() {
    if (app.currentShow || app.starting || app.els.fireworksBtn.getAttribute("aria-disabled") === "true") {
      if (!app.starting) toast("星雪正在绽放，等这一幕落幕再为你重演", 2200);
      return;
    }
    if (!app.opened) return;
    app.starting = true;
    await prepareFonts();
    app.starting = false;
    if (app.currentShow) return;
    const started = WS.fireworks.trigger();
    if (!started) toast("星光正在赶来的路上，再轻触一次", 1800);
  }

  function onShowStart() {
    resetRevealForShow();
    app.currentShow = true;
    document.body.classList.add("is-showing");
    app.els.fireworksBtn.setAttribute("aria-disabled", "true");
    app.els.fireworksLabel.textContent = "星雪正在绽放";
    app.els.showIndex.textContent = "PROLOGUE";
    app.els.showCaptionText.textContent = "序章 · 星光为你而来";
    animateCaption();
  }

  function onShowCaption({ index, text }) {
    app.els.showIndex.textContent = index;
    app.els.showCaptionText.textContent = text;
    animateCaption();
  }

  function onShowEnd() {
    app.currentShow = null;
    document.body.classList.remove("is-showing");
    app.els.fireworksBtn.setAttribute("aria-disabled", "false");
    app.els.fireworksLabel.textContent = "再看一次";
  }

  /* ---------------------------------------------------------------------- */
  /*  Boot                                                                   */
  /* ---------------------------------------------------------------------- */

  function bindUi() {
    app.els.openBtn.addEventListener("click", openGift);
    app.els.soundBtn.addEventListener("click", toggleSound);
    app.els.fireworksBtn.addEventListener("click", startFireworks);
    app.els.letterBtn.addEventListener("click", () => openDialog(app.els.letterDialog));
    bindDialog(app.els.letterDialog);
  }

  function boot() {
    app.els = {
      cover: $("#cover"),
      ui: $("#ui"),
      openBtn: $("#openBtn"),
      soundBtn: $("#soundBtn"),
      fireworksBtn: $("#fireworksBtn"),
      fireworksLabel: $("#fireworksLabel"),
      letterBtn: $("#letterBtn"),
      stageHint: $("#stageHint"),
      hero: $(".hero"),
      heroFinal: $(".hero-final"),
      showCaption: $("#showCaption"),
      showIndex: $("#showIndex"),
      showCaptionText: $("#showCaptionText"),
      letterDialog: $("#letterDialog"),
      globalToast: $("#globalToast"),
    };

    app.soundOn = readSound();
    setSoundUi();
    if (window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      app.els.stageHint.textContent = "拖动旋转圣诞树 · 轻触树身有惊喜";
    }
    prepareFonts();
    try {
      WS.audio.init({ enabled: app.soundOn });
    } catch (_) {}

    WS.scene.init($("#sceneCanvas"), {
      onSparkle: () => {
        if (WS.audio && WS.audio.sparkle) WS.audio.sparkle(0.42);
      },
      onIntroComplete: () => {
        if (WS.audio && WS.audio.sparkle) WS.audio.sparkle(0.95);
      },
    });

    WS.fireworks.init($("#fxCanvas"), {
      onShowStart,
      onCaption: onShowCaption,
      onShowEnd,
      onReveal: revealName,
    });

    bindUi();
    document.documentElement.dataset.ready = "true";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  WS.app = {
    getState() {
      return {
        opened: app.opened,
        show: app.currentShow ? 1 : null,
        soundOn: app.soundOn,
        revealed: app.revealed,
      };
    },
  };
})();
