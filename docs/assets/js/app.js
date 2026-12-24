/*!
 * For Wenshu — app.js
 * The gift wrapper: opening ritual, cards, local photo uploads, letter,
 * share sheet, poster export and sound toggle.
 */
(function () {
  "use strict";

  const WS = window.WenShu;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const PHOTO_KEY = "wenshu-xmas-photos-v1";
  const MUTE_KEY = "wenshu-xmas-sound-v1";
  const isWeChat = /MicroMessenger/i.test(navigator.userAgent || "");

  const app = {
    photos: [null, null, null, null, null],
    soundOn: true,
    opening: false,
    opened: false,
    currentShow: null,
    pendingSlot: 0,
    photoBusy: false,
    posterDirty: true,
    posterObjectUrl: "",
    posterDataUrl: "",
    posterToken: 0,
    qrImg: null,
    qrAttempted: false,
    els: {},
  };

  /* ---------------------------------------------------------------------- */
  /*  Storage                                                                */
  /* ---------------------------------------------------------------------- */

  function validPhoto(v) {
    return typeof v === "string" && v.indexOf("data:image/") === 0 && v.length < 1500000;
  }

  function readPhotos() {
    const empty = [null, null, null, null, null];
    try {
      const raw = window.localStorage.getItem(PHOTO_KEY);
      if (!raw) return empty;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return empty;
      return Array.from({ length: 5 }, (_, i) => (validPhoto(arr[i]) ? arr[i] : null));
    } catch (_) {
      return empty;
    }
  }

  function persistPhotos() {
    try {
      window.localStorage.setItem(PHOTO_KEY, JSON.stringify(app.photos));
      return true;
    } catch (_) {
      return false;
    }
  }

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

  /* ---------------------------------------------------------------------- */
  /*  Toast + dialog helpers                                                 */
  /* ---------------------------------------------------------------------- */

  function toast(message, host, ms) {
    const dlg = host || document.querySelector("dialog[open]");
    let el = dlg ? dlg.querySelector("[data-toast]") : null;
    if (!el) el = app.els.globalToast;
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-show");
    clearTimeout(el._toastTimer);
    el._toastTimer = setTimeout(() => el.classList.remove("is-show"), ms || 2200);
  }

  function openDialog(dialog) {
    if (!dialog || dialog.open) return;
    const other = document.querySelector("dialog[open]");
    if (other) closeDialog(other);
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
    // Native <dialog> handles Escape; this also covers the fallback.
    dialog.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") closeDialog(dialog);
    });
  }

  function animateCaption() {
    const meta = $(".show-caption-meta", app.els.showCaption);
    if (!meta || typeof meta.animate !== "function") return;
    meta.animate(
      [
        { opacity: 0.35, transform: "translateY(4px) scale(.985)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" }
    );
  }

  /* ---------------------------------------------------------------------- */
  /*  Opening ritual                                                         */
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

    // Must be called directly inside the tap handler for iOS audio unlock.
    try {
      WS.audio.init({ enabled: app.soundOn });
      WS.audio.start();
      if (!app.soundOn) WS.audio.setEnabled(false);
    } catch (_) {}

    document.body.classList.add("is-open");
    app.els.ui.removeAttribute("inert");
    WS.scene.startIntro();

    window.setTimeout(() => {
      app.els.cover.hidden = true;
      app.els.cover.setAttribute("aria-hidden", "true");
      app.els.fireworksBtn.focus({ preventScroll: true });
    }, 1150);
    window.setTimeout(() => {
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
    toast(app.soundOn ? "声音已开启 · 今夜的音乐只为你" : "已静音", null, 1600);
  }

  /* ---------------------------------------------------------------------- */
  /*  Firework show UI                                                       */
  /* ---------------------------------------------------------------------- */

  function startFireworks() {
    if (app.currentShow || app.els.fireworksBtn.getAttribute("aria-disabled") === "true") {
      toast("这一场还在绽放，等它落下再为你放下一场", null, 2200);
      return;
    }
    if (!app.opened) return;
    const started = WS.fireworks.trigger();
    if (!started) toast("烟花正在赶来的路上，再轻触一次", null, 1800);
  }

  function onShowStart({ def, number }) {
    app.currentShow = { def, number };
    document.body.classList.add("is-showing");
    app.els.fireworksBtn.setAttribute("aria-disabled", "true");
    app.els.fireworksLabel.textContent = "烟花绽放中";
    app.els.showIndex.textContent = "WISH · " + String(number).padStart(2, "0");
    app.els.showCaptionText.textContent = "第 " + number + " 场 · " + def.name;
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
    app.els.fireworksLabel.textContent = "再放一场烟花";
  }

  /* ---------------------------------------------------------------------- */
  /*  Photo cards                                                            */
  /* ---------------------------------------------------------------------- */

  function renderSlotGrid() {
    const grid = app.els.slotGrid;
    if (!grid) return;
    grid.replaceChildren();
    WS.CARD_META.forEach((meta, i) => {
      const photo = app.photos[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slot" + (photo ? " is-uploaded" : "");
      btn.dataset.slot = String(i);

      const art = document.createElement("span");
      art.className = "slot-art";
      if (photo) {
        const img = document.createElement("img");
        img.src = photo;
        img.alt = "";
        img.draggable = false;
        art.appendChild(img);
      } else {
        art.innerHTML = WS.renderCardArt(i);
      }
      const badge = document.createElement("span");
      badge.className = "edit-badge";
      badge.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 3.7-.8L18 8.9a2.2 2.2 0 0 0-3.1-3.1L4.6 16 4 20Z"/><path d="m13.7 7.1 3.2 3.2"/></svg>';
      art.appendChild(badge);

      const label = document.createElement("span");
      label.className = "slot-label";
      label.textContent = photo
        ? "照片 " + String(i + 1).padStart(2, "0") + " · " + meta.slotLabel
        : "卡片 " + String(i + 1).padStart(2, "0") + " · " + meta.slotLabel;

      btn.append(art, label);
      btn.setAttribute(
        "aria-label",
        photo
          ? "第 " + (i + 1) + " 张卡片已换成照片，点按更换"
          : "第 " + (i + 1) + " 张卡片，" + meta.label + "，点按从相册选择"
      );
      btn.addEventListener("click", () => {
        app.pendingSlot = i;
        app.els.photoInput.value = "";
        app.els.photoInput.click();
      });
      grid.appendChild(btn);
    });
  }

  function openPhotos(slot) {
    if (typeof slot === "number") app.pendingSlot = slot;
    renderSlotGrid();
    openDialog(app.els.photosDialog);
  }

  function loadImageFromUrl(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("decode"));
      img.src = url;
    });
  }

  async function compressPhoto(file) {
    if (!file) throw new Error("decode");
    const isImageType = (file.type && file.type.indexOf("image/") === 0) || /\.(heic|heif|jpe?g|png|webp|bmp)$/i.test(file.name || "");
    if (!isImageType) throw new Error("decode");
    if (file.size > 30 * 1024 * 1024) throw new Error("large");
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageFromUrl(url);
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) throw new Error("decode");
      let longSide = 960;
      let quality = 0.82;
      let data = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        const scale = Math.min(1, longSide / Math.max(iw, ih));
        const w = Math.max(1, Math.round(iw * scale));
        const h = Math.max(1, Math.round(ih * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#191735";
        ctx.fillRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);
        data = canvas.toDataURL("image/jpeg", quality);
        if (data.length <= 320000) break;
        longSide = attempt === 0 ? 760 : 620;
        quality = attempt === 0 ? 0.76 : 0.68;
      }
      if (!data || data.length > 700000) throw new Error("large");
      return data;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function onPhotoPicked(ev) {
    const input = ev.target;
    const file = input.files && input.files[0];
    if (!file || app.photoBusy) return;
    app.photoBusy = true;
    const slot = app.pendingSlot;
    toast("正在把这张照片挂上树…", null, 1500);
    try {
      const data = await compressPhoto(file);
      app.photos[slot] = data;
      const persisted = persistPhotos();
      WS.scene.updatePhotos(app.photos);
      app.posterDirty = true;
      renderSlotGrid();
      toast(
        persisted
          ? "照片已挂上树 · 只保存在这台设备里"
          : "已挂上树，但本机存储空间不足，刷新后可能丢失",
        null,
        2800
      );
      if (WS.audio && WS.audio.sparkle) WS.audio.sparkle(0.5);
      WS.scene.celebrate();
    } catch (err) {
      const msg =
        err && err.message === "large"
          ? "这张照片有点大，请换一张小于 30MB 的"
          : "这张照片读不出来，换一张 JPG 或 PNG 试试";
      toast(msg, null, 2700);
    } finally {
      app.photoBusy = false;
      input.value = "";
    }
  }

  function resetPhotos() {
    app.photos = [null, null, null, null, null];
    persistPhotos();
    WS.scene.updatePhotos(app.photos);
    app.posterDirty = true;
    renderSlotGrid();
    toast("已恢复默认的祝福卡片", null, 1800);
  }

  /* ---------------------------------------------------------------------- */
  /*  Sharing + poster                                                       */
  /* ---------------------------------------------------------------------- */

  function getShareUrl() {
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && canonical.href && canonical.href.indexOf("http") === 0) return canonical.href;
    if (location.protocol === "http:" || location.protocol === "https:") return location.href.split("#")[0];
    return "https://zengzheng-alt.github.io/for-wenshu/";
  }

  function refreshShareUrlText() {
    const url = getShareUrl();
    app.els.shareUrlText.textContent = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  }

  async function loadPosterQr() {
    if (app.qrImg) return app.qrImg;
    if (app.qrAttempted) return null;
    app.qrAttempted = true;
    try {
      const img = await loadImageFromUrl("assets/img/qr.png");
      app.qrImg = img;
      return img;
    } catch (_) {
      return null;
    }
  }

  async function fontsReady() {
    if (!document.fonts) return;
    try {
      await Promise.all([
        document.fonts.load('600 100px "WenShu Serif"', "谢雯姝圣诞快乐"),
        document.fonts.load('400 84px "WenShu Script"', "Merry Christmas"),
      ]);
      await document.fonts.ready;
    } catch (_) {}
  }

  function makePosterBlob(canvas) {
    return new Promise((resolve) => {
      if (canvas.toBlob) {
        canvas.toBlob((blob) => resolve(blob || null), "image/png");
      } else {
        resolve(null);
      }
    });
  }

  async function generatePoster() {
    const token = ++app.posterToken;
    const wrap = $(".poster-wrap", app.els.shareDialog);
    const loading = app.els.posterLoading;
    wrap.classList.remove("is-ready");
    loading.lastChild.textContent = "正在准备海报…";
    try {
      await fontsReady();
      const photoObjs = [];
      for (let i = 0; i < 5; i++) {
        if (!app.photos[i]) continue;
        try {
          const img = await loadImageFromUrl(app.photos[i]);
          photoObjs.push({ img, label: WS.CARD_META[i].label, slot: i });
        } catch (_) {}
        if (photoObjs.length >= 2) break;
      }
      const qr = await loadPosterQr();
      if (token !== app.posterToken) return;

      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1620;
      const ctx = canvas.getContext("2d");
      WS.scene.renderPoster(ctx, 1080, 1620, { photoImages: photoObjs, qr });
      const blob = await makePosterBlob(canvas);
      let url = "";
      if (blob) {
        url = URL.createObjectURL(blob);
        app.posterObjectUrl = url;
      } else {
        url = canvas.toDataURL("image/png");
        app.posterDataUrl = url;
        app.posterObjectUrl = "";
      }
      if (token !== app.posterToken) {
        if (blob) URL.revokeObjectURL(url);
        return;
      }
      const previousObjectUrl = app.posterObjectUrl;
      app.els.posterPreview.src = url;
      if (previousObjectUrl && previousObjectUrl !== url) URL.revokeObjectURL(previousObjectUrl);
      wrap.classList.add("is-ready");
      app.posterDirty = false;
      if (app.els.shareDialog.open) {
        app.els.posterPreview.scrollIntoView({ block: "nearest" });
      }
    } catch (err) {
      if (token === app.posterToken) {
        loading.lastChild.textContent = "海报生成失败，请再试一次";
        if (window.console) console.error(err);
      }
    }
  }

  function openShare() {
    refreshShareUrlText();
    openDialog(app.els.shareDialog);
    if (app.posterDirty || !app.els.posterPreview.src) {
      generatePoster();
    }
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.left = "-1000px";
      ta.style.opacity = "0";
      (app.els.shareDialog.open ? app.els.shareDialog : document.body).appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  async function shareLinkAction() {
    const url = getShareUrl();
    const payload = {
      title: "谢雯姝，圣诞快乐 · 今晚星光为你而下",
      text: "今晚的星光，为你而下。轻触拆开这份专属圣诞礼物。",
      url,
    };
    if (navigator.share) {
      try {
        await navigator.share(payload);
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    const ok = await copyText(url);
    toast(ok ? "链接已复制，去粘贴给她吧" : "复制失败，请长按下方链接手动复制", app.els.shareDialog, 2600);
  }

  async function copyLinkAction() {
    const ok = await copyText(getShareUrl());
    toast(ok ? "链接已复制 · 去分享吧" : "复制失败，请长按下方链接手动复制", app.els.shareDialog, 2400);
  }

  async function savePosterAction() {
    if (app.posterDirty || !app.els.posterPreview.src) await generatePoster();
    if (app.posterDirty || !app.els.posterPreview.src) {
      toast("海报还没准备好，请稍等一下再试", app.els.shareDialog, 2200);
      return;
    }
    if (isWeChat) {
      toast("长按上方海报，即可保存到相册", app.els.shareDialog, 2800);
      return;
    }
    const href = app.posterObjectUrl || app.posterDataUrl || app.els.posterPreview.src;
    if (!href) {
      toast("请长按上方海报保存到相册", app.els.shareDialog, 2400);
      return;
    }
    const a = document.createElement("a");
    a.href = href;
    a.download = "谢雯姝-圣诞快乐.png";
    a.style.display = "none";
    app.els.shareDialog.appendChild(a);
    a.click();
    a.remove();
    toast("纪念海报已开始保存", app.els.shareDialog, 2200);
  }

  /* ---------------------------------------------------------------------- */
  /*  Boot                                                                   */
  /* ---------------------------------------------------------------------- */

  function bindUi() {
    app.els.openBtn.addEventListener("click", openGift);
    app.els.soundBtn.addEventListener("click", toggleSound);
    app.els.shareBtn.addEventListener("click", openShare);
    app.els.fireworksBtn.addEventListener("click", startFireworks);
    app.els.photosBtn.addEventListener("click", () => openPhotos());
    app.els.letterBtn.addEventListener("click", () => openDialog(app.els.letterDialog));
    app.els.photoInput.addEventListener("change", onPhotoPicked);
    app.els.resetPhotos.addEventListener("click", resetPhotos);
    app.els.shareLink.addEventListener("click", shareLinkAction);
    app.els.copyLink.addEventListener("click", copyLinkAction);
    app.els.savePoster.addEventListener("click", savePosterAction);

    [
      app.els.letterDialog,
      app.els.photosDialog,
      app.els.shareDialog,
    ].forEach(bindDialog);

    // Make sure a backdrop click on the fallback is also caught cleanly.
    $$("dialog.modal").forEach((d) => {
      d.addEventListener("close", () => {
        if (d === app.els.photosDialog) renderSlotGrid();
      });
    });
  }

  function boot() {
    app.els = {
      cover: $("#cover"),
      ui: $("#ui"),
      openBtn: $("#openBtn"),
      soundBtn: $("#soundBtn"),
      shareBtn: $("#shareBtn"),
      fireworksBtn: $("#fireworksBtn"),
      fireworksLabel: $("#fireworksLabel"),
      photosBtn: $("#photosBtn"),
      letterBtn: $("#letterBtn"),
      stageHint: $("#stageHint"),
      showCaption: $("#showCaption"),
      showIndex: $("#showIndex"),
      showCaptionText: $("#showCaptionText"),
      letterDialog: $("#letterDialog"),
      photosDialog: $("#photosDialog"),
      slotGrid: $("#slotGrid"),
      photoInput: $("#photoInput"),
      resetPhotos: $("#resetPhotos"),
      shareDialog: $("#shareDialog"),
      posterPreview: $("#posterPreview"),
      posterLoading: $("#posterLoading"),
      shareLink: $("#shareLink"),
      savePoster: $("#savePoster"),
      copyLink: $("#copyLink"),
      shareUrlText: $("#shareUrlText"),
      globalToast: $("#globalToast"),
    };

    app.photos = readPhotos();
    app.soundOn = readSound();
    setSoundUi();
    if (window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      app.els.stageHint.textContent = "拖动旋转圣诞树 · 轻触树身有惊喜";
    }

    try {
      WS.audio.init({ enabled: app.soundOn });
    } catch (_) {}

    WS.scene.init($("#sceneCanvas"), {
      photos: app.photos,
      onCardClick: (i) => openPhotos(i),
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
      onDissolve: () => {},
      onPulse: () => {},
    });

    bindUi();
    refreshShareUrlText();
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
        show: app.currentShow ? app.currentShow.number : null,
        soundOn: app.soundOn,
        photos: app.photos.map(Boolean),
        posterReady: !!app.posterObjectUrl || !!app.posterDataUrl,
      };
    },
  };
})();
