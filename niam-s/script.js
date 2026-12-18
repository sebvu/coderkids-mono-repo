(function () {
  "use strict";
  /* Read long passages in sentence-sized chunks so browsers do not cut them off. */
  function speakLong(text, rate, pitch, isLive, done) {
    var parts = String(text).replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [text];
    var chunks = [], buf = "";
    parts.forEach(function (part) {
      part = part.trim();
      if (!part) return;
      if (buf && buf.length + part.length + 1 > 170) { chunks.push(buf); buf = part; }
      else buf = buf ? buf + " " + part : part;
    });
    if (buf) chunks.push(buf);
    var i = 0;
    function next() {
      if (!isLive()) return;
      if (i >= chunks.length) { done(); return; }
      var u = new window.SpeechSynthesisUtterance(chunks[i++]);
      u.rate = rate;
      u.pitch = pitch;
      u.lang = "en-US";
      u.onend = next;
      u.onerror = function (ev) {
        var err = ev && ev.error;
        if (err === "interrupted" || err === "canceled") return;
        done();
      };
      try { window.speechSynthesis.speak(u); } catch { done(); }
    }
    next();
  }

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  var rand = function (n) { return Math.floor(Math.random() * n); };
  var pick = function (a) { return a[rand(a.length)]; };
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch {} }
  };

  /* ---------- sound ---------- */
  var audio = null;
  var soundOn = store.get("niam.sound") === "on";
  var soundBtn = $("#soundBtn");

  function ensureAudio() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { audio = new AC(); } catch { audio = null; } }
    }
    if (audio && audio.state === "suspended" && audio.resume) { try { audio.resume(); } catch {} }
    return audio;
  }

  function tone(freq, start, dur, type, vol) {
    var ac = ensureAudio();
    if (!ac) return null;
    try {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || "sine";
      if (osc.frequency && osc.frequency.setValueAtTime) osc.frequency.setValueAtTime(freq, start);
      if (gain.gain) {
        if (gain.gain.setValueAtTime) gain.gain.setValueAtTime(0.0001, start);
        if (gain.gain.exponentialRampToValueAtTime) {
          gain.gain.exponentialRampToValueAtTime(vol || 0.05, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        }
      }
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + dur + 0.03);
      return osc;
    } catch { return null; }
  }

  function blip(freq, dur, type, vol) {
    if (!soundOn) return;
    var ac = ensureAudio();
    if (!ac) return;
    tone(freq, ac.currentTime + 0.005, dur || 0.12, type, vol || 0.05);
  }

  function chime(step) {
    if (!soundOn) return;
    var ac = ensureAudio();
    if (!ac) return;
    var base = 523.25 * Math.pow(2, ((step % 7) * 2) / 12);
    tone(base, ac.currentTime + 0.01, 0.16, "triangle", 0.05);
    tone(base * 1.5, ac.currentTime + 0.09, 0.14, "sine", 0.03);
  }

  function updateSound() {
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");
    soundBtn.textContent = soundOn ? "🔊 Sound on" : "🔇 Sound off";
  }
  updateSound();
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    updateSound();
    store.set("niam.sound", soundOn ? "on" : "off");
    if (soundOn) { ensureAudio(); blip(700, 0.1, "sine", 0.04); }
  });

  /* ---------- confetti ---------- */
  var confettiColors = ["#e63946", "#f78c1f", "#ffd93d", "#43b85c", "#2f7de0", "#5b4bc4", "#9b5de5"];
  function confetti(count) {
    for (var i = 0; i < count; i++) {
      var piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = (Math.random() * 100).toFixed(2) + "vw";
      piece.style.background = pick(confettiColors);
      piece.style.animationDelay = (Math.random() * 0.3).toFixed(2) + "s";
      piece.style.animationDuration = (1.2 + Math.random() * 0.9).toFixed(2) + "s";
      if (rand(3) === 0) piece.style.borderRadius = "50%";
      document.body.appendChild(piece);
      window.setTimeout(function (el) { return function () { if (el.parentNode) el.parentNode.removeChild(el); }; }(piece), 2500);
    }
  }

  /* ---------- game ---------- */
  var canvas = $("#gameCanvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var W = canvas ? canvas.width : 960;
  var H = canvas ? canvas.height : 540;
  var overlay = $("#stageOverlay");
  var overlayTitle = $("#overlayTitle");
  var overlayText = $("#overlayText");
  var startBtn = $("#startBtn");
  var buildBtn = $("#buildBtn");
  var restartBtn = $("#restartBtn");
  var buildNote = $("#buildNote");
  var brickCountEl = $("#brickCount");
  var houseStateEl = $("#houseState");
  var BRICK_COLORS = ["#e63946", "#f78c1f", "#ffd93d", "#43b85c", "#2f7de0", "#5b4bc4", "#9b5de5"];
  var BRICK_SPOTS = [
    [118, 424], [246, 502], [430, 414], [566, 452], [700, 428], [846, 498], [906, 416]
  ];
  var SPOT = { x: 300, y: 436 };
  var GROUND_TOP = 380;
  var WATER_TOP = 470;
  var state = {
    running: false,
    built: false,
    building: 0,
    bricks: 0,
    time: 0,
    target: null,
    niam: { x: 190, y: 448, face: 1, walk: 0, bob: 0 },
    ari: { x: 150, y: 466, face: 1, walk: 0, hop: 0 },
    bricksList: [],
    houseBricks: [],
    sparkles: [],
    keys: {},
    godzillaWave: 0,
    stomp: 0
  };
  var raf = 0;
  var last = 0;

  function resetBricks() {
    state.bricksList = BRICK_SPOTS.map(function (spot, i) {
      return { x: spot[0], y: spot[1], color: BRICK_COLORS[i], got: false, phase: Math.random() * Math.PI * 2 };
    });
  }

  function resetGame(quick) {
    state.built = false;
    state.building = 0;
    state.bricks = 0;
    state.time = 0;
    state.target = null;
    state.sparkles = [];
    state.running = false;
    state.keys = {};
    state.godzillaWave = 0;
    state.stomp = 0;
    planHouse();
    state.niam.x = 190;
    state.niam.y = 448;
    state.niam.face = 1;
    state.niam.walk = 0;
    state.ari.x = 130;
    state.ari.y = 462;
    state.ari.face = 1;
    state.ari.walk = 0;
    resetBricks();
    buildBtn.disabled = true;
    buildNote.textContent = "";
    overlayTitle.textContent = "Welcome to Rainbow Bay!";
    overlayText.textContent = "Niam and Ari want a house on this island. Collect all seven rainbow bricks and the build spot will light up.";
    startBtn.textContent = "Let's explore";
    buildBtn.textContent = "🔨 Build here";
    updateHud();
    if (!quick) overlay.classList.remove("hide");
    draw();
  }

  function updateHud() {
    if (brickCountEl) brickCountEl.textContent = state.bricks + " / 7";
    if (houseStateEl) houseStateEl.textContent = state.built ? "built!" : state.building > 0 ? "building…" : "not yet";
    canvas.setAttribute("data-bricks", String(state.bricks));
    canvas.setAttribute("data-built", state.built ? "true" : "false");
    canvas.setAttribute("data-x", state.niam.x.toFixed(1));
    canvas.setAttribute("data-y", state.niam.y.toFixed(1));
    canvas.setAttribute("data-buildup", String(Math.round(state.building)));
    if (state.bricks >= 7 && !state.built) {
      var near = Math.hypot(state.niam.x - SPOT.x, state.niam.y - SPOT.y) < 70;
      buildBtn.disabled = !near || state.building > 0;
      if (!near && state.building === 0) buildNote.textContent = "All seven! Walk to the glowing spot.";
    } else if (!state.built) {
      buildBtn.disabled = true;
    }
  }

  /* drawing helpers */
  function studs(x, y, w, h, color) {
    ctx.fillStyle = color;
    for (var sx = x; sx < x + w; sx += 26) {
      for (var sy = y; sy < y + h; sy += 22) {
        ctx.beginPath();
        ctx.arc(sx + 7, sy + 6, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function cloud(x, y, s, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x, y, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, y - 10 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 52 * s, y, 18 * s, 0, Math.PI * 2);
    ctx.rect(x, y, 52 * s, 18 * s);
    ctx.fill();
    ctx.restore();
  }

  function drawGodzilla() {
    var wob = state.godzillaWave > 0 ? Math.sin(state.time * 20) * 0.35 : Math.sin(state.time * 1.7) * 0.05;
    ctx.save();
    ctx.translate(86, 374);
    ctx.scale(0.86, 0.86);
    ctx.fillStyle = "rgba(28,36,64,0.18)";
    ctx.beginPath();
    ctx.ellipse(26, 4, 54, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3.4;
    ctx.lineJoin = "round";
    /* tail */
    ctx.fillStyle = "#3a9c4f";
    ctx.beginPath();
    ctx.moveTo(8, -24);
    ctx.quadraticCurveTo(-42, -18, -62, 2);
    ctx.quadraticCurveTo(-40, -2, -26, -8);
    ctx.quadraticCurveTo(-8, -6, 8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    /* legs */
    ctx.fillStyle = "#43b85c";
    [2, 32].forEach(function (lx) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(lx, -26, 20, 26, 5);
      else ctx.rect(lx, -26, 20, 26);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lx, -3);
      ctx.lineTo(lx - 5, 2);
      ctx.moveTo(lx + 10, -1);
      ctx.lineTo(lx + 10, 3);
      ctx.moveTo(lx + 20, -3);
      ctx.lineTo(lx + 25, 2);
      ctx.stroke();
    });
    /* body */
    ctx.fillStyle = "#43b85c";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-4, -88, 58, 68, 18);
    else ctx.rect(-4, -88, 58, 68);
    ctx.fill();
    ctx.stroke();
    /* belly */
    ctx.fillStyle = "#c9f2cf";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(10, -70, 34, 48, 12);
    else ctx.rect(10, -70, 34, 48);
    ctx.fill();
    /* back plates */
    ctx.fillStyle = "#ffd93d";
    [[2, -80, 7], [28, -94, 9], [36, -108, 8]].forEach(function (pl) {
      ctx.beginPath();
      ctx.moveTo(pl[0] - 8, pl[1] + 10);
      ctx.lineTo(pl[0] - 2, pl[1] - 14);
      ctx.lineTo(pl[0] + 6, pl[1] + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    /* head */
    ctx.fillStyle = "#43b85c";
    ctx.beginPath();
    ctx.ellipse(34, -98, 25, 21, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    /* snout */
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(44, -106, 26, 18, 6);
    else ctx.rect(44, -106, 26, 18);
    ctx.fill();
    ctx.stroke();
    /* jaw */
    ctx.fillStyle = "#1c2440";
    ctx.beginPath();
    ctx.moveTo(48, -92);
    ctx.lineTo(72, -92);
    ctx.lineTo(68, -84);
    ctx.lineTo(48, -86);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(52, -92); ctx.lineTo(56, -86); ctx.lineTo(60, -92);
    ctx.moveTo(62, -92); ctx.lineTo(66, -86); ctx.lineTo(70, -92);
    ctx.fill();
    /* eyes */
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(42, -106, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1c2440";
    ctx.beginPath();
    ctx.arc(43.5, -106, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(34, -115);
    ctx.quadraticCurveTo(42, -120, 50, -115);
    ctx.stroke();
    /* arm waving */
    ctx.save();
    ctx.translate(50, -68);
    ctx.rotate(-1.15 + wob * 0.5);
    ctx.fillStyle = "#43b85c";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-6, 0, 13, 34, 6);
    else ctx.rect(-6, 0, 13, 34);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, 34);
    ctx.lineTo(-8, 40);
    ctx.moveTo(0, 34);
    ctx.lineTo(0, 40);
    ctx.moveTo(5, 34);
    ctx.lineTo(9, 40);
    ctx.stroke();
    ctx.restore();
    /* second arm */
    ctx.fillStyle = "#43b85c";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-4, -62, 12, 26, 6);
    else ctx.rect(-4, -62, 12, 26);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawCastle() {
    ctx.save();
    ctx.translate(792, 396);
    var towers = [[0, 60], [34, 84], [74, 96], [114, 76], [148, 58]];
    for (var i = 0; i < towers.length; i++) {
      var x = towers[i][0];
      var h = towers[i][1];
      ctx.fillStyle = i % 2 ? "#dfe8ff" : "#f4f8ff";
      ctx.strokeStyle = "#1c2440";
      ctx.lineWidth = 3;
      ctx.fillRect(x, -h, 26, h);
      ctx.strokeRect(x, -h, 26, h);
      /* roof */
      ctx.beginPath();
      ctx.moveTo(x - 5, -h);
      ctx.lineTo(x + 13, -h - 24);
      ctx.lineTo(x + 31, -h);
      ctx.closePath();
      ctx.fillStyle = ["#e63946", "#f78c1f", "#43b85c", "#2f7de0", "#9b5de5"][i % 5];
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1c2440";
      ctx.fillRect(x + 8, -h + 12, 10, 14);
    }
    ctx.fillStyle = "#ffd93d";
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(74, -132);
    ctx.lineTo(86, -120);
    ctx.lineTo(74, -96);
    ctx.lineTo(62, -120);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawBrick(x, y, color, glow) {
    ctx.save();
    ctx.translate(x, y);
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = color;
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-17, -9, 34, 18, 3);
    else ctx.rect(-17, -9, 34, 18);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(-12, -17, 9, 9, 2);
      ctx.roundRect(3, -17, 9, 9, 2);
    } else {
      ctx.rect(-12, -17, 9, 9);
      ctx.rect(3, -17, 9, 9);
    }
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(12, 4);
    ctx.stroke();
    ctx.restore();
  }

  function drawMini(unit, isNiam) {
    var level = unit.y;
    ctx.save();
    ctx.translate(unit.x, level);
    var bob = Math.sin(unit.walk * 12) * 2;
    ctx.fillStyle = "rgba(28,36,64,0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(unit.face, 1);
    var swing = Math.sin(unit.walk * 12) * 5;
    /* legs */
    ctx.fillStyle = "#36518f";
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-10 + swing * 0.4, -22, 9, 22, 3);
    else ctx.rect(-10, -22, 9, 22);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(2 - swing * 0.4, -22, 9, 22, 3);
    else ctx.rect(2, -22, 9, 22);
    ctx.fill(); ctx.stroke();
    /* torso */
    ctx.fillStyle = isNiam ? "#2f7de0" : "#ff7eb6";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-13, -48 + bob, 26, 28, 5);
    else ctx.rect(-13, -48, 26, 28);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = isNiam ? "#6fb0ff" : "#ffb3d4";
    ctx.fillRect(-13, -48 + bob, 26, 7);
    ctx.strokeRect(-13, -48 + bob, 26, 7);
    /* arm */
    ctx.fillStyle = "#ffd93d";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(10, -44 + bob, 8, 20, 4);
    else ctx.rect(10, -44 + bob, 8, 20);
    ctx.fill(); ctx.stroke();
    /* head */
    ctx.fillStyle = "#ffd93d";
    ctx.beginPath();
    ctx.arc(0, -62 + bob, 13, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    /* hair */
    ctx.fillStyle = isNiam ? "#2b2b2b" : "#7a4a2a";
    ctx.beginPath();
    if (isNiam) {
      ctx.arc(0, -66 + bob, 13.5, Math.PI, Math.PI * 2);
      ctx.rect(-13.5, -68 + bob, 27, 5);
    } else {
      ctx.arc(0, -66 + bob, 13.5, Math.PI, Math.PI * 2);
      ctx.arc(-11, -66 + bob, 5, 0, Math.PI * 2);
      ctx.arc(11, -66 + bob, 5, 0, Math.PI * 2);
    }
    ctx.fill();
    /* face */
    ctx.fillStyle = "#1c2440";
    ctx.beginPath();
    ctx.arc(-4, -62 + bob, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -62 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -57 + bob, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHouse(progress) {
    var p = clamp(progress / 100, 0, 1);
    var wallTop = -70;
    var wallBot = 14;
    ctx.save();
    ctx.translate(SPOT.x, SPOT.y);
    ctx.scale(1.15, 1.15);
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";

    var revealTop = wallBot + 4 - (wallBot + 4 - (wallTop - 62)) * p;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-96, revealTop, 192, wallBot + 4 - revealTop);
    ctx.clip();

    /* brick wall */
    var palette = ["#fff8ea", "#fdeed6", "#fff8ea", "#f8e4c6", "#fff8ea", "#fdeed6"];
    for (var row = 0; row < 7; row++) {
      for (var col = 0; col < 7; col++) {
        var x = -84 + col * 26 + (row % 2 ? -13 : 0);
        var y = wallBot - 13 - row * 13;
        ctx.fillStyle = palette[(row + col) % palette.length];
        ctx.strokeStyle = "#b08a5e";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.rect(x, y, 24, 11);
        ctx.fill();
        ctx.stroke();
      }
    }
    /* roof */
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3;
    ctx.fillStyle = "#e63946";
    ctx.beginPath();
    ctx.moveTo(-94, wallTop);
    ctx.lineTo(0, wallTop - 60);
    ctx.lineTo(94, wallTop);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#a3222f";
    ctx.lineWidth = 2;
    for (var srow = 0; srow < 5; srow++) {
      var sy = wallTop - 6 - srow * 11;
      var half = 88 - srow * 16;
      ctx.beginPath();
      ctx.moveTo(-half, sy);
      ctx.lineTo(half, sy);
      ctx.stroke();
      for (var sx = -half + 8; sx < half; sx += 18) {
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI);
        ctx.stroke();
      }
    }
    /* chimney */
    ctx.fillStyle = "#c58b5c";
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 2.5;
    ctx.fillRect(46, wallTop - 66, 18, 42);
    ctx.strokeRect(46, wallTop - 66, 18, 42);
    ctx.fillStyle = "#8b5a2b";
    ctx.fillRect(43, wallTop - 70, 24, 8);
    ctx.strokeRect(43, wallTop - 70, 24, 8);
    ctx.restore();

    /* outline */
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3;
    ctx.strokeRect(-78, wallTop, 156, wallBot - wallTop);
    ctx.beginPath();
    ctx.moveTo(-94, wallTop);
    ctx.lineTo(0, wallTop - 60);
    ctx.lineTo(94, wallTop);
    ctx.stroke();

    if (p > 0.7) {
      /* door */
      ctx.fillStyle = "#8b5a2b";
      ctx.strokeStyle = "#1c2440";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-13, wallBot - 40, 26, 40, [12, 12, 0, 0]);
      else ctx.rect(-13, wallBot - 40, 26, 40);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd93d";
      ctx.beginPath();
      ctx.arc(8, wallBot - 19, 2, 0, Math.PI * 2);
      ctx.fill();
      /* window */
      ctx.fillStyle = "#bfe6ff";
      ctx.fillRect(-52, wallTop + 16, 28, 26);
      ctx.strokeRect(-52, wallTop + 16, 28, 26);
      ctx.beginPath();
      ctx.moveTo(-38, wallTop + 16);
      ctx.lineTo(-38, wallTop + 42);
      ctx.moveTo(-52, wallTop + 29);
      ctx.lineTo(-24, wallTop + 29);
      ctx.stroke();
      /* flower box */
      ctx.fillStyle = "#8b5a2b";
      ctx.fillRect(-54, wallTop + 42, 32, 7);
      ctx.strokeRect(-54, wallTop + 42, 32, 7);
      for (var f = 0; f < 3; f++) {
        ctx.fillStyle = ["#ff7eb6", "#ffd93d", "#ff7eb6"][f];
        ctx.beginPath();
        ctx.arc(-48 + f * 10, wallTop + 40, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    /* sky */
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#d6f3ff");
    sky.addColorStop(0.55, "#a9e6ff");
    sky.addColorStop(1, "#8fdcff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    /* sun */
    ctx.save();
    ctx.translate(834, 70);
    ctx.fillStyle = "#ffd93d";
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    for (var r = 0; r < 8; r++) {
      var a = (r / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 42, Math.sin(a) * 42);
      ctx.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
      ctx.stroke();
    }
    ctx.restore();

    /* clouds */
    cloud(90 + ((state.time * 8) % 40), 90, 1, 0.85);
    cloud(410 + ((state.time * 5) % 30), 62, 0.8, 0.8);
    cloud(660 + ((state.time * 6) % 24), 110, 1.1, 0.75);

    /* rainbow */
    var bands = ["#e63946", "#f78c1f", "#ffd93d", "#43b85c", "#2f7de0", "#5b4bc4", "#9b5de5"];
    ctx.save();
    ctx.lineCap = "round";
    for (var b = 0; b < bands.length; b++) {
      ctx.strokeStyle = bands[b];
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(480, 402, 322 - b * 12, Math.PI * 1.03, Math.PI * 1.97);
      ctx.stroke();
    }
    ctx.restore();

    /* hills */
    ctx.fillStyle = "#6fce7f";
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 356);
    ctx.quadraticCurveTo(120, 292, 250, 352);
    ctx.quadraticCurveTo(400, 410, 520, 344);
    ctx.quadraticCurveTo(650, 286, 780, 350);
    ctx.quadraticCurveTo(880, 396, 960, 344);
    ctx.lineTo(960, 420);
    ctx.lineTo(0, 420);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawCastle();
    drawGodzilla();

    /* sea */
    var sea = ctx.createLinearGradient(0, WATER_TOP, 0, H);
    sea.addColorStop(0, "#5cc7e6");
    sea.addColorStop(1, "#1f86bd");
    ctx.fillStyle = sea;
    ctx.fillRect(0, WATER_TOP - 6, W, H - WATER_TOP + 6);
    ctx.strokeStyle = "rgba(233,251,255,0.85)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (var w = 0; w < 7; w++) {
      var wy = WATER_TOP + 12 + w * 12;
      var shift = Math.sin(state.time * 1.6 + w) * 22;
      for (var wx = -40; wx < W + 40; wx += 84) {
        ctx.beginPath();
        ctx.moveTo(wx + shift, wy);
        ctx.quadraticCurveTo(wx + 12 + shift, wy - 6, wx + 24 + shift, wy);
        ctx.stroke();
      }
    }
    /* starfish + shells */
    ctx.fillStyle = "#ff9f7a";
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var sp = 0; sp < 5; sp++) {
      var sa = (sp / 5) * Math.PI * 2 - Math.PI / 2;
      var sr = sp % 2 ? 6 : 13;
      if (sp === 0) ctx.moveTo(622 + Math.cos(sa) * sr, 522 + Math.sin(sa) * sr);
      else ctx.lineTo(622 + Math.cos(sa) * sr, 522 + Math.sin(sa) * sr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    /* beach */
    var sand = ctx.createLinearGradient(0, GROUND_TOP, 0, WATER_TOP);
    sand.addColorStop(0, "#ffeec6");
    sand.addColorStop(1, "#ffdc9c");
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_TOP + 8);
    ctx.quadraticCurveTo(240, GROUND_TOP - 12, 480, GROUND_TOP + 6);
    ctx.quadraticCurveTo(720, GROUND_TOP + 20, 960, GROUND_TOP - 4);
    ctx.lineTo(960, WATER_TOP + 10);
    ctx.lineTo(0, WATER_TOP + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1c2440";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.globalAlpha = 0.35;
    studs(20, GROUND_TOP + 26, W - 40, WATER_TOP - GROUND_TOP - 34, "#e8c98a");
    ctx.restore();

    /* path to build spot */
    ctx.fillStyle = "rgba(232,201,138,0.85)";
    ctx.beginPath();
    ctx.ellipse(SPOT.x, SPOT.y + 8, 92, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(28,36,64,0.3)";
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    /* build spot marker */
    if (!state.built) {
      var pulse = 0.5 + Math.sin(state.time * 3) * 0.3;
      ctx.save();
      ctx.globalAlpha = state.bricks >= 7 ? 0.55 + pulse * 0.4 : 0.3;
      ctx.strokeStyle = state.bricks >= 7 ? "#43b85c" : "#1c2440";
      ctx.lineWidth = 4;
      ctx.setLineDash([9, 8]);
      ctx.beginPath();
      ctx.ellipse(SPOT.x, SPOT.y + 6, 62, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (state.building === 0 && state.bricks < 7) {
        ctx.fillStyle = "rgba(28,36,64,0.65)";
        ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("future house", SPOT.x, SPOT.y + 46);
        ctx.textAlign = "left";
      }
    }
    if (state.building > 0 || state.built) drawHouse(state.building);

    /* bricks */
    state.bricksList.forEach(function (brick) {
      if (brick.got) return;
      var bob = Math.sin(state.time * 2.4 + brick.phase) * 4;
      drawBrick(brick.x, brick.y + bob, brick.color, true);
    });

    /* sparkles */
    state.sparkles.forEach(function (spark) {
      ctx.save();
      ctx.globalAlpha = clamp(spark.life, 0, 1);
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    drawMini(state.ari, false);
    drawMini(state.niam, true);

    /* foreground flowers */
    for (var f = 0; f < 10; f++) {
      var fx = 34 + f * 98;
      var fy = WATER_TOP - 12;
      ctx.strokeStyle = "#2b8a44";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx, fy - 12);
      ctx.stroke();
      ctx.fillStyle = ["#ff7eb6", "#fff", "#ffd93d"][f % 3];
      ctx.beginPath();
      ctx.arc(fx, fy - 14, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.built) {
      ctx.save();
      ctx.font = "900 22px 'Arial Black', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#fff";
      ctx.fillStyle = "#1c2440";
      var labelY = SPOT.y - 190 + Math.sin(state.time * 3) * 3;
      ctx.strokeText("HOME SWEET HOME!", SPOT.x, labelY);
      ctx.fillText("HOME SWEET HOME!", SPOT.x, labelY);
      ctx.restore();
    }
  }

  function collectBrick(brick) {
    brick.got = true;
    state.bricks += 1;
    chime(state.bricks);
    confetti(10);
    for (var i = 0; i < 10; i++) {
      state.sparkles.push({
        x: brick.x, y: brick.y,
        vx: (Math.random() - 0.5) * 120,
        vy: -40 - Math.random() * 90,
        life: 1,
        color: brick.color
      });
    }
    state.stomp = 0.7;
    updateHud();
    if (state.bricks >= 7) {
      buildNote.textContent = "All seven rainbow bricks! Walk to the glowing spot.";
      blip(880, 0.2, "sine", 0.05);
    } else {
      buildNote.textContent = (7 - state.bricks) + " brick" + (7 - state.bricks === 1 ? "" : "s") + " to go.";
    }
  }

  function buildHouse() {
    if (state.built || state.building > 0 || state.bricks < 7) return;
    state.building = 0.01;
    buildBtn.disabled = true;
    buildNote.textContent = "Building…";
    blip(300, 0.12, "square", 0.05);
    if (ensureAudio() && soundOn) {
      var ac = ensureAudio();
      for (var i = 0; i < 8; i++) tone(220 + i * 55, ac.currentTime + 0.15 + i * 0.22, 0.12, "triangle", 0.03);
    }
  }

  function finishHouse() {
    state.built = true;
    state.building = 100;
    buildNote.textContent = "House built! Niam and Ari live here now.";
    updateHud();
    confetti(60);
    if (soundOn) {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      var ac = ensureAudio();
      if (ac) notes.forEach(function (n, i) { tone(n, ac.currentTime + i * 0.13, 0.22, "triangle", 0.045); });
    }
    state.niam.x = SPOT.x + 124;
    state.ari.x = SPOT.x + 162;
    state.ari.y = SPOT.y + 22;
    state.running = true;
    state.godzillaWave = 2.4;
    buildBtn.textContent = "🏠 Built!";
  }

  function step(dt) {
    state.time += dt;
    if (state.stomp > 0) state.stomp -= dt;
    if (state.godzillaWave > 0) state.godzillaWave -= dt;

    if (!state.running) {
      state.ari.walk += dt * 1.2;
      state.ari.hop = Math.sin(state.time * 3) * 2;
      return;
    }

    var n = state.niam;
    var speed = n.y > WATER_TOP ? 108 : 186;
    var dx = 0;
    var dy = 0;
    if (state.keys.left) dx -= 1;
    if (state.keys.right) dx += 1;
    if (state.keys.up) dy -= 1;
    if (state.keys.down) dy += 1;
    if (dx || dy) state.target = null;
    if (state.target && !dx && !dy) {
      var tdx = state.target.x - n.x;
      var tdy = state.target.y - n.y;
      if (Math.hypot(tdx, tdy) < 8) state.target = null;
      else { dx = tdx / Math.hypot(tdx, tdy); dy = tdy / Math.hypot(tdx, tdy); }
    }
    if (dx && dy) { dx *= 0.72; dy *= 0.72; }
    if (dx < 0) n.face = -1;
    if (dx > 0) n.face = 1;
    n.x = clamp(n.x + dx * speed * dt, 34, W - 34);
    n.y = clamp(n.y + dy * speed * dt, GROUND_TOP + 22, H - 22);
    n.walk = dx || dy ? n.walk + dt * (n.y > WATER_TOP ? 0.7 : 1) : 0;

    /* ari follows behind */
    var a = state.ari;
    var adx = n.x - (a.x + 40 * n.face * -1);
    var ady = n.y + 12 - a.y;
    var dist = Math.hypot(adx, ady);
    if (dist > 26) {
      a.x += (adx / dist) * Math.min(speed * 0.94, dist * 4) * dt;
      a.y += (ady / dist) * Math.min(speed * 0.94, dist * 4) * dt;
      a.walk += dt;
      a.face = adx < 0 ? -1 : 1;
    } else {
      a.walk = 0;
      a.face = n.face;
    }
    a.hop = Math.sin(state.time * 4) * 1.6;

    /* brick pickups */
    state.bricksList.forEach(function (brick) {
      if (brick.got) return;
      if (Math.hypot(brick.x - n.x, brick.y - n.y) < 30) collectBrick(brick);
    });

    /* sparkles */
    for (var i = state.sparkles.length - 1; i >= 0; i--) {
      var s = state.sparkles[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 180 * dt;
      s.life -= dt * 1.5;
      if (s.life <= 0) state.sparkles.splice(i, 1);
    }

    /* build spot */
    if (!state.built) {
      var near = Math.hypot(n.x - SPOT.x, n.y - SPOT.y) < 70;
      if (state.bricks >= 7 && !near && state.building === 0) buildNote.textContent = "All seven! Walk to the glowing spot.";
      if (state.bricks >= 7 && near && state.building === 0) buildNote.textContent = "Press Build here, or hit the Build button.";
      buildBtn.disabled = !(state.bricks >= 7 && near && state.building === 0);
      if (state.building > 0) {
        state.building += dt * 46;
        if (state.building >= 100) finishHouse();
      }
    }
    updateHud();
  }

  function loop(now) {
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) || 0;
    last = now;
    step(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function start() {
    ensureAudio();
    if (state.built) {
      overlay.classList.add("hide");
      state.running = true;
      last = performance.now();
      return;
    }
    overlay.classList.add("hide");
    state.running = true;
    state.target = null;
    last = performance.now();
    blip(560, 0.1, "triangle", 0.04);
  }

  /* house plan */
  function planHouse() {
    var colors = BRICK_COLORS.concat(BRICK_COLORS, BRICK_COLORS);
    state.houseBricks = [];
    for (var row = 0; row < 4; row++) {
      for (var col = 0; col < 5; col++) {
        if (row === 3 && (col === 0 || col === 4)) continue;
        if (row === 2 && col === 2) continue;
        state.houseBricks.push([(col - 2) * 26, -row * 16 - 6, colors[(row * 5 + col) % colors.length]]);
      }
    }
    for (var rr = 0; rr < 3; rr++) {
      for (var cc = 0; cc < 3; cc++) state.houseBricks.push([(cc - 1) * 24, -78 - rr * 14, ["#e63946", "#f78c1f", "#ffd93d"][rr]]);
    }
  }

  /* input */
  var keyMap = {
    ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    a: "left", A: "left", d: "right", D: "right", w: "up", W: "up", s: "down", S: "down"
  };
  document.addEventListener("keydown", function (e) {
    var dir = keyMap[e.key];
    if (!dir) return;
    var rect = canvas.getBoundingClientRect();
    var stageVisible = rect.bottom > 0 && rect.top < (window.innerHeight || 800);
    if (!stageVisible) return;
    var active = document.activeElement;
    var tag = (active && active.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT|A/.test(tag)) return;
    if (tag === "BUTTON" && !(active.closest && active.closest(".game-shell"))) return;
    e.preventDefault();
    if (!state.running && !state.built && !overlay.classList.contains("hide")) start();
    state.keys[dir] = true;
  });
  document.addEventListener("keyup", function (e) {
    var dir = keyMap[e.key];
    if (dir) state.keys[dir] = false;
  });
  window.addEventListener("blur", function () { state.keys = {}; });

  function point(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (rect.width ? W / rect.width : 1),
      y: (e.clientY - rect.top) * (rect.height ? H / rect.height : 1)
    };
  }
  canvas.addEventListener("pointerdown", function (e) {
    if (!state.running || state.built) return;
    var p = point(e);
    state.target = { x: clamp(p.x, 34, W - 34), y: clamp(p.y, GROUND_TOP + 22, H - 22) };
    blip(480, 0.05, "sine", 0.02);
    e.preventDefault();
  });

  $$(".dpad [data-dir]").forEach(function (button) {
    var dir = button.getAttribute("data-dir");
    button.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      if (!state.running && !state.built) start();
      state.keys[dir] = true;
      state.target = null;
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
      button.addEventListener(evt, function () { state.keys[dir] = false; });
    });
  });

  startBtn.addEventListener("click", start);
  buildBtn.addEventListener("click", buildHouse);
  restartBtn.addEventListener("click", function () { resetGame(false); blip(420, 0.1, "triangle", 0.04); });

  resetGame(false);
  if (state.running) {}
  last = performance.now();
  if (raf) cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);

  window.__niam = {
    state: state,
    start: start,
    reset: resetGame,
    build: buildHouse,
    collectAll: function () { state.bricksList.forEach(function (b) { if (!b.got) { state.niam.x = b.x; state.niam.y = b.y; collectBrick(b); } }); },
    toSpot: function () { state.niam.x = SPOT.x; state.niam.y = SPOT.y; updateHud(); },
    step: step
  };

  /* ---------- story reader ---------- */
  (function reader() {
    var chapters = $$(".chapter");
    var dots = $("#dots");
    var prev = $("#prevPage");
    var next = $("#nextPage");
    var readBtn = $("#readBtn");
    var pageNum = $("#pageNum");
    var pageTitle = $("#pageTitle");
    var mark = $("#mark");
    if (!chapters.length) return;
    var page = parseInt(store.get("niam.page"), 10);
    if (isNaN(page) || page < 0 || page >= chapters.length) page = 0;
    var speaking = false;
    var token = 0;

    function stop() {
      token += 1;
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch {} }
      speaking = false;
      readBtn.setAttribute("aria-pressed", "false");
      readBtn.textContent = "🔊 Read to me";
    }

    function read() {
      if (!window.SpeechSynthesisUtterance || !window.speechSynthesis) { readBtn.textContent = "Reading unavailable"; return; }
      stop();
      var myToken = ++token;
      var text = chapters[page].textContent.replace(/\s+/g, " ").trim();
      speaking = true;
      readBtn.setAttribute("aria-pressed", "true");
      readBtn.textContent = "⏹ Stop";
      speakLong(text, 0.95, 1.02, function () { return myToken === token; }, function () {
        if (myToken !== token) return;
        speaking = false;
        readBtn.setAttribute("aria-pressed", "false");
        readBtn.textContent = "🔊 Read to me";
      });
    }

    function show(i) {
      page = clamp(i, 0, chapters.length - 1);
      chapters.forEach(function (chapter, idx) {
        var on = idx === page;
        chapter.classList.toggle("on", on);
        if (on) chapter.removeAttribute("hidden"); else chapter.setAttribute("hidden", "");
      });
      $$("#dots button").forEach(function (dot, idx) { dot.setAttribute("aria-current", idx === page ? "true" : "false"); });
      pageNum.textContent = String(page + 1);
      pageTitle.textContent = chapters[page].getAttribute("data-title") || "Chapter " + (page + 1);
      prev.disabled = page === 0;
      next.textContent = page === chapters.length - 1 ? "Back to the start" : "Next chapter →";
      mark.textContent = "Saved · chapter " + (page + 1);
      store.set("niam.page", String(page));
      stop();
    }

    chapters.forEach(function (chapter, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", "Chapter " + (i + 1) + ": " + (chapter.getAttribute("data-title") || ""));
      dot.textContent = String(i + 1);
      dot.addEventListener("click", function () { show(i); });
      dots.appendChild(dot);
    });
    prev.addEventListener("click", function () { show(page - 1); });
    next.addEventListener("click", function () { show(page === chapters.length - 1 ? 0 : page + 1); });
    readBtn.addEventListener("click", function () { if (speaking) stop(); else read(); });
    window.addEventListener("pagehide", stop);
    show(page);
  })();

  /* ---------- comic ---------- */
  (function comic() {
    var openers = [$("#comicOpen"), $("#comicOpen2")];
    var modal = $("#comicModal");
    var big = $("#comicBig");
    var closeBtn = $("#comicClose");
    var prev = $("#comicPrev");
    var next = $("#comicNext");
    var label = $("#comicLabel");
    var index = 0;
    var pages = $$(".page-thumb img").map(function (img, i) {
      return {
        src: img.getAttribute("src") || "",
        alt: img.getAttribute("alt") || "",
        title: "Page " + (i + 1)
      };
    });
    if (!pages.length) pages = [{ src: "", alt: "Battle of Rainbow Bay", title: "Battle of Rainbow Bay" }];
    var lastFocus = null;

    function show(i) {
      index = clamp(i, 0, pages.length - 1);
      big.src = pages[index].src;
      big.alt = pages[index].alt;
      label.textContent = "Comic " + (index + 1) + " of " + pages.length + " · " + pages[index].title;
    }
    function open() {
      show(0);
      lastFocus = document.activeElement;
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      closeBtn.focus();
      blip(760, 0.07, "sine", 0.035);
    }
    function close() {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    openers.forEach(function (el) { if (el) el.addEventListener("click", open); });
    closeBtn.addEventListener("click", close);
    prev.addEventListener("click", function () { show(index - 1); });
    next.addEventListener("click", function () { show(index + 1); });
    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
    });
  })();

  /* ---------- beat pads ---------- */
  (function pads() {
    var padBox = $("#pads");
    var loopBtn = $("#loopBtn");
    var clapBtn = $("#clapBtn");
    if (!padBox) return;
    var NOTES = [
      { label: "Red", emoji: "🟥", name: "bongo" },
      { label: "Orange", emoji: "🟧", name: "ukulele" },
      { label: "Yellow", emoji: "🟨", name: "sunshine bell" },
      { label: "Green", emoji: "🟩", name: "marimba" },
      { label: "Blue", emoji: "🟦", name: "ocean bubbles" },
      { label: "Indigo", emoji: "🟪", name: "steel drum" },
      { label: "Violet", emoji: "🟣", name: "sparkle chime" },
      { label: "Rainbow", emoji: "🌈", name: "rainbow chord" }
    ];
    var timer = 0;
    var stepPos = 0;
    var LOOP = [0, 2, 4, 6, 1, 3, 5, 7];

    function wakeAudio() {
      if (!soundOn) {
        soundOn = true;
        updateSound();
        store.set("niam.sound", "on");
      }
      return ensureAudio();
    }

    function noise(ac, when, dur, vol, freq, q) {
      var len = Math.max(1, Math.floor(ac.sampleRate * dur));
      var buf = ac.createBuffer(1, len, ac.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var src = ac.createBufferSource();
      src.buffer = buf;
      var filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq || 1200, when);
      filter.Q.setValueAtTime(q || 1, when);
      var g = ac.createGain();
      g.gain.setValueAtTime(vol || 0.05, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start(when);
    }

    /* Each rainbow brick is its own instrument. */
    function playPad(i, when, fromLoop) {
      var ac = fromLoop ? (soundOn ? ensureAudio() : null) : wakeAudio();
      if (!ac) return;
      var t = when || ac.currentTime + 0.01;
      var kind = ((i % 8) + 8) % 8;
      if (kind === 0) {
        /* Red: bongo drum */
        tone(98, t, 0.2, "sine", 0.08);
        tone(196, t + 0.005, 0.09, "triangle", 0.025);
        noise(ac, t, 0.03, 0.02, 220, 0.7);
      } else if (kind === 1) {
        /* Orange: ukulele pluck */
        tone(261.63, t, 0.35, "triangle", 0.05);
        tone(392, t + 0.01, 0.22, "sine", 0.02);
        tone(523.25, t + 0.015, 0.14, "sine", 0.012);
      } else if (kind === 2) {
        /* Yellow: sunshine bell */
        tone(523.25, t, 0.6, "sine", 0.045);
        tone(1046.5, t, 0.35, "sine", 0.018);
        tone(1568, t + 0.02, 0.2, "triangle", 0.01);
      } else if (kind === 3) {
        /* Green: marimba */
        tone(329.63, t, 0.18, "sine", 0.07);
        tone(659.25, t, 0.09, "triangle", 0.02);
        tone(988, t + 0.01, 0.06, "sine", 0.01);
      } else if (kind === 4) {
        /* Blue: ocean bubbles */
        tone(392, t, 0.08, "sine", 0.05);
        tone(330, t + 0.07, 0.08, "sine", 0.045);
        tone(261.63, t + 0.14, 0.12, "sine", 0.04);
        noise(ac, t, 0.25, 0.015, 600, 0.7);
      } else if (kind === 5) {
        /* Indigo: steel drum */
        tone(392, t, 0.35, "triangle", 0.055);
        tone(587.33, t, 0.2, "sine", 0.02);
        tone(784, t + 0.03, 0.12, "triangle", 0.015);
      } else if (kind === 6) {
        /* Violet: sparkle chime */
        tone(783.99, t, 0.45, "sine", 0.045);
        tone(1174.66, t + 0.05, 0.3, "sine", 0.02);
        tone(1567.98, t + 0.1, 0.2, "sine", 0.012);
      } else {
        /* Rainbow: full chord and a shimmer */
        tone(261.63, t, 0.4, "triangle", 0.04);
        tone(329.63, t + 0.05, 0.35, "triangle", 0.035);
        tone(392, t + 0.1, 0.3, "sine", 0.03);
        tone(523.25, t + 0.15, 0.35, "sine", 0.03);
        tone(659.25, t + 0.2, 0.3, "sine", 0.025);
        noise(ac, t + 0.05, 0.2, 0.015, 5200, 1.2);
      }
    }

    NOTES.forEach(function (note, i) {
      var pad = document.createElement("button");
      pad.type = "button";
      pad.className = "pad";
      pad.setAttribute("aria-label", note.label + " " + note.name);
      var emoji = document.createElement("span");
      emoji.setAttribute("aria-hidden", "true");
      emoji.textContent = note.emoji;
      pad.append(emoji, note.label);
      pad.addEventListener("click", function () {
        playPad(i);
        pad.classList.add("hit");
        window.setTimeout(function () { pad.classList.remove("hit"); }, 140);
        if (loopBtn.getAttribute("aria-pressed") === "true") stepPos = (stepPos + 1) % 16;
      });
      padBox.appendChild(pad);
    });

    function loopStep() {
      var ac = ensureAudio();
      if (!ac || !soundOn) { stepPos += 1; return; }
      var t = ac.currentTime + 0.01;
      var s = stepPos % 16;
      if (s % 4 === 0) {
        tone(62, t, 0.14, "sine", 0.08);
        noise(ac, t, 0.03, 0.015, 180, 0.6);
      }
      if (s === 4 || s === 12) noise(ac, t, 0.07, 0.03, 1400, 0.9);
      if (s % 2 === 1) noise(ac, t, 0.03, 0.015, 7000, 0.8);
      if (s % 2 === 0) {
        var who = LOOP[(s / 2) % LOOP.length];
        playPad(who, t, true);
        var pad = padBox.children[who];
        if (pad) {
          pad.classList.add("hit");
          window.setTimeout(function () { pad.classList.remove("hit"); }, 120);
        }
      }
      stepPos += 1;
    }

    loopBtn.addEventListener("click", function () {
      var on = loopBtn.getAttribute("aria-pressed") === "true";
      if (on) {
        window.clearInterval(timer);
        timer = 0;
        loopBtn.setAttribute("aria-pressed", "false");
        loopBtn.textContent = "▶ Loop the rainbow";
        return;
      }
      wakeAudio();
      stepPos = 0;
      loopStep();
      timer = window.setInterval(loopStep, 150);
      loopBtn.setAttribute("aria-pressed", "true");
      loopBtn.textContent = "⏹ Stop the loop";
    });

    clapBtn.addEventListener("click", function () {
      var ac = wakeAudio();
      if (!ac) return;
      var now = ac.currentTime;
      for (var i = 0; i < 9; i++) {
        var when = 0.01 + Math.random() * 0.35;
        noise(ac, now + when, 0.05 + Math.random() * 0.04, 0.03 + Math.random() * 0.015, 900 + Math.random() * 1800, 1.4);
      }
      tone(196, now + 0.02, 0.3, "sine", 0.03);
      confetti(8);
    });

    window.addEventListener("pagehide", function () { if (timer) window.clearInterval(timer); });
  })();

  /* ---------- coloring ---------- */
  (function coloring() {
    var paint = $("#paintCanvas");
    if (!paint) return;
    var pctx = paint.getContext("2d");
    var PW = paint.width;
    var PH = paint.height;
    var lineArt = $("#lineArt");
    var swatches = $$(".swatch");
    var eraserBtn = $("#eraserBtn");
    var color = "#e63946";
    var size = 18;
    var erasing = false;
    var drawing = false;
    var lastPoint = null;

    function paintBackdrop(c, w, h) {
      if (!lineArt || !lineArt.complete || !lineArt.naturalWidth) return;
      var iw = lineArt.naturalWidth;
      var ih = lineArt.naturalHeight;
      var scale = Math.max(w / iw, h / ih);
      var bw = iw * scale;
      var bh = ih * scale;
      c.drawImage(lineArt, (w - bw) / 2, (h - bh) / 2, bw, bh);
    }

    function point(e) {
      var rect = paint.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (rect.width ? PW / rect.width : 1),
        y: (e.clientY - rect.top) * (rect.height ? PH / rect.height : 1)
      };
    }
    function stroke(p) {
      if (!lastPoint) lastPoint = p;
      pctx.save();
      pctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
      pctx.strokeStyle = color;
      pctx.fillStyle = color;
      pctx.lineWidth = erasing ? size * 2.2 : size;
      pctx.lineCap = "round";
      pctx.lineJoin = "round";
      if (lastPoint.x === p.x && lastPoint.y === p.y) {
        pctx.beginPath();
        pctx.arc(p.x, p.y, pctx.lineWidth / 2, 0, Math.PI * 2);
        pctx.fill();
      } else {
        pctx.beginPath();
        pctx.moveTo(lastPoint.x, lastPoint.y);
        pctx.lineTo(p.x, p.y);
        pctx.stroke();
      }
      pctx.restore();
      lastPoint = p;
    }
    paint.addEventListener("pointerdown", function (e) {
      drawing = true;
      if (paint.setPointerCapture && e.pointerId !== undefined) { try { paint.setPointerCapture(e.pointerId); } catch {} }
      lastPoint = point(e);
      stroke(lastPoint);
      e.preventDefault();
    });
    paint.addEventListener("pointermove", function (e) {
      if (!drawing) return;
      stroke(point(e));
      e.preventDefault();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      paint.addEventListener(evt, function () { drawing = false; lastPoint = null; });
    });

    function setColor(next, swatch) {
      color = next;
      erasing = false;
      eraserBtn.setAttribute("aria-pressed", "false");
      swatches.forEach(function (el) { el.setAttribute("aria-pressed", el === swatch ? "true" : "false"); });
      blip(700, 0.05, "sine", 0.02);
    }
    swatches.forEach(function (swatch) {
      swatch.addEventListener("click", function () { setColor(swatch.getAttribute("data-color"), swatch); });
    });
    $$("[data-size]").forEach(function (button) {
      button.addEventListener("click", function () {
        size = parseInt(button.getAttribute("data-size"), 10) || 18;
        $$("[data-size]").forEach(function (el) { el.setAttribute("aria-pressed", el === button ? "true" : "false"); });
      });
    });
    eraserBtn.addEventListener("click", function () {
      erasing = !erasing;
      eraserBtn.setAttribute("aria-pressed", erasing ? "true" : "false");
      swatches.forEach(function (el) {
        el.setAttribute("aria-pressed", !erasing && el.getAttribute("data-color") === color ? "true" : "false");
      });
    });
    $("#surpriseColor").addEventListener("click", function () {
      var options = swatches.filter(function (el) { return el.getAttribute("data-color") !== color; });
      var chosen = pick(options.length ? options : swatches);
      setColor(chosen.getAttribute("data-color"), chosen);
      chosen.focus();
    });
    $("#clearColor").addEventListener("click", function () {
      pctx.clearRect(0, 0, PW, PH);
      blip(440, 0.07, "sine", 0.02);
    });

    function compose() {
      var out = document.createElement("canvas");
      out.width = PW;
      out.height = PH;
      var c = out.getContext("2d");
      c.fillStyle = "#fff";
      c.fillRect(0, 0, PW, PH);
      try { c.drawImage(paint, 0, 0); } catch {}
      try { paintBackdrop(c, PW, PH); } catch {}
      return out;
    }
    var saveLink = $("#saveColor");
    saveLink.addEventListener("click", function () {
      saveLink.href = compose().toDataURL("image/png");
      blip(780, 0.07, "sine", 0.03);
    });
    function beforePrint() {
      var img = $("#printImage");
      if (img) img.src = compose().toDataURL("image/png");
    }
    $("#printColor").addEventListener("click", function () {
      beforePrint();
      if (window.print) window.print();
    });
    window.addEventListener("beforeprint", beforePrint);
  })();
})();

/* ================= added modules ================= */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch {} }
  };
  var soundOn = function () { return store.get("niam.sound") === "on"; };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var acx = null;
  function ac() {
    if (!acx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { acx = new C(); } catch { acx = null; }
    }
    if (acx && acx.state === "suspended" && acx.resume) { try { acx.resume(); } catch {} }
    return acx;
  }
  function beep(freq, dur, type, vol, delay) {
    if (!soundOn()) return;
    var a = ac();
    if (!a) return;
    var t0 = a.currentTime + (delay || 0);
    var osc = a.createOscillator();
    var g = a.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  /* ---------- theme ---------- */
  var themeBtn = $("#themeBtn");
  var meta = $('meta[name="color-scheme"]');
  function themeIsDark() {
    var set = document.documentElement.getAttribute("data-theme");
    if (set) return set === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function paintTheme() {
    var dark = themeIsDark();
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", dark ? "true" : "false");
      themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      themeBtn.textContent = dark ? "☀️ Light" : "🌙 Dark";
    }
    if (meta) meta.setAttribute("content", dark ? "dark" : "light");
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = themeIsDark() ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      store.set("niam.theme", next);
      paintTheme();
      beep(next === "dark" ? 420 : 720, 0.1, "sine", 0.04);
    });
    paintTheme();
  }

  /* ---------- background music ---------- */
  var music = $("#music");
  var musicBtn = $("#musicBtn");
  var nowPlaying = $("#nowPlaying");
  var wantMusic = store.get("niam.music") === "on";
  function musicState() {
    var on = !!(music && !music.paused);
    if (musicBtn) {
      musicBtn.setAttribute("aria-pressed", on ? "true" : "false");
      musicBtn.setAttribute("aria-label", on ? "Pause the background music" : "Play the background music");
      musicBtn.textContent = on ? "⏸ Music on" : "♫ Music off";
    }
    if (nowPlaying) nowPlaying.textContent = on ? "♪ Rainbow Bay theme, playing" : "";
  }
  function playMusic() {
    if (!music) return;
    music.volume = 0.4;
    var p = music.play();
    if (p && p.catch) p.catch(function () {});
  }
  if (music) {
    music.addEventListener("play", musicState);
    music.addEventListener("pause", musicState);
    musicState();
    if (musicBtn) {
      musicBtn.addEventListener("click", function () {
        var on = !music.paused;
        if (on) music.pause(); else playMusic();
        store.set("niam.music", on ? "off" : "on");
      });
    }
    if (wantMusic) {
      playMusic();
      document.addEventListener("pointerdown", function once(e) {
        document.removeEventListener("pointerdown", once);
        if (e.target && e.target.closest && e.target.closest("#musicBtn")) return;
        if (music.paused && store.get("niam.music") === "on") playMusic();
      });
    }
  }

  /* ---------- lightbox ---------- */
  var box = $("#lightbox");
  var boxImg = $("#lightboxImg");
  var boxCap = $("#lightboxCap");
  var shots = [];
  var shotIndex = 0;
  var lastFocus = null;
  function collectShots() {
    shots = $$("[data-lightbox]").map(function (b) {
      return { src: b.getAttribute("data-lightbox"), cap: b.getAttribute("data-caption") || "" };
    });
  }
  function showShot(i) {
    if (!shots.length) return;
    shotIndex = (i + shots.length) % shots.length;
    var shot = shots[shotIndex];
    boxImg.src = shot.src;
    boxImg.alt = shot.cap || "Big picture";
    boxCap.textContent = shot.cap;
  }
  collectShots();
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-lightbox]") : null;
    if (!b || !box) return;
    e.preventDefault();
    lastFocus = b;
    collectShots();
    var i = shots.findIndex(function (s) { return s.src === b.getAttribute("data-lightbox") && s.cap === (b.getAttribute("data-caption") || ""); });
    showShot(i < 0 ? 0 : i);
    if (box.showModal && !box.open) box.showModal();
    beep(560, 0.08, "sine", 0.03);
  });
  if (box) {
    $("#lightboxClose").addEventListener("click", function () { box.close(); });
    $("#lightboxPrev").addEventListener("click", function () { showShot(shotIndex - 1); });
    $("#lightboxNext").addEventListener("click", function () { showShot(shotIndex + 1); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); showShot(shotIndex - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); showShot(shotIndex + 1); }
    });
    box.addEventListener("close", function () { if (lastFocus) lastFocus.focus(); });
  }

  /* ---------- comic reader ---------- */
  var reader = $("#comicDialog");
  var pages = $$(".page-thumb").map(function (t) {
    var img = t.querySelector("img");
    return {
      src: img ? img.getAttribute("src") : "",
      cap: img ? img.getAttribute("alt").replace(/^Comic page \d+, /, "").replace(/\.$/, "") : "",
      alt: img ? img.getAttribute("alt") : ""
    };
  });
  var pageIdx = 0;
  function showPage(i) {
    if (!pages.length || !reader) return;
    pageIdx = (i + pages.length) % pages.length;
    var p = pages[pageIdx];
    var img = $("#readerPage");
    img.src = p.src;
    img.alt = p.alt;
    $("#readerCap").textContent = p.cap;
    $("#readerNum").textContent = (pageIdx + 1) + " / " + pages.length;
  }
  if (reader && pages.length) {
    $("#comicStrip").addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest(".page-thumb") : null;
      if (!t) return;
      showPage(parseInt(t.getAttribute("data-page"), 10) || 0);
      if (reader.showModal && !reader.open) reader.showModal();
      beep(520, 0.08, "triangle", 0.03);
    });
    $("#readerClose").addEventListener("click", function () { reader.close(); });
    var comicStart = $("#comicStart");
    if (comicStart) comicStart.addEventListener("click", function () {
      showPage(0);
      if (reader.showModal && !reader.open) reader.showModal();
      beep(520, 0.08, "triangle", 0.03);
    });
    $("#readerPrev").addEventListener("click", function () { showPage(pageIdx - 1); });
    $("#readerNext").addEventListener("click", function () { showPage(pageIdx + 1); });
    reader.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); showPage(pageIdx - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); showPage(pageIdx + 1); }
    });
  }

  /* ---------- 67 counter ---------- */
  var countEl = $("#sixtyCount");
  var heroCount = $("#heroCount");
  var count = parseInt(store.get("niam.67"), 10);
  if (isNaN(count)) count = 0;
  function paintCount() {
    if (countEl) countEl.textContent = count;
    if (heroCount) heroCount.textContent = count;
    store.set("niam.67", String(count));
  }
  paintCount();
  var addBtn = $("#sixtyAdd");
  var heroBtn = $("#heroSixtySeven");
  function bump(n) {
    count = Math.max(0, count + n);
    paintCount();
    beep(n > 0 ? 880 : 300, 0.09, "square", 0.04);
  }
  if (addBtn) addBtn.addEventListener("click", function () { bump(67); });
  if (heroBtn) heroBtn.addEventListener("click", function () { bump(1); });
  var minusBtn = $("#sixtyMinus");
  if (minusBtn) minusBtn.addEventListener("click", function () { bump(-67); });
  var resetBtn = $("#sixtyReset");
  if (resetBtn) resetBtn.addEventListener("click", function () {
    count = 0;
    paintCount();
    beep(260, 0.12, "sawtooth", 0.04);
  });

  /* ---------- song ---------- */
  var singBtn = $("#singBtn");
  var lyrics = $("#lyrics");
  var riffNotes = [659.25, 783.99, 880, 523.25, 659.25, 783.99, 987.77, 880];
  var riffTimer = null;
  var lyricTimer = null;
  var lineIdx = 0;
  function riffStep(i) {
    var n = riffNotes[i % riffNotes.length];
    beep(n, 0.16, "square", 0.05);
    beep(n / 2, 0.2, "triangle", 0.03, 0.01);
    if (i % 4 === 0) beep(120, 0.09, "sine", 0.06);
  }
  function stopSong() {
    window.clearInterval(riffTimer);
    window.clearInterval(lyricTimer);
    riffTimer = lyricTimer = null;
    if (singBtn) {
      singBtn.setAttribute("aria-pressed", "false");
      singBtn.textContent = "▶ Play the riff";
    }
    $$(".song-scroll p.hot").forEach(function (p) { p.classList.remove("hot"); });
  }
  function startSong() {
    if (!soundOn() && nowPlaying) nowPlaying.textContent = "♪ Nothing to hear yet: turn SFX on in the top corner.";
    var i = 0;
    riffStep(0);
    riffTimer = window.setInterval(function () { i += 1; riffStep(i); }, 380);
    var lines = lyrics ? $$("p:not(.sec)", lyrics) : [];
    function nextLine() {
      lines.forEach(function (p) { p.classList.remove("hot"); });
      if (!lines.length) return;
      var line = lines[lineIdx % lines.length];
      line.classList.add("hot");
      if (lyrics && !reduced) {
        var top = line.offsetTop - lyrics.offsetTop - 40;
        lyrics.scrollTo({ top: top, behavior: "smooth" });
      }
      lineIdx += 1;
    }
    nextLine();
    lyricTimer = window.setInterval(nextLine, 2400);
    if (singBtn) {
      singBtn.setAttribute("aria-pressed", "true");
      singBtn.textContent = "⏸ Stop the riff";
    }
  }
  if (singBtn) {
    singBtn.addEventListener("click", function () {
      if (riffTimer) stopSong(); else startSong();
    });
  }

  /* ---------- coloring sheets ---------- */
  var lineArt = $("#lineArt");
  var islandSrc = lineArt ? lineArt.getAttribute("src") : "";
  var sheetPrint = $("#sheetPrint");
  var saveLink = $("#saveColor");
  $$("[data-sheet]").forEach(function (b) {
    b.addEventListener("click", function () {
      var src = b.getAttribute("data-sheet") || islandSrc;
      $$("[data-sheet]").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
      if (lineArt) {
        var clear = $("#clearColor");
        if (lineArt.getAttribute("src") === src) {
          if (clear) clear.click();
        } else {
          lineArt.addEventListener("load", function once() {
            if (clear) clear.click();
            lineArt.removeEventListener("load", once);
          });
          lineArt.src = src;
        }
        lineArt.setAttribute("alt", "Coloring page: " + b.textContent.trim() + ". Lines ready to paint.");
      }
      if (sheetPrint) sheetPrint.href = src;
      if (saveLink) saveLink.setAttribute("download", "niam-" + b.getAttribute("data-kind") + ".png");
      beep(620, 0.08, "sine", 0.03);
    });
  });
  if (sheetPrint && lineArt) sheetPrint.href = lineArt.getAttribute("src") || sheetPrint.href;
  if (saveLink) saveLink.setAttribute("download", "niam-bay.png");

  /* ---------- lessons ---------- */
  var bank = {
    math: [
      { q: "1 + 1", a: "2", o: ["2", "3", "11"] },
      { q: "3 + 4", a: "7", o: ["6", "7", "8"] },
      { q: "9 − 5", a: "4", o: ["4", "5", "14"] },
      { q: "6 × 2", a: "12", o: ["8", "12", "62"] },
      { q: "12 ÷ 3", a: "4", o: ["3", "4", "9"] },
      { q: "7 + 7", a: "14", o: ["13", "14", "77"] }
    ],
    spell: [
      { q: "Which one is a dragon?", a: "dragon", o: ["dragun", "dragon", "dragin"] },
      { q: "Which one is the sky thing after rain?", a: "rainbow", o: ["rainbo", "rainbouw", "rainbow"] },
      { q: "Which one is the big stone house?", a: "castle", o: ["castle", "cassle", "castel"] },
      { q: "Which one is the yellow fruit?", a: "banana", o: ["bananna", "banana", "bananer"] },
      { q: "Which one is the silent fighter?", a: "ninja", o: ["ninjer", "ninja", "ninya"] },
      { q: "Which one is the loud sky noise?", a: "thunder", o: ["thunder", "thunda", "thumder"] }
    ],
    science: [
      { q: "Where is the tallest volcano in the solar system?", a: "Mars", o: ["Mars", "the Moon", "Rainbow Bay"] },
      { q: "What does a penguin use its wings for?", a: "Swimming", o: ["Flying", "Swimming", "Waving"] },
      { q: "Ice is frozen what?", a: "Water", o: ["Water", "Rock", "Cloud"] },
      { q: "A rainbow needs sun and what else?", a: "Rain", o: ["Sand", "Rain", "Snow"] },
      { q: "Which of these is a mammal?", a: "The fat cat", o: ["The fat cat", "A shark", "A dragon"] },
      { q: "How many legs does a spider have?", a: "8", o: ["6", "8", "10"] }
    ]
  };
  var lines = {
    start: "Hello Niam. Pick a subject. Let's get a bit clever.",
    right: ["Yes! That is the one.", "Correct. Robot high five.", "Boom. You got it.", "Right again. Look at you go."],
    wrong: ["Close. Have another look.", "Not that one. Try the next.", "Nearly. Think it through."],
    end: ["All done. That is a proper lesson.", "Finished. I am proud of that."]
  };
  var qs = [];
  var qi = 0;
  var score = 0;
  var answered = 0;
  var robotLine = $("#robotLine");
  var qEl = $("#lessonQ");
  var answers = $("#lessonAnswers");
  var countLine = $("#lessonCount");
  var doneLine = $("#lessonDone");
  var scoreEl = $("#lessonScore");
  var totalEl = $("#lessonTotal");
  var lessonTimer = 0;
  function say(text) { if (robotLine) robotLine.textContent = text; }
  function speak(text) {
    if (!("speechSynthesis" in window) || !soundOn()) return;
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.rate = 0.98;
      u.pitch = 1.15;
      u.lang = "en-US";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {}
  }
  function renderQ() {
    if (!qEl) return;
    if (qi >= qs.length) {
      doneLine.textContent = "Lesson finished. Score " + score + " out of " + qs.length + ". " + (score === qs.length ? "Perfect." : "Good work.");
      answers.textContent = "";
      qEl.textContent = "That's the lot.";
      countLine.textContent = "Finished";
      say(lines.end[score === qs.length ? 1 : 0]);
      return;
    }
    var item = qs[qi];
    countLine.textContent = "Question " + (qi + 1) + " of " + qs.length;
    qEl.textContent = item.q;
    answers.textContent = "";
    item.o.slice().sort().forEach(function (opt) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = opt;
      b.addEventListener("click", function () { check(b, opt, item.a); });
      answers.append(b);
    });
  }
  function check(btn, opt, correct) {
    if (answered) return;
    answered = 1;
    var right = opt === correct;
    $$("button", answers).forEach(function (b) {
      b.disabled = true;
      if (b.textContent === correct) b.classList.add("right");
    });
    if (right) {
      score += 1;
      beep(760, 0.1, "sine", 0.05);
      beep(1040, 0.1, "sine", 0.04, 0.09);
      var praise = lines.right[Math.floor(Math.random() * lines.right.length)];
      say(praise);
      speak(praise);
    } else {
      btn.classList.add("wrong");
      beep(300, 0.16, "sawtooth", 0.04);
      var hint = "It was " + correct + ".";
      say(hint);
      speak(hint);
    }
    if (scoreEl) scoreEl.textContent = score;
    lessonTimer = window.setTimeout(function () {
      answered = 0;
      qi += 1;
      renderQ();
    }, right ? 900 : 1700);
  }
  $$("[data-subject]").forEach(function (b) {
    b.addEventListener("click", function () {
      window.clearTimeout(lessonTimer);
      lessonTimer = 0;
      qs = (bank[b.getAttribute("data-subject")] || []).slice();
      qi = 0;
      score = 0;
      answered = 0;
      if (scoreEl) scoreEl.textContent = "0";
      if (totalEl) totalEl.textContent = qs.length;
      if (doneLine) doneLine.textContent = "";
      say(lines.start);
      if ($("#certBox")) $("#certBox").hidden = true;
      renderQ();
      beep(520, 0.08, "sine", 0.03);
    });
  });
  var restart = $("#lessonRestart");
  if (restart) restart.addEventListener("click", function () {
    window.clearTimeout(lessonTimer);
    lessonTimer = 0;
    qs = [];
    qi = 0;
    score = 0;
    answered = 0;
    if (scoreEl) scoreEl.textContent = "0";
    if (totalEl) totalEl.textContent = "0";
    if (doneLine) doneLine.textContent = "";
    if (qEl) qEl.textContent = "Pick a subject to start.";
    if (answers) answers.textContent = "";
    if (countLine) countLine.textContent = "Question 1 of 6";
    if ($("#certBox")) $("#certBox").hidden = true;
    say(lines.start);
  });

  /* ---------- certificate ---------- */
  var certBox = $("#certBox");
  var certName = $("#certName");
  if ($("#certOpen")) $("#certOpen").addEventListener("click", function () {
    if (certBox) certBox.hidden = false;
    if (certName) certName.focus();
  });
  if ($("#certClose")) $("#certClose").addEventListener("click", function () { if (certBox) certBox.hidden = true; });
  if ($("#certPrintBtn")) $("#certPrintBtn").addEventListener("click", function () {
    var name = (certName && certName.value.trim()) || "Niam";
    $("#certWho").textContent = name;
    $("#certScore").textContent = String(score);
    $("#certDate").textContent = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    document.body.classList.add("cert-printing");
    window.print();
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("cert-printing"); });

  /* ---------- castle game ---------- */
  (function castle() {
    var canvas = $("#towerCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var COLS = 9;
    var COLW = W / COLS;
    var BW = COLW - 12;
    var BH = 34;
    var GROUND = H - 60;
    var colors = ["#e63946", "#f78c1f", "#ffd93d", "#43b85c", "#2f7de0", "#9b5de5", "#ff7eb6", "#16b3a3"];
    var stacks = [];
    var falling = [];
    var dragons = [];
    var parts = [];
    var aim = 4;
    var scoreVal = 0;
    var blocksVal = 0;
    var time = 60;
    var running = false;
    var started = false;
    var over = false;
    var tick = null;
    var raf = null;
    var dragonTimer = 0;
    var note = $("#towerNote");
    var overlay = $("#towerOverlay");

    function say2(text) { if (note) note.textContent = text; }
    function hud() {
      $("#towerTime").textContent = time;
      $("#towerBlocks").textContent = blocksVal;
      $("#towerScore").textContent = scoreVal;
    }
    function reset(paused) {
      stacks = [];
      for (var i = 0; i < COLS; i += 1) stacks.push([]);
      falling = [];
      dragons = [];
      parts = [];
      aim = 4;
      scoreVal = 0;
      blocksVal = 0;
      time = 60;
      running = !paused;
      started = !paused;
      over = false;
      dragonTimer = 0;
      window.clearInterval(tick);
      hud();
      if (paused) {
        var title = $("#towerTitle");
        var text = $("#towerText");
        var again = $("#towerAgain");
        if (title) title.textContent = "Ready to build?";
        if (text) text.textContent = "Dragons go for the highest block they can reach, so build wide as well as tall. Keep something standing for sixty seconds.";
        if (again) again.textContent = "Start building →";
        if (overlay) overlay.classList.remove("hide");
        say2("Press start when you are ready.");
        if (!raf) loop();
        return;
      }
      if (overlay) overlay.classList.add("hide");
      startClock();
      say2("Go! Build wide as well as tall.");
      if (!raf) loop();
    }
    function startClock() {
      window.clearInterval(tick);
      tick = window.setInterval(function () {
        if (!running) return;
        time -= 1;
        hud();
        if (time <= 0) end(true);
        else if (time === 10) say2("Ten seconds. Hold what you have.");
      }, 1000);
    }
    function end(won) {
      running = false;
      over = true;
      window.clearInterval(tick);
      var title = $("#towerTitle");
      var text = $("#towerText");
      if (won) {
        if (title) title.textContent = blocksVal > 0 ? "Castle held!" : "Time's up!";
        if (text) text.textContent = blocksVal > 0
          ? "Sixty seconds of dragons and you kept " + blocksVal + " blocks standing. Score " + scoreVal + "."
          : "Sixty seconds passed, but no blocks were standing. Score " + scoreVal + ". Stack some blocks next time.";
        if (blocksVal > 0) {
          say2("The castle held.");
          beep(660, 0.12, "sine", 0.05);
          beep(880, 0.14, "sine", 0.05, 0.12);
          beep(1180, 0.2, "sine", 0.05, 0.26);
        } else {
          say2("Time's up. Build some blocks next time.");
          beep(330, 0.18, "sine", 0.04);
        }
      } else {
        if (title) title.textContent = "Castle down!";
        if (text) text.textContent = "The dragons got every block. Score " + scoreVal + ". Build wider next time.";
        say2("The dragons won that one.");
        beep(200, 0.24, "sawtooth", 0.05);
      }
      var again = $("#towerAgain");
      if (again) again.textContent = "Build it again";
      if (overlay) overlay.classList.remove("hide");
    }
    function drop(col) {
      if (!running) {
        if (!started || over) reset(false);
        else return;
      }
      var stack = stacks[clamp(col, 0, COLS - 1)];
      if (stack.length >= 12) { say2("That column is full. Try another one."); return; }
      stack.push(colors[stack.length % colors.length]);
      blocksVal += 1;
      scoreVal += 10;
      hud();
      beep(440 + stack.length * 26, 0.06, "triangle", 0.04);
      if (stack.length >= 8) say2("Tall one. Watch the dragons.");
    }
    function swoop() {
      if (!running) return;
      var low = 0;
      for (var i = 0; i < COLS; i += 1) low = Math.max(low, stacks[i].length);
      var floorRow = rand(low + 1);
      var fromLeft = Math.random() < 0.5;
      dragons.push({ x: fromLeft ? -80 : W + 80, y: GROUND - 60 - floorRow * BH, row: floorRow, dir: fromLeft ? 1 : -1, hit: 0, speed: 260 });
      beep(180, 0.22, "sawtooth", 0.05);
      say2("Dragon! It is going for the " + (floorRow + 1) + " row.");
    }
    function rand(n) { return Math.floor(Math.random() * Math.max(1, n)); }

    function step(dt) {
      if (running) {
        dragonTimer += dt;
        var gap = clamp(4.6 - blocksVal * 0.04, 1.6, 4.6);
        if (dragonTimer > gap) { dragonTimer = 0; swoop(); }
      }
      dragons.forEach(function (d) {
        d.x += d.speed * d.dir * dt;
        var col = Math.floor(d.x / COLW);
        if (running && col >= 0 && col < COLS && !d.hit) {
          var stack = stacks[col];
          if (stack.length > d.row) {
            var color = stack.pop();
            blocksVal -= 1;
            scoreVal -= 5;
            d.hit = 1;
            falling.push({ x: col * COLW + 6, y: GROUND - d.row * BH, vy: -60, color: color });
            for (var p = 0; p < 6; p += 1) parts.push({ x: col * COLW + COLW / 2, y: GROUND - d.row * BH, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 120, life: 1, color: color });
            beep(240, 0.1, "square", 0.05);
            hud();
            if (blocksVal <= 0 && running) end(false);
          }
        }
      });
      dragons = dragons.filter(function (d) { return d.x > -120 && d.x < W + 120; });
      falling.forEach(function (f) { f.vy += 900 * dt; f.y += f.vy * dt; });
      falling = falling.filter(function (f) { return f.y < GROUND + 40; });
      parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 700 * dt; p.life -= dt; });
      parts = parts.filter(function (p) { return p.life > 0; });
    }

    function draw() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#131e34");
      sky.addColorStop(0.62, "#1f3b63");
      sky.addColorStop(1, "#2b4d72");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(W - 90, 70, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      for (var s = 0; s < 34; s += 1) {
        var sx = (s * 137) % W;
        var sy = (s * 89) % (GROUND - 120);
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.fillStyle = "#17233a";
      ctx.beginPath();
      ctx.moveTo(0, GROUND);
      ctx.lineTo(150, GROUND - 120);
      ctx.lineTo(210, GROUND - 60);
      ctx.lineTo(280, GROUND - 170);
      ctx.lineTo(360, GROUND - 40);
      ctx.lineTo(W, GROUND - 90);
      ctx.lineTo(W, GROUND);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0f1a2c";
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = "rgba(120,200,255,0.22)";
      if (running) ctx.fillRect(clamp(aim, 0, COLS - 1) * COLW + 3, 0, COLW - 6, GROUND);
      ctx.fillStyle = "rgba(160,220,255,0.85)";
      ctx.beginPath();
      ctx.moveTo(clamp(aim, 0, COLS - 1) * COLW + COLW / 2, 12);
      ctx.lineTo(clamp(aim, 0, COLS - 1) * COLW + COLW / 2 - 9, 26);
      ctx.lineTo(clamp(aim, 0, COLS - 1) * COLW + COLW / 2 + 9, 26);
      ctx.closePath();
      ctx.fill();
      stacks.forEach(function (stack, col) {
        stack.forEach(function (color, row) {
          var x = col * COLW + 6;
          var y = GROUND - (row + 1) * BH;
          ctx.fillStyle = color;
          ctx.fillRect(x, y, BW, BH - 2);
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(x, y + BH - 6, BW, 4);
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.fillRect(x + BW / 2 - 8, y + 5, 16, 5);
        });
      });
      falling.forEach(function (f) {
        ctx.fillStyle = f.color;
        ctx.fillRect(f.x, f.y, BW, BH - 2);
      });
      parts.forEach(function (p) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 5, 5);
        ctx.globalAlpha = 1;
      });
      dragons.forEach(function (d) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.scale(d.dir, 1);
        ctx.fillStyle = "#43e0c8";
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.lineTo(-8, -18);
        ctx.lineTo(22, -6);
        ctx.lineTo(34, 6);
        ctx.lineTo(6, 10);
        ctx.lineTo(-16, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#0b2f2a";
        ctx.fillRect(10, -5, 5, 5);
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.moveTo(-6, -12);
        ctx.lineTo(10, -26);
        ctx.lineTo(16, -8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }
    var last = 0;
    function loop(t) {
      var now = t || 0;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (running) step(dt);
      else step(0);
      draw();
      raf = window.requestAnimationFrame(loop);
    }
    function colFromX(clientX) {
      var rect = canvas.getBoundingClientRect();
      var rel = (clientX - rect.left) / (rect.width || 1);
      return clamp(Math.floor(rel * COLS), 0, COLS - 1);
    }
    canvas.addEventListener("pointerdown", function (e) {
      aim = colFromX(e.clientX);
      drop(aim);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (e.pointerType === "mouse") aim = colFromX(e.clientX);
    });
    document.addEventListener("keydown", function (e) {
      if (!canvas) return;
      var near = canvas.getBoundingClientRect();
      var visible = near.bottom > 0 && near.top < window.innerHeight;
      if (!visible || !running) return;
      var tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      var focused = document.activeElement;
      if (tag === "BUTTON" && focused && focused.closest && focused.closest("#castle")) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); aim = clamp(aim - 1, 0, COLS - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); aim = clamp(aim + 1, 0, COLS - 1); }
      if (e.key === " " || e.key === "Spacebar" || e.key === "Enter") { e.preventDefault(); drop(aim); }
    });
    $$("[data-tower]").forEach(function (b) {
      b.addEventListener("click", function () {
        aim = clamp(aim + (b.getAttribute("data-tower") === "left" ? -1 : 1), 0, COLS - 1);
      });
    });
    if ($("#dropBtn")) $("#dropBtn").addEventListener("click", function () { drop(aim); });
    if ($("#towerRestart")) $("#towerRestart").addEventListener("click", function () { reset(true); });
    if ($("#towerAgain")) $("#towerAgain").addEventListener("click", function () { reset(false); });
    reset(true);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) running = false;
      else if (started && !over) running = true;
      last = 0;
    });
  })();
})();
