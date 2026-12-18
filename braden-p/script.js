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
  var dragon;
  var godzilla;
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
  var bossMax = 12;

  var ARENA = { x0: TILE, y0: TILE, x1: W - TILE, y1: H - TILE };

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

  function resetWorld() {
    world = [];
    for (var y = 0; y < ROWS; y++) {
      var row = [];
      for (var x = 0; x < COLS; x++) {
        row.push(x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 ? 2 : 0);
      }
      world.push(row);
    }
    /* scattered dirt for cover, kept clear around the spawn and boss lane */
    var spawnX = COLS / 2;
    for (var i = 0; i < 46; i++) {
      var tx = 2 + Math.floor(Math.random() * (COLS - 4));
      var ty = 3 + Math.floor(Math.random() * (ROWS - 6));
      if (Math.abs(tx - spawnX) < 2 && ty > ROWS - 6) continue;
      world[ty][tx] = 1;
      if (Math.random() < 0.35 && tx + 1 < COLS - 1) world[ty][tx + 1] = 1;
      if (Math.random() < 0.25 && ty + 1 < ROWS - 1) world[ty + 1][tx] = 1;
    }
    world[ROWS - 2][Math.floor(COLS / 2)] = 0;
  }

  function newPlayer() {
    return {
      x: W / 2,
      y: H * 0.76,
      r: 10,
      speed: 172,
      hp: MAX_HP,
      blocks: 8,
      face: { x: 0, y: -1 },
      swing: 0,
      cooldown: 0,
      hurt: 0,
      step: 0
    };
  }

  function newDragon() {
    return {
      kind: "dragon",
      x: W / 2,
      y: H * 0.28,
      angle: 0,
      radiusX: 250,
      radiusY: 92,
      hp: bossMax,
      state: "circle",
      timer: 1.6,
      fireTimer: 1.1,
      vulnerable: 0,
      hitFlash: 0,
      vx: 0,
      vy: 0,
      wing: 0,
      alive: true
    };
  }

  function newGodzilla() {
    return {
      kind: "godzilla",
      x: W / 2,
      y: H * 0.3,
      hp: bossMax,
      state: "walk",
      timer: 2.2,
      beam: 0,
      beamAngle: 0,
      beamTarget: 0,
      vuln: 0,
      stompTimer: 0,
      hitFlash: 0,
      alive: true,
      walk: 0
    };
  }

  function resetGame() {
    resetWorld();
    player = newPlayer();
    dragon = newDragon();
    godzilla = null;
    fireballs = [];
    shockwaves = [];
    particles = [];
    floaters = [];
    stage = 1;
    kills = 0;
    shake = 0;
    cutscene = 0;
    clearTimeout(stageTimer);
    stageTimer = 0;
    keys = {};
    pointer.down = false;
    elBossName.textContent = "ENDER DRAGON";
    elBossFill.style.width = "100%";
    elBossFill.style.background = "";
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
    var boss = stage === 1 ? dragon : godzilla;
    if (boss) elBossFill.style.width = Math.max(0, (boss.hp / bossMax) * 100) + "%";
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
    player.x = Math.max(ARENA.x0 + 12, Math.min(ARENA.x1 - 12, player.x));
    player.y = Math.max(ARENA.y0 + 16, Math.min(ARENA.y1 - 8, player.y));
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
    burst(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, "#8b5a2b", 5);
    updateHud();
  }

  function breakBlock(silent) {
    if (mode !== "playing" || cutscene > 0) return -1;
    var t = frontTile();
    if (!tileBlocked(t.x, t.y) || world[t.y][t.x] === 2) { if (!silent) toast("Nothing to break there"); return -1; }
    world[t.y][t.x] = 0;
    player.blocks++;
    burst(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, "#a4703f", 8);
    updateHud();
    return 1;
  }

  function burst(x, y, colour, n) {
    for (var i = 0; i < n; i++) {
      particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 150,
        vy: (Math.random() - 0.5) * 150 - 30,
        life: 0.4 + Math.random() * 0.4,
        colour: colour,
        size: 2 + Math.random() * 4
      });
    }
  }

  function floater(x, y, text, colour) {
    floaters.push({ x: x, y: y, text: text, colour: colour, life: 0.9 });
  }

  function swing() {
    if (mode !== "playing" || cutscene > 0) return;
    if (player.cooldown > 0) return;
    player.cooldown = 0.32;
    player.swing = 0.22;
    if (!reduceMotion) shake = Math.max(shake, 2);
    breakBlock(true);
    var boss = stage === 1 ? dragon : godzilla;
    if (!boss || !boss.alive) return;

    var dx = boss.x - player.x;
    var dy = boss.y - player.y;
    var dist = Math.hypot(dx, dy);
    var range = stage === 1 ? 76 : 92;
    var dot = (dx / (dist || 1)) * player.face.x + (dy / (dist || 1)) * player.face.y;
    if (dist > range || dot < 0.25) return;

    if (stage === 1) {
      if (dragon.state !== "grounded" && dragon.vulnerable <= 0) {
        floater(dragon.x, dragon.y - 34, "MISS", "#ffe9a8");
        toast("It's too high — wait for the dive, then swing");
        return;
      }
      hitBoss(11);
    } else {
      if (godzilla.vuln > 0) hitBoss(14);
      else hitBoss(5);
    }
  }

  function hitBoss(amount) {
    var boss = stage === 1 ? dragon : godzilla;
    if (!boss || !boss.alive) return;
    boss.hp -= amount;
    boss.hitFlash = 0.18;
    floater(boss.x + (Math.random() - 0.5) * 30, boss.y - 30, "-" + amount, "#ffe066");
    burst(boss.x, boss.y, boss.kind === "dragon" ? "#c084fc" : "#7b8f3a", 10);
    updateHud();
    if (boss.hp <= 0) {
      boss.hp = 0;
      if (stage === 1) startStageTwo();
      else win();
    }
  }

  function startStageTwo() {
    dragon.alive = false;
    fireballs = [];
    stage = 2;
    cutscene = 2.6;
    shake = 12;
    toast("THE DRAGON FALLS… THE LAVA SPLITS");
    elBossName.textContent = "GODZILLA";
    elBossFill.style.width = "100%";
    elBossFill.style.background = "linear-gradient(90deg,#ff7a1a,#ffd54a)";
    dragon = dragon; /* keep for the corpse drawing */
    clearTimeout(stageTimer);
    stageTimer = setTimeout(function () {
      stageTimer = 0;
      if (stage !== 2 || godzilla) return;
      cutscene = 0;
      godzilla = newGodzilla();
      overlayKicker.textContent = "Stage two";
      overlayTitle.textContent = "GODZILLA RISES";
      overlayText.textContent = "The dragon is down. Something bigger came up through the floor. Purple laser, stomp waves — and its head dips after the beam. That is your window.";
      startBtn.textContent = "Bring it";
      overlay.hidden = false;
      setMode("paused");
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

  function spawnFireball(x, y, angle) {
    fireballs.push({ x: x, y: y, vx: Math.cos(angle) * 168, vy: Math.sin(angle) * 168, life: 3.2, r: 7 });
  }

  function updateDragon(dt) {
    dragon.wing += dt * 8;
    if (dragon.hitFlash > 0) dragon.hitFlash -= dt;

    if (dragon.state === "circle") {
      dragon.angle += dt * 0.9;
      dragon.x = W / 2 + Math.cos(dragon.angle) * dragon.radiusX;
      dragon.y = H * 0.3 + Math.sin(dragon.angle) * dragon.radiusY;
      dragon.timer -= dt;
      dragon.fireTimer -= dt;
      if (dragon.fireTimer <= 0) {
        dragon.fireTimer = 1.35 + Math.random() * 0.6;
        var ang = Math.atan2(player.y - dragon.y, player.x - dragon.x);
        spawnFireball(dragon.x, dragon.y, ang - 0.1);
        spawnFireball(dragon.x, dragon.y, ang + 0.1);
      }
      if (dragon.timer <= 0) {
        dragon.state = "dive";
        dragon.timer = 2.2;
        var d = Math.hypot(player.x - dragon.x, player.y - dragon.y) || 1;
        dragon.vx = ((player.x - dragon.x) / d) * 330;
        dragon.vy = ((player.y - dragon.y) / d) * 330;
        toast("Dragon diving — get ready to swing");
      }
    } else if (dragon.state === "dive") {
      dragon.x += dragon.vx * dt;
      dragon.y += dragon.vy * dt;
      dragon.x = Math.max(ARENA.x0 + 20, Math.min(ARENA.x1 - 20, dragon.x));
      dragon.y = Math.max(ARENA.y0 + 30, Math.min(ARENA.y1 - 40, dragon.y));
      if (Math.hypot(player.x - dragon.x, player.y - dragon.y) < 42) playerHurt(3, dragon.x, dragon.y);
      dragon.timer -= dt;
      if (dragon.timer <= 0) {
        dragon.state = "grounded";
        dragon.timer = 1.9;
        dragon.vulnerable = 1.9;
        if (!reduceMotion) shake = Math.max(shake, 4);
      }
    } else if (dragon.state === "grounded") {
      dragon.timer -= dt;
      dragon.vulnerable = dragon.timer;
      if (dragon.timer <= 0) {
        dragon.state = "circle";
        dragon.timer = 2.6;
        dragon.fireTimer = 0.9;
      }
    }
  }

  function updateGodzilla(dt) {
    if (godzilla.hitFlash > 0) godzilla.hitFlash -= dt;
    if (godzilla.vuln > 0) godzilla.vuln -= dt;

    if (godzilla.state === "walk") {
      var dx = player.x - godzilla.x;
      var dy = player.y - godzilla.y;
      var d = Math.hypot(dx, dy) || 1;
      if (d > 120) {
        godzilla.x += (dx / d) * 44 * dt;
        godzilla.y += (dy / d) * 44 * dt;
        godzilla.walk += dt * 6;
      }
      godzilla.timer -= dt;
      if (godzilla.timer <= 0) {
        godzilla.timer = 3.1;
        if (Math.random() < 0.55) {
          godzilla.state = "beamCharge";
          godzilla.timer = 0.85;
          toast("Beam charging — get behind a block");
        } else {
          godzilla.state = "stompWind";
          godzilla.timer = 0.7;
          toast("Stomp — do not stand in the ring");
        }
      }
    } else if (godzilla.state === "beamCharge") {
      godzilla.timer -= dt;
      godzilla.beamTarget = Math.atan2(player.y - (godzilla.y + 24), player.x - godzilla.x);
      if (godzilla.timer <= 0) {
        godzilla.state = "beam";
        godzilla.timer = 1.35;
        godzilla.beam = 0;
        godzilla.beamAngle = godzilla.beamTarget - 0.42;
        if (!reduceMotion) shake = Math.max(shake, 5);
      }
    } else if (godzilla.state === "beam") {
      godzilla.timer -= dt;
      godzilla.beam = 1 - Math.max(0, godzilla.timer) / 1.35;
      godzilla.beamAngle = godzilla.beamTarget - 0.42 + godzilla.beam * 0.84;
      beamHits();
      if (godzilla.timer <= 0) {
        godzilla.state = "walk";
        godzilla.timer = 2.2;
        godzilla.vuln = 2.0;
        toast("Head down — hit it now");
      }
    } else if (godzilla.state === "stompWind") {
      godzilla.timer -= dt;
      if (godzilla.timer <= 0) {
        godzilla.state = "walk";
        godzilla.timer = 2.6;
        shockwaves.push({ x: godzilla.x, y: godzilla.y + 30, r: 40, speed: 420, hit: false });
        if (!reduceMotion) shake = Math.max(shake, 8);
      }
    }
    godzilla.x = Math.max(ARENA.x0 + 60, Math.min(ARENA.x1 - 60, godzilla.x));
    godzilla.y = Math.max(ARENA.y0 + 70, Math.min(ARENA.y1 - 90, godzilla.y));
  }

  function beamHits() {
    if (!godzilla) return;
    var ox = godzilla.x;
    var oy = godzilla.y + 26;
    var a = godzilla.beamAngle;
    for (var step = 30; step < 900; step += 18) {
      var px = ox + Math.cos(a) * step;
      var py = oy + Math.sin(a) * step;
      var tx = Math.floor(px / TILE);
      var ty = Math.floor(py / TILE);
      if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) break;
      if (world[ty][tx] === 1) {
        burst(tx * TILE + TILE / 2, ty * TILE + TILE / 2, "#b26bff", 4);
        return;
      }
      if (Math.hypot(player.x - px, player.y - py) < 16) { playerHurt(2, px, py); return; }
    }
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

    if (stage === 1 && dragon.alive) updateDragon(dt);
    if (stage === 2 && godzilla) updateGodzilla(dt);

    /* fireballs */
    for (var i = fireballs.length - 1; i >= 0; i--) {
      var f = fireballs[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= dt;
      var hitSolid = solidAt(f.x, f.y) !== 0;
      if (hitSolid) {
        burst(f.x, f.y, "#c084fc", 6);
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

    /* shockwaves */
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

    /* particles + floaters */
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

    if (player.hp > 0) {
      var boss = stage === 1 ? dragon : godzilla;
      scoreLine.textContent = boss && boss.alive
        ? (stage === 1 ? "Dragon" : "Godzilla") + " at " + Math.max(0, Math.round(boss.hp)) + " / " + bossMax + " · " + player.blocks + " blocks in the bag"
        : "";
    }
  }

  /* ---------------------------------------------------------------- draw */
  function drawGround() {
    ctx.fillStyle = "#5d4227";
    ctx.fillRect(0, 0, W, H);
    var off = 0;
    for (var y = 0; y < H; y += 30) {
      for (var x = 0; x < W; x += 30) {
        var shade = ((x / 30 + y / 30) % 2) ? "#63482a" : "#593f24";
        ctx.fillStyle = shade;
        ctx.fillRect(x + 1, y + 1, 28, 28);
        ctx.fillStyle = "rgba(0,0,0,0.14)";
        ctx.fillRect(x + ((off + x) % 17), y + ((off + y) % 13), 4, 4);
      }
      off += 7;
    }
  }

  function drawBlocks() {
    for (var y = 1; y < ROWS - 1; y++) {
      for (var x = 1; x < COLS - 1; x++) {
        var v = world[y][x];
        if (!v) continue;
        var bx = x * TILE;
        var by = y * TILE;
        ctx.fillStyle = v === 2 ? "#3a332c" : "#8b5a2b";
        ctx.fillRect(bx, by, TILE, TILE);
        ctx.fillStyle = v === 2 ? "#57504a" : "#a4703f";
        ctx.fillRect(bx + 2, by + 2, TILE - 4, 6);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.fillRect(bx, by + TILE - 5, TILE, 5);
        ctx.fillRect(bx + TILE - 5, by, 5, TILE);
        if (v === 1) {
          ctx.fillStyle = "#6b4320";
          ctx.fillRect(bx + 5, by + 12, 5, 5);
          ctx.fillRect(bx + 19, by + 20, 4, 4);
        } else {
          ctx.strokeStyle = "#241f1b";
          ctx.strokeRect(bx + 0.5, by + 0.5, TILE - 1, TILE - 1);
        }
      }
    }
    /* border */
    ctx.fillStyle = "#241f1b";
    ctx.fillRect(0, 0, W, TILE);
    ctx.fillRect(0, H - TILE, W, TILE);
    ctx.fillRect(0, 0, TILE, H);
    ctx.fillRect(W - TILE, 0, TILE, H);
  }

  function pixelBlockPlayer() {
    var bob = Math.sin(player.step) * 1.6;
    var px = Math.round(player.x);
    var py = Math.round(player.y + bob);
    var hurtFlash = player.hurt > 0 && Math.floor(player.hurt * 14) % 2 === 0;
    ctx.save();
    ctx.translate(px, py);
    var f = player.face;
    var flip = f.x < -0.2 ? -1 : 1;
    ctx.scale(flip, 1);
    /* shadow */
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(-12, 12, 24, 6);
    /* legs */
    ctx.fillStyle = "#2f3f7a";
    var leg = Math.sin(player.step * 2) * 3;
    ctx.fillRect(-8, 4 + leg, 7, 9);
    ctx.fillRect(2, 4 - leg, 7, 9);
    /* body */
    ctx.fillStyle = hurtFlash ? "#fff" : "#3f6fa8";
    ctx.fillRect(-10, -9, 20, 15);
    ctx.fillStyle = "#2c527d";
    ctx.fillRect(-10, 2, 20, 4);
    /* arms */
    ctx.fillStyle = hurtFlash ? "#fff" : "#e8c39a";
    ctx.fillRect(-13, -7, 4, 9);
    ctx.fillRect(9, -7, 4, 9);
    /* head */
    ctx.fillStyle = hurtFlash ? "#fff" : "#e8c39a";
    ctx.fillRect(-8, -22, 16, 14);
    ctx.fillStyle = "#5a3b22";
    ctx.fillRect(-8, -23, 16, 5);
    ctx.fillStyle = "#241a10";
    ctx.fillRect(2, -17, 3, 3);
    /* pickaxe */
    ctx.save();
    var swingA = player.swing > 0 ? -1.15 + (1 - player.swing / 0.22) * 2.3 : -0.5;
    ctx.translate(11, -4);
    ctx.rotate(swingA);
    ctx.fillStyle = "#c9a06a";
    ctx.fillRect(-2, -2, 3, 20);
    ctx.fillStyle = "#b8bec8";
    ctx.fillRect(-8, -8, 16, 5);
    ctx.fillRect(-6, -11, 4, 5);
    ctx.fillRect(3, -11, 4, 5);
    ctx.restore();
    ctx.restore();

    /* swing arc */
    if (player.swing > 0) {
      var a = Math.atan2(f.y, f.x);
      ctx.strokeStyle = "rgba(255, 233, 168, 0.75)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 38, a - 0.9, a + 0.9);
      ctx.stroke();
    }
  }

  function drawDragon() {
    if (!dragon) return;
    var d = dragon;
    var flap = Math.sin(d.wing) * 0.35;
    ctx.save();
    ctx.translate(d.x, d.y);
    if (d.state === "dive") ctx.rotate(0.25);
    var grounded = d.state === "grounded";
    var scale = grounded ? 0.92 : 1.08;
    ctx.scale(scale, scale);
    var body = d.hitFlash > 0 ? "#f3e8ff" : "#2b1b3d";
    var glow = "#a878ff";
    /* wings */
    ctx.fillStyle = "#1d1229";
    ctx.save();
    ctx.rotate(flap);
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(-54, -26);
    ctx.lineTo(-42, 2);
    ctx.lineTo(-58, 14);
    ctx.lineTo(-10, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.rotate(-flap);
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(54, -26);
    ctx.lineTo(42, 2);
    ctx.lineTo(58, 14);
    ctx.lineTo(10, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    /* tail */
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(-34, 34);
    ctx.lineTo(-24, 6);
    ctx.closePath();
    ctx.fill();
    /* body */
    ctx.fillRect(-14, -12, 28, 26);
    ctx.fillStyle = body;
    ctx.fillRect(-16, -18, 32, 12);
    /* head */
    ctx.fillRect(-9, -28, 18, 12);
    ctx.fillRect(-4, -32, 9, 6);
    /* eyes */
    ctx.fillStyle = glow;
    ctx.fillRect(-7, -25, 4, 3);
    ctx.fillRect(4, -25, 4, 3);
    ctx.fillStyle = "#ffe9a8";
    ctx.fillRect(-6, -24, 2, 2);
    ctx.fillRect(5, -24, 2, 2);
    /* spines */
    ctx.fillStyle = "#7b2fd6";
    for (var i = -1; i <= 1; i++) ctx.fillRect(i * 7 - 2, -34 + Math.abs(i) * 2, 4, 6);
    /* claws */
    ctx.fillStyle = "#cdb6e8";
    ctx.fillRect(-14, 10, 5, 4);
    ctx.fillRect(9, 10, 5, 4);
    ctx.restore();

    if (grounded) {
      ctx.strokeStyle = "rgba(255, 233, 168, 0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(d.x, d.y + 18, 40, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawGodzilla() {
    if (!godzilla) return;
    var g = godzilla;
    var stomp = g.state === "stompWind";
    var bob = Math.sin(g.walk) * 2;
    ctx.save();
    ctx.translate(g.x, g.y + bob);
    var green = g.hitFlash > 0 ? "#e8ffd8" : "#4d5a2c";
    var dark = g.hitFlash > 0 ? "#c8f0b0" : "#333d1c";
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 66, 52, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    /* tail */
    ctx.fillStyle = green;
    ctx.beginPath();
    ctx.moveTo(-26, 44);
    ctx.lineTo(-84, 70);
    ctx.lineTo(-60, 34);
    ctx.closePath();
    ctx.fill();
    /* legs */
    ctx.fillStyle = dark;
    ctx.fillRect(-30, 30, 22, 40);
    ctx.fillRect(8, 30, 22, 40);
    ctx.fillStyle = "#cdbb93";
    ctx.fillRect(-34, 62, 12, 8);
    ctx.fillRect(22, 62, 12, 8);
    /* body */
    ctx.fillStyle = green;
    ctx.fillRect(-36, -22, 72, 58);
    ctx.fillStyle = "#6b7a3d";
    ctx.fillRect(-24, -14, 48, 36);
    /* chest glow (weak point) */
    ctx.fillStyle = g.vuln > 0 ? "#ffd54a" : "#8b2fd6";
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = g.vuln > 0 ? "#fff6c9" : "#d9a2ff";
    ctx.fillRect(-5, -5, 10, 10);
    /* arms */
    ctx.fillStyle = dark;
    ctx.fillRect(-48, -14, 14, 34);
    ctx.fillRect(34, -14, 14, 34);
    ctx.fillStyle = "#cdbb93";
    ctx.fillRect(-48, 16, 14, 6);
    ctx.fillRect(34, 16, 14, 6);
    /* head */
    var headDip = g.vuln > 0 ? 12 : 0;
    ctx.fillStyle = g.hitFlash > 0 ? "#e8ffd8" : "#55622f";
    ctx.fillRect(-24, -56 + headDip, 48, 36);
    ctx.fillStyle = dark;
    ctx.fillRect(-24, -30 + headDip, 48, 10);
    /* jaw */
    ctx.fillStyle = "#2c3318";
    ctx.fillRect(-16, -30 + headDip, 32, 8);
    ctx.fillStyle = "#e9e2c4";
    for (var t = -12; t <= 12; t += 8) ctx.fillRect(t, -30 + headDip, 4, 5);
    /* eyes */
    ctx.fillStyle = "#ffd54a";
    ctx.fillRect(-16, -48 + headDip, 6, 4);
    ctx.fillRect(10, -48 + headDip, 6, 4);
    /* spines */
    ctx.fillStyle = "#8b2fd6";
    for (var i = 0; i < 5; i++) {
      var sx = -28 + i * 14;
      ctx.beginPath();
      ctx.moveTo(sx, -22);
      ctx.lineTo(sx + 6, -40 - (i % 2) * 8);
      ctx.lineTo(sx + 12, -22);
      ctx.closePath();
      ctx.fill();
    }
    /* legs shake on stomp wind-up */
    if (stomp) {
      ctx.strokeStyle = "#ffe066";
      ctx.lineWidth = 3;
      ctx.strokeRect(-40, 26, 80, 46);
    }
    ctx.restore();
  }

  function drawBeam() {
    if (!godzilla || godzilla.state !== "beam") return;
    var ox = godzilla.x;
    var oy = godzilla.y + 26;
    var a = godzilla.beamAngle;
    var len = 900;
    for (var step = 30; step < 900; step += 18) {
      var bx = Math.floor((ox + Math.cos(a) * step) / TILE);
      var by = Math.floor((oy + Math.sin(a) * step) / TILE);
      if (bx < 0 || by < 0 || bx >= COLS || by >= ROWS) break;
      if (world[by][bx] === 1) { len = step; break; }
    }
    var ex = ox + Math.cos(a) * len;
    var ey = oy + Math.sin(a) * len;
    ctx.save();
    ctx.strokeStyle = "rgba(178, 107, 255, 0.35)";
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = "#e3d1ff";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  function drawEffects() {
    shockwaves.forEach(function (w) {
      ctx.strokeStyle = "rgba(255, 122, 26, " + Math.max(0, 1 - w.r / 640) + ")";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 213, 74, " + Math.max(0, 1 - w.r / 620) + ")";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r - 8, 0, Math.PI * 2);
      ctx.stroke();
    });
    fireballs.forEach(function (f) {
      ctx.fillStyle = "#7b2fd6";
      ctx.fillRect(f.x - 8, f.y - 8, 16, 16);
      ctx.fillStyle = "#e3d1ff";
      ctx.fillRect(f.x - 4, f.y - 4, 8, 8);
      ctx.fillStyle = "#fff";
      ctx.fillRect(f.x - 2, f.y - 2, 4, 4);
    });
    particles.forEach(function (p) {
      ctx.globalAlpha = Math.min(1, p.life * 2.5);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x, p.y, p.size, p.size);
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

    /* build cursor */
    if (mode === "playing") {
      var bx = aimTile.x * TILE;
      var by = aimTile.y * TILE;
      ctx.strokeStyle = tileBlocked(aimTile.x, aimTile.y) ? "rgba(255, 255, 255, 0.35)" : "rgba(255, 233, 168, 0.9)";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1.5, by + 1.5, TILE - 3, TILE - 3);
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
    if (stage === 2 && godzilla) drawGodzilla();
    if (dragon && (dragon.alive || stage === 2)) drawDragon();
    drawBeam();
    drawEffects();
    if (player) pixelBlockPlayer();
    drawVignette();
    ctx.restore();

    /* stage banner */
    ctx.font = "bold 13px ui-monospace, monospace";
    ctx.fillStyle = "rgba(255, 233, 168, 0.85)";
    ctx.fillText(stage === 1 ? "STAGE 1 — THE END" : "STAGE 2 — THE DEEP", 18, H - 40);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(kills ? "kills: " + kills : "no kills yet", 18, H - 24);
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
    showOverlay("Victory", "WORLD SAVED", "Dragon down. Godzilla back in the lava. The arena is wrecked and the amps still work. That is how you win.", "Play again");
    scoreLine.textContent = "WIN — both bosses beaten with " + Math.ceil(player.hp / 2) + " hearts left.";
    burst(player.x, player.y, "#ffe066", 40);
  }

  function lose() {
    setMode("lost");
    showOverlay("Game over", "YOU DIED", "Out of hearts. The bosses are still standing on your stage. Restart, stack more cover, and swing on the dives only.", "Retry");
    scoreLine.textContent = "LOST — the dragon and Godzilla keep the arena. For now.";
  }

  function pause() {
    if (mode === "playing") {
      setMode("paused");
      showOverlay("Paused", "PAUSED", "The dragon is hovering very politely. Take your time.", "Resume");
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
    return { stage: stage, mode: mode, player: player, dragon: dragon, godzilla: godzilla };
  };

  requestAnimationFrame(function (t) { last = t; frame(t); });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && mode === "playing") pause();
  });
})();