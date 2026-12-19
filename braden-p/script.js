/* ==========================================================================
   BRADEN P. — theme, music, lightbox, poll, colouring pad, boss battle
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var store = {
    get: function (k, fallback) {
      try { var v = localStorage.getItem(k); return v === null ? fallback : v; } catch { return fallback; }
    },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch {} }
  };

  /* ---------------------------------------------------------------- theme */
  var themeBtn = $("#themeBtn");
  var themeIcon = $("#themeIcon");
  var themeLabel = $("#themeLabel");
  var root = document.documentElement;

  function paintTheme(dark) {
    root.dataset.theme = dark ? "dark" : "light";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to day theme" : "Switch to night theme");
    themeIcon.textContent = dark ? "☀️" : "🌙";
    themeLabel.textContent = dark ? "Day" : "Night";
  }
  paintTheme(root.dataset.theme === "dark");

  themeBtn.addEventListener("click", function () {
    var dark = root.dataset.theme !== "dark";
    paintTheme(dark);
    store.set("braden.theme", dark ? "dark" : "light");
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function (e) {
    if (!store.get("braden.theme", null)) paintTheme(e.matches);
  });

  /* ---------------------------------------------------------------- music */
  var audio = $("#audio");
  var musicBtn = $("#musicBtn");
  var musicLabel = $("#musicLabel");
  var nowPlaying = $("#nowPlaying");
  var playBtn = $("#playBtn");
  var stopBtn = $("#stopBtn");
  var seek = $("#seek");
  var timeNow = $("#timeNow");
  var timeEnd = $("#timeEnd");
  var playerCard = $(".player-card");
  audio.volume = 0.62;

  function fmt(t) {
    if (!isFinite(t)) return "0:00";
    var m = Math.floor(t / 60);
    var s = Math.floor(t % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function setMusic(on) {
    musicBtn.setAttribute("aria-pressed", String(on));
    musicBtn.setAttribute("aria-label", on ? "Pause Sonic Speed and Dragon Flame" : "Play Sonic Speed and Dragon Flame");
    musicLabel.textContent = on ? "Pause" : "Music";
    playBtn.setAttribute("aria-pressed", String(on));
    playBtn.textContent = on ? "❚❚ Pause" : "▶ Play the track";
    nowPlaying.hidden = !on;
    if (playerCard) playerCard.classList.toggle("playing", on);
    if (on) {
      audio.play().catch(function () {
        nowPlaying.textContent = "Press play again to start the track.";
      });
    } else {
      audio.pause();
    }
  }

  function toggleMusic() {
    if (audio.paused) { setMusic(true); store.set("braden.music", "on"); }
    else { setMusic(false); store.set("braden.music", "off"); }
  }

  musicBtn.addEventListener("click", toggleMusic);
  if (playBtn) playBtn.addEventListener("click", toggleMusic);
  if (stopBtn) stopBtn.addEventListener("click", function () {
    audio.pause();
    audio.currentTime = 0;
    setMusic(false);
  });

  audio.addEventListener("loadedmetadata", function () { timeEnd.textContent = fmt(audio.duration); });
  audio.addEventListener("timeupdate", function () {
    if (audio.duration) {
      seek.value = String((audio.currentTime / audio.duration) * 100);
      timeNow.textContent = fmt(audio.currentTime);
    }
  });
  audio.addEventListener("play", function () { if (audio.paused === false) setMusic(true); });
  audio.addEventListener("pause", function () { setMusic(false); });
  audio.addEventListener("ended", function () { setMusic(false); });
  seek.addEventListener("input", function () {
    if (audio.duration) audio.currentTime = (Number(seek.value) / 100) * audio.duration;
  });

  if (store.get("braden.music", "off") === "on") setMusic(true);

  /* ------------------------------------------------------------ lightbox */
  var lightbox = $("#lightbox");
  var lightboxImg = $("#lightboxImg");
  var lightboxCap = $("#lightboxCap");
  var lightboxTitle = $("#lightboxTitle");
  var lightboxDl = $("#lightboxDl");

  $$(".zoom").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var src = btn.dataset.lightbox;
      var img = $("img", btn);
      lightboxImg.src = src;
      lightboxImg.alt = img ? img.alt : "Picture";
      lightboxCap.textContent = btn.dataset.caption || "";
      var h3 = btn.closest("article") && $("h3", btn.closest("article"));
      lightboxTitle.textContent = h3 ? h3.textContent : "Picture";
      lightboxDl.href = src;
      lightbox.showModal();
    });
  });

  /* ---------------------------------------------------------------- poll */
  var pollResult = $("#pollResult");
  var pollYes = $("#pollYes");
  var pollNo = $("#pollNo");
  var votes = { y: Number(store.get("braden.vote.y", "0")) || 0, n: Number(store.get("braden.vote.n", "0")) || 0 };

  function renderPoll() {
    var total = votes.y + votes.n;
    if (!total) {
      pollResult.textContent = "No votes yet. The lobby is waiting.";
      pollYes.style.width = pollNo.style.width = "0%";
      pollYes.hidden = pollNo.hidden = true;
      return;
    }
    var py = Math.round((votes.y / total) * 100);
    pollYes.hidden = py === 0;
    pollNo.hidden = py === 100;
    pollYes.style.width = py + "%";
    pollNo.style.width = (100 - py) + "%";
    pollResult.textContent = total + " vote" + (total === 1 ? "" : "s") + " · y " + py + "% · n " + (100 - py) + "%";
  }
  $$(".poll-yes, .poll-no").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.dataset.vote;
      votes[key]++;
      store.set("braden.vote." + key, String(votes[key]));
      renderPoll();
      pollResult.textContent += " — logged.";
    });
  });
  renderPoll();

  /* --------------------------------------------------------- colouring pad */
  var pad = $("#pad");
  var padNote = $("#padNote");
  var padSave = $("#padSave");
  var eraserBtn = $("#eraserBtn");
  var swatches = $$(".swatch");
  var padCtx = pad.getContext("2d");
  var padW = pad.width;
  var padH = pad.height;
  var padBase = new Image();
  var padLayer = document.createElement("canvas");
  padLayer.width = padW;
  padLayer.height = padH;
  var padLctx = padLayer.getContext("2d");
  var padColour = "#7a3fbf";
  var padEraser = false;
  var padDrawing = false;
  var padCursor = { x: padW / 2, y: padH / 2 };
  var padReady = false;

  padBase.addEventListener("load", function () { padReady = true; renderPad(); });
  padBase.src = "./media/img/col-dragon4.png";

  function renderPad() {
    padCtx.fillStyle = "#fffdf6";
    padCtx.fillRect(0, 0, padW, padH);
    if (padReady) padCtx.drawImage(padBase, 0, 0, padW, padH);
    padCtx.drawImage(padLayer, 0, 0);
    if (!padDrawing) {
      padCtx.save();
      padCtx.strokeStyle = padEraser ? "#e23a30" : padColour;
      padCtx.lineWidth = 3;
      padCtx.beginPath();
      padCtx.arc(padCursor.x, padCursor.y, 11, 0, Math.PI * 2);
      padCtx.stroke();
      padCtx.restore();
    }
  }

  function padPoint(e) {
    var r = pad.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * padW, y: ((e.clientY - r.top) / r.height) * padH };
  }

  function padStroke(from, to) {
    padLctx.globalCompositeOperation = padEraser ? "destination-out" : "source-over";
    padLctx.strokeStyle = padColour;
    padLctx.fillStyle = padColour;
    padLctx.lineWidth = padEraser ? 30 : 20;
    padLctx.lineCap = "round";
    padLctx.lineJoin = "round";
    padLctx.beginPath();
    padLctx.moveTo(from.x, from.y);
    padLctx.lineTo(to.x, to.y);
    padLctx.stroke();
    padLctx.beginPath();
    padLctx.arc(to.x, to.y, padLctx.lineWidth / 2, 0, Math.PI * 2);
    padLctx.fill();
  }

  var lastPad = null;
  pad.addEventListener("pointerdown", function (e) {
    pad.setPointerCapture(e.pointerId);
    pad.focus({ preventScroll: true });
    padDrawing = true;
    lastPad = padPoint(e);
    padCursor = lastPad;
    padStroke(lastPad, lastPad);
    renderPad();
  });
  pad.addEventListener("pointermove", function (e) {
    padCursor = padPoint(e);
    if (padDrawing && lastPad) {
      padStroke(lastPad, padCursor);
      lastPad = padCursor;
    }
    renderPad();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    pad.addEventListener(ev, function () { padDrawing = false; lastPad = null; renderPad(); });
  });

  function pickSwatch(btn) {
    padEraser = false;
    eraserBtn.setAttribute("aria-pressed", "false");
    swatches.forEach(function (s) {
      var on = s === btn;
      s.classList.toggle("on", on);
      s.setAttribute("aria-pressed", String(on));
    });
    padColour = btn.dataset.colour;
    padNote.textContent = btn.getAttribute("aria-label") + " selected. Draw away.";
    renderPad();
  }
  swatches.forEach(function (btn) {
    btn.style.background = btn.dataset.colour;
    btn.addEventListener("click", function () { pickSwatch(btn); });
  });

  eraserBtn.addEventListener("click", function () {
    padEraser = !padEraser;
    eraserBtn.setAttribute("aria-pressed", String(padEraser));
    padNote.textContent = padEraser ? "Eraser on. Drag over a colour to lift it." : "Eraser off. " + padColour + " back on the brush.";
    renderPad();
  });

  $("#padResetBtn").addEventListener("click", function () {
    padLctx.clearRect(0, 0, padW, padH);
    padNote.textContent = "Clean sheet. Start again.";
    renderPad();
  });

  padSave.addEventListener("click", function (e) {
    e.preventDefault();
    var out = document.createElement("canvas");
    out.width = padW;
    out.height = padH;
    var octx = out.getContext("2d");
    octx.fillStyle = "#fffdf6";
    octx.fillRect(0, 0, padW, padH);
    if (padReady) octx.drawImage(padBase, 0, 0, padW, padH);
    octx.drawImage(padLayer, 0, 0);
    var a = document.createElement("a");
    a.download = "my-dragon.png";
    a.href = out.toDataURL("image/png");
    a.click();
    padNote.textContent = "Saved to your downloads. Go stick it on the fridge.";
  });

  pad.addEventListener("keydown", function (e) {
    var step = 14;
    var moved = true;
    if (e.key === "ArrowLeft") padCursor.x -= step;
    else if (e.key === "ArrowRight") padCursor.x += step;
    else if (e.key === "ArrowUp") padCursor.y -= step;
    else if (e.key === "ArrowDown") padCursor.y += step;
    else if (e.key === " " || e.key === "Enter") { padStroke(padCursor, padCursor); }
    else moved = false;
    if (moved) {
      e.preventDefault();
      padCursor.x = Math.max(0, Math.min(padW, padCursor.x));
      padCursor.y = Math.max(0, Math.min(padH, padCursor.y));
      renderPad();
    }
  });

  /* ================================================================ GAME */
  var canvas = $("#arena");
  var ctx = canvas.getContext("2d");
  var W = canvas.width;
  var H = canvas.height;
  var TILE = 30;
  var COLS = W / TILE;
  var ROWS = H / TILE;

  var elHearts = $("#hearts");
  var elBlocks = $("#blockCount");
  var elBossName = $("#bossName");
  var elBossCount = $("#bossCount");
  var elBossFill = $("#bossFill");
  var overlay = $("#overlay");
  var overlayKicker = $("#overlayKicker");
  var overlayTitle = $("#overlayTitle");
  var overlayText = $("#overlayText");
  var startBtn = $("#startBtn");
  var retryBtn = $("#retryBtn");
  var pauseBtn = $("#pauseBtn");
  var swingBtn = $("#swingBtn");
  var placeBtn = $("#placeBtn");
  var breakBtn = $("#breakBtn");
  var toastEl = $("#toast");
  var scoreLine = $("#scoreLine");

  var mode = "idle";
  var last = 0;
  var world = [];
  var player;
  var boss;
  var fireballs = [];
  var shockwaves = [];
  var particles = [];
  var floaters = [];
  var shake = 0;
  var stage = 1;
  var cutscene = 0;
  var stageTimer = 0;
  var kills = 0;
  var toastTimer = 0;
  var keys = {};
  var pointer = { down: false, x: 0, y: 0 };
  var aimTile = { x: 0, y: 0 };
  var MAX_HP = 20;
  var ARENA = { x0: TILE, y0: TILE, x1: W - TILE, y1: H - TILE };

  var BOSSES = [
    {
      kind: "dragon",
      name: "ENDER DRAGON",
      label: "Stage 1 — The End",
      hp: 36,
      color: "#b388ff",
      dark: "#5b2c9e",
      title: "THE END IS OPEN",
      hint: "The Ender Dragon circles and spits purple fire. Wait for the dive, swing when it lands, and use dirt blocks for cover."
    },
    {
      kind: "godzilla",
      name: "GODZILLA",
      label: "Stage 2 — The Deep",
      hp: 48,
      color: "#ffb347",
      dark: "#6b5a22",
      title: "GODZILLA RISES",
      hint: "Godzilla sweeps an atomic beam and stomps shockwaves. Get behind cover, then hit while its head is down."
    },
    {
      kind: "ghidorah",
      name: "MECHA-KING GHIDORAH",
      label: "Stage 3 — Sky Storm",
      hp: 56,
      color: "#ffe066",
      dark: "#8a5a12",
      title: "MECHA-KING GHIDORAH DESCENDS",
      hint: "Three heads fire three lightning beams at once. Slip through the gaps, then strike while the heads recharge."
    },
    {
      kind: "mothra",
      name: "MOTHRA",
      label: "Stage 4 — Ancient Grove",
      hp: 62,
      color: "#7ef7d4",
      dark: "#1f6b62",
      title: "MOTHRA AWAKENS",
      hint: "Mothra rains glowing scales and flaps up a gust. Hold your ground and hit her when she lands to rest."
    },
    {
      kind: "rodan",
      name: "RODAN",
      label: "Stage 5 — Lava Sky",
      hp: 70,
      color: "#ff8a4c",
      dark: "#8a2d16",
      title: "RODAN BURNS THE SKY",
      hint: "Rodan dives fast with a trail of fire. Watch the shadow, dodge the crash, then swing while he is grounded."
    },
    {
      kind: "destoroyah",
      name: "DESTOROYAH",
      label: "Stage 6 — Final Crisis",
      hp: 84,
      color: "#ff5f8a",
      dark: "#6b1632",
      title: "DESTOROYAH — FINAL CRISIS",
      hint: "The final boss: beams, shockwaves and fireballs. Keep moving, use your cover, and strike the glowing core."
    }
  ];

  var bgCanvas = document.createElement("canvas");
  bgCanvas.width = W;
  bgCanvas.height = H;
  var bgCtx = bgCanvas.getContext("2d");

  function clampGame(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function roundRectPath(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function glow(c, x, y, r, color) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 1900);
  }

  function setMode(next) {
    mode = next;
    pauseBtn.textContent = mode === "paused" ? "Resume" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(mode === "paused"));
  }

  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function renderBackground() {
    var b = bgCtx;
    var rnd = makeRng(20460613);
    var base = b.createRadialGradient(W * 0.5, H * 0.46, 40, W * 0.5, H * 0.5, W * 0.78);
    base.addColorStop(0, "#77522f");
    base.addColorStop(0.45, "#5d3f25");
    base.addColorStop(0.78, "#3f2918");
    base.addColorStop(1, "#21130d");
    b.fillStyle = base;
    b.fillRect(0, 0, W, H);

    for (var i = 0; i < 180; i++) {
      var x = rnd() * W;
      var y = rnd() * H;
      var r = 18 + rnd() * 85;
      var tint = i % 3 === 0 ? "rgba(196, 139, 81, 0.12)" : (i % 3 === 1 ? "rgba(35, 21, 13, 0.20)" : "rgba(255, 205, 140, 0.07)");
      var g = b.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, tint);
      g.addColorStop(1, "rgba(0,0,0,0)");
      b.fillStyle = g;
      b.beginPath();
      b.arc(x, y, r, 0, Math.PI * 2);
      b.fill();
    }

    /* pebbles, roots and cracks painted once into the ground */
    for (var p = 0; p < 260; p++) {
      var px = TILE + rnd() * (W - TILE * 2);
      var py = TILE + rnd() * (H - TILE * 2);
      var pr = 1.5 + rnd() * 5;
      b.fillStyle = rnd() < 0.55 ? "rgba(30, 18, 11, 0.36)" : "rgba(226, 172, 108, 0.22)";
      b.beginPath();
      b.ellipse(px, py, pr, pr * (0.45 + rnd() * 0.4), rnd() * Math.PI, 0, Math.PI * 2);
      b.fill();
    }
    b.strokeStyle = "rgba(28, 17, 10, 0.32)";
    b.lineWidth = 1.4;
    for (var c = 0; c < 26; c++) {
      var cx = TILE + rnd() * (W - TILE * 2);
      var cy = TILE + rnd() * (H - TILE * 2);
      b.beginPath();
      b.moveTo(cx, cy);
      var lx = cx;
      var ly = cy;
      for (var seg = 0; seg < 4; seg++) {
        lx += (rnd() - 0.5) * 34;
        ly += 8 + rnd() * 20;
        b.lineTo(lx, ly);
      }
      b.stroke();
    }
    var edge = b.createLinearGradient(0, H - 90, 0, H);
    edge.addColorStop(0, "rgba(255, 112, 36, 0)");
    edge.addColorStop(1, "rgba(255, 112, 36, 0.26)");
    b.fillStyle = edge;
    b.fillRect(0, H - 90, W, 90);
    var edgeTop = b.createLinearGradient(0, 0, 0, 70);
    edgeTop.addColorStop(0, "rgba(135, 92, 255, 0.22)");
    edgeTop.addColorStop(1, "rgba(135, 92, 255, 0)");
    b.fillStyle = edgeTop;
    b.fillRect(0, 0, W, 70);
  }

  function resetWorld() {
    world = [];
    for (var y = 0; y < ROWS; y++) {
      var row = [];
      for (var x = 0; x < COLS; x++) {
        row.push(x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 ? 2 : 0);
      }
      world.push(row);
    }
    var spawnX = COLS / 2;
    for (var i = 0; i < 42; i++) {
      var tx = 2 + Math.floor(Math.random() * (COLS - 4));
      var ty = 3 + Math.floor(Math.random() * (ROWS - 6));
      if (Math.abs(tx - spawnX) < 2 && ty > ROWS - 6) continue;
      world[ty][tx] = 1;
      if (Math.random() < 0.35 && tx + 1 < COLS - 1) world[ty][tx + 1] = 1;
      if (Math.random() < 0.22 && ty + 1 < ROWS - 1) world[ty + 1][tx] = 1;
    }
    world[ROWS - 2][Math.floor(COLS / 2)] = 0;
    renderBackground();
  }

  function newPlayer() {
    return {
      x: W / 2,
      y: H * 0.76,
      r: 10,
      speed: 178,
      hp: MAX_HP,
      blocks: 8,
      face: { x: 0, y: -1 },
      swing: 0,
      cooldown: 0,
      hurt: 0,
      step: 0
    };
  }

  function newBoss(index) {
    var def = BOSSES[index];
    var b = {
      index: index,
      kind: def.kind,
      name: def.name,
      def: def,
      x: W / 2,
      y: H * 0.28,
      angle: 0,
      radiusX: def.kind === "rodan" ? 280 : 245,
      radiusY: def.kind === "rodan" ? 145 : 92,
      hp: def.hp,
      maxHp: def.hp,
      state: "circle",
      timer: 1.7,
      fireTimer: 1.1,
      vuln: 0,
      hitFlash: 0,
      vx: 0,
      vy: 0,
      wing: 0,
      alive: true,
      walk: 0,
      beam: 0,
      beamAngle: 0,
      beamTarget: 0,
      attack: -1,
      seed: Math.random() * 10
    };
    if (def.kind === "godzilla" || def.kind === "destoroyah") {
      b.state = "walk";
      b.timer = 2.0;
      b.y = H * 0.3;
    } else if (def.kind === "ghidorah") {
      b.state = "hover";
      b.timer = 2.0;
    } else if (def.kind === "mothra") {
      b.state = "flutter";
      b.timer = 2.0;
    } else if (def.kind === "rodan") {
      b.state = "circle";
      b.timer = 1.5;
    }
    return b;
  }

  function resetGame() {
    resetWorld();
    player = newPlayer();
    stage = 1;
    boss = newBoss(0);
    fireballs = [];
    shockwaves = [];
    particles = [];
    floaters = [];
    kills = 0;
    shake = 0;
    cutscene = 0;
    clearTimeout(stageTimer);
    stageTimer = 0;
    keys = {};
    pointer.down = false;
    elBossName.textContent = boss.name;
    if (elBossCount) elBossCount.textContent = "1 / " + BOSSES.length;
    elBossFill.style.width = "100%";
    elBossFill.style.background = "linear-gradient(90deg, " + boss.def.dark + ", " + boss.def.color + ")";
    scoreLine.textContent = "";
    updateHud();
    draw();
  }

  function updateHud() {
    if (!player) return;
    var full = Math.floor(player.hp / 2);
    var half = player.hp % 2 === 1;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < 10; i++) {
      var h = document.createElement("span");
      h.className = i < full ? "heart full" : (i === full && half ? "heart half" : "heart empty");
      frag.appendChild(h);
    }
    elHearts.textContent = "";
    elHearts.appendChild(frag);
    elHearts.setAttribute("aria-label", Math.max(0, player.hp) + " out of 20 health, " + Math.ceil(player.hp / 2) + " hearts");
    elBlocks.textContent = String(player.blocks);
    if (boss) {
      elBossName.textContent = boss.name;
      if (elBossCount) elBossCount.textContent = stage + " / " + BOSSES.length;
      elBossFill.style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + "%";
      elBossFill.style.background = "linear-gradient(90deg, " + boss.def.dark + ", " + boss.def.color + ")";
    }
  }

  function solidAt(px, py) {
    var tx = Math.floor(px / TILE);
    var ty = Math.floor(py / TILE);
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return 2;
    return world[ty][tx];
  }

  function tileBlocked(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    return world[ty][tx] !== 0;
  }

  function movePlayer(dx, dy) {
    var nx = player.x + dx;
    if (!solidAt(nx - player.r, player.y - 6) && !solidAt(nx + player.r, player.y - 6) &&
        !solidAt(nx - player.r, player.y + 6) && !solidAt(nx + player.r, player.y + 6)) {
      player.x = nx;
    }
    var ny = player.y + dy;
    if (!solidAt(player.x - player.r, ny - 5) && !solidAt(player.x + player.r, ny - 5) &&
        !solidAt(player.x - player.r, ny + 7) && !solidAt(player.x + player.r, ny + 7)) {
      player.y = ny;
    }
    player.x = clampGame(player.x, ARENA.x0 + 12, ARENA.x1 - 12);
    player.y = clampGame(player.y, ARENA.y0 + 16, ARENA.y1 - 8);
  }

  function frontTile() {
    var dist = TILE * 1.25;
    return {
      x: Math.floor((player.x + player.face.x * dist) / TILE),
      y: Math.floor((player.y + player.face.y * dist) / TILE)
    };
  }

  function placeBlock() {
    if (mode !== "playing" || cutscene > 0) return;
    if (player.blocks <= 0) { toast("Out of blocks — break some dirt (X)"); return; }
    var t = frontTile();
    if (tileBlocked(t.x, t.y)) {
      var alt = { x: Math.floor((player.x + player.face.x * TILE * 0.6) / TILE), y: Math.floor((player.y + player.face.y * TILE * 0.6) / TILE) };
      if (tileBlocked(alt.x, alt.y)) { toast("No room for a block there"); return; }
      t = alt;
    }
    world[t.y][t.x] = 1;
    player.blocks--;
    burst(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, "#b07845", 5);
    updateHud();
  }

  function breakBlock(silent) {
    if (mode !== "playing" || cutscene > 0) return -1;
    var t = frontTile();
    if (!tileBlocked(t.x, t.y) || world[t.y][t.x] === 2) { if (!silent) toast("Nothing to break there"); return -1; }
    world[t.y][t.x] = 0;
    player.blocks++;
    burst(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, "#c08a55", 8);
    updateHud();
    return 1;
  }

  function burst(x, y, colour, n) {
    for (var i = 0; i < n; i++) {
      particles.push({
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 160,
        vy: (Math.random() - 0.5) * 160 - 30,
        life: 0.4 + Math.random() * 0.4,
        colour: colour,
        size: 2 + Math.random() * 4
      });
    }
  }

  function floater(x, y, text, colour) {
    floaters.push({ x: x, y: y, text: text, colour: colour, life: 0.9 });
  }

  function isBossVulnerable(b) {
    if (!b) return false;
    if (b.kind === "dragon") return b.state === "grounded" || b.vuln > 0;
    if (b.kind === "mothra") return b.state === "land" || b.vuln > 0;
    if (b.kind === "rodan") return b.state === "grounded" || b.vuln > 0;
    return b.vuln > 0;
  }

  function swing() {
    if (mode !== "playing" || cutscene > 0) return;
    if (player.cooldown > 0) return;
    player.cooldown = 0.32;
    player.swing = 0.22;
    if (!reduceMotion) shake = Math.max(shake, 2);
    breakBlock(true);
    if (!boss || !boss.alive) return;

    var dx = boss.x - player.x;
    var dy = boss.y - player.y;
    var dist = Math.hypot(dx, dy);
    var range = boss.kind === "godzilla" || boss.kind === "destoroyah" ? 106 : 94;
    var dot = (dx / (dist || 1)) * player.face.x + (dy / (dist || 1)) * player.face.y;
    if (dist > range || dot < 0.2) return;

    if (boss.kind === "dragon" && !isBossVulnerable(boss)) {
      floater(boss.x, boss.y - 34, "MISS", "#ffe9a8");
      toast("It's too high — wait for the dive, then swing");
      return;
    }
    if (boss.kind === "mothra" && !isBossVulnerable(boss)) {
      floater(boss.x, boss.y - 34, "MISS", "#ffe9a8");
      toast("Mothra is in the air — hit her when she lands");
      return;
    }
    if (boss.kind === "rodan" && !isBossVulnerable(boss)) {
      floater(boss.x, boss.y - 34, "MISS", "#ffe9a8");
      toast("Rodan is too fast in the air — wait for the crash");
      return;
    }
    var dmg = isBossVulnerable(boss) ? 12 : 6;
    if (boss.kind === "destoroyah" && isBossVulnerable(boss)) dmg = 14;
    hitBoss(dmg);
  }

  function hitBoss(amount) {
    if (!boss || !boss.alive) return;
    boss.hp -= amount;
    boss.hitFlash = 0.18;
    floater(boss.x + (Math.random() - 0.5) * 30, boss.y - 30, "-" + amount, "#ffe066");
    burst(boss.x, boss.y, boss.def.color, 10);
    updateHud();
    if (boss.hp <= 0) {
      boss.hp = 0;
      boss.alive = false;
      if (stage < BOSSES.length) nextStage();
      else win();
    }
  }

  function nextStage() {
    fireballs = [];
    shockwaves = [];
    var next = stage + 1;
    cutscene = 2.4;
    shake = 12;
    toast("BOSS DOWN — " + BOSSES[next - 1].name + " APPROACHES");
    clearTimeout(stageTimer);
    stageTimer = setTimeout(function () {
      stageTimer = 0;
      if (stage !== next - 1) return;
      stage = next;
      boss = newBoss(stage - 1);
      player.hp = Math.min(MAX_HP, player.hp + 6);
      player.blocks += 4;
      player.hurt = 0;
      player.cooldown = 0;
      player.swing = 0;
      cutscene = 0;
      updateHud();
      overlayKicker.textContent = "Boss " + stage + " of " + BOSSES.length + " · " + boss.def.label;
      overlayTitle.textContent = boss.def.title;
      overlayText.textContent = boss.def.hint;
      startBtn.textContent = "Bring it";
      overlay.hidden = false;
      setMode("paused");
      scoreLine.textContent = "Next up: " + boss.name + " (" + stage + " / " + BOSSES.length + ")";
    }, 2200);
  }

  function playerHurt(amount, sourceX, sourceY) {
    if (mode !== "playing" || player.hurt > 0 || cutscene > 0) return;
    player.hp -= amount;
    player.hurt = 0.85;
    shake = Math.max(shake, 7);
    if (sourceX !== undefined) {
      var dx = player.x - sourceX;
      var dy = player.y - sourceY;
      var d = Math.hypot(dx, dy) || 1;
      movePlayer((dx / d) * 16, (dy / d) * 16);
    }
    burst(player.x, player.y, "#e23a30", 8);
    updateHud();
    if (player.hp <= 0) {
      player.hp = 0;
      lose();
    }
  }

  function spawnProjectile(x, y, angle, speed, r, colour, kind) {
    fireballs.push({
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 3.6,
      r: r,
      colour: colour,
      kind: kind
    });
  }

  function updateDragon(b, dt) {
    if (b.state === "circle") {
      b.angle += dt * 0.9;
      b.x = W / 2 + Math.cos(b.angle) * b.radiusX;
      b.y = H * 0.3 + Math.sin(b.angle) * b.radiusY;
      b.timer -= dt;
      b.fireTimer -= dt;
      if (b.fireTimer <= 0) {
        b.fireTimer = 1.35 + Math.random() * 0.6;
        var ang = Math.atan2(player.y - b.y, player.x - b.x);
        spawnProjectile(b.x, b.y, ang - 0.1, 168, 7, "#b388ff", "dragon");
        spawnProjectile(b.x, b.y, ang + 0.1, 168, 7, "#b388ff", "dragon");
      }
      if (b.timer <= 0) {
        b.state = "dive";
        b.timer = 2.2;
        var d = Math.hypot(player.x - b.x, player.y - b.y) || 1;
        b.vx = ((player.x - b.x) / d) * 330;
        b.vy = ((player.y - b.y) / d) * 330;
        toast("Dragon diving — get ready to swing");
      }
    } else if (b.state === "dive") {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.x = clampGame(b.x, ARENA.x0 + 20, ARENA.x1 - 20);
      b.y = clampGame(b.y, ARENA.y0 + 30, ARENA.y1 - 40);
      if (Math.hypot(player.x - b.x, player.y - b.y) < 42) playerHurt(3, b.x, b.y);
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = "grounded";
        b.timer = 1.9;
        b.vuln = 1.9;
        if (!reduceMotion) shake = Math.max(shake, 4);
      }
    } else if (b.state === "grounded") {
      b.timer -= dt;
      b.vuln = b.timer;
      if (b.timer <= 0) {
        b.state = "circle";
        b.timer = 2.6;
        b.fireTimer = 0.9;
      }
    }
  }

  function updateGodzilla(b, dt) {
    if (b.state === "walk") {
      var dx = player.x - b.x;
      var dy = player.y - b.y;
      var d = Math.hypot(dx, dy) || 1;
      if (d > 120) {
        b.x += (dx / d) * 44 * dt;
        b.y += (dy / d) * 44 * dt;
        b.walk += dt * 6;
      }
      b.timer -= dt;
      if (b.timer <= 0) {
        b.timer = 3.1;
        if (Math.random() < 0.55) {
          b.state = "beamCharge";
          b.timer = 0.85;
          toast("Beam charging — get behind a block");
        } else {
          b.state = "stompWind";
          b.timer = 0.7;
          toast("Stomp — do not stand in the ring");
        }
      }
    } else if (b.state === "beamCharge") {
      b.timer -= dt;
      b.beamTarget = Math.atan2(player.y - (b.y + 24), player.x - b.x);
      if (b.timer <= 0) {
        b.state = "beam";
        b.timer = 1.35;
        b.beam = 0;
        b.beamAngle = b.beamTarget - 0.42;
        if (!reduceMotion) shake = Math.max(shake, 5);
      }
    } else if (b.state === "beam") {
      b.timer -= dt;
      b.beam = 1 - Math.max(0, b.timer) / 1.35;
      b.beamAngle = b.beamTarget - 0.42 + b.beam * 0.84;
      beamHits(2);
      if (b.timer <= 0) {
        b.state = "walk";
        b.timer = 2.2;
        b.vuln = 2.0;
        toast("Head down — hit it now");
      }
    } else if (b.state === "stompWind") {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = "walk";
        b.timer = 2.6;
        shockwaves.push({ x: b.x, y: b.y + 30, r: 40, speed: 420, hit: false, colour: "#ffb347" });
        if (!reduceMotion) shake = Math.max(shake, 8);
      }
    }
    b.x = clampGame(b.x, ARENA.x0 + 60, ARENA.x1 - 60);
    b.y = clampGame(b.y, ARENA.y0 + 70, ARENA.y1 - 90);
  }

  function updateGhidorah(b, dt) {
    if (b.state === "hover") {
      b.angle += dt * 0.7;
      b.x = W / 2 + Math.cos(b.angle) * b.radiusX;
      b.y = H * 0.27 + Math.sin(b.angle) * b.radiusY;
      b.timer -= dt;
      b.fireTimer -= dt;
      if (b.fireTimer <= 0) {
        b.fireTimer = 1.6;
        var ang = Math.atan2(player.y - b.y, player.x - b.x);
        for (var i = -1; i <= 1; i++) spawnProjectile(b.x, b.y, ang + i * 0.18, 185, 7, "#ffe066", "ghidorah");
      }
      if (b.timer <= 0) {
        b.state = "beamCharge";
        b.timer = 0.95;
        b.beamTarget = Math.atan2(player.y - b.y, player.x - b.x);
        toast("Three heads charging — find a gap");
      }
    } else if (b.state === "beamCharge") {
      b.timer -= dt;
      b.beamTarget = Math.atan2(player.y - b.y, player.x - b.x);
      if (b.timer <= 0) {
        b.state = "beam";
        b.timer = 1.5;
        b.beam = 0;
        b.beamAngle = b.beamTarget - 0.55;
        if (!reduceMotion) shake = Math.max(shake, 5);
      }
    } else if (b.state === "beam") {
      b.timer -= dt;
      b.beam = 1 - Math.max(0, b.timer) / 1.5;
      b.beamAngle = b.beamTarget - 0.55 + b.beam * 1.1;
      beamHits(2);
      if (b.timer <= 0) {
        b.state = "recover";
        b.timer = 2.0;
        b.vuln = 2.0;
        toast("Heads down — hit them now");
      }
    } else if (b.state === "recover") {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = "hover";
        b.timer = 2.4;
        b.fireTimer = 1.0;
      }
    }
  }

  function updateMothra(b, dt) {
    if (b.state === "flutter") {
      b.angle += dt * 1.2;
      b.x = W / 2 + Math.cos(b.angle) * b.radiusX;
      b.y = H * 0.28 + Math.sin(b.angle) * b.radiusY;
      b.timer -= dt;
      b.fireTimer -= dt;
      if (b.fireTimer <= 0) {
        b.fireTimer = 1.45;
        var ang = Math.atan2(player.y - b.y, player.x - b.x);
        for (var i = -2; i <= 2; i++) spawnProjectile(b.x, b.y, ang + i * 0.16, 145, 6, "#7ef7d4", "mothra");
      }
      if (b.timer <= 0) {
        if (Math.random() < 0.45) {
          b.state = "gust";
          b.timer = 0.9;
          toast("Mothra flaps — hold your ground");
        } else {
          b.state = "land";
          b.timer = 2.4;
          b.vuln = 2.4;
          toast("Mothra has landed — strike now");
        }
      }
    } else if (b.state === "gust") {
      b.timer -= dt;
      var gx = player.x - b.x;
      var gy = player.y - b.y;
      var gd = Math.hypot(gx, gy) || 1;
      if (gd > 60) movePlayer((gx / gd) * 140 * dt, (gy / gd) * 140 * dt);
      if (Math.random() < 0.4) {
        particles.push({
          x: b.x + (Math.random() - 0.5) * 100,
          y: b.y + (Math.random() - 0.5) * 50,
          vx: (gx / gd) * 180,
          vy: (gy / gd) * 180,
          life: 0.4,
          colour: "#c8fff0",
          size: 3
        });
      }
      if (b.timer <= 0) {
        b.state = "flutter";
        b.timer = 2.0;
        b.fireTimer = 0.8;
      }
    } else if (b.state === "land") {
      b.timer -= dt;
      b.vuln = b.timer;
      if (b.timer <= 0) {
        b.state = "flutter";
        b.timer = 2.2;
        b.fireTimer = 0.9;
      }
    }
  }

  function updateRodan(b, dt) {
    if (b.state === "circle") {
      b.angle += dt * 1.8;
      b.x = W / 2 + Math.cos(b.angle) * b.radiusX;
      b.y = H * 0.3 + Math.sin(b.angle) * b.radiusY;
      b.timer -= dt;
      b.fireTimer -= dt;
      if (b.fireTimer <= 0) {
        b.fireTimer = 1.0;
        var ang = Math.atan2(player.y - b.y, player.x - b.x);
        spawnProjectile(b.x, b.y, ang, 210, 7, "#ff8a4c", "rodan");
      }
      if (b.timer <= 0) {
        b.state = "dive";
        b.timer = 1.5;
        var d = Math.hypot(player.x - b.x, player.y - b.y) || 1;
        b.vx = ((player.x - b.x) / d) * 420;
        b.vy = ((player.y - b.y) / d) * 420;
        toast("Rodan dives — watch the shadow!");
      }
    } else if (b.state === "dive") {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.x = clampGame(b.x, ARENA.x0 + 20, ARENA.x1 - 20);
      b.y = clampGame(b.y, ARENA.y0 + 30, ARENA.y1 - 40);
      if (Math.random() < 0.5) {
        particles.push({ x: b.x, y: b.y + 10, vx: (Math.random() - 0.5) * 40, vy: 40 + Math.random() * 40, life: 0.35, colour: "#ff8a4c", size: 4 });
      }
      if (Math.hypot(player.x - b.x, player.y - b.y) < 44) playerHurt(3, b.x, b.y);
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = "grounded";
        b.timer = 1.9;
        b.vuln = 1.9;
        shockwaves.push({ x: b.x, y: b.y, r: 30, speed: 380, hit: false, colour: "#ff8a4c" });
        if (!reduceMotion) shake = Math.max(shake, 8);
        toast("Rodan crashed — hit now");
      }
    } else if (b.state === "grounded") {
      b.timer -= dt;
      b.vuln = b.timer;
      if (b.timer <= 0) {
        b.state = "circle";
        b.timer = 2.0;
        b.fireTimer = 0.7;
      }
    }
  }

  function updateDestoroyah(b, dt) {
    if (b.state === "walk") {
      var dx = player.x - b.x;
      var dy = player.y - b.y;
      var d = Math.hypot(dx, dy) || 1;
      if (d > 130) {
        b.x += (dx / d) * 48 * dt;
        b.y += (dy / d) * 48 * dt;
        b.walk += dt * 5;
      }
      b.timer -= dt;
      if (b.timer <= 0) {
        b.attack = (b.attack + 1) % 3;
        if (b.attack === 0) {
          b.state = "beamCharge";
          b.timer = 0.9;
          toast("Destoroyah charging — get behind cover");
        } else if (b.attack === 1) {
          b.state = "stompWind";
          b.timer = 0.8;
          toast("Shockwave — do not stand in the ring");
        } else {
          b.state = "volley";
          b.timer = 0.6;
          toast("Fireballs — keep moving");
        }
      }
    } else if (b.state === "beamCharge") {
      b.timer -= dt;
      b.beamTarget = Math.atan2(player.y - (b.y + 18), player.x - b.x);
      if (b.timer <= 0) {
        b.state = "beam";
        b.timer = 1.4;
        b.beam = 0;
        b.beamAngle = b.beamTarget - 0.5;
        if (!reduceMotion) shake = Math.max(shake, 6);
      }
    } else if (b.state === "beam") {
      b.timer -= dt;
      b.beam = 1 - Math.max(0, b.timer) / 1.4;
      b.beamAngle = b.beamTarget - 0.5 + b.beam * 1.0;
      beamHits(2);
      if (b.timer <= 0) {
        b.state = "recover";
        b.timer = 1.9;
        b.vuln = 1.9;
        toast("Core exposed — hit it now");
      }
    } else if (b.state === "stompWind") {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = "walk";
        b.timer = 2.2;
        shockwaves.push({ x: b.x, y: b.y + 24, r: 40, speed: 460, hit: false, colour: "#ff5f8a" });
        if (!reduceMotion) shake = Math.max(shake, 8);
      }
    } else if (b.state === "volley") {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = "walk";
        b.timer = 2.4;
        var ang = Math.atan2(player.y - b.y, player.x - b.x);
        for (var i = -2; i <= 2; i++) spawnProjectile(b.x, b.y, ang + i * 0.16, 200, 7, "#ff5f8a", "destoroyah");
      }
    } else if (b.state === "recover") {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.state = "walk";
        b.timer = 2.0;
      }
    }
    b.x = clampGame(b.x, ARENA.x0 + 60, ARENA.x1 - 60);
    b.y = clampGame(b.y, ARENA.y0 + 70, ARENA.y1 - 90);
  }

  function currentBeams(b) {
    if (!b || b.state !== "beam") return [];
    if (b.kind === "godzilla") {
      return [{ ox: b.x, oy: b.y + 26, angle: b.beamAngle, colour: "#b26bff" }];
    }
    if (b.kind === "ghidorah") {
      var base = b.beamTarget - 0.55 + b.beam * 1.1;
      return [
        { ox: b.x, oy: b.y, angle: base - 0.24, colour: "#ffe066" },
        { ox: b.x, oy: b.y, angle: base, colour: "#fff3b0" },
        { ox: b.x, oy: b.y, angle: base + 0.24, colour: "#ffe066" }
      ];
    }
    if (b.kind === "destoroyah") {
      return [{ ox: b.x, oy: b.y + 18, angle: b.beamAngle, colour: "#ff5f8a" }];
    }
    return [];
  }

  function beamHits(damage) {
    if (!boss) return;
    var beams = currentBeams(boss);
    for (var k = 0; k < beams.length; k++) {
      var beam = beams[k];
      for (var step = 30; step < 900; step += 16) {
        var px = beam.ox + Math.cos(beam.angle) * step;
        var py = beam.oy + Math.sin(beam.angle) * step;
        var tx = Math.floor(px / TILE);
        var ty = Math.floor(py / TILE);
        if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) break;
        if (world[ty][tx] === 1) {
          burst(tx * TILE + TILE / 2, ty * TILE + TILE / 2, beam.colour, 4);
          break;
        }
        if (Math.hypot(player.x - px, player.y - py) < 17) {
          playerHurt(damage, px, py);
          break;
        }
      }
    }
  }

  function updateBoss(dt) {
    if (!boss || !boss.alive) return;
    boss.wing += dt * (boss.kind === "mothra" ? 12 : 8);
    if (boss.hitFlash > 0) boss.hitFlash -= dt;
    if (boss.vuln > 0) boss.vuln -= dt;
    if (boss.kind === "dragon") updateDragon(boss, dt);
    else if (boss.kind === "godzilla") updateGodzilla(boss, dt);
    else if (boss.kind === "ghidorah") updateGhidorah(boss, dt);
    else if (boss.kind === "mothra") updateMothra(boss, dt);
    else if (boss.kind === "rodan") updateRodan(boss, dt);
    else if (boss.kind === "destoroyah") updateDestoroyah(boss, dt);
  }

  function update(dt) {
    if (cutscene > 0) cutscene -= dt;

    if (player.hurt > 0) player.hurt -= dt;
    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.swing > 0) player.swing -= dt;

    var mx = 0;
    var my = 0;
    if (keys.ArrowLeft || keys.a || keys.A) mx -= 1;
    if (keys.ArrowRight || keys.d || keys.D) mx += 1;
    if (keys.ArrowUp || keys.w || keys.W) my -= 1;
    if (keys.ArrowDown || keys.s || keys.S) my += 1;
    if (!mx && !my && pointer.down) {
      var pdx = pointer.x - player.x;
      var pdy = pointer.y - player.y;
      if (Math.hypot(pdx, pdy) > 8) { mx = pdx; my = pdy; }
    }
    if (mx || my) {
      var len = Math.hypot(mx, my) || 1;
      mx /= len;
      my /= len;
      player.face.x = mx;
      player.face.y = my;
      movePlayer(mx * player.speed * dt, my * player.speed * dt);
      player.step += dt * 10;
    } else {
      player.step = 0;
    }

    aimTile = frontTile();

    if (cutscene > 0) return;

    updateBoss(dt);

    for (var i = fireballs.length - 1; i >= 0; i--) {
      var f = fireballs[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= dt;
      var hitSolid = solidAt(f.x, f.y) !== 0;
      if (hitSolid) {
        burst(f.x, f.y, f.colour, 6);
        fireballs.splice(i, 1);
        continue;
      }
      if (Math.hypot(player.x - f.x, player.y - f.y) < player.r + f.r) {
        playerHurt(2, f.x, f.y);
        fireballs.splice(i, 1);
        continue;
      }
      if (f.life <= 0) fireballs.splice(i, 1);
    }

    for (var s = shockwaves.length - 1; s >= 0; s--) {
      var w = shockwaves[s];
      w.r += w.speed * dt;
      var pd = Math.hypot(player.x - w.x, player.y - w.y);
      if (!w.hit && Math.abs(pd - w.r) < 26) {
        playerHurt(2, w.x, w.y);
        w.hit = true;
      }
      if (w.r > 720) shockwaves.splice(s, 1);
    }

    for (var p = particles.length - 1; p >= 0; p--) {
      var pt = particles[p];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(p, 1);
    }
    for (var fl = floaters.length - 1; fl >= 0; fl--) {
      floaters[fl].y -= 30 * dt;
      floaters[fl].life -= dt;
      if (floaters[fl].life <= 0) floaters.splice(fl, 1);
    }

    if (player.hp > 0 && boss) {
      scoreLine.textContent = boss.alive
        ? boss.name + " at " + Math.max(0, Math.round(boss.hp)) + " / " + boss.maxHp + " · Boss " + stage + " / " + BOSSES.length + " · " + player.blocks + " blocks in the bag"
        : "";
    }
  }

  /* ---------------------------------------------------------------- draw */
  function drawGround() {
    ctx.drawImage(bgCanvas, 0, 0);
  }

  function drawBlocks() {
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var v = world[y][x];
        if (!v) continue;
        var bx = x * TILE;
        var by = y * TILE;
        if (v === 2) {
          var rg = ctx.createLinearGradient(bx, by, bx + TILE, by + TILE);
          rg.addColorStop(0, "#55463a");
          rg.addColorStop(0.5, "#3a2e26");
          rg.addColorStop(1, "#1e1713");
          ctx.fillStyle = rg;
          roundRectPath(ctx, bx, by, TILE, TILE, 5);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = "rgba(255, 214, 150, 0.10)";
          ctx.fillRect(bx + 3, by + 3, TILE - 6, 3);
          if ((x * 7 + y * 13) % 5 === 0) {
            ctx.fillStyle = "rgba(110, 140, 70, 0.25)";
            ctx.beginPath();
            ctx.ellipse(bx + 8 + (x % 9), by + 8 + (y % 7), 8, 4, 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = "rgba(0,0,0,0.28)";
          ctx.beginPath();
          ctx.ellipse(bx + TILE / 2, by + TILE - 5, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          var g = ctx.createLinearGradient(bx, by, bx + TILE, by + TILE);
          g.addColorStop(0, "#c08a55");
          g.addColorStop(0.45, "#8b5a2b");
          g.addColorStop(1, "#4e2f18");
          ctx.fillStyle = g;
          roundRectPath(ctx, bx + 2, by + 2, TILE - 4, TILE - 6, 7);
          ctx.fill();
          ctx.strokeStyle = "rgba(40, 22, 10, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "rgba(255, 218, 160, 0.28)";
          ctx.beginPath();
          ctx.ellipse(bx + 11, by + 10, 7, 4, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(50, 28, 14, 0.5)";
          ctx.beginPath();
          ctx.arc(bx + 19, by + 18, 2, 0, Math.PI * 2);
          ctx.arc(bx + 10, by + 20, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawPlayer() {
    if (!player) return;
    var bob = Math.sin(player.step) * 1.5;
    var hurtFlash = player.hurt > 0 && Math.floor(player.hurt * 16) % 2 === 0;
    var px = Math.round(player.x);
    var py = Math.round(player.y + bob);
    ctx.save();
    ctx.translate(px, py);

    var sh = ctx.createRadialGradient(0, 17, 2, 0, 17, 22);
    sh.addColorStop(0, "rgba(0,0,0,0.42)");
    sh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(0, 17, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    var f = player.face;
    var flip = f.x < -0.2 ? -1 : 1;
    ctx.scale(flip, 1);
    if (hurtFlash) ctx.globalAlpha = 0.6;

    var leg = Math.sin(player.step * 2) * 3.5;
    var legGrad = ctx.createLinearGradient(-12, 4, 12, 20);
    legGrad.addColorStop(0, "#3f4f92");
    legGrad.addColorStop(1, "#1f2a55");
    ctx.fillStyle = legGrad;
    roundRectPath(ctx, -10, 4 + leg, 8, 13, 3);
    ctx.fill();
    roundRectPath(ctx, 2, 4 - leg, 8, 13, 3);
    ctx.fill();
    ctx.fillStyle = "#2a1b12";
    roundRectPath(ctx, -11, 14 + leg, 10, 5, 2);
    ctx.fill();
    roundRectPath(ctx, 1, 14 - leg, 10, 5, 2);
    ctx.fill();

    var bodyGrad = ctx.createLinearGradient(-13, -14, 14, 12);
    bodyGrad.addColorStop(0, "#6fa6e6");
    bodyGrad.addColorStop(0.55, "#3f6fa8");
    bodyGrad.addColorStop(1, "#27476f");
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -12, -11, 24, 20, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 30, 55, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(-5, -5, 5, 7, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d3352";
    ctx.fillRect(-12, 4, 24, 4);

    ctx.fillStyle = "#e8c39a";
    roundRectPath(ctx, -16, -7, 5, 11, 2.5);
    ctx.fill();
    roundRectPath(ctx, 11, -7, 5, 11, 2.5);
    ctx.fill();

    var headGrad = ctx.createRadialGradient(-3, -20, 1, 0, -16, 13);
    headGrad.addColorStop(0, "#ffd9b5");
    headGrad.addColorStop(1, "#d19d72");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, -17, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(70, 40, 22, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#4a2e18";
    ctx.beginPath();
    ctx.arc(0, -21, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1b120c";
    ctx.beginPath();
    ctx.arc(3.5, -16, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    var swingA = player.swing > 0 ? -1.15 + (1 - player.swing / 0.22) * 2.3 : -0.5;
    ctx.translate(13, -4);
    ctx.rotate(swingA);
    var handleGrad = ctx.createLinearGradient(0, -2, 3, 20);
    handleGrad.addColorStop(0, "#e0b781");
    handleGrad.addColorStop(1, "#8a5a2c");
    ctx.fillStyle = handleGrad;
    roundRectPath(ctx, -2, -3, 4, 23, 2);
    ctx.fill();
    var steelGrad = ctx.createLinearGradient(-10, -10, 10, -2);
    steelGrad.addColorStop(0, "#f2f5fa");
    steelGrad.addColorStop(0.5, "#aeb7c4");
    steelGrad.addColorStop(1, "#6e7785");
    ctx.fillStyle = steelGrad;
    roundRectPath(ctx, -9, -10, 18, 6, 3);
    ctx.fill();
    roundRectPath(ctx, -7, -13, 5, 6, 2);
    ctx.fill();
    roundRectPath(ctx, 2, -13, 5, 6, 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    if (player.swing > 0) {
      var a = Math.atan2(f.y, f.x);
      var arc = ctx.createLinearGradient(px - 36, py - 36, px + 36, py + 36);
      arc.addColorStop(0, "rgba(255, 233, 168, 0)");
      arc.addColorStop(0.5, "rgba(255, 233, 168, 0.8)");
      arc.addColorStop(1, "rgba(255, 233, 168, 0)");
      ctx.strokeStyle = arc;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(px, py, 38, a - 0.9, a + 0.9);
      ctx.stroke();
    }
  }

  function drawDragon(b) {
    var grounded = b.state === "grounded";
    var dive = b.state === "dive";
    var flap = Math.sin(b.wing) * 0.28;
    ctx.save();
    ctx.translate(b.x, b.y);

    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    ctx.ellipse(0, grounded ? 22 : 42, 46, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    if (dive) ctx.rotate(0.22);
    ctx.scale(grounded ? 0.96 : 1.08, grounded ? 0.96 : 1.08);
    var body = b.hitFlash > 0 ? "#f1e6ff" : "#38214f";
    var bodyGrad = ctx.createLinearGradient(-18, -30, 18, 28);
    bodyGrad.addColorStop(0, b.hitFlash > 0 ? "#ffffff" : "#7e54b8");
    bodyGrad.addColorStop(0.55, body);
    bodyGrad.addColorStop(1, "#170c24");

    /* tail */
    ctx.strokeStyle = body;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.quadraticCurveTo(-44, 18, -50, 44);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-50, 44);
    ctx.quadraticCurveTo(-58, 52, -54, 58);
    ctx.stroke();

    /* wings */
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(flap * side);
      var wingGrad = ctx.createLinearGradient(0, -8, 70, 24);
      wingGrad.addColorStop(0, "#4e2f7d");
      wingGrad.addColorStop(0.65, "#2d1a48");
      wingGrad.addColorStop(1, "#180d29");
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.moveTo(8, -5);
      ctx.quadraticCurveTo(34, -40, 70, -30);
      ctx.quadraticCurveTo(62, -16, 68, -2);
      ctx.quadraticCurveTo(52, -8, 46, 8);
      ctx.quadraticCurveTo(34, 0, 22, 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(180, 130, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(214, 186, 255, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(62, -24);
      ctx.moveTo(8, -1);
      ctx.lineTo(42, 4);
      ctx.stroke();
      ctx.restore();
    }

    /* body */
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 18, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20, 8, 35, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(220, 190, 255, 0.16)";
    ctx.beginPath();
    ctx.ellipse(-5, -4, 7, 13, -0.2, 0, Math.PI * 2);
    ctx.fill();

    /* legs */
    ctx.fillStyle = "#231336";
    for (var lx = -1; lx <= 1; lx += 2) {
      roundRectPath(ctx, lx * 12 - 5, 16, 10, 14, 4);
      ctx.fill();
      ctx.fillStyle = "#d8c2f2";
      ctx.fillRect(lx * 12 - 5, 26, 4, 3);
      ctx.fillRect(lx * 12 + 1, 26, 4, 3);
      ctx.fillStyle = "#231336";
    }

    /* neck and head */
    ctx.strokeStyle = body;
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(2, -32, 6, -40);
    ctx.stroke();
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(8, -46, 15, 11, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20, 8, 35, 0.6)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#2b1742";
    ctx.beginPath();
    ctx.moveTo(-2, -54);
    ctx.lineTo(-10, -70);
    ctx.lineTo(3, -60);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -56);
    ctx.lineTo(16, -72);
    ctx.lineTo(21, -56);
    ctx.closePath();
    ctx.fill();
    glow(ctx, 14, -47, 11, "rgba(185, 120, 255, 0.75)");
    ctx.fillStyle = "#f0dcff";
    ctx.beginPath();
    ctx.arc(13, -47, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd54a";
    ctx.beginPath();
    ctx.arc(14, -47, 1.4, 0, Math.PI * 2);
    ctx.fill();

    /* spines */
    ctx.fillStyle = "#9b63ee";
    for (var i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 7 - 3, -24 + Math.abs(i) * 2);
      ctx.lineTo(i * 7, -34 + Math.abs(i) * 2);
      ctx.lineTo(i * 7 + 4, -24 + Math.abs(i) * 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    if (grounded) {
      ctx.strokeStyle = "rgba(255, 233, 168, 0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(b.x, b.y + 18, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawGodzilla(b) {
    var stomp = b.state === "stompWind";
    var bob = Math.sin(b.walk) * 2;
    var vuln = b.vuln > 0;
    ctx.save();
    ctx.translate(b.x, b.y + bob);

    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(0, 70, 58, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    var green = b.hitFlash > 0 ? "#e8ffd8" : "#4d5a2c";
    var dark = b.hitFlash > 0 ? "#c8f0b0" : "#2d371a";
    var bodyGrad = ctx.createLinearGradient(-42, -28, 42, 60);
    bodyGrad.addColorStop(0, b.hitFlash > 0 ? "#ffffff" : "#788a45");
    bodyGrad.addColorStop(0.55, green);
    bodyGrad.addColorStop(1, "#1d2410");

    /* tail */
    ctx.strokeStyle = green;
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-24, 42);
    ctx.quadraticCurveTo(-68, 44, -86, 68);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-84, 66);
    ctx.quadraticCurveTo(-98, 74, -94, 84);
    ctx.stroke();

    /* legs */
    ctx.fillStyle = dark;
    roundRectPath(ctx, -32, 28, 24, 44, 9);
    ctx.fill();
    roundRectPath(ctx, 8, 28, 24, 44, 9);
    ctx.fill();
    ctx.fillStyle = "#d2c39b";
    roundRectPath(ctx, -36, 64, 14, 9, 3);
    ctx.fill();
    roundRectPath(ctx, 22, 64, 14, 9, 3);
    ctx.fill();

    /* body */
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 4, 38, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(18, 24, 10, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(220, 240, 180, 0.15)";
    ctx.beginPath();
    ctx.ellipse(-11, -2, 13, 23, -0.15, 0, Math.PI * 2);
    ctx.fill();

    /* dorsal plates */
    for (var i = 0; i < 5; i++) {
      var sx = -30 + i * 15;
      var plate = ctx.createLinearGradient(sx, -18, sx + 8, -54);
      plate.addColorStop(0, "#6b2fc2");
      plate.addColorStop(1, vuln ? "#ffe066" : "#b388ff");
      ctx.fillStyle = plate;
      ctx.beginPath();
      ctx.moveTo(sx, -18);
      ctx.lineTo(sx + 7, -44 - (i % 2) * 10);
      ctx.lineTo(sx + 14, -18);
      ctx.closePath();
      ctx.fill();
    }

    /* chest core */
    var coreGrad = ctx.createRadialGradient(0, 2, 1, 0, 2, 16);
    coreGrad.addColorStop(0, vuln ? "#fff6c9" : "#e0b0ff");
    coreGrad.addColorStop(0.45, vuln ? "#ffd54a" : "#8b2fd6");
    coreGrad.addColorStop(1, "rgba(80, 20, 120, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 2, 17, 0, Math.PI * 2);
    ctx.fill();

    /* arms */
    ctx.fillStyle = dark;
    roundRectPath(ctx, -50, -12, 15, 36, 7);
    ctx.fill();
    roundRectPath(ctx, 35, -12, 15, 36, 7);
    ctx.fill();
    ctx.fillStyle = "#d2c39b";
    ctx.beginPath();
    ctx.arc(-42, 24, 5, 0, Math.PI * 2);
    ctx.arc(42, 24, 5, 0, Math.PI * 2);
    ctx.fill();

    /* head */
    var headDip = vuln ? 12 : 0;
    var headGrad = ctx.createLinearGradient(-24, -58 + headDip, 24, -20 + headDip);
    headGrad.addColorStop(0, b.hitFlash > 0 ? "#ffffff" : "#68773a");
    headGrad.addColorStop(1, "#2c3518");
    ctx.fillStyle = headGrad;
    roundRectPath(ctx, -23, -58 + headDip, 46, 38, 11);
    ctx.fill();
    ctx.strokeStyle = "rgba(18, 24, 10, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#242b13";
    roundRectPath(ctx, -16, -30 + headDip, 32, 10, 4);
    ctx.fill();
    ctx.fillStyle = "#e9e2c4";
    for (var t = -12; t <= 12; t += 8) ctx.fillRect(t, -30 + headDip, 4, 6);
    glow(ctx, -12, -46 + headDip, 9, "rgba(255, 213, 74, 0.7)");
    glow(ctx, 12, -46 + headDip, 9, "rgba(255, 213, 74, 0.7)");
    ctx.fillStyle = "#ffd54a";
    ctx.beginPath();
    ctx.ellipse(-13, -46 + headDip, 5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(13, -46 + headDip, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (stomp) {
      ctx.strokeStyle = "rgba(255, 224, 102, 0.9)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 34, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawGhidorah(b) {
    var vuln = b.vuln > 0;
    var flap = Math.sin(b.wing * 0.8) * 0.18;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(0, 46, 64, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    /* wings */
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(flap * side);
      var wingGrad = ctx.createLinearGradient(0, -10, 78, 28);
      wingGrad.addColorStop(0, "#6b4a1c");
      wingGrad.addColorStop(0.5, "#b68a3a");
      wingGrad.addColorStop(1, "#3e2b10");
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.quadraticCurveTo(40, -46, 84, -34);
      ctx.quadraticCurveTo(74, -14, 78, 4);
      ctx.quadraticCurveTo(58, -6, 48, 12);
      ctx.quadraticCurveTo(34, 2, 22, 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 224, 130, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 236, 170, 0.25)";
      ctx.beginPath();
      ctx.moveTo(10, -6);
      ctx.lineTo(74, -26);
      ctx.moveTo(10, -2);
      ctx.lineTo(46, 8);
      ctx.stroke();
      ctx.restore();
    }

    /* tails */
    ctx.strokeStyle = "#7a5a22";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, 28);
    ctx.quadraticCurveTo(-42, 44, -54, 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, 28);
    ctx.quadraticCurveTo(40, 44, 50, 60);
    ctx.stroke();

    /* body */
    var bodyGrad = ctx.createLinearGradient(-30, -30, 30, 40);
    bodyGrad.addColorStop(0, b.hitFlash > 0 ? "#fffbe6" : "#e6c263");
    bodyGrad.addColorStop(0.5, "#9a742a");
    bodyGrad.addColorStop(1, "#3b2a10");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 8, 30, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(40, 26, 8, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 245, 200, 0.2)";
    ctx.beginPath();
    ctx.ellipse(-8, 2, 10, 19, -0.15, 0, Math.PI * 2);
    ctx.fill();

    /* chest reactor */
    glow(ctx, 0, 8, 20, vuln ? "rgba(255, 246, 180, 0.95)" : "rgba(255, 207, 74, 0.7)");
    ctx.fillStyle = vuln ? "#fff6c9" : "#ffcf4a";
    ctx.beginPath();
    ctx.arc(0, 8, 7, 0, Math.PI * 2);
    ctx.fill();

    /* three necks and heads */
    var headPos = [
      { x: -30, y: -34, rot: -0.28 },
      { x: 0, y: -48, rot: 0 },
      { x: 30, y: -34, rot: 0.28 }
    ];
    for (var h = 0; h < headPos.length; h++) {
      var hp = headPos[h];
      ctx.strokeStyle = h === 1 ? "#c79a3c" : "#a17a2a";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hp.x * 0.3, -8);
      ctx.quadraticCurveTo(hp.x * 0.85, hp.y + 8, hp.x, hp.y + 6);
      ctx.stroke();
      ctx.save();
      ctx.translate(hp.x, hp.y);
      ctx.rotate(hp.rot);
      var headGrad = ctx.createLinearGradient(-12, -10, 12, 12);
      headGrad.addColorStop(0, b.hitFlash > 0 ? "#ffffff" : "#f0d37c");
      headGrad.addColorStop(1, "#6b4b16");
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(40, 26, 8, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#4a3310";
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(-14, -21);
      ctx.lineTo(-2, -11);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(14, -21);
      ctx.lineTo(2, -11);
      ctx.closePath();
      ctx.fill();
      glow(ctx, 5, -2, 8, "rgba(255, 240, 160, 0.8)");
      ctx.fillStyle = "#fff6c9";
      ctx.beginPath();
      ctx.arc(6, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff4d4d";
      ctx.beginPath();
      ctx.arc(6.5, -2, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a260c";
      ctx.beginPath();
      ctx.moveTo(8, 4);
      ctx.lineTo(18, 2);
      ctx.lineTo(10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /* legs */
    ctx.fillStyle = "#4c3614";
    roundRectPath(ctx, -24, 30, 16, 22, 6);
    ctx.fill();
    roundRectPath(ctx, 8, 30, 16, 22, 6);
    ctx.fill();
    ctx.restore();
  }

  function drawMothra(b) {
    var vuln = b.state === "land" || b.vuln > 0;
    var flap = Math.sin(b.wing) * 0.3;
    ctx.save();
    ctx.translate(b.x, b.y + (vuln ? 18 : 0));
    ctx.fillStyle = "rgba(0,0,0,0.26)";
    ctx.beginPath();
    ctx.ellipse(0, 38, 56, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    /* wings */
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(flap * side);
      var upper = ctx.createLinearGradient(0, -18, 72, 16);
      upper.addColorStop(0, "#e8fff8");
      upper.addColorStop(0.4, "#7ef7d4");
      upper.addColorStop(1, "#2c8f86");
      ctx.fillStyle = upper;
      ctx.beginPath();
      ctx.moveTo(8, -6);
      ctx.quadraticCurveTo(36, -44, 72, -26);
      ctx.quadraticCurveTo(62, -8, 66, 6);
      ctx.quadraticCurveTo(38, 0, 16, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(20, 80, 76, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      var lower = ctx.createLinearGradient(0, 6, 54, 44);
      lower.addColorStop(0, "#ffd9ef");
      lower.addColorStop(0.5, "#f59ad0");
      lower.addColorStop(1, "#8a3d79");
      ctx.fillStyle = lower;
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.quadraticCurveTo(36, 14, 54, 32);
      ctx.quadraticCurveTo(36, 46, 18, 34);
      ctx.quadraticCurveTo(10, 24, 4, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(90, 30, 80, 0.45)";
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.arc(44, -14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2c8f86";
      ctx.beginPath();
      ctx.arc(44, -14, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* fuzzy body */
    var bodyGrad = ctx.createLinearGradient(-14, -20, 14, 32);
    bodyGrad.addColorStop(0, b.hitFlash > 0 ? "#ffffff" : "#fff6e9");
    bodyGrad.addColorStop(0.55, "#e9cfa9");
    bodyGrad.addColorStop(1, "#8b6a4c");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(80, 55, 35, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(90, 60, 40, 0.3)";
    for (var s = 0; s < 5; s++) {
      ctx.fillRect(-12, -10 + s * 9, 24, 2);
    }

    /* head and antennae */
    ctx.fillStyle = "#f6e2c5";
    ctx.beginPath();
    ctx.arc(0, -24, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(80, 55, 35, 0.55)";
    ctx.stroke();
    ctx.strokeStyle = "#5a3e28";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -34);
    ctx.quadraticCurveTo(-18, -52, -26, -46);
    ctx.moveTo(4, -34);
    ctx.quadraticCurveTo(18, -52, 26, -46);
    ctx.stroke();
    glow(ctx, -5, -25, 8, "rgba(126, 247, 212, 0.8)");
    glow(ctx, 5, -25, 8, "rgba(126, 247, 212, 0.8)");
    ctx.fillStyle = "#2c8f86";
    ctx.beginPath();
    ctx.arc(-5, -25, 3, 0, Math.PI * 2);
    ctx.arc(5, -25, 3, 0, Math.PI * 2);
    ctx.fill();

    if (vuln) {
      ctx.strokeStyle = "rgba(255, 233, 168, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 10, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawRodan(b) {
    var grounded = b.state === "grounded";
    var dive = b.state === "dive";
    var flap = Math.sin(b.wing * 1.5) * 0.24;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(0, grounded ? 24 : 42, 46, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    if (dive) ctx.rotate(0.18);
    ctx.scale(grounded ? 0.95 : 1.05, grounded ? 0.95 : 1.05);

    /* wings with lava gradient */
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(flap * side);
      var wingGrad = ctx.createLinearGradient(0, -10, 80, 30);
      wingGrad.addColorStop(0, "#ffb15c");
      wingGrad.addColorStop(0.45, "#c9411b");
      wingGrad.addColorStop(1, "#5e180c");
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.quadraticCurveTo(38, -42, 82, -28);
      ctx.quadraticCurveTo(68, -12, 74, 2);
      ctx.quadraticCurveTo(48, -4, 42, 12);
      ctx.quadraticCurveTo(28, 2, 16, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 200, 120, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 226, 160, 0.3)";
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(72, -24);
      ctx.moveTo(8, 0);
      ctx.lineTo(42, 6);
      ctx.stroke();
      ctx.restore();
    }

    /* tail */
    ctx.strokeStyle = "#8e2b16";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.quadraticCurveTo(6, 40, -4, 54);
    ctx.stroke();

    /* body */
    var bodyGrad = ctx.createLinearGradient(-18, -26, 18, 30);
    bodyGrad.addColorStop(0, b.hitFlash > 0 ? "#fff4e6" : "#ff9a52");
    bodyGrad.addColorStop(0.55, "#a52e16");
    bodyGrad.addColorStop(1, "#4a1209");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(50, 10, 5, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 220, 160, 0.2)";
    ctx.beginPath();
    ctx.ellipse(-5, -2, 6, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();

    /* legs */
    ctx.fillStyle = "#5a170b";
    roundRectPath(ctx, -13, 16, 9, 14, 4);
    ctx.fill();
    roundRectPath(ctx, 4, 16, 9, 14, 4);
    ctx.fill();

    /* head and crest */
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(4, -30, 12, 10, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(50, 10, 5, 0.6)";
    ctx.stroke();
    ctx.fillStyle = "#ffd27a";
    ctx.beginPath();
    ctx.moveTo(12, -31);
    ctx.lineTo(30, -25);
    ctx.lineTo(13, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#c9411b";
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.lineTo(-12, -52);
    ctx.lineTo(2, -40);
    ctx.closePath();
    ctx.fill();
    glow(ctx, 8, -32, 8, "rgba(255, 224, 102, 0.8)");
    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.arc(8, -32, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (!grounded) glow(ctx, 0, 4, 42, "rgba(255, 120, 45, 0.16)");
    if (grounded) {
      ctx.strokeStyle = "rgba(255, 233, 168, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 14, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawDestoroyah(b) {
    var vuln = b.vuln > 0;
    var stomp = b.state === "stompWind";
    var bob = Math.sin(b.walk) * 2;
    ctx.save();
    ctx.translate(b.x, b.y + bob);
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 66, 60, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    /* wings */
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.scale(side, 1);
      var wingGrad = ctx.createLinearGradient(0, -20, 76, 24);
      wingGrad.addColorStop(0, "#5a1026");
      wingGrad.addColorStop(0.55, "#2e0a16");
      wingGrad.addColorStop(1, "#14050a");
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.moveTo(10, -8);
      ctx.quadraticCurveTo(40, -48, 78, -34);
      ctx.quadraticCurveTo(68, -16, 72, 0);
      ctx.quadraticCurveTo(48, -8, 38, 14);
      ctx.quadraticCurveTo(26, 2, 16, 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 95, 138, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    /* tail */
    ctx.strokeStyle = "#3c0d1b";
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-18, 40);
    ctx.quadraticCurveTo(-58, 46, -72, 68);
    ctx.stroke();
    ctx.strokeStyle = "#ff5f8a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-20, 36);
    ctx.quadraticCurveTo(-58, 42, -72, 64);
    ctx.stroke();

    /* legs */
    ctx.fillStyle = "#2a0914";
    roundRectPath(ctx, -32, 28, 24, 42, 9);
    ctx.fill();
    roundRectPath(ctx, 8, 28, 24, 42, 9);
    ctx.fill();
    ctx.fillStyle = "#c9b7a2";
    roundRectPath(ctx, -35, 62, 13, 8, 3);
    ctx.fill();
    roundRectPath(ctx, 22, 62, 13, 8, 3);
    ctx.fill();

    /* armored body */
    var bodyGrad = ctx.createLinearGradient(-40, -30, 40, 48);
    bodyGrad.addColorStop(0, b.hitFlash > 0 ? "#fff2f6" : "#7a1d37");
    bodyGrad.addColorStop(0.5, "#3a0e1d");
    bodyGrad.addColorStop(1, "#16050b");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 4, 36, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 120, 160, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 200, 220, 0.12)";
    ctx.beginPath();
    ctx.ellipse(-10, -2, 11, 21, -0.15, 0, Math.PI * 2);
    ctx.fill();

    /* glowing core */
    glow(ctx, 0, 4, 28, vuln ? "rgba(255, 240, 170, 0.95)" : "rgba(255, 95, 138, 0.75)");
    var coreGrad = ctx.createRadialGradient(0, 4, 1, 0, 4, 15);
    coreGrad.addColorStop(0, vuln ? "#fff6c9" : "#ffd0dc");
    coreGrad.addColorStop(0.5, vuln ? "#ffd54a" : "#ff5f8a");
    coreGrad.addColorStop(1, "rgba(120, 10, 40, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 4, 16, 0, Math.PI * 2);
    ctx.fill();

    /* arms with claws */
    ctx.fillStyle = "#2a0914";
    roundRectPath(ctx, -52, -10, 16, 38, 7);
    ctx.fill();
    roundRectPath(ctx, 36, -10, 16, 38, 7);
    ctx.fill();
    ctx.fillStyle = "#e8d8c8";
    for (var c = 0; c < 3; c++) {
      ctx.fillRect(-50 + c * 5, 26, 3, 8);
      ctx.fillRect(39 + c * 5, 26, 3, 8);
    }

    /* head and horns */
    var headGrad = ctx.createLinearGradient(-22, -60, 22, -20);
    headGrad.addColorStop(0, b.hitFlash > 0 ? "#ffffff" : "#a02a48");
    headGrad.addColorStop(1, "#2b0812");
    ctx.fillStyle = headGrad;
    roundRectPath(ctx, -20, -58, 40, 36, 11);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 120, 160, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#3a0e1d";
    ctx.beginPath();
    ctx.moveTo(-16, -56);
    ctx.lineTo(-28, -78);
    ctx.lineTo(-6, -62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -56);
    ctx.lineTo(28, -78);
    ctx.lineTo(6, -62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#240710";
    roundRectPath(ctx, -14, -30, 28, 8, 3);
    ctx.fill();
    ctx.fillStyle = "#f4e7d8";
    for (var t = -10; t <= 10; t += 6) ctx.fillRect(t, -30, 3, 5);
    glow(ctx, -10, -46, 9, "rgba(255, 120, 160, 0.85)");
    glow(ctx, 10, -46, 9, "rgba(255, 120, 160, 0.85)");
    ctx.fillStyle = "#ffe0ea";
    ctx.beginPath();
    ctx.ellipse(-10, -46, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(10, -46, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (stomp) {
      ctx.strokeStyle = "rgba(255, 95, 138, 0.9)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 32, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawBoss() {
    if (!boss) return;
    if (!boss.alive && stage < BOSSES.length && cutscene > 0) {
      /* fading defeated boss */
    }
    ctx.save();
    if (!boss.alive) ctx.globalAlpha = 0.45;
    if (boss.kind === "dragon") drawDragon(boss);
    else if (boss.kind === "godzilla") drawGodzilla(boss);
    else if (boss.kind === "ghidorah") drawGhidorah(boss);
    else if (boss.kind === "mothra") drawMothra(boss);
    else if (boss.kind === "rodan") drawRodan(boss);
    else if (boss.kind === "destoroyah") drawDestoroyah(boss);
    ctx.restore();
  }

  function drawTelegraph() {
    if (!boss || !boss.alive) return;
    if (boss.state === "beamCharge") {
      var beams = [];
      if (boss.kind === "godzilla") {
        beams = [{ ox: boss.x, oy: boss.y + 26, angle: boss.beamTarget, colour: "rgba(178, 107, 255, 0.35)" }];
      } else if (boss.kind === "ghidorah") {
        beams = [
          { ox: boss.x, oy: boss.y, angle: boss.beamTarget - 0.55, colour: "rgba(255, 224, 102, 0.25)" },
          { ox: boss.x, oy: boss.y, angle: boss.beamTarget, colour: "rgba(255, 224, 102, 0.3)" },
          { ox: boss.x, oy: boss.y, angle: boss.beamTarget + 0.55, colour: "rgba(255, 224, 102, 0.25)" }
        ];
      } else if (boss.kind === "destoroyah") {
        beams = [{ ox: boss.x, oy: boss.y + 18, angle: boss.beamTarget, colour: "rgba(255, 95, 138, 0.35)" }];
      }
      ctx.save();
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      beams.forEach(function (beam) {
        ctx.strokeStyle = beam.colour;
        ctx.beginPath();
        ctx.moveTo(beam.ox, beam.oy);
        ctx.lineTo(beam.ox + Math.cos(beam.angle) * 720, beam.oy + Math.sin(beam.angle) * 720);
        ctx.stroke();
      });
      ctx.restore();
    }
    if (boss.state === "beamCharge" || boss.state === "beam") {
      var pulse = 0.7 + Math.sin(performance.now() / 90) * 0.3;
      glow(ctx, boss.x, boss.kind === "godzilla" ? boss.y + 26 : (boss.kind === "destoroyah" ? boss.y + 18 : boss.y), 42 * pulse, boss.def.color);
    }
  }

  function drawBeam() {
    if (!boss) return;
    var beams = currentBeams(boss);
    beams.forEach(function (beam) {
      var len = 900;
      for (var step = 30; step < 900; step += 16) {
        var bx = Math.floor((beam.ox + Math.cos(beam.angle) * step) / TILE);
        var by = Math.floor((beam.oy + Math.sin(beam.angle) * step) / TILE);
        if (bx < 0 || by < 0 || bx >= COLS || by >= ROWS) break;
        if (world[by][bx] === 1) { len = step; break; }
      }
      var ex = beam.ox + Math.cos(beam.angle) * len;
      var ey = beam.oy + Math.sin(beam.angle) * len;
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = beam.colour;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(beam.ox, beam.oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(beam.ox, beam.oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(beam.ox, beam.oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
      glow(ctx, beam.ox, beam.oy, 34, beam.colour);
    });
  }

  function drawEffects() {
    shockwaves.forEach(function (w) {
      var alpha = Math.max(0, 1 - w.r / 640);
      ctx.save();
      ctx.strokeStyle = w.colour;
      ctx.globalAlpha = alpha * 0.75;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 245, 200, 0.8)";
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r - 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
    fireballs.forEach(function (f) {
      glow(ctx, f.x, f.y, f.r * 2.8, f.colour);
      var g = ctx.createRadialGradient(f.x - f.r * 0.3, f.y - f.r * 0.3, 1, f.x, f.y, f.r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, f.colour);
      g.addColorStop(1, "rgba(30, 10, 20, 0.6)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    });
    particles.forEach(function (p) {
      ctx.globalAlpha = Math.min(1, p.life * 2.5);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    floaters.forEach(function (f) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = "bold 16px ui-monospace, monospace";
      ctx.fillStyle = "#1b120c";
      ctx.fillText(f.text, f.x + 2, f.y + 2);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    if (mode === "playing") {
      var bx = aimTile.x * TILE;
      var by = aimTile.y * TILE;
      ctx.strokeStyle = tileBlocked(aimTile.x, aimTile.y) ? "rgba(255, 255, 255, 0.35)" : "rgba(255, 233, 168, 0.9)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, bx + 2, by + 2, TILE - 4, TILE - 4, 5);
      ctx.stroke();
    }
  }

  function drawVignette() {
    var grd = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    grd.addColorStop(0, "rgba(0,0,0,0)");
    grd.addColorStop(1, "rgba(8, 4, 12, 0.55)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    ctx.save();
    if (shake > 0.2 && !reduceMotion) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawGround();
    if (!world.length) { ctx.restore(); return; }
    drawBlocks();
    drawTelegraph();
    drawBoss();
    drawBeam();
    drawEffects();
    if (player) drawPlayer();
    drawVignette();
    ctx.restore();

    if (boss) {
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.fillStyle = "rgba(255, 233, 168, 0.88)";
      ctx.fillText(boss.def.label.toUpperCase(), 18, H - 40);
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillText("Boss " + stage + " of " + BOSSES.length + (kills ? " · wins: " + kills : ""), 18, H - 24);
    }
  }

  /* ---------------------------------------------------------------- loop */
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (mode !== "playing") {
      if (world.length) draw();
      return;
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 26);
    update(dt);
    draw();
    if (mode !== "playing" && world.length) draw();
  }

  function showOverlay(kicker, title, text, button) {
    overlayKicker.textContent = kicker;
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startBtn.textContent = button;
    overlay.hidden = false;
  }

  function start() {
    if (mode === "idle" || mode === "won" || mode === "lost") {
      resetGame();
      setMode("playing");
      overlay.hidden = true;
      canvas.focus({ preventScroll: true });
      toast("Go! Break blocks with X, place with B");
    } else if (mode === "paused") {
      setMode("playing");
      overlay.hidden = true;
      canvas.focus({ preventScroll: true });
    }
  }

  function win() {
    kills++;
    setMode("won");
    player.hp = Math.max(1, player.hp);
    elBossFill.style.width = "0%";
    showOverlay("Victory", "ALL SIX BOSSES DOWN", "Dragon, Godzilla, Ghidorah, Mothra, Rodan and Destoroyah are beaten. The arena is wrecked and the amps still work. That is how you win.", "Play again");
    scoreLine.textContent = "WIN — all " + BOSSES.length + " bosses beaten with " + Math.ceil(player.hp / 2) + " hearts left.";
    burst(player.x, player.y, "#ffe066", 40);
  }

  function lose() {
    setMode("lost");
    var who = boss ? boss.name : "The bosses";
    showOverlay("Game over", "YOU DIED", "Out of hearts. " + who + " is still standing on your stage. Restart, stack more cover, and swing in the open windows.", "Retry");
    scoreLine.textContent = "LOST — " + who + " keeps the arena. For now.";
  }

  function pause() {
    if (mode === "playing") {
      setMode("paused");
      showOverlay("Paused", "PAUSED", "The boss is waiting very politely. Take your time.", "Resume");
    } else if (mode === "paused") {
      setMode("playing");
      overlay.hidden = true;
      canvas.focus({ preventScroll: true });
    }
  }

  startBtn.addEventListener("click", start);
  retryBtn.addEventListener("click", function () { resetGame(); setMode("playing"); overlay.hidden = true; canvas.focus({ preventScroll: true }); toast("Fresh arena. Go."); });
  pauseBtn.addEventListener("click", pause);
  swingBtn.addEventListener("click", function () { canvas.focus({ preventScroll: true }); swing(); });
  placeBtn.addEventListener("click", placeBlock);
  breakBtn.addEventListener("click", breakBlock);

  document.addEventListener("keydown", function (e) {
    if (e.target instanceof HTMLInputElement) return;
    var k = e.key;
    if (k === " " || k === "Spacebar") {
      var tag = (e.target.tagName || "").toLowerCase();
      if (tag === "button" || tag === "a") { if (k !== " ") return; }
      if (k === " ") e.preventDefault();
      if (mode === "playing") swing();
      else if (mode === "idle" || mode === "won" || mode === "lost") start();
    }
    if (k === "p" || k === "P") pause();
    if (k === "b" || k === "B") placeBlock();
    if (k === "x" || k === "X") breakBlock();
    keys[k] = true;
  });
  document.addEventListener("keyup", function (e) { keys[e.key] = false; });

  canvas.addEventListener("pointerdown", function (e) {
    canvas.setPointerCapture(e.pointerId);
    if (mode === "idle" || mode === "won" || mode === "lost") { start(); return; }
    if (mode !== "playing") return;
    var r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * W;
    pointer.y = ((e.clientY - r.top) / r.height) * H;
    pointer.down = true;
    if (e.button === 2) return;
    var fdx = pointer.x - player.x;
    var fdy = pointer.y - player.y;
    var fl = Math.hypot(fdx, fdy) || 1;
    player.face.x = fdx / fl;
    player.face.y = fdy / fl;
    swing();
  });
  canvas.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * W;
    pointer.y = ((e.clientY - r.top) / r.height) * H;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    canvas.addEventListener(ev, function () { pointer.down = false; });
  });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); placeBlock(); });

  resetGame();
  setMode("idle");
  window.gameState = function () {
    return {
      stage: stage,
      mode: mode,
      player: player,
      boss: boss,
      dragon: stage === 1 ? boss : null,
      godzilla: stage === 2 ? boss : null,
      bosses: BOSSES.map(function (b) { return b.name; }),
      bossCount: BOSSES.length,
      kills: kills
    };
  };

  requestAnimationFrame(function (t) { last = t; frame(t); });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && mode === "playing") pause();
  });
})();
