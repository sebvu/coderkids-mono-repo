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

/* ===== Rainbow Bay: Castle Fighters ===== */
(function () {
  "use strict";
  var canvas = document.getElementById("towerCanvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var W = 960, H = 540, GROUND = 470, PLATFORM = { x1: 300, x2: 660, y: 350 };
  var $ = function (id) { return document.getElementById(id); };
  var elLevel = $("towerLevel"), elHealth = $("towerHealth"), elEnemy = $("towerEnemy"), elCastle = $("towerCastle"), elScore = $("towerScore");
  var playerBar = $("playerBar"), enemyBar = $("enemyBar"), enemyName = $("enemyName");
  var overlay = $("towerOverlay"), titleEl = $("towerTitle"), textEl = $("towerText"), keysEl = $("towerKeys"), gridEl = $("levelGrid");
  var againBtn = $("towerAgain"), menuBtn = $("towerMenuBtn"), buildBtn = $("buildCastleBtn"), restartBtn = $("towerRestart"), levelsBtn = $("towerLevelsBtn"), noteEl = $("towerNote");

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function sign(v) { return v < 0 ? -1 : 1; }
  function rectsOverlap(a, b) { return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1; }
  function circleRect(cx, cy, r, x1, y1, x2, y2) {
    var nx = clamp(cx, x1, x2), ny = clamp(cy, y1, y2), dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }
  function playerBox(p) { return { x1: p.x - 16, x2: p.x + 16, y1: p.y - 54, y2: p.y }; }
  function enemyBox(e) { return { x1: e.x - e.w / 2, x2: e.x + e.w / 2, y1: e.y - e.h, y2: e.y }; }
  function storeGet(key, fallback) {
    try { var v = window.localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, String(value)); } catch { /* storage may be blocked */ }
  }
  function sfx(freq, dur, type, vol, delay) {
    if (typeof beep === "function") { try { beep(freq, dur, type || "triangle", vol || 0.04, delay || 0); } catch { /* audio unavailable */ } }
  }

  var LEVELS = [
    { name: "Sunny Shore", short: "Shore", theme: "beach", hazard: "tide", hazardGap: 5.4,
      tip: "Stay on the castle rampart when the tide rolls in.",
      waves: [["imp"], ["imp", "imp"], ["scout", "imp"], ["scout", "imp", "imp"]] },
    { name: "Bamboo Bay", short: "Bamboo", theme: "bamboo", hazard: "bamboo", hazardGap: 4.2,
      tip: "Watch the shadows on the ground and dash out of falling bamboo.",
      waves: [["scout", "scout"], ["imp", "scout", "imp"], ["knight"], ["scout", "knight", "imp"]] },
    { name: "Starlight Pier", short: "Starlight", theme: "stars", hazard: "stars", hazardGap: 4.0,
      tip: "Dash through falling starlight or block it; use the castle turret for cover.",
      waves: [["scout", "scout", "imp"], ["knight", "imp"], ["scout", "scout", "knight"], ["mage", "scout"]] },
    { name: "Storm Gate", short: "Storm", theme: "storm", hazard: "lightning", hazardGap: 3.5,
      tip: "Lightning marks your spot. Keep moving and get above the castle floor.",
      waves: [["knight", "scout"], ["mage", "imp", "imp"], ["dragon", "scout"], ["mage", "knight", "dragon"]] },
    { name: "Crystal Caverns", short: "Crystal", theme: "crystal", hazard: "spikes", hazardGap: 3.2,
      tip: "Crystal spikes burst from the ground. Jump, block, or fight from the rampart.",
      waves: [["mage", "mage"], ["dragon", "knight"], ["knight", "knight", "mage"], ["dragon", "mage", "imp", "imp"]] },
    { name: "Moonlit Citadel", short: "Citadel", theme: "citadel", hazard: "arrows", hazardGap: 3.0,
      tip: "The citadel's archers fire from the flanks. Hide behind the castle walls or block.",
      waves: [["knight", "mage", "scout"], ["dragon", "dragon", "knight"], ["knight", "knight", "mage", "mage"], ["inkfang", "scout"]] },
    { name: "Rainbow Throne", short: "Godzilla", theme: "space", hazard: "meteor", hazardGap: 4.6,
      tip: "Godzilla's atomic beam sweeps the floor. Jump, take the rampart, and punish his recovery.",
      waves: [["godzilla"]] }
  ];
  var THEMES = {
    beach: { sky: ["#1a2354", "#7a4b9e", "#ff9d7a"], mountain: "#3a2a6b", ground: "#f0c987", groundDark: "#b98652", accent: "#43e0c8" },
    bamboo: { sky: ["#0c3b33", "#1d6f5a", "#8fe0a8"], mountain: "#144a3e", ground: "#3f7d4a", groundDark: "#24512f", accent: "#9be564" },
    stars: { sky: ["#0d0b2d", "#2b1f6e", "#6d4bc7"], mountain: "#241a52", ground: "#5d5aa8", groundDark: "#35326b", accent: "#ffd93d" },
    storm: { sky: ["#11131f", "#343a5c", "#8a93b8"], mountain: "#1e2238", ground: "#59617f", groundDark: "#343a52", accent: "#7be0ff" },
    crystal: { sky: ["#1b0f3a", "#512a8a", "#c06be0"], mountain: "#321a5e", ground: "#4a3b7a", groundDark: "#2a214d", accent: "#ff7eb6" },
    citadel: { sky: ["#160b2c", "#3d1b63", "#b04a8a"], mountain: "#25103f", ground: "#4a3c68", groundDark: "#2a2243", accent: "#ffd93d" },
    space: { sky: ["#05040f", "#1b0d3f", "#4a1d7a"], mountain: "#120a2c", ground: "#2d2350", groundDark: "#181232", accent: "#ff7eb6" }
  };
  var DEFS = {
    imp: { name: "Ink Imp", w: 44, h: 44, hp: 36, dmg: 9, speed: 128, score: 60 },
    scout: { name: "Shadow Scout", w: 44, h: 46, hp: 30, dmg: 8, speed: 118, score: 75 },
    knight: { name: "Shadow Knight", w: 50, h: 64, hp: 76, dmg: 12, speed: 100, score: 140 },
    mage: { name: "Storm Mage", w: 46, h: 56, hp: 44, dmg: 11, speed: 86, score: 120 },
    dragon: { name: "Ink Dragon", w: 72, h: 52, hp: 48, dmg: 11, speed: 138, score: 160 },
    inkfang: { name: "Lord Inkfang", w: 76, h: 88, hp: 230, dmg: 15, speed: 124, score: 500 },
    godzilla: { name: "King Rainbow Godzilla", w: 170, h: 210, hp: 460, dmg: 20, speed: 72, score: 2000 }
  };
  var RAINBOW = ["#ff4d6d", "#ff9f43", "#ffd93d", "#43e0c8", "#2f7de0", "#9b5de5"];

  var G = {
    mode: "menu", time: 0, level: 0, unlocked: 0, score: 0, levelStartScore: 0,
    player: null, enemies: [], projectiles: [], hazards: [], particles: [], floaters: [],
    castle: null, waves: [], waveIndex: 0, wavePending: false, waveDelay: 0, winPending: false, winDelay: 0,
    hazardTimer: 3, shake: 0, flash: 0, keys: {}, touch: { left: false, right: false, block: false },
    banner: { text: "", sub: "", t: 0 }, raf: 0
  };

  function sayNote(text) { if (noteEl) noteEl.textContent = text; }
  function updateHud() {
    if (elLevel) elLevel.textContent = (G.level + 1) + " / " + LEVELS.length;
    var p = G.player;
    var hp = p ? Math.max(0, Math.round(p.hp)) : 100;
    if (elHealth) elHealth.textContent = hp;
    if (elScore) elScore.textContent = G.score;
    if (playerBar) playerBar.style.width = (p ? clamp(p.hp / p.maxHp * 100, 0, 100) : 100) + "%";
    var alive = G.enemies.filter(function (e) { return !e.dead; });
    var target = alive[0];
    if (target) {
      var nm = target.name + (alive.length > 1 ? " x" + alive.length : "");
      if (enemyName) enemyName.textContent = nm;
      if (elEnemy) elEnemy.textContent = nm + " " + Math.ceil(target.hp) + "/" + target.maxHp;
      if (enemyBar) enemyBar.style.width = clamp(target.hp / target.maxHp * 100, 0, 100) + "%";
    } else {
      var label = G.mode === "build" ? "Build phase" : (G.mode === "win" ? "Cleared!" : G.mode === "lose" ? "Defeated" : (G.wavePending ? "Next wave..." : (G.winPending ? "Cleared!" : (G.mode === "menu" ? "Choose a level" : "—"))));
      if (enemyName) enemyName.textContent = label;
      if (elEnemy) elEnemy.textContent = label;
      if (enemyBar) enemyBar.style.width = "0%";
    }
    if (elCastle) {
      if (G.mode === "build") elCastle.textContent = G.castle.collected + " / " + G.castle.need + " bricks";
      else if (G.castle.built) elCastle.textContent = G.castle.integrity > 0 ? Math.round(G.castle.integrity) + " / " + G.castle.maxIntegrity : "BROKEN";
      else elCastle.textContent = "—";
    }
    if (buildBtn) {
      buildBtn.disabled = G.mode !== "build" || G.castle.assembling;
      buildBtn.textContent = G.castle.assembling ? "Building..." : "Build castle";
    }
    canvas.setAttribute("data-mode", G.mode);
    canvas.setAttribute("data-level", String(G.level + 1));
    canvas.setAttribute("data-built", G.castle.built ? "true" : "false");
    canvas.setAttribute("data-bricks", String(G.castle.collected));
    canvas.setAttribute("data-player-hp", String(hp));
    if (target) canvas.setAttribute("data-enemy-hp", String(Math.ceil(target.hp))); else canvas.removeAttribute("data-enemy-hp");
  }

  function setOverlay(title, text, primary, showGrid) {
    if (titleEl) titleEl.textContent = title;
    if (textEl) textEl.textContent = text;
    if (againBtn) againBtn.textContent = primary;
    if (keysEl) keysEl.style.display = showGrid ? "" : "none";
    if (gridEl) gridEl.hidden = !showGrid;
    if (menuBtn) menuBtn.style.display = showGrid ? "none" : "";
    if (overlay) overlay.classList.remove("hide");
    updateHud();
  }
  function hideOverlay() { if (overlay) overlay.classList.add("hide"); }
  function buildLevelGrid() {
    if (!gridEl) return;
    gridEl.innerHTML = "";
    LEVELS.forEach(function (lvl, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-level", String(i));
      var locked = i > G.unlocked;
      b.disabled = locked;
      b.textContent = (i + 1) + " · " + lvl.short + (locked ? " 🔒" : "");
      b.setAttribute("aria-label", (locked ? "Locked: " : "Play ") + "level " + (i + 1) + ", " + lvl.name);
      if (!locked) b.addEventListener("click", function () { startLevel(i, false); });
      if (i === G.level && G.mode === "menu") b.classList.add("current");
      gridEl.appendChild(b);
    });
  }
  function addParticles(x, y, n, color, speed) {
    for (var i = 0; i < n; i += 1) {
      var a = rand(0, Math.PI * 2), s = rand(30, speed || 190);
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rand(0.25, 0.65), max: 0.65, color: color || "#ffd93d", size: rand(2, 5) });
    }
  }
  function burst(x, y, n, color) { addParticles(x, y, n, color, 230); }
  function addFloater(x, y, text, color) {
    G.floaters.push({ x: x, y: y, text: text, color: color || "#fff", life: 0.8, max: 0.8 });
  }
  function updateEffects(dt) {
    G.particles.forEach(function (p) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.vx *= Math.pow(0.4, dt); });
    G.particles = G.particles.filter(function (p) { return p.life > 0; });
    G.floaters.forEach(function (f) { f.life -= dt; f.y -= 46 * dt; });
    G.floaters = G.floaters.filter(function (f) { return f.life > 0; });
  }

  function makeCastle(level, built) {
    var max = 120 + level * 12;
    var wallHp = 42 + level * 4;
    return {
      built: !!built, assembling: false, assemble: built ? 1 : 0,
      need: 4, collected: 0, bricks: [],
      integrity: built ? max : 0, maxIntegrity: max, turret: 1.2,
      walls: [
        { x: 190, w: 60, hp: wallHp, maxHp: wallHp, dead: false },
        { x: 710, w: 60, hp: wallHp, maxHp: wallHp, dead: false }
      ]
    };
  }
  function makeBricks(level) {
    var xs = level % 2 === 1 ? [200, 420, 580, 800] : [220, 420, 610, 830];
    return xs.map(function (x, i) {
      return { x: x, y: (i === 1 || i === 2) ? GROUND - 95 : GROUND - 28, got: false, phase: i * 1.3 };
    });
  }
  function makePlayer() {
    return {
      x: 130, y: GROUND, vx: 0, vy: 0, face: 1, hp: 100, maxHp: 100,
      onGround: true, onPlatform: false, airJumps: 1, walk: 0,
      attackTimer: 0, attackCd: 0, attackStage: 0, lastAttack: -10, blastCd: 0,
      dashTimer: 0, dashCd: 0, dashDir: 1, blocking: false,
      invuln: 0, flash: 0, knockT: 0, energy: 60, dead: false
    };
  }
  function moveBody(o, dt, usePlatform) {
    var prevY = o.y;
    o.vy += 1700 * dt;
    o.y += o.vy * dt;
    o.onGround = false;
    o.onPlatform = false;
    if (usePlatform && o.vy >= 0 && prevY <= PLATFORM.y + 2 && o.y >= PLATFORM.y && o.x > PLATFORM.x1 - 8 && o.x < PLATFORM.x2 + 8) {
      o.y = PLATFORM.y; o.vy = 0; o.onGround = true; o.onPlatform = true;
    } else if (o.y >= GROUND) {
      o.y = GROUND; o.vy = 0; o.onGround = true; o.onPlatform = false;
    }
    o.x = clamp(o.x, 24, W - 24);
  }

  function showMenu() {
    G.mode = "menu";
    G.level = clamp(G.unlocked, 0, LEVELS.length - 1);
    G.player = makePlayer();
    G.player.x = 170; G.player.y = GROUND;
    G.enemies = []; G.projectiles = []; G.hazards = []; G.particles = []; G.floaters = [];
    G.castle = makeCastle(G.level, true);
    G.waves = []; G.waveIndex = 0; G.wavePending = false; G.winPending = false;
    G.shake = 0; G.flash = 0; G.keys = {}; G.touch = { left: false, right: false, block: false };
    G.banner = { text: "", sub: "", t: 0 };
    buildLevelGrid();
    var next = G.unlocked + 1;
    setOverlay("Rainbow Bay: Castle Fighters",
      "Build a rainbow castle, then fight on it! Seven levels of shadow fighters end with one final boss: King Rainbow Godzilla.",
      "Play level " + next, true, "menu");
    sayNote("Choose a level or start level " + next + ".");
  }

  function startLevel(index, keepScore) {
    var idx = clamp(Number(index) || 0, 0, LEVELS.length - 1);
    if (!keepScore) G.score = 0;
    G.level = idx;
    G.levelStartScore = G.score;
    G.player = makePlayer();
    G.enemies = []; G.projectiles = []; G.hazards = []; G.particles = []; G.floaters = [];
    G.castle = makeCastle(idx, false);
    G.castle.bricks = makeBricks(idx);
    G.waves = LEVELS[idx].waves;
    G.waveIndex = 0; G.wavePending = false; G.winPending = false; G.waveDelay = 0; G.winDelay = 0;
    G.hazardTimer = 3.0;
    G.mode = "build";
    G.keys = {}; G.touch = { left: false, right: false, block: false };
    G.shake = 0; G.flash = 0;
    G.banner = { text: "LEVEL " + (idx + 1) + " · " + LEVELS[idx].name.toUpperCase(), sub: "Collect rainbow bricks to build your castle", t: 2.0 };
    hideOverlay();
    sayNote("Level " + (idx + 1) + ": " + LEVELS[idx].name + " — collect " + G.castle.need + " rainbow bricks to build your castle!");
    sfx(520, 0.1, "triangle", 0.04);
    updateHud();
  }

  function collectBrick(b) {
    if (b.got) return;
    b.got = true;
    G.castle.collected += 1;
    G.score += 50;
    burst(b.x, b.y, 10, "#ffd93d");
    addFloater(b.x, b.y - 14, "+1 brick", "#ffd93d");
    sfx(520 + G.castle.collected * 70, 0.08, "triangle", 0.04);
    if (G.castle.collected >= G.castle.need) {
      G.banner = { text: "READY TO BUILD!", sub: "Press B or tap Build castle", t: 1.6 };
      sayNote("All bricks! Press B or tap Build castle to raise it.");
    } else {
      sayNote("Rainbow brick " + G.castle.collected + " / " + G.castle.need);
    }
    updateHud();
  }

  function attemptBuild() {
    if (G.mode !== "build" || !G.player || G.castle.assembling) return false;
    if (G.castle.collected < G.castle.need) {
      sayNote("Collect all " + G.castle.need + " rainbow bricks first! " + G.castle.collected + "/" + G.castle.need);
      sfx(220, 0.08, "sine", 0.03);
      return false;
    }
    G.castle.assembling = true;
    G.castle.assemble = 0;
    sayNote("Building the castle...");
    sfx(440, 0.1, "triangle", 0.04); sfx(550, 0.1, "triangle", 0.04, 0.12); sfx(660, 0.14, "triangle", 0.05, 0.24);
    updateHud();
    return true;
  }

  function beginFight() {
    G.castle.built = true; G.castle.assembling = false; G.castle.assemble = 1;
    G.castle.integrity = G.castle.maxIntegrity;
    G.castle.walls.forEach(function (w) { w.hp = w.maxHp; w.dead = false; });
    G.mode = "fight";
    G.player.x = 130; G.player.y = GROUND; G.player.vx = 0; G.player.vy = 0; G.player.onGround = true; G.player.onPlatform = false;
    G.waveIndex = 0; G.wavePending = false; G.winPending = false; G.waveDelay = 0; G.winDelay = 0;
    G.enemies = []; G.projectiles = []; G.hazards = [];
    G.hazardTimer = 3.2;
    G.banner = { text: "FIGHT!", sub: "Defeat the shadows · use the castle!", t: 1.5 };
    sayNote("Fight! Use the castle ramparts and cover walls.");
    sfx(660, 0.12, "sawtooth", 0.05); sfx(880, 0.18, "triangle", 0.05, 0.1);
    spawnWave();
    updateHud();
  }

  function spawnWave() {
    if (G.waveIndex >= G.waves.length) return;
    var types = G.waves[G.waveIndex];
    G.waveIndex += 1;
    var positions = [800, 160, 850, 200];
    types.forEach(function (type, i) {
      var e = makeEnemy(type, G.level);
      if (type === "godzilla") e.x = 740;
      else if (type === "inkfang") e.x = 790;
      else e.x = positions[i % positions.length];
      if (types.length > 1 && Math.abs(e.x - G.player.x) < 120) e.x = W - e.x;
      G.enemies.push(e);
    });
    var isBoss = types.length === 1 && types[0] === "godzilla";
    G.banner = {
      text: isBoss ? "KING RAINBOW GODZILLA" : "WAVE " + G.waveIndex + " / " + G.waves.length,
      sub: types.map(function (t) { return DEFS[t].name; }).join(" + "), t: 1.6
    };
    sayNote("Wave " + G.waveIndex + ": " + types.map(function (t) { return DEFS[t].name; }).join(" + "));
    sfx(300, 0.1, "square", 0.04);
    updateHud();
  }

  function levelWon() {
    if (G.mode !== "fight") return;
    G.mode = "win";
    G.keys = {}; G.touch = { left: false, right: false, block: false };
    var bonus = 400 + G.level * 100 + Math.round((G.player ? G.player.hp : 0) * 3);
    G.score += bonus;
    var final = G.level === LEVELS.length - 1;
    if (!final && G.unlocked < G.level + 1) {
      G.unlocked = G.level + 1;
      storeSet("niam.fight.unlocked", G.unlocked);
    }
    if (final) storeSet("niam.fight.won", "1");
    G.banner = { text: final ? "RAINBOW BAY SAVED!" : "LEVEL CLEAR!", sub: final ? "King Rainbow Godzilla is defeated!" : "Next level unlocked", t: 2.5 };
    burst(W / 2, 220, 40, "#ffd93d");
    if (final) G.flash = 0.7;
    sfx(660, 0.12, "sine", 0.05); sfx(880, 0.14, "sine", 0.05, 0.12); sfx(1180, 0.24, "sine", 0.05, 0.26);
    var nextName = final ? "" : " Next: " + LEVELS[G.level + 1].name + ".";
    var text = (final ? "You beat King Rainbow Godzilla and saved Rainbow Bay! " : "You cleared " + LEVELS[G.level].name + "! ") +
      "Score " + G.score + " (clear bonus +" + bonus + ")." + nextName;
    setOverlay(final ? "Rainbow Bay saved!" : "Level " + (G.level + 1) + " cleared!", text, final ? "Play again" : "Next level →", false, "win");
    sayNote(final ? "Rainbow Bay is safe!" : "Level cleared! Next level unlocked.");
  }

  function levelLost() {
    if (G.mode === "lose" || G.mode === "menu" || G.mode === "win") return;
    G.mode = "lose";
    G.keys = {}; G.touch = { left: false, right: false, block: false };
    sfx(220, 0.2, "sawtooth", 0.05); sfx(150, 0.3, "sawtooth", 0.05, 0.18);
    var text = "The shadows got you on " + LEVELS[G.level].name + ". Tip: " + LEVELS[G.level].tip;
    setOverlay("Defeated!", text, "Retry level", false, "lose");
    sayNote("Defeated. Try again!");
  }

  function retryLevel() {
    if (G.mode === "menu") return;
    G.score = G.levelStartScore || 0;
    startLevel(G.level, true);
  }
  function doPrimary() {
    if (G.mode === "menu") startLevel(G.unlocked, false);
    else if (G.mode === "win") {
      if (G.level >= LEVELS.length - 1) startLevel(0, false);
      else startLevel(G.level + 1, true);
    } else if (G.mode === "lose") {
      G.score = G.levelStartScore || 0;
      startLevel(G.level, true);
    }
  }

  function tryJump() {
    if (G.mode !== "fight" && G.mode !== "build") return;
    var p = G.player;
    if (!p || p.dead || p.blocking || p.dashTimer > 0) return;
    if (p.onGround || p.onPlatform) {
      p.vy = -720; p.onGround = false; p.onPlatform = false;
      sfx(520, 0.07, "sine", 0.03);
      addParticles(p.x, p.y, 5, "#bfe8ff", 90);
    } else if (p.airJumps > 0) {
      p.airJumps -= 1; p.vy = -640;
      sfx(620, 0.07, "sine", 0.03);
      addParticles(p.x, p.y - 10, 8, "#ffd93d", 110);
    }
  }
  function tryDash() {
    if (G.mode !== "fight") return;
    var p = G.player;
    if (!p || p.dead || p.blocking || p.dashCd > 0) return;
    var dir = 0;
    if (G.keys.left || G.touch.left) dir -= 1;
    if (G.keys.right || G.touch.right) dir += 1;
    if (dir === 0) dir = p.face;
    p.face = dir; p.dashDir = dir; p.dashTimer = 0.16; p.dashCd = 0.95;
    p.invuln = Math.max(p.invuln, 0.22); p.attackTimer = 0;
    addParticles(p.x, p.y - 30, 10, "#43e0c8", 130);
    sfx(700, 0.06, "triangle", 0.04);
  }
  function tryBlast() {
    if (G.mode !== "fight") return;
    var p = G.player;
    if (!p || p.dead || p.blocking || p.blastCd > 0) return;
    if (p.energy < 25) { sfx(200, 0.06, "sine", 0.03); return; }
    p.energy -= 25; p.blastCd = 0.65;
    G.projectiles.push({ owner: "player", type: "blast", x: p.x + p.face * 24, y: p.y - 30, vx: p.face * 640, vy: 0, r: 11, dmg: 18, life: 1.6, color: "#ffd93d", dead: false });
    burst(p.x + p.face * 24, p.y - 30, 8, "#ff7eb6");
    sfx(760, 0.1, "sine", 0.05); sfx(980, 0.12, "triangle", 0.04, 0.05);
    updateHud();
  }

  function tryAttack() {
    if (G.mode !== "fight") return;
    var p = G.player;
    if (!p || p.dead || p.blocking || p.attackCd > 0 || p.dashTimer > 0) return;
    p.attackStage = (G.time - p.lastAttack < 0.7) ? (p.attackStage + 1) % 3 : 0;
    p.lastAttack = G.time;
    p.attackTimer = 0.22; p.attackCd = 0.28;
    var dmg = [11, 13, 17][p.attackStage];
    var knock = [150, 190, 260][p.attackStage];
    if (p.onPlatform) dmg *= 1.25;
    var hb = { x1: p.x + (p.face > 0 ? 8 : -92), x2: p.x + (p.face > 0 ? 92 : -8), y1: p.y - 68, y2: p.y + 4 };
    var hitAny = false;
    G.enemies.forEach(function (e) {
      if (e.dead) return;
      if (rectsOverlap(hb, enemyBox(e))) {
        if (damageEnemy(e, dmg, p.face, knock)) { hitAny = true; p.energy = clamp(p.energy + 10, 0, 100); }
      }
    });
    G.projectiles.forEach(function (pr) {
      if (pr.owner !== "enemy" || pr.dead) return;
      if (pr.x > hb.x1 && pr.x < hb.x2 && pr.y > hb.y1 && pr.y < hb.y2) {
        pr.dead = true; hitAny = true;
        burst(pr.x, pr.y, 8, pr.color || "#fff", 150);
        sfx(520, 0.05, "triangle", 0.04);
      }
    });
    if (hitAny) {
      G.shake = Math.max(G.shake, p.attackStage === 2 ? 9 : 5);
      sfx(300 + p.attackStage * 80, 0.08, "square", 0.05);
    } else {
      sfx(440 + p.attackStage * 60, 0.05, "triangle", 0.03);
    }
    G.projectiles = G.projectiles.filter(function (pr) { return !pr.dead; });
    updateHud();
  }

  function damagePlayer(amount, sourceX) {
    if (G.mode !== "fight" || !G.player || G.player.dead) return;
    var p = G.player;
    if (p.invuln > 0 || p.dashTimer > 0) return;
    var blocked = p.blocking;
    var dmg = Math.max(1, Math.round(amount * (blocked ? 0.25 : 1)));
    p.hp -= dmg;
    p.flash = 0.18;
    p.invuln = blocked ? 0.28 : 0.8;
    p.knockT = blocked ? 0.08 : 0.22;
    var dir = p.x >= sourceX ? 1 : -1;
    p.vx = dir * (blocked ? 90 : 300);
    if (!blocked) { p.vy = -140; p.onGround = false; p.onPlatform = false; }
    addFloater(p.x, p.y - 70, "-" + dmg, blocked ? "#bfe8ff" : "#ff6b7a");
    burst(p.x, p.y - 30, blocked ? 6 : 12, blocked ? "#bfe8ff" : "#ff7eb6", 180);
    G.shake = Math.max(G.shake, blocked ? 4 : 10);
    G.flash = Math.max(G.flash, blocked ? 0.08 : 0.22);
    sfx(blocked ? 520 : 160, blocked ? 0.07 : 0.15, blocked ? "triangle" : "sawtooth", blocked ? 0.04 : 0.06);
    if (p.hp <= 0) { p.hp = 0; p.dead = true; updateHud(); levelLost(); return; }
    updateHud();
  }

  function updatePlayer(dt) {
    var p = G.player;
    if (!p) return;
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.blastCd = Math.max(0, p.blastCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.flash = Math.max(0, p.flash - dt);
    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.knockT = Math.max(0, p.knockT - dt);
    p.energy = clamp(p.energy + 10 * dt, 0, 100);
    if (p.dashTimer > 0) { p.dashTimer -= dt; if (p.dashTimer <= 0) p.dashTimer = 0; }
    var blockHeld = !!(G.keys.block || G.touch.block);
    p.blocking = blockHeld && p.dashTimer <= 0 && !p.dead && G.mode === "fight";
    if (p.dead) { moveBody(p, dt, G.castle && G.castle.built); return; }
    var dir = 0;
    if (G.keys.left || G.touch.left) dir -= 1;
    if (G.keys.right || G.touch.right) dir += 1;
    if (p.dashTimer > 0) {
      p.vx = p.dashDir * 560;
    } else if (p.knockT > 0) {
      p.vx *= Math.pow(0.15, dt);
    } else {
      var speed = 235;
      if (p.blocking) speed = 95;
      else if (p.attackTimer > 0) speed = 150;
      p.vx = dir * speed;
      if (dir !== 0) p.face = dir;
    }
    if (dir !== 0) p.walk += dt * (p.blocking ? 4 : 10); else p.walk = 0;
    p.x += p.vx * dt;
    moveBody(p, dt, !!(G.castle && G.castle.built));
    if (p.onGround) p.airJumps = 1;
    if (G.mode === "build" && !G.castle.assembling) {
      G.castle.bricks.forEach(function (b) {
        if (b.got) return;
        if (Math.abs(p.x - b.x) < 34 && b.y > p.y - 54 - 18 && b.y < p.y + 16) collectBrick(b);
      });
    }
  }
  function updateBuild(dt) {
    if (G.castle.assembling) {
      G.castle.assemble = Math.min(1, G.castle.assemble + dt / 1.0);
      updatePlayer(dt);
      if (G.castle.assemble >= 1) beginFight();
    } else {
      updatePlayer(dt);
    }
  }
  function makeEnemy(type, lvl) {
    var d = DEFS[type];
    var scale = 1 + lvl * 0.1;
    var e = {
      type: type, name: d.name, w: d.w, h: d.h, x: 800, y: GROUND, vx: 0, vy: 0, face: -1,
      hp: Math.round(d.hp * scale), maxHp: 0, dmg: Math.round(d.dmg * (1 + lvl * 0.05)),
      speed: d.speed + lvl * 4, onGround: true, onPlatform: false, flying: type === "dragon",
      stun: 0, flash: 0, cool: 0.7 + Math.random() * 0.5, tele: 0, teleMax: 0, attackType: "",
      spawnT: 0.45, dead: false, deathT: 0, phase: 1, charging: 0, chargeDir: 1, chargeSpeed: 380, chargeHit: false,
      diving: 0, diveVx: 0, diveVy: 0, diveHit: false, targetX: 0, targetY: 0,
      hitFlash: 0, bob: Math.random() * 6.28, score: d.score, lastAtk: ""
    };
    if (type === "godzilla") { e.hp = 460; e.dmg = 20; e.speed = 72; e.score = 2000; e.cool = 1.4; e.spawnT = 0.8; }
    if (type === "inkfang") { e.hp = 230; e.dmg = 15; e.speed = 124; e.score = 500; e.cool = 0.9; }
    e.maxHp = e.hp;
    if (type === "dragon") { e.y = GROUND - 100; e.onGround = false; }
    return e;
  }

  function updateEnemies(dt) {
    G.enemies.forEach(function (e) { updateEnemy(e, dt); });
    G.enemies = G.enemies.filter(function (e) { return !(e.dead && e.deathT <= 0); });
  }
  function updateEnemy(e, dt) {
    if (e.dead) { e.deathT -= dt; return; }
    if (e.spawnT > 0) { e.spawnT -= dt; return; }
    if (e.flash > 0) e.flash -= dt;
    var p = G.player;
    if (!p || p.dead) return;
    if (e.type === "godzilla") { updateGodzilla(e, dt, p); return; }
    if (e.stun > 0) {
      e.stun -= dt; e.vx *= Math.pow(0.02, dt);
      if (e.flying) e.x = clamp(e.x + e.vx * dt, 50, W - 50);
      else { e.x += e.vx * dt; moveBody(e, dt, true); }
      return;
    }
    if (e.charging > 0) {
      e.charging -= dt;
      e.vx = e.chargeDir * (e.chargeSpeed || 380);
      e.x += e.vx * dt;
      if (!e.chargeHit && rectsOverlap(enemyBox(e), playerBox(p))) {
        e.chargeHit = true;
        damagePlayer(e.type === "inkfang" ? e.dmg * 1.15 : e.dmg, e.x);
      }
      moveBody(e, dt, true);
      if (e.charging <= 0) { e.vx = 0; e.cool = e.type === "inkfang" ? (e.phase === 2 ? 0.7 : 1.05) : 1.15; }
      return;
    }
    if (e.type === "dragon") { updateDragon(e, dt, p); return; }
    if (e.tele > 0) {
      e.tele -= dt; e.vx = 0;
      if (e.tele <= 0) { e.tele = 0; resolveEnemyAttack(e); }
      moveBody(e, dt, true);
      return;
    }
    if (e.cool > 0) e.cool -= dt;
    var dx = p.x - e.x, adx = Math.abs(dx), dy = p.y - e.y;
    e.face = dx >= 0 ? 1 : -1;
    if (e.type === "imp") {
      if (e.cool <= 0 && adx < 68 && Math.abs(dy) < 78) {
        e.tele = 0.34; e.teleMax = 0.34; e.attackType = "swipe"; e.cool = 1.12; e.vx = 0;
        sfx(200, 0.05, "square", 0.03);
      } else {
        e.vx = adx > 36 ? sign(dx) * e.speed : 0;
        if (e.onGround && p.onPlatform && adx < 170 && e.y > p.y - 20) e.vy = -700;
      }
    } else if (e.type === "scout") {
      if (e.cool <= 0) {
        e.tele = 0.38; e.teleMax = 0.38; e.attackType = "shoot"; e.cool = 1.35; e.vx = 0;
        e.targetX = p.x; e.targetY = p.y - 28;
        sfx(280, 0.05, "triangle", 0.03);
      } else {
        e.vx = adx < 190 ? -sign(dx) * e.speed : (adx > 330 ? sign(dx) * e.speed * 0.6 : 0);
      }
    } else if (e.type === "knight") {
      if (e.cool <= 0) {
        if (adx < 108 && Math.abs(dy) < 84) {
          e.tele = 0.55; e.teleMax = 0.55; e.attackType = "slam"; e.cool = 1.45; e.vx = 0;
        } else if (adx < 390) {
          e.tele = 0.48; e.teleMax = 0.48; e.attackType = "charge"; e.cool = 1.55; e.vx = 0; e.face = dx >= 0 ? 1 : -1;
        } else {
          e.vx = sign(dx) * e.speed;
        }
        sfx(180, 0.06, "square", 0.03);
      } else {
        e.vx = adx > 74 ? sign(dx) * e.speed * 0.6 : 0;
      }
      if (e.onGround && p.onPlatform && adx < 170) e.vy = -700;
    } else if (e.type === "mage") {
      if (e.cool <= 0) {
        e.tele = 0.62; e.teleMax = 0.62; e.attackType = "bolt"; e.cool = 1.75; e.vx = 0;
        e.targetX = p.x;
        sfx(360, 0.06, "sine", 0.03);
      } else {
        e.vx = adx < 150 ? -sign(dx) * e.speed : (adx > 320 ? sign(dx) * e.speed * 0.5 : 0);
      }
    } else if (e.type === "inkfang") {
      var phase2 = e.hp < e.maxHp * 0.5;
      if (e.cool <= 0) {
        var choice = Math.random();
        if (adx < 135 && Math.abs(dy) < 95 && choice < 0.55) {
          e.tele = 0.48; e.teleMax = 0.48; e.attackType = "slam"; e.cool = phase2 ? 0.8 : 1.2;
        } else if (adx > 170 && choice < 0.78) {
          e.tele = 0.42; e.teleMax = 0.42; e.attackType = "dash"; e.cool = phase2 ? 0.85 : 1.25; e.face = dx >= 0 ? 1 : -1;
        } else {
          e.tele = 0.38; e.teleMax = 0.38; e.attackType = "volley"; e.cool = phase2 ? 0.75 : 1.15;
          e.targetX = p.x; e.targetY = p.y - 28;
        }
        e.vx = 0;
        sfx(150, 0.08, "sawtooth", 0.04);
      } else {
        e.vx = adx < 170 ? -sign(dx) * e.speed : (adx > 360 ? sign(dx) * e.speed : 0);
      }
    }
    e.x += e.vx * dt;
    moveBody(e, dt, true);
  }

  function updateDragon(e, dt, p) {
    if (e.diving > 0) {
      e.diving -= dt;
      e.x = clamp(e.x + e.diveVx * dt, 50, W - 50);
      e.y = clamp(e.y + e.diveVy * dt, 110, GROUND);
      if (!e.diveHit && circleRect(e.x, e.y - 22, 32, p.x - 16, p.y - 54, p.x + 16, p.y)) {
        e.diveHit = true; damagePlayer(e.dmg, e.x);
      }
      if (e.diving <= 0) { e.cool = 1.6; e.diveVx = 0; e.diveVy = 0; }
      return;
    }
    if (e.tele > 0) {
      e.tele -= dt;
      if (e.tele <= 0) {
        e.tele = 0;
        var dur = 0.42;
        e.diving = dur; e.diveHit = false;
        e.diveVx = (p.x - e.x) / dur;
        e.diveVy = ((p.y - 10) - e.y) / dur;
        sfx(220, 0.12, "sawtooth", 0.04);
      }
      return;
    }
    if (e.cool > 0) e.cool -= dt;
    var dx = p.x - e.x, adx = Math.abs(dx);
    e.face = dx >= 0 ? 1 : -1;
    var targetY = GROUND - 100 + Math.sin(G.time * 2.4 + e.bob) * 16;
    e.y += (targetY - e.y) * Math.min(1, dt * 2.2);
    if (adx > 120) e.x += sign(dx) * e.speed * dt;
    e.x = clamp(e.x, 60, W - 60);
    if (e.cool <= 0 && adx < 320) {
      e.tele = 0.45; e.teleMax = 0.45; e.attackType = "dive";
      sfx(260, 0.08, "triangle", 0.03);
    }
  }

  function updateGodzilla(e, dt, p) {
    var ratio = e.hp / e.maxHp;
    var want = ratio > 0.66 ? 1 : (ratio > 0.33 ? 2 : 3);
    if (want > e.phase) { e.phase = want; onBossPhase(e); }
    e.face = p.x >= e.x ? 1 : -1;
    if (e.tele > 0) {
      e.tele -= dt; e.vx = 0;
      if (e.tele <= 0) { e.tele = 0; resolveEnemyAttack(e); }
      return;
    }
    if (e.cool > 0) e.cool -= dt;
    var dx = p.x - e.x, adx = Math.abs(dx);
    if (adx > 260) e.x += e.face * e.speed * dt;
    else if (adx < 150) e.x -= e.face * e.speed * 0.6 * dt;
    e.x = clamp(e.x, 140, 820);
    if (e.cool <= 0) chooseBossAttack(e, p, adx);
  }
  function chooseBossAttack(e, p, adx) {
    var opts = [];
    if (e.phase === 1) {
      if (adx < 230) opts.push("swipe", "stomp"); else opts.push("stomp", "fireball", "fireball");
    } else if (e.phase === 2) {
      opts.push("beam", "stomp", "fireball");
      if (adx < 220) opts.push("swipe");
    } else {
      opts.push("beam", "meteor", "triple", "stomp");
      if (adx < 220) opts.push("swipe");
    }
    var atk = pick(opts);
    if (atk === e.lastAtk && opts.length > 1) atk = pick(opts);
    e.lastAtk = atk; e.attackType = atk;
    if (atk === "swipe") { e.tele = 0.5; e.teleMax = 0.5; e.cool = 1.3; }
    else if (atk === "stomp") { e.tele = 0.55; e.teleMax = 0.55; e.cool = 1.5; }
    else if (atk === "fireball") { e.tele = 0.48; e.teleMax = 0.48; e.cool = 1.4; e.targetX = p.x; e.targetY = p.y - 30; }
    else if (atk === "triple") { e.tele = 0.45; e.teleMax = 0.45; e.cool = 1.2; e.targetX = p.x; e.targetY = p.y - 30; }
    else if (atk === "beam") { e.tele = e.phase === 3 ? 0.8 : 1.1; e.teleMax = e.tele; e.cool = e.phase === 3 ? 1.0 : 1.5; }
    else if (atk === "meteor") { e.tele = 0.55; e.teleMax = 0.55; e.cool = 1.4; e.targetX = p.x; }
    if (e.phase === 2) e.cool *= 0.88;
    if (e.phase === 3) e.cool *= 0.74;
    sfx(90, 0.2, "sawtooth", 0.05);
  }
  function onBossPhase(e) {
    e.cool = 1.1; e.tele = 0; e.flash = 0.3;
    G.shake = 16; G.flash = 0.3;
    G.banner = { text: "PHASE " + e.phase + (e.phase === 2 ? " · ATOMIC BREATH" : " · RAINBOW RAGE"), sub: e.phase === 2 ? "King Rainbow Godzilla is charging up!" : "Final phase — watch the floor!", t: 1.8 };
    burst(e.x, e.y - 110, 24, RAINBOW[e.phase % RAINBOW.length]);
    sfx(110, 0.35, "sawtooth", 0.06);
    updateHud();
  }

  function spawnEnemyProjectile(x, y, vx, vy, opts) {
    var o = opts || {};
    G.projectiles.push({
      owner: "enemy", type: o.type || "ink", x: x, y: y, vx: vx, vy: vy,
      r: o.r || 9, dmg: o.dmg || 8, life: o.life || 2.4, color: o.color || "#5b4bc4", dead: false
    });
  }
  function spawnShockwave(x, dir, dmg, speed) {
    G.projectiles.push({ owner: "enemy", type: "wave", x: x, y: GROUND - 14, vx: dir * speed, vy: 0, r: 18, dmg: dmg, life: 1.8, color: "#ffd93d", dead: false });
  }
  function aimAt(x1, y1, x2, y2, speed) {
    var dx = x2 - x1, dy = y2 - y1, d = Math.sqrt(dx * dx + dy * dy) || 1;
    return { vx: dx / d * speed, vy: dy / d * speed };
  }

  function resolveEnemyAttack(e) {
    var p = G.player;
    if (!p) return;
    var atk = e.attackType;
    if (e.type === "godzilla") {
      if (atk === "swipe") {
        var sx1 = Math.min(e.x, e.x + e.face * 240), sx2 = Math.max(e.x, e.x + e.face * 240);
        if (rectsOverlap({ x1: sx1, x2: sx2, y1: GROUND - 160, y2: GROUND }, playerBox(p))) damagePlayer(e.dmg * 0.85, e.x);
        burst(e.x + e.face * 120, GROUND - 80, 14, "#ffd93d");
        G.shake = Math.max(G.shake, 12); sfx(150, 0.15, "square", 0.06);
      } else if (atk === "stomp") {
        var sd = 11 + e.phase * 2, ss = 300 + e.phase * 30;
        spawnShockwave(e.x - 20, -1, sd, ss); spawnShockwave(e.x + 20, 1, sd, ss);
        if (Math.abs(p.x - e.x) < 120 && p.y > GROUND - 110) damagePlayer(e.dmg * 0.7, e.x);
        burst(e.x, GROUND - 6, 18, "#ffd93d"); G.shake = Math.max(G.shake, 15);
        damageCastle(6); sfx(90, 0.25, "sawtooth", 0.06);
      } else if (atk === "fireball" || atk === "triple") {
        var mx = e.x + e.face * 40, my = GROUND - 150;
        var base = aimAt(mx, my, e.targetX, e.targetY, atk === "triple" ? 360 : 300 + e.phase * 30);
        var ang = Math.atan2(base.vy, base.vx);
        var spread = atk === "triple" ? [-0.24, 0, 0.24] : (e.phase >= 2 ? [-0.12, 0.12] : [0]);
        spread.forEach(function (off) {
          var sp = atk === "triple" ? 360 : 300 + e.phase * 30;
          spawnEnemyProjectile(mx, my, Math.cos(ang + off) * sp, Math.sin(ang + off) * sp, { type: atk === "triple" ? "rainbow" : "fire", r: atk === "triple" ? 11 : 14, dmg: 14, color: atk === "triple" ? "#ff7eb6" : "#ff9f43", life: 2.6 });
        });
        burst(mx, my, 10, "#ff9f43"); sfx(180, 0.18, "sawtooth", 0.05);
      } else if (atk === "beam") {
        G.hazards.push({ type: "beam", phase: "active", t: 0.55, dmg: 24, hit: false, face: e.face });
        G.shake = 18; G.flash = Math.max(G.flash, 0.25); damageCastle(12);
        burst(e.x + e.face * 50, GROUND - 120, 18, "#ffd93d");
        sfx(120, 0.45, "sawtooth", 0.07); sfx(620, 0.35, "square", 0.04, 0.1);
      } else if (atk === "meteor") {
        [-180, -60, 60, 180].forEach(function (off, i) {
          var hx = clamp(e.targetX + off + rand(-20, 20), 50, W - 50);
          G.hazards.push({ type: "meteor", x: hx, y: -80, phase: "warn", t: 0.85 + i * 0.08, dmg: 15, hit: false });
        });
        G.shake = Math.max(G.shake, 8); sfx(140, 0.25, "sawtooth", 0.05);
      }
      return;
    }
    if (atk === "swipe") {
      var x1 = e.face > 0 ? e.x : e.x - 78, x2 = e.face > 0 ? e.x + 78 : e.x;
      if (rectsOverlap({ x1: x1, x2: x2, y1: e.y - 56, y2: e.y }, playerBox(p))) damagePlayer(e.dmg, e.x);
      burst(e.x + e.face * 34, e.y - 28, 6, "#ff7eb6", 130);
      sfx(220, 0.08, "square", 0.04);
    } else if (atk === "shoot") {
      var sx = e.x + e.face * 20, sy = e.y - 30;
      var a = aimAt(sx, sy, e.targetX, e.targetY, 300 + G.level * 12);
      spawnEnemyProjectile(sx, sy, a.vx, a.vy, { type: "ink", r: 9, dmg: e.dmg, color: "#5b4bc4", life: 3 });
      sfx(340, 0.08, "triangle", 0.04);
    } else if (atk === "slam") {
      var rad = e.type === "inkfang" ? 130 : 115;
      if (Math.abs(p.x - e.x) < rad && Math.abs(p.y - e.y) < 95) damagePlayer(e.dmg * 1.1, e.x);
      spawnShockwave(e.x - 12, -1, e.dmg * 0.7, 280);
      spawnShockwave(e.x + 12, 1, e.dmg * 0.7, 280);
      burst(e.x, GROUND - 6, 16, e.type === "inkfang" ? "#9b5de5" : "#ff7eb6");
      G.shake = Math.max(G.shake, 13); damageCastle(4);
      sfx(100, 0.22, "square", 0.06);
    } else if (atk === "charge" || atk === "dash") {
      e.charging = e.type === "inkfang" ? 0.42 : 0.5;
      e.chargeDir = e.face;
      e.chargeSpeed = e.type === "inkfang" ? 520 : 380;
      e.chargeHit = false;
      sfx(160, 0.12, "sawtooth", 0.04);
    } else if (atk === "bolt") {
      G.hazards.push({ type: "bolt", x: e.targetX, phase: "active", t: 0.2, dmg: e.dmg, hit: false });
      sfx(420, 0.12, "square", 0.05);
    } else if (atk === "volley") {
      var vx0 = e.x + e.face * 20, vy0 = e.y - 44;
      var baseA = Math.atan2(e.targetY - vy0, e.targetX - vx0);
      var n = e.hp < e.maxHp * 0.5 ? 5 : 3;
      for (var i = 0; i < n; i += 1) {
        var off2 = (i - (n - 1) / 2) * 0.16;
        var sp2 = 340 + G.level * 10;
        spawnEnemyProjectile(vx0, vy0, Math.cos(baseA + off2) * sp2, Math.sin(baseA + off2) * sp2, { type: "ink", r: 9, dmg: e.dmg * 0.75, color: "#9b5de5", life: 2.6 });
      }
      sfx(240, 0.12, "sawtooth", 0.05);
    }
  }

  function damageEnemy(e, dmg, dir, knock) {
    if (!e || e.dead || G.mode !== "fight") return false;
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;
    e.flash = 0.14;
    addFloater(e.x, e.y - e.h - 8, "-" + dmg, e.type === "godzilla" ? "#ffd93d" : "#fff");
    burst(e.x, e.y - e.h * 0.55, e.type === "godzilla" ? 8 : 6, e.type === "godzilla" ? "#ffd93d" : "#ff7eb6", 190);
    if (e.type === "godzilla") {
      G.shake = Math.max(G.shake, 5);
      if (e.hp > 0) {
        var ratio = e.hp / e.maxHp;
        var np = ratio > 0.66 ? 1 : (ratio > 0.33 ? 2 : 3);
        if (np > e.phase) { e.phase = np; onBossPhase(e); }
      }
    } else if (e.type === "inkfang") {
      e.stun = 0.06; e.flash = 0.12;
      if (e.hp <= e.maxHp * 0.5 && e.phase < 2) {
        e.phase = 2; G.shake = Math.max(G.shake, 10);
        G.banner = { text: "LORD INKFANG IS FURIOUS!", sub: "His ink volleys grow stronger", t: 1.4 };
        burst(e.x, e.y - 45, 16, "#9b5de5");
        sfx(140, 0.2, "sawtooth", 0.05);
      }
    } else {
      e.stun = 0.16;
      e.vx = dir * knock;
      e.tele = 0; e.charging = 0;
      e.cool = Math.max(e.cool, 0.45);
      if (e.type === "knight") e.vx *= 0.45;
      if (e.type === "dragon") { e.vx = dir * knock * 0.6; e.diveVx = dir * knock * 0.5; }
    }
    if (e.hp <= 0) { e.hp = 0; killEnemy(e); }
    updateHud();
    return true;
  }
  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true; e.deathT = 0.45;
    G.score += e.score + G.level * 10;
    if (e.type === "godzilla") {
      G.flash = 0.9; G.shake = 24;
      for (var i = 0; i < 8; i += 1) burst(e.x + rand(-80, 80), e.y - rand(0, 200), 16, RAINBOW[i % RAINBOW.length], 260);
      sfx(120, 0.5, "sawtooth", 0.07); sfx(440, 0.3, "triangle", 0.06, 0.25); sfx(660, 0.3, "triangle", 0.06, 0.45); sfx(880, 0.5, "sine", 0.06, 0.7);
      G.banner = { text: "KING RAINBOW GODZILLA DEFEATED!", sub: "Rainbow Bay is safe!", t: 2.4 };
    } else if (e.type === "inkfang") {
      G.shake = 16; G.flash = 0.4; burst(e.x, e.y - 45, 26, "#9b5de5", 240);
      sfx(180, 0.3, "sawtooth", 0.06);
    } else {
      burst(e.x, e.y - e.h * 0.5, 14, e.type === "dragon" ? "#43e0c8" : "#9b5de5", 210);
      G.shake = Math.max(G.shake, 5);
      sfx(e.type === "knight" ? 180 : 280, 0.12, "square", 0.04);
    }
    sayNote(e.name + " defeated! +" + (e.score + G.level * 10));
    updateHud();
  }

  function updateProjectiles(dt) {
    var p = G.player;
    G.projectiles.forEach(function (pr) {
      if (pr.dead) return;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      if (pr.life <= 0 || pr.x < -80 || pr.x > W + 80 || pr.y < -120 || pr.y > H + 80) { pr.dead = true; return; }
      if (pr.owner === "player") {
        for (var i = 0; i < G.enemies.length; i += 1) {
          var e = G.enemies[i];
          if (e.dead) continue;
          var eb = enemyBox(e);
          if (circleRect(pr.x, pr.y, pr.r, eb.x1, eb.y1, eb.x2, eb.y2)) {
            damageEnemy(e, pr.dmg, sign(pr.vx), 170);
            burst(pr.x, pr.y, 8, pr.color, 180);
            pr.dead = true; break;
          }
        }
        return;
      }
      if (G.castle.built && pr.type !== "wave") {
        for (var w = 0; w < G.castle.walls.length; w += 1) {
          var wall = G.castle.walls[w];
          if (wall.dead) continue;
          if (pr.x >= wall.x && pr.x <= wall.x + wall.w && pr.y > GROUND - 58 && pr.y < GROUND + 8) {
            pr.dead = true; damageWall(wall, pr.dmg); burst(pr.x, pr.y, 7, "#c9d6ff", 160); break;
          }
        }
        if (pr.dead) return;
        if (G.castle.integrity > 0 && pr.x >= 360 && pr.x <= 600 && pr.y > 250 && pr.y < GROUND) {
          pr.dead = true; damageCastle(5); burst(pr.x, pr.y, 8, "#c9d6ff", 170); sfx(200, 0.06, "square", 0.03); return;
        }
      }
      if (p && !p.dead && p.invuln <= 0 && p.dashTimer <= 0 && circleRect(pr.x, pr.y, pr.r, p.x - 16, p.y - 54, p.x + 16, p.y)) {
        damagePlayer(pr.dmg, pr.x);
        burst(pr.x, pr.y, 10, pr.color, 180);
        pr.dead = true;
      }
    });
    G.projectiles = G.projectiles.filter(function (pr) { return !pr.dead; });
  }

  function spawnLevelHazard() {
    var p = G.player;
    if (!p) return;
    var type = LEVELS[G.level].hazard, lvl = G.level;
    if (type === "tide") {
      var dir = Math.random() < 0.5 ? 1 : -1;
      G.hazards.push({ type: "tide", x: dir > 0 ? -70 : W + 70, dir: dir, y: GROUND - 14, phase: "warn", t: 0.9, dmg: 9 + lvl, speed: 250 + lvl * 8, hit: false });
      sfx(180, 0.12, "sine", 0.03);
    } else if (type === "bamboo") {
      G.hazards.push({ type: "bamboo", x: clamp(p.x + rand(-70, 70), 60, W - 60), y: -70, phase: "warn", t: 0.85, dmg: 11 + lvl, hit: false });
      sfx(260, 0.08, "triangle", 0.03);
    } else if (type === "stars") {
      G.hazards.push({ type: "star", x: clamp(p.x, 60, W - 60), y: -60, phase: "warn", t: 0.85, dmg: 12 + lvl, hit: false });
      sfx(520, 0.1, "sine", 0.03);
    } else if (type === "spikes") {
      [clamp(p.x, 60, W - 60), clamp(p.x + (Math.random() < 0.5 ? -190 : 190), 60, W - 60)].forEach(function (x) {
        G.hazards.push({ type: "spike", x: x, phase: "warn", t: 0.75, dmg: 10 + lvl, hit: false });
      });
      sfx(300, 0.08, "square", 0.03);
    } else if (type === "lightning") {
      G.hazards.push({ type: "bolt", x: clamp(p.x, 40, W - 40), phase: "warn", t: 0.7, dmg: 12 + lvl, hit: false });
      sfx(480, 0.1, "square", 0.03);
    } else if (type === "arrows") {
      var side = Math.random() < 0.5 ? 1 : -1;
      var ax = side > 0 ? W + 20 : -20, avx = -side * 420;
      spawnEnemyProjectile(ax, GROUND - 35, avx, 0, { type: "arrow", r: 7, dmg: 10 + lvl, color: "#ffd93d", life: 3.2 });
      spawnEnemyProjectile(ax, 330, avx, 0, { type: "arrow", r: 7, dmg: 10 + lvl, color: "#ffd93d", life: 3.2 });
      sfx(420, 0.1, "triangle", 0.03);
    } else if (type === "meteor") {
      [-150, 0, 150].forEach(function (off, i) {
        G.hazards.push({ type: "meteor", x: clamp(p.x + off + rand(-25, 25), 50, W - 50), y: -80, phase: "warn", t: 0.95 + i * 0.12, dmg: 14 + lvl, hit: false });
      });
      sfx(160, 0.15, "sawtooth", 0.03);
    }
  }
  function updateHazardTimer(dt) {
    if (!G.player || G.player.dead) return;
    G.hazardTimer -= dt;
    if (G.hazardTimer <= 0) {
      spawnLevelHazard();
      G.hazardTimer = LEVELS[G.level].hazardGap * rand(0.85, 1.2);
    }
  }
  function updateHazards(dt) {
    var p = G.player;
    G.hazards.forEach(function (h) {
      if (h.dead) return;
      if (h.phase === "warn") {
        h.t -= dt;
        if (h.t <= 0) {
          if (h.type === "bamboo" || h.type === "star" || h.type === "meteor") {
            h.phase = "fall"; h.t = 0; h.y = h.y || -60;
            h.speed = h.type === "meteor" ? 620 : (h.type === "star" ? 540 : 720);
          } else if (h.type === "bolt") { h.phase = "active"; h.t = 0.2; }
          else if (h.type === "spike") { h.phase = "active"; h.t = 0.42; }
          else if (h.type === "tide") { h.phase = "active"; h.t = 3.2; }
          else if (h.type === "beam") { h.phase = "active"; h.t = 0.55; }
        }
        return;
      }
      if (h.type === "tide") {
        h.t -= dt; h.x += h.dir * h.speed * dt;
        if (!h.hit && p && !p.dead && !p.onPlatform && p.y > GROUND - 35 && Math.abs(p.x - h.x) < 52) {
          h.hit = true; damagePlayer(h.dmg, h.x);
        }
        if (h.t <= 0 || h.x < -120 || h.x > W + 120) h.dead = true;
        return;
      }
      if (h.type === "bamboo" || h.type === "star" || h.type === "meteor") {
        if (h.phase === "fall") {
          h.y += h.speed * dt;
          if (h.y >= GROUND - 24) {
            h.phase = "impact"; h.t = 0.18; h.y = GROUND - 24;
            var rad = h.type === "meteor" ? 52 : (h.type === "star" ? 44 : 34);
            if (!h.hit && p && !p.dead && Math.abs(p.x - h.x) < rad && p.y > GROUND - 190) { h.hit = true; damagePlayer(h.dmg, h.x); }
            burst(h.x, GROUND - 20, 12, h.type === "bamboo" ? "#c9a24b" : (h.type === "meteor" ? "#ff9b4a" : "#fff2a8"));
            G.shake = Math.max(G.shake, h.type === "meteor" ? 9 : 6);
            sfx(h.type === "bamboo" ? 160 : 120, 0.12, "square", 0.05);
          }
        } else if (h.phase === "impact") {
          h.t -= dt; if (h.t <= 0) h.dead = true;
        }
        return;
      }
      if (h.type === "spike") {
        h.t -= dt;
        if (!h.hit && p && !p.dead && !p.onPlatform && p.y > GROUND - 30 && Math.abs(p.x - h.x) < 40) { h.hit = true; damagePlayer(h.dmg, h.x); }
        if (h.t <= 0) h.dead = true;
        return;
      }
      if (h.type === "bolt" || h.type === "beam") {
        h.t -= dt;
        if (!h.hit && p && !p.dead) {
          var hit = h.type === "bolt" ? Math.abs(p.x - h.x) < 42 : (p.y > GROUND - 68 && !p.onPlatform);
          if (hit) { h.hit = true; damagePlayer(h.dmg, h.x || W / 2); }
        }
        if (h.t <= 0) h.dead = true;
        return;
      }
    });
    G.hazards = G.hazards.filter(function (h) { return !h.dead; });
  }

  function damageCastle(amount) {
    if (!G.castle.built || G.castle.integrity <= 0) return;
    G.castle.integrity = Math.max(0, G.castle.integrity - amount);
    if (G.castle.integrity === 0) {
      G.banner = { text: "CASTLE BROKEN!", sub: "Its turret is down", t: 1.4 };
      sayNote("The castle is broken! Its turret is down.");
      burst(480, 320, 24, "#c9d6ff", 220);
      G.shake = Math.max(G.shake, 12); sfx(100, 0.3, "sawtooth", 0.06);
    }
    updateHud();
  }
  function damageWall(w, dmg) {
    if (w.dead) return;
    w.hp -= dmg;
    damageCastle(2);
    burst(w.x + w.w / 2, GROUND - 35, 6, "#c9d6ff", 150);
    if (w.hp <= 0) {
      w.dead = true; w.hp = 0;
      burst(w.x + w.w / 2, GROUND - 25, 16, "#9aa8c8", 210);
      G.shake = Math.max(G.shake, 5); sfx(140, 0.12, "square", 0.05);
    }
    updateHud();
  }
  function fireTurret(e) {
    var tx = e.x > 480 ? 605 : 355, ty = 225;
    var a = aimAt(tx, ty, e.x, e.y - e.h / 2, 430);
    G.projectiles.push({ owner: "player", type: "turret", x: tx, y: ty, vx: a.vx, vy: a.vy, r: 7, dmg: 7, life: 2.2, color: "#7be0ff", dead: false });
    burst(tx, ty, 5, "#7be0ff", 110); sfx(680, 0.06, "triangle", 0.03);
  }
  function updateCastle(dt) {
    if (!G.castle.built) return;
    if (G.castle.integrity > 0) {
      G.castle.turret -= dt;
      if (G.castle.turret <= 0) {
        var target = null;
        G.enemies.forEach(function (e) { if (!e.dead && !target) target = e; });
        if (target) { fireTurret(target); G.castle.turret = 1.55; }
        else G.castle.turret = 0.4;
      }
    } else if (Math.random() < dt * 4) {
      addParticles(480 + rand(-90, 90), 330 + rand(-40, 30), 1, "#8892b0", 50);
    }
  }
  function drawBackground(themeKey) {
    var th = THEMES[themeKey] || THEMES.beach;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(0.6, th.sky[1]); g.addColorStop(1, th.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    for (var i = 0; i < 54; i += 1) {
      var sx = (i * 137 + 37) % W, sy = (i * 89 + 13) % (GROUND - 150);
      ctx.globalAlpha = (0.35 + 0.55 * Math.abs(Math.sin(G.time * 1.4 + i))) * 0.75;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    if (themeKey === "space") {
      var ng = ctx.createRadialGradient(250, 130, 10, 250, 130, 240);
      ng.addColorStop(0, "rgba(255,126,182,0.34)"); ng.addColorStop(0.5, "rgba(155,93,229,0.18)"); ng.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = ng; ctx.fillRect(0, 0, 620, 430);
      ctx.strokeStyle = "rgba(255,217,61,0.35)"; ctx.lineWidth = 3;
      for (var r = 0; r < 4; r += 1) { ctx.beginPath(); ctx.arc(770, 120, 54 + r * 17, 0.2, Math.PI * 1.5); ctx.stroke(); }
      ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.beginPath(); ctx.arc(770, 120, 28, 0, Math.PI * 2); ctx.fill();
    } else {
      var mg = ctx.createRadialGradient(W - 130, 92, 8, W - 130, 92, 95);
      mg.addColorStop(0, "rgba(255,240,190,0.55)"); mg.addColorStop(1, "rgba(255,240,190,0)");
      ctx.fillStyle = mg; ctx.fillRect(W - 260, 0, 260, 210);
      ctx.fillStyle = themeKey === "storm" ? "#d7dcf2" : "#ffe9b0";
      ctx.beginPath(); ctx.arc(W - 130, 92, 34, 0, Math.PI * 2); ctx.fill();
    }
    if (themeKey === "beach") {
      var sg = ctx.createLinearGradient(0, GROUND - 150, 0, GROUND);
      sg.addColorStop(0, "#2f7de0"); sg.addColorStop(1, "#43e0c8");
      ctx.fillStyle = sg; ctx.fillRect(0, GROUND - 150, W, 150);
      ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2;
      for (var wv = 0; wv < 4; wv += 1) {
        ctx.beginPath();
        for (var wx = 0; wx <= W; wx += 24) ctx.lineTo(wx, GROUND - 120 + wv * 28 + Math.sin(wx * 0.03 + G.time * 1.7 + wv) * 5);
        ctx.stroke();
      }
      ctx.fillStyle = "#1f2a44";
      [70, 900].forEach(function (px) {
        ctx.fillRect(px - 5, GROUND - 165, 10, 165);
        ctx.beginPath(); ctx.ellipse(px - 26, GROUND - 170, 34, 12, -0.45, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(px + 28, GROUND - 176, 36, 12, 0.4, 0, Math.PI * 2); ctx.fill();
      });
    } else if (themeKey === "bamboo") {
      [40, 110, 880, 935, 820].forEach(function (bx, bi) {
        var top = GROUND - 330 + bi * 18;
        ctx.fillStyle = bi % 2 ? "#2c6e45" : "#3f8a57";
        ctx.fillRect(bx, top, 16, GROUND - top);
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        for (var seg = top + 40; seg < GROUND; seg += 52) ctx.fillRect(bx, seg, 16, 3);
        ctx.fillStyle = "#6fcf7a";
        ctx.beginPath(); ctx.ellipse(bx + 34, top + 26, 30, 8, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(bx - 20, top + 62, 26, 7, 0.45, 0, Math.PI * 2); ctx.fill();
      });
    } else if (themeKey === "crystal") {
      [60, 140, 820, 900].forEach(function (cx, ci) {
        ctx.fillStyle = ci % 2 ? "#c06be0" : "#7be0ff"; ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.moveTo(cx - 24, GROUND); ctx.lineTo(cx, GROUND - 150 - ci * 18); ctx.lineTo(cx + 26, GROUND); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.25;
        ctx.beginPath(); ctx.moveTo(cx - 4, GROUND); ctx.lineTo(cx, GROUND - 150 - ci * 18); ctx.lineTo(cx + 8, GROUND); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      });
    } else if (themeKey === "citadel") {
      ctx.fillStyle = "#1b1233";
      [60, 880].forEach(function (tx) { ctx.fillRect(tx, GROUND - 240, 50, 240); ctx.fillRect(tx - 8, GROUND - 252, 16, 18); ctx.fillRect(tx + 22, GROUND - 252, 16, 18); ctx.fillRect(tx + 42, GROUND - 252, 16, 18); });
    } else if (themeKey === "storm") {
      ctx.strokeStyle = "rgba(190,210,255,0.35)"; ctx.lineWidth = 2;
      for (var rn = 0; rn < 26; rn += 1) {
        var rx = (rn * 97 + (G.time * 420 + rn * 31) % W) % W, ry = (rn * 53 + G.time * 520) % (GROUND - 80);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 10, ry + 28); ctx.stroke();
      }
    } else if (themeKey === "stars") {
      ctx.fillStyle = "rgba(255,217,61,0.45)";
      [140, 360, 760].forEach(function (sx, si) { ctx.beginPath(); ctx.arc(sx, 120 + si * 30, 5, 0, Math.PI * 2); ctx.fill(); });
    }
    ctx.fillStyle = th.mountain;
    ctx.beginPath();
    ctx.moveTo(0, GROUND);
    ctx.lineTo(0, GROUND - 120); ctx.lineTo(120, GROUND - 190); ctx.lineTo(240, GROUND - 130);
    ctx.lineTo(390, GROUND - 220); ctx.lineTo(520, GROUND - 150); ctx.lineTo(680, GROUND - 230);
    ctx.lineTo(810, GROUND - 150); ctx.lineTo(960, GROUND - 200); ctx.lineTo(W, GROUND);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = th.ground; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = th.groundDark; ctx.fillRect(0, GROUND + 20, W, H - GROUND - 20);
    ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(0, GROUND, W, 4);
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    for (var gx = 0; gx < W; gx += 48) ctx.fillRect(gx + 6, GROUND + 12, 28, 5);
  }

  function drawCastleShape(rise, ghost, broken) {
    var stone = ghost ? "#cfd8f5" : "#dfe6fa", dark = ghost ? "#8f9bc0" : "#98a4c8", ink = "#1c2440";
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.34;
    if (rise < 1) { ctx.beginPath(); ctx.rect(0, GROUND - 300 * rise, W, 300 * rise + 20); ctx.clip(); }
    // scaffold while ghost or rising
    if (ghost || rise < 1) {
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 2; ctx.setLineDash([7, 7]);
      for (var sx = 300; sx <= 660; sx += 72) { ctx.beginPath(); ctx.moveTo(sx, GROUND); ctx.lineTo(sx, GROUND - 290 * Math.max(0.3, rise)); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    // side towers (behind rampart)
    [[300, 80, 180], [580, 80, 180]].forEach(function (t) {
      var tx = t[0], tw = t[1], top = t[2];
      ctx.fillStyle = stone; ctx.strokeStyle = ink; ctx.lineWidth = 3;
      ctx.fillRect(tx, top, tw, GROUND - top); ctx.strokeRect(tx, top, tw, GROUND - top);
      ctx.fillStyle = dark;
      for (var bx = tx; bx < tx + tw - 8; bx += 22) { ctx.fillRect(bx, top - 12, 15, 14); ctx.strokeRect(bx, top - 12, 15, 14); }
      ctx.fillStyle = "#ffd93d"; ctx.beginPath(); ctx.arc(tx + tw / 2, top + 42, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(tx + tw / 2, top + 42, 6, 0, Math.PI * 2); ctx.fill();
      // flags
      ctx.strokeStyle = "#f4f7ff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx + tw / 2, top - 12); ctx.lineTo(tx + tw / 2, top - 58); ctx.stroke();
      RAINBOW.forEach(function (c, ci) { ctx.fillStyle = c; ctx.fillRect(tx + tw / 2 + 2, top - 58 + ci * 5, 26, 5); });
      // brick lines
      ctx.strokeStyle = "rgba(28,36,64,0.22)"; ctx.lineWidth = 1;
      for (var by = top + 22; by < GROUND; by += 26) { ctx.beginPath(); ctx.moveTo(tx + 2, by); ctx.lineTo(tx + tw - 2, by); ctx.stroke(); }
    });
    // central keep
    ctx.fillStyle = stone; ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.fillRect(410, 235, 140, 120); ctx.strokeRect(410, 235, 140, 120);
    ctx.fillStyle = dark;
    for (var kx = 410; kx < 540; kx += 26) { ctx.fillRect(kx, 223, 18, 14); ctx.strokeRect(kx, 223, 18, 14); }
    ctx.fillStyle = ink; ctx.fillRect(470, 262, 20, 30);
    ctx.fillStyle = "#ffd93d"; ctx.beginPath(); ctx.arc(480, 262, 10, Math.PI, 0); ctx.fill();
    // rainbow heart shield on keep
    var hg = ctx.createLinearGradient(455, 290, 505, 330);
    hg.addColorStop(0, "#ff4d6d"); hg.addColorStop(0.35, "#ffd93d"); hg.addColorStop(0.7, "#43e0c8"); hg.addColorStop(1, "#9b5de5");
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(480, 312, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(480, 312, 7, 0, Math.PI * 2); ctx.fill();
    // main rampart wall/deck
    ctx.fillStyle = stone; ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.fillRect(285, 350, 390, GROUND - 350); ctx.strokeRect(285, 350, 390, GROUND - 350);
    // deck top highlight
    ctx.fillStyle = "#f4f7ff"; ctx.fillRect(300, 350, 360, 8);
    ctx.fillStyle = "#9b5de5"; ctx.fillRect(300, 358, 360, 4);
    // outer battlements on rampart ends
    ctx.fillStyle = dark;
    for (var mx = 285; mx < 330; mx += 22) { ctx.fillRect(mx, 338, 15, 14); ctx.strokeRect(mx, 338, 15, 14); }
    for (var nx = 630; nx < 675; nx += 22) { ctx.fillRect(nx, 338, 15, 14); ctx.strokeRect(nx, 338, 15, 14); }
    // gate
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.moveTo(458, GROUND); ctx.lineTo(458, 420); ctx.quadraticCurveTo(480, 396, 502, 420); ctx.lineTo(502, GROUND); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd93d"; ctx.fillRect(478, 432, 4, 16);
    // brick lines on rampart
    ctx.strokeStyle = "rgba(28,36,64,0.22)"; ctx.lineWidth = 1;
    for (var ry = 374; ry < GROUND; ry += 24) { ctx.beginPath(); ctx.moveTo(288, ry); ctx.lineTo(672, ry); ctx.stroke(); }
    // cracks if broken/damaged
    if (broken) {
      ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(420, 360); ctx.lineTo(440, 392); ctx.lineTo(426, 420); ctx.lineTo(446, 452); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(590, 352); ctx.lineTo(572, 384); ctx.lineTo(588, 408); ctx.lineTo(560, 438); ctx.stroke();
      ctx.fillStyle = "rgba(20,20,40,0.3)"; ctx.fillRect(410, 240, 140, 110);
    }
    ctx.restore();
  }

  function drawCastle() {
    if (!G.castle) return;
    if (G.mode === "build" && !G.castle.assembling) {
      drawCastleShape(1, true, false);
      // collected brick pile
      var count = G.castle.collected;
      for (var i = 0; i < count; i += 1) {
        ctx.fillStyle = RAINBOW[i % RAINBOW.length]; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
        ctx.fillRect(450 + i * 18, GROUND - 16, 16, 12); ctx.strokeRect(450 + i * 18, GROUND - 16, 16, 12);
      }
      return;
    }
    drawCastleShape(G.castle.assembling ? G.castle.assemble : 1, false, G.castle.built && G.castle.integrity <= 0);
  }

  function drawCoverWalls() {
    if (!G.castle || !G.castle.built) return;
    G.castle.walls.forEach(function (w) {
      var top = GROUND - 52;
      if (w.dead) {
        ctx.fillStyle = "#7d89a8"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
        for (var i = 0; i < 4; i += 1) { ctx.fillRect(w.x + 4 + i * 14, GROUND - 12 - (i % 2) * 7, 12, 12); ctx.strokeRect(w.x + 4 + i * 14, GROUND - 12 - (i % 2) * 7, 12, 12); }
        return;
      }
      ctx.fillStyle = "rgba(223,230,250,0.96)"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 3;
      ctx.fillRect(w.x, top, w.w, 52); ctx.strokeRect(w.x, top, w.w, 52);
      for (var m = 0; m < 3; m += 1) {
        ctx.fillRect(w.x + m * (w.w / 3), top - 11, w.w / 3 - 5, 12);
        ctx.strokeRect(w.x + m * (w.w / 3), top - 11, w.w / 3 - 5, 12);
      }
      ctx.fillStyle = "#9b5de5"; ctx.fillRect(w.x + 4, top + 4, w.w - 8, 4);
      ctx.strokeStyle = "rgba(28,36,64,0.25)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(w.x + 2, top + 26); ctx.lineTo(w.x + w.w - 2, top + 26); ctx.stroke();
      if (w.hp < w.maxHp) {
        ctx.fillStyle = "rgba(10,10,30,0.7)"; ctx.fillRect(w.x, top - 22, w.w, 5);
        ctx.fillStyle = "#43e0c8"; ctx.fillRect(w.x, top - 22, w.w * clamp(w.hp / w.maxHp, 0, 1), 5);
      }
    });
  }

  function drawPlayer() {
    var p = G.player;
    if (!p) return;
    var blink = p.invuln > 0 && Math.floor(G.time * 30) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.45 : 1;
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(p.x, p.y);
    ctx.scale(p.face, 1);
    var run = p.walk ? Math.sin(p.walk) * 3 : 0;
    // cape
    ctx.fillStyle = "#9b5de5";
    ctx.beginPath(); ctx.moveTo(-8, -42); ctx.quadraticCurveTo(-32, -30 + run, -24, -8); ctx.lineTo(-6, -16); ctx.closePath(); ctx.fill();
    // legs
    ctx.fillStyle = "#2b3454"; ctx.fillRect(-10 + run * 0.5, -18, 7, 18); ctx.fillRect(3 - run * 0.5, -18, 7, 18);
    // torso
    ctx.fillStyle = p.flash > 0 ? "#fff" : "#2f7de0"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
    ctx.fillRect(-11, -42, 22, 26); ctx.strokeRect(-11, -42, 22, 26);
    // rainbow sash
    RAINBOW.forEach(function (c, ci) { ctx.fillStyle = c; ctx.fillRect(-10, -39 + ci * 4, 20, 3); });
    // head
    ctx.fillStyle = "#ffd9b3"; ctx.beginPath(); ctx.arc(0, -50, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    RAINBOW.forEach(function (c, ci) { ctx.fillStyle = c; ctx.fillRect(-10 + ci * 3.4, -60, 3.4, 5); });
    ctx.fillStyle = "#1c2440"; ctx.beginPath(); ctx.arc(4, -50, 1.8, 0, Math.PI * 2); ctx.fill();
    // sword/attack
    if (p.attackTimer > 0) {
      var prog = p.attackTimer / 0.22;
      ctx.save();
      ctx.translate(12, -32); ctx.rotate(-0.9 + (1 - prog) * 1.8);
      ctx.strokeStyle = ["#43e0c8", "#ffd93d", "#ff4d6d"][p.attackStage] || "#43e0c8";
      ctx.lineWidth = 9; ctx.globalAlpha *= 0.85;
      ctx.beginPath(); ctx.arc(0, 0, 48, -0.95, 0.85); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 48, -0.95, 0.85); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = "#eaf6ff"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, -34); ctx.lineTo(40, -48); ctx.stroke();
    } else {
      ctx.strokeStyle = "#eaf6ff"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(8, -32); ctx.lineTo(22, -50); ctx.stroke();
      ctx.fillStyle = "#ffd93d"; ctx.fillRect(5, -34, 8, 4);
    }
    if (p.blocking) {
      ctx.strokeStyle = "#43e0c8"; ctx.lineWidth = 4;
      ctx.fillStyle = "rgba(67,224,200,0.22)";
      ctx.beginPath(); ctx.arc(12, -30, 25, -1.15, 1.15); ctx.lineTo(12, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (p.dashTimer > 0) {
      ctx.strokeStyle = "rgba(67,224,200,0.5)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-18, -38); ctx.lineTo(-48, -38); ctx.moveTo(-18, -22); ctx.lineTo(-42, -22); ctx.stroke();
    }
    ctx.restore();
  }

  function drawEffects() {
    G.particles.forEach(function (p) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    });
    ctx.globalAlpha = 1;
    ctx.font = "bold 18px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 4;
    G.floaters.forEach(function (f) {
      ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
      ctx.strokeStyle = "rgba(10,10,30,0.8)"; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1; ctx.textAlign = "left";
  }

  function drawBossBar() {
    var boss = null;
    G.enemies.forEach(function (e) { if (!e.dead && e.type === "godzilla") boss = e; });
    if (!boss) return;
    var bw = 520, bx = (W - bw) / 2, by = 44, bh = 16;
    ctx.fillStyle = "rgba(8,6,24,0.78)";
    ctx.fillRect(bx - 10, by - 26, bw + 20, 56);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
    var grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, "#ff4d6d"); grad.addColorStop(0.33, "#ffd93d"); grad.addColorStop(0.66, "#43e0c8"); grad.addColorStop(1, "#9b5de5");
    ctx.fillStyle = grad; ctx.fillRect(bx, by, bw * clamp(boss.hp / boss.maxHp, 0, 1), bh);
    ctx.fillStyle = "#fff"; ctx.fillRect(bx + bw * 0.33, by, 2, bh); ctx.fillRect(bx + bw * 0.66, by, 2, bh);
    ctx.fillStyle = "#fff"; ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("KING RAINBOW GODZILLA · PHASE " + boss.phase, W / 2, by - 8);
    ctx.textAlign = "left";
  }

  function drawBanner() {
    if (!G.banner || G.banner.t <= 0) return;
    var a = clamp(G.banner.t, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = "rgba(8,6,24,0.72)";
    ctx.fillRect(0, 118, W, 68);
    ctx.textAlign = "center";
    ctx.font = "bold 30px system-ui, sans-serif";
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(10,10,30,0.9)"; ctx.strokeText(G.banner.text, W / 2, 152);
    var grad = ctx.createLinearGradient(W / 2 - 220, 0, W / 2 + 220, 0);
    RAINBOW.forEach(function (c, i) { grad.addColorStop(i / (RAINBOW.length - 1), c); });
    ctx.fillStyle = grad; ctx.fillText(G.banner.text, W / 2, 152);
    ctx.font = "bold 15px system-ui, sans-serif"; ctx.fillStyle = "#eaf6ff"; ctx.fillText(G.banner.sub, W / 2, 175);
    ctx.restore();
  }
  function drawStar(cx, cy, r, points, inner) {
    ctx.beginPath();
    for (var i = 0; i < points * 2; i += 1) {
      var rr = i % 2 === 0 ? r : (inner || r * 0.45);
      var a = -Math.PI / 2 + i * Math.PI / points;
      ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function drawGodzillaBody(e) {
    var bob = Math.sin(G.time * 2) * 4;
    var ph = e.phase;
    ctx.save();
    ctx.translate(0, bob * 0.3);
    // aura
    if (ph >= 2) {
      var auraCol = ph === 3 ? "rgba(255,77,109,0.20)" : "rgba(255,217,61,0.14)";
      ctx.fillStyle = auraCol;
      ctx.beginPath(); ctx.ellipse(0, -115, 105 + Math.sin(G.time * 4) * 6, 118, 0, 0, Math.PI * 2); ctx.fill();
    }
    // tail
    ctx.fillStyle = "#3d2a6b"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-42, -82); ctx.quadraticCurveTo(-120, -44, -145, -6); ctx.quadraticCurveTo(-104, -22, -48, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
    // dorsal rainbow plates
    for (var i = 0; i < 7; i += 1) {
      var px = -44 - (i % 3) * 7, py = -188 + i * 19;
      ctx.fillStyle = RAINBOW[i % RAINBOW.length]; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 38, py + 8); ctx.lineTo(px - 4, py + 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // legs
    ctx.fillStyle = "#3a2b63"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 3;
    ctx.fillRect(-52, -64, 40, 64); ctx.strokeRect(-52, -64, 40, 64);
    ctx.fillRect(12, -64, 40, 64); ctx.strokeRect(12, -64, 40, 64);
    ctx.fillStyle = "#fff";
    [-48, -34, -20, 16, 30, 44].forEach(function (cx) { ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx + 6, 10); ctx.lineTo(cx + 12, 0); ctx.closePath(); ctx.fill(); });
    // body
    var bg = ctx.createLinearGradient(0, -200, 0, -40);
    bg.addColorStop(0, "#5b3fa8"); bg.addColorStop(0.5, "#2f7de0"); bg.addColorStop(1, "#16b3a3");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, -118, 68, 82, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.beginPath(); ctx.ellipse(22, -108, 34, 58, 0, 0, Math.PI * 2); ctx.fill();
    // arms
    ctx.strokeStyle = "#3a2b63"; ctx.lineWidth = 20; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(46, -130); ctx.lineTo(78, -100); ctx.stroke();
    ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(80, -98, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff";
    for (var c = 0; c < 3; c += 1) { ctx.beginPath(); ctx.moveTo(76 + c * 6, -94); ctx.lineTo(80 + c * 6, -84); ctx.lineTo(84 + c * 6, -94); ctx.closePath(); ctx.fill(); }
    // head
    ctx.fillStyle = "#4a3490"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(20, -190, 38, 33, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(52, -180, 27, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // jaw/teeth
    ctx.fillStyle = "#1c2440"; ctx.beginPath(); ctx.moveTo(34, -170); ctx.lineTo(78, -172); ctx.lineTo(70, -160); ctx.lineTo(40, -158); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff";
    for (var t = 0; t < 5; t += 1) { ctx.beginPath(); ctx.moveTo(42 + t * 7, -170); ctx.lineTo(45 + t * 7, -163); ctx.lineTo(48 + t * 7, -170); ctx.closePath(); ctx.fill(); }
    // eye
    ctx.fillStyle = "#ffd93d"; ctx.beginPath(); ctx.ellipse(30, -199, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff4d6d"; ctx.beginPath(); ctx.arc(32, -199, 3.5, 0, Math.PI * 2); ctx.fill();
    // crown
    ctx.fillStyle = "#ffd93d"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -220); ctx.lineTo(0, -238); ctx.lineTo(10, -224); ctx.lineTo(20, -242); ctx.lineTo(30, -224); ctx.lineTo(40, -236); ctx.lineTo(46, -214);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    RAINBOW.forEach(function (c, ci) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(2 + ci * 7, -220, 3, 0, Math.PI * 2); ctx.fill(); });
    // mouth charge glow
    if (e.tele > 0 && (e.attackType === "beam" || e.attackType === "fireball" || e.attackType === "triple")) {
      var glow = 0.5 + 0.5 * Math.sin(G.time * 18);
      ctx.fillStyle = "rgba(255,217,61," + (0.4 + glow * 0.4) + ")";
      ctx.beginPath(); ctx.arc(72, -176, 16 + glow * 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(72, -176, 6 + glow * 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    if (e.dead) ctx.globalAlpha = clamp(e.deathT / 0.45, 0, 1);
    if (e.spawnT > 0) ctx.globalAlpha *= clamp(1.2 - e.spawnT, 0.15, 1);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    if (e.type === "godzilla") { ctx.beginPath(); ctx.ellipse(e.x, GROUND + 3, 92, 13, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (e.type !== "dragon") { ctx.beginPath(); ctx.ellipse(e.x, e.y + 3, Math.max(16, e.w * 0.5), 6, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.ellipse(e.x, GROUND + 3, 26, 6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.translate(e.x, e.y);
    ctx.scale(e.face, 1);
    var ink = "#1c2440";
    if (e.type === "imp") {
      ctx.fillStyle = "#6b3fa0"; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -24, 17, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3f2266";
      ctx.beginPath(); ctx.moveTo(-12, -36); ctx.lineTo(-18, -52); ctx.lineTo(-4, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -36); ctx.lineTo(18, -52); ctx.lineTo(4, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd93d"; ctx.beginPath(); ctx.arc(-6, -28, 3, 0, Math.PI * 2); ctx.arc(7, -28, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(-5, -17); ctx.lineTo(-2, -12); ctx.lineTo(1, -17); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#3f2266"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(14, -22); ctx.lineTo(25, -16); ctx.moveTo(-14, -22); ctx.lineTo(-24, -16); ctx.stroke();
    } else if (e.type === "scout") {
      ctx.fillStyle = "#1f7a8c"; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.fillRect(-16, -40, 32, 32); ctx.strokeRect(-16, -40, 32, 32);
      ctx.fillStyle = "#2b9ca8"; ctx.beginPath(); ctx.arc(2, -42, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#123b4a"; ctx.fillRect(10, -32, 28, 9); ctx.strokeRect(10, -32, 28, 9);
      ctx.fillStyle = "#ffd93d"; ctx.beginPath(); ctx.arc(6, -43, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#123b4a"; ctx.fillRect(-12, -10, 8, 10); ctx.fillRect(4, -10, 8, 10);
    } else if (e.type === "knight") {
      ctx.fillStyle = "#4b4f75"; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.fillRect(-18, -54, 36, 40); ctx.strokeRect(-18, -54, 36, 40);
      ctx.fillStyle = "#343859"; ctx.beginPath(); ctx.arc(0, -58, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff4d6d"; ctx.fillRect(-2, -78, 4, 10);
      ctx.fillStyle = "#ffd93d"; ctx.fillRect(-8, -60, 16, 3);
      ctx.fillStyle = "#8d93bd"; ctx.beginPath(); ctx.ellipse(15, -30, 12, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#eaf6ff"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(10, -46); ctx.lineTo(34, -70); ctx.stroke();
      ctx.fillStyle = "#2b2f4a"; ctx.fillRect(-12, -16, 9, 16); ctx.fillRect(3, -16, 9, 16);
    } else if (e.type === "mage") {
      ctx.fillStyle = "#4a2a7a"; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-10, -48); ctx.lineTo(10, -48); ctx.lineTo(18, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#6a3aa8"; ctx.beginPath(); ctx.arc(0, -52, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#7be0ff"; ctx.beginPath(); ctx.arc(4, -52, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#c9a24b"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(20, -68); ctx.lineTo(20, 0); ctx.stroke();
      ctx.fillStyle = "#7be0ff"; ctx.beginPath(); ctx.arc(20, -72, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(123,224,255,0.3)"; ctx.beginPath(); ctx.arc(20, -72, 14, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === "dragon") {
      var flap = Math.sin(G.time * 12 + e.bob) * 12;
      ctx.fillStyle = "#1f7a8c"; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, -28); ctx.lineTo(-34, -56 - flap); ctx.lineTo(-6, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -28); ctx.lineTo(34, -56 - flap); ctx.lineTo(6, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -26, 26, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-22, -22); ctx.quadraticCurveTo(-48, -18, -50, -4); ctx.lineTo(-24, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(26, -34, 14, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd93d"; ctx.beginPath(); ctx.arc(30, -37, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#123b4a"; ctx.beginPath(); ctx.moveTo(18, -44); ctx.lineTo(20, -54); ctx.lineTo(26, -45); ctx.closePath(); ctx.fill();
    } else if (e.type === "inkfang") {
      ctx.fillStyle = "#2a1a4a"; ctx.strokeStyle = ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, -44, 30, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3f2a6e"; ctx.beginPath(); ctx.ellipse(14, -40, 16, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, -76); ctx.lineTo(-30, -102); ctx.lineTo(-4, -84); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(20, -68, 20, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff4d6d"; ctx.beginPath(); ctx.arc(28, -72, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd93d"; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(6, -100); ctx.lineTo(14, -88); ctx.lineTo(22, -102); ctx.lineTo(30, -88); ctx.lineTo(36, -96); ctx.lineTo(40, -78); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#9b5de5"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(32, -58); ctx.lineTo(48, -96); ctx.stroke();
      ctx.fillStyle = "#c9a24b"; ctx.beginPath(); ctx.moveTo(42, -96); ctx.lineTo(48, -112); ctx.lineTo(54, -96); ctx.lineTo(48, -90); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#1c2440"; ctx.fillRect(-16, -10, 12, 10); ctx.fillRect(6, -10, 12, 10);
      if (e.phase >= 2) {
        ctx.strokeStyle = "rgba(155,93,229,0.55)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -44, 44 + Math.sin(G.time * 5) * 4, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (e.type === "godzilla") {
      drawGodzillaBody(e);
    }
    ctx.restore();
    if (e.flash > 0 && !e.dead) {
      ctx.save(); ctx.globalAlpha = clamp(e.flash / 0.14, 0, 1) * 0.55; ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(e.x, e.y - e.h * 0.55, Math.max(24, e.w * 0.48), 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (e.type !== "godzilla" && !e.dead && e.hp < e.maxHp) {
      var bw = Math.max(44, e.w), bx = e.x - bw / 2, by = e.y - e.h - 16;
      ctx.fillStyle = "rgba(10,10,30,0.75)"; ctx.fillRect(bx, by, bw, 6);
      ctx.fillStyle = e.type === "inkfang" ? "#9b5de5" : "#ff7eb6";
      ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 6);
    }
    if (!e.dead && e.spawnT <= 0 && e.type !== "godzilla" && e.tele > 0) {
      ctx.fillStyle = "#ffd93d"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 3;
      ctx.font = "bold 24px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.strokeText("!", e.x, e.y - e.h - 24); ctx.fillText("!", e.x, e.y - e.h - 24);
      ctx.textAlign = "left";
    }
  }

  function drawTelegraphs() {
    G.enemies.forEach(function (e) {
      if (e.dead || e.tele <= 0) return;
      var pulse = 0.5 + 0.5 * Math.sin(G.time * 20);
      ctx.save();
      ctx.lineWidth = 3;
      if (e.type === "dragon") {
        var p = G.player;
        ctx.strokeStyle = "rgba(255,77,109," + (0.4 + pulse * 0.4) + ")"; ctx.setLineDash([8, 7]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y - 20); ctx.lineTo(p.x, p.y - 20); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, 36, 12, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === "mage") {
        ctx.strokeStyle = "rgba(123,224,255," + (0.5 + pulse * 0.4) + ")"; ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.moveTo(e.targetX, 0); ctx.lineTo(e.targetX, GROUND); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.ellipse(e.targetX, GROUND - 4, 44, 10, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === "scout") {
        ctx.strokeStyle = "rgba(255,126,182," + (0.4 + pulse * 0.4) + ")"; ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.moveTo(e.x + e.face * 22, e.y - 30); ctx.lineTo(e.targetX, e.targetY); ctx.stroke(); ctx.setLineDash([]);
      } else if (e.type === "knight" || e.type === "inkfang") {
        if (e.attackType === "charge" || e.attackType === "dash") {
          var len = e.type === "inkfang" ? 300 : 260;
          ctx.strokeStyle = "rgba(255,77,109," + (0.35 + pulse * 0.4) + ")"; ctx.fillStyle = "rgba(255,77,109,0.12)";
          ctx.fillRect(e.face > 0 ? e.x : e.x - len, e.y - 58, len, 58);
          ctx.strokeRect(e.face > 0 ? e.x : e.x - len, e.y - 58, len, 58);
        } else if (e.attackType === "slam") {
          var rad = e.type === "inkfang" ? 130 : 115;
          ctx.strokeStyle = "rgba(255,126,182," + (0.5 + pulse * 0.4) + ")"; ctx.fillStyle = "rgba(255,77,109,0.12)";
          ctx.beginPath(); ctx.ellipse(e.x, e.y - 4, rad, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (e.attackType === "volley") {
          var ang = Math.atan2(e.targetY - (e.y - 44), e.targetX - (e.x + e.face * 20));
          ctx.strokeStyle = "rgba(155,93,229," + (0.45 + pulse * 0.35) + ")";
          for (var v = -2; v <= 2; v += 1) { ctx.beginPath(); ctx.moveTo(e.x, e.y - 44); ctx.lineTo(e.x + Math.cos(ang + v * 0.16) * 360, e.y - 44 + Math.sin(ang + v * 0.16) * 360); ctx.stroke(); }
        }
      } else if (e.type === "imp") {
        ctx.strokeStyle = "rgba(255,77,109," + (0.45 + pulse * 0.4) + ")"; ctx.fillStyle = "rgba(255,77,109,0.12)";
        ctx.beginPath(); ctx.arc(e.x + e.face * 30, e.y - 28, 62, e.face > 0 ? -1.0 : Math.PI - 1.0, e.face > 0 ? 1.0 : Math.PI + 1.0); ctx.lineTo(e.x, e.y - 28); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (e.type === "godzilla") {
        if (e.attackType === "swipe") {
          var sx1 = Math.min(e.x, e.x + e.face * 240), sx2 = Math.max(e.x, e.x + e.face * 240);
          ctx.fillStyle = "rgba(255,77,109," + (0.12 + pulse * 0.12) + ")"; ctx.strokeStyle = "rgba(255,77,109,0.65)";
          ctx.fillRect(sx1, GROUND - 160, sx2 - sx1, 160); ctx.strokeRect(sx1, GROUND - 160, sx2 - sx1, 160);
        } else if (e.attackType === "stomp") {
          ctx.strokeStyle = "rgba(255,159,67," + (0.55 + pulse * 0.35) + ")"; ctx.lineWidth = 4;
          for (var r = 0; r < 3; r += 1) { ctx.beginPath(); ctx.ellipse(e.x, GROUND - 4, 70 + r * 46 + pulse * 10, 16 + r * 6, 0, 0, Math.PI * 2); ctx.stroke(); }
        } else if (e.attackType === "beam") {
          ctx.fillStyle = "rgba(255,217,61," + (0.18 + pulse * 0.18) + ")"; ctx.fillRect(0, GROUND - 68, W, 68);
          ctx.strokeStyle = "rgba(255,77,109,0.8)"; ctx.setLineDash([14, 10]); ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(0, GROUND - 68); ctx.lineTo(W, GROUND - 68); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = "#ffd93d"; ctx.font = "bold 18px system-ui, sans-serif"; ctx.textAlign = "center";
          ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 4;
          ctx.strokeText("ATOMIC BEAM — JUMP OR GET ON THE CASTLE!", W / 2, GROUND - 90);
          ctx.fillText("ATOMIC BEAM — JUMP OR GET ON THE CASTLE!", W / 2, GROUND - 90);
          ctx.textAlign = "left";
        } else if (e.attackType === "fireball" || e.attackType === "triple") {
          var mx = e.x + e.face * 40, my = GROUND - 150;
          ctx.strokeStyle = "rgba(255,159,67," + (0.45 + pulse * 0.35) + ")"; ctx.setLineDash([8, 8]);
          ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(e.targetX, e.targetY); ctx.stroke();
          if (e.attackType === "triple") {
            var base = Math.atan2(e.targetY - my, e.targetX - mx);
            [-0.24, 0.24].forEach(function (off) { ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(base + off) * 300, my + Math.sin(base + off) * 300); ctx.stroke(); });
          }
          ctx.setLineDash([]);
        } else if (e.attackType === "meteor") {
          [-180, -60, 60, 180].forEach(function (off) {
            var hx = clamp(e.targetX + off, 50, W - 50);
            ctx.strokeStyle = "rgba(255,159,67," + (0.5 + pulse * 0.35) + ")"; ctx.setLineDash([8, 7]);
            ctx.beginPath(); ctx.ellipse(hx, GROUND - 4, 52, 14, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(hx, 0); ctx.lineTo(hx, GROUND); ctx.stroke(); ctx.setLineDash([]);
          });
        }
      }
      ctx.restore();
    });
  }

  function drawHazards() {
    G.hazards.forEach(function (h) {
      var pulse = 0.5 + 0.5 * Math.sin(G.time * 22);
      ctx.save();
      if (h.type === "tide") {
        if (h.phase === "warn") {
          ctx.fillStyle = "rgba(67,224,200," + (0.2 + pulse * 0.25) + ")";
          ctx.fillRect(h.dir > 0 ? 0 : W - 70, GROUND - 130, 70, 130);
          ctx.fillStyle = "#eaf6ff"; ctx.font = "bold 24px system-ui, sans-serif"; ctx.textAlign = "center";
          ctx.fillText(h.dir > 0 ? "TIDE →" : "← TIDE", h.dir > 0 ? 80 : W - 80, GROUND - 80);
          ctx.textAlign = "left";
        } else {
          ctx.fillStyle = "#2f7de0";
          ctx.beginPath(); ctx.arc(h.x, GROUND, 46, Math.PI, 0); ctx.fill();
          ctx.fillStyle = "#43e0c8";
          ctx.beginPath(); ctx.arc(h.x + h.dir * 10, GROUND, 34, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = "#eaf6ff"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(h.x - 18, GROUND - 20, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          ctx.beginPath(); ctx.arc(h.x + 18, GROUND - 16, 14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        }
      } else if (h.type === "bamboo" || h.type === "star" || h.type === "meteor") {
        var col = h.type === "bamboo" ? "#c9a24b" : (h.type === "star" ? "#fff2a8" : "#ff9b4a");
        if (h.phase === "warn") {
          ctx.strokeStyle = col; ctx.fillStyle = h.type === "meteor" ? "rgba(255,120,60,0.22)" : "rgba(255,255,255,0.14)";
          ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
          ctx.beginPath(); ctx.ellipse(h.x, GROUND - 4, h.type === "meteor" ? 52 : (h.type === "star" ? 44 : 34), 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(h.x, 0); ctx.lineTo(h.x, GROUND); ctx.stroke(); ctx.setLineDash([]);
        } else if (h.phase === "fall") {
          ctx.fillStyle = col; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
          if (h.type === "bamboo") { ctx.fillRect(h.x - 18, h.y, 36, 56); ctx.strokeRect(h.x - 18, h.y, 36, 56); ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(h.x - 18, h.y + 18, 36, 4); ctx.fillRect(h.x - 18, h.y + 38, 36, 4); }
          else if (h.type === "star") { ctx.fillStyle = "#fff2a8"; drawStar(h.x, h.y + 20, 24, 5, 10); ctx.fill(); ctx.stroke(); }
          else { ctx.fillStyle = "rgba(255,155,74,0.35)"; ctx.beginPath(); ctx.arc(h.x, h.y + 12, 30, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#ff9b4a"; ctx.beginPath(); ctx.arc(h.x, h.y + 14, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        } else {
          ctx.strokeStyle = col; ctx.lineWidth = 4;
          for (var a = 0; a < 8; a += 1) { var ang = a * Math.PI / 4; ctx.beginPath(); ctx.moveTo(h.x + Math.cos(ang) * 12, GROUND - 20 + Math.sin(ang) * 6); ctx.lineTo(h.x + Math.cos(ang) * 42, GROUND - 20 + Math.sin(ang) * 18); ctx.stroke(); }
        }
      } else if (h.type === "spike") {
        if (h.phase === "warn") {
          ctx.strokeStyle = "rgba(255,126,182," + (0.55 + pulse * 0.4) + ")"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(h.x - 40, GROUND - 2); ctx.lineTo(h.x + 40, GROUND - 2); ctx.stroke();
        } else {
          ctx.fillStyle = "#ff7eb6"; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
          [-30, -10, 10, 30].forEach(function (off, i) {
            var hh = 38 + (i % 2) * 16;
            ctx.beginPath(); ctx.moveTo(h.x + off - 9, GROUND); ctx.lineTo(h.x + off, GROUND - hh); ctx.lineTo(h.x + off + 9, GROUND); ctx.closePath(); ctx.fill(); ctx.stroke();
          });
        }
      } else if (h.type === "bolt") {
        if (h.phase === "warn") {
          ctx.strokeStyle = "rgba(255,217,61," + (0.55 + pulse * 0.4) + ")"; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.moveTo(h.x, 0); ctx.lineTo(h.x, GROUND); ctx.stroke(); ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = "rgba(123,224,255,0.4)"; ctx.lineWidth = 16;
          ctx.beginPath(); ctx.moveTo(h.x, 0); ctx.lineTo(h.x, GROUND); ctx.stroke();
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(h.x, 0);
          for (var ly = 0; ly < GROUND; ly += 44) ctx.lineTo(h.x + Math.sin(ly * 0.1 + G.time * 40) * 14, ly);
          ctx.lineTo(h.x, GROUND); ctx.stroke();
        }
      } else if (h.type === "beam") {
        var grd = ctx.createLinearGradient(0, GROUND - 62, 0, GROUND);
        grd.addColorStop(0, "rgba(255,77,109,0.85)"); grd.addColorStop(0.35, "rgba(255,217,61,0.9)"); grd.addColorStop(0.7, "rgba(67,224,200,0.9)"); grd.addColorStop(1, "rgba(155,93,229,0.9)");
        ctx.fillStyle = grd; ctx.fillRect(0, GROUND - 62, W, 62);
        ctx.fillStyle = "rgba(255,255,255," + (0.55 + pulse * 0.35) + ")"; ctx.fillRect(0, GROUND - 42, W, 12);
        ctx.fillStyle = "#fff"; ctx.font = "bold 16px system-ui, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("ATOMIC BEAM!", W / 2, GROUND - 74); ctx.textAlign = "left";
      }
      ctx.restore();
    });
  }

  function drawProjectiles() {
    G.projectiles.forEach(function (pr) {
      ctx.save();
      if (pr.type === "wave") {
        ctx.fillStyle = pr.color || "#ffd93d";
        ctx.beginPath(); ctx.arc(pr.x, GROUND, 26, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.arc(pr.x, GROUND, 14, Math.PI, 0); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pr.x, GROUND - 6, 34, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      } else if (pr.type === "arrow") {
        ctx.translate(pr.x, pr.y); ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.strokeStyle = "#ffd93d"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(8, -6); ctx.lineTo(8, 6); ctx.closePath(); ctx.fill();
      } else if (pr.type === "blast" || pr.type === "turret") {
        ctx.fillStyle = pr.color; ctx.globalAlpha = 0.28;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = pr.color;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(pr.x - 2, pr.y - 2, pr.r * 0.45, 0, Math.PI * 2); ctx.fill();
      } else {
        var col = pr.color || "#5b4bc4";
        ctx.fillStyle = col; ctx.globalAlpha = 0.25;
        ctx.beginPath(); ctx.arc(pr.x - pr.vx * 0.025, pr.y - pr.vy * 0.025, pr.r * 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 0.4, 0, Math.PI * 2); ctx.fill();
        if (pr.type === "fire") { ctx.strokeStyle = "#ffd93d"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r + 4, 0, Math.PI * 2); ctx.stroke(); }
        if (pr.type === "rainbow") { ctx.strokeStyle = RAINBOW[Math.floor(G.time * 12) % RAINBOW.length]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r + 5, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.restore();
    });
  }

  function drawBricks() {
    if (!G.castle || G.mode !== "build" || G.castle.assembling) return;
    G.castle.bricks.forEach(function (b, i) {
      if (b.got) return;
      var y = b.y + Math.sin(G.time * 3 + b.phase) * 6;
      ctx.save();
      ctx.translate(b.x, y);
      ctx.fillStyle = "rgba(255,217,61,0.22)";
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
      var grd = ctx.createLinearGradient(-16, -10, 16, 10);
      grd.addColorStop(0, RAINBOW[i % RAINBOW.length]); grd.addColorStop(0.5, "#fff"); grd.addColorStop(1, RAINBOW[(i + 3) % RAINBOW.length]);
      ctx.fillStyle = grd; ctx.strokeStyle = "#1c2440"; ctx.lineWidth = 2;
      ctx.fillRect(-16, -10, 32, 20); ctx.strokeRect(-16, -10, 32, 20);
      ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillRect(-12, -7, 24, 4);
      ctx.restore();
    });
  }

  function drawBuildHint() {
    if (G.mode !== "build") return;
    ctx.save();
    ctx.fillStyle = "rgba(8,6,24,0.72)";
    ctx.fillRect(W / 2 - 280, 18, 560, 42);
    ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - 280, 18, 560, 42);
    ctx.fillStyle = "#fff"; ctx.font = "bold 16px system-ui, sans-serif"; ctx.textAlign = "center";
    var msg = G.castle.assembling ? "Building your castle..." : ("Collect rainbow bricks " + G.castle.collected + " / " + G.castle.need + " · Press B or tap Build castle");
    ctx.fillText(msg, W / 2, 45);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var lvl = LEVELS[G.level] || LEVELS[0];
    drawBackground(lvl.theme);
    ctx.save();
    if (G.shake > 0) ctx.translate(rand(-G.shake, G.shake) * 0.5, rand(-G.shake, G.shake) * 0.5);
    drawCastle();
    drawBricks();
    drawCoverWalls();
    drawTelegraphs();
    G.enemies.forEach(drawEnemy);
    drawProjectiles();
    drawPlayer();
    drawHazards();
    drawEffects();
    ctx.restore();
    if (G.flash > 0) { ctx.fillStyle = "rgba(255,255,255," + clamp(G.flash, 0, 0.7) + ")"; ctx.fillRect(0, 0, W, H); }
    drawBossBar();
    drawBanner();
    drawBuildHint();
  }
  function checkWave(dt) {
    var alive = 0;
    G.enemies.forEach(function (e) { if (!e.dead) alive += 1; });
    if (alive > 0) return;
    if (G.waveIndex < G.waves.length) {
      if (!G.wavePending) { G.wavePending = true; G.waveDelay = 0.9; }
      else {
        G.waveDelay -= dt;
        if (G.waveDelay <= 0) { G.wavePending = false; spawnWave(); }
      }
    } else {
      if (!G.winPending) { G.winPending = true; G.winDelay = G.level === LEVELS.length - 1 ? 1.7 : 0.8; }
      else {
        G.winDelay -= dt;
        if (G.winDelay <= 0) { G.winPending = false; levelWon(); }
      }
    }
  }

  function update(dt) {
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 40);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.4);
    if (G.banner.t > 0) G.banner.t -= dt;
    updateEffects(dt);
    if (G.mode === "build") { updateBuild(dt); return; }
    if (G.mode !== "fight") return;
    updatePlayer(dt);
    if (G.mode !== "fight") return;
    updateEnemies(dt);
    if (G.mode !== "fight") return;
    updateProjectiles(dt);
    if (G.mode !== "fight") return;
    updateHazards(dt);
    if (G.mode !== "fight") return;
    updateCastle(dt);
    updateHazardTimer(dt);
    checkWave(dt);
    updateHud();
  }

  function clearInput() {
    G.keys = {};
    G.touch = { left: false, right: false, block: false };
  }
  function canvasVisible() {
    var r = canvas.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight;
  }
  function isTypingTarget() {
    var el = document.activeElement;
    if (!el) return false;
    var tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }
  document.addEventListener("keydown", function (e) {
    if (!canvasVisible() || isTypingTarget()) return;
    if (G.mode !== "build" && G.mode !== "fight") return;
    var key = e.key || "";
    var lower = key.toLowerCase();
    if (lower === "arrowleft" || lower === "a") { G.keys.left = true; e.preventDefault(); }
    else if (lower === "arrowright" || lower === "d") { G.keys.right = true; e.preventDefault(); }
    else if (lower === "arrowup" || lower === "w" || key === " ") { if (!e.repeat) tryJump(); e.preventDefault(); }
    else if (lower === "j" || lower === "z") { if (!e.repeat) tryAttack(); e.preventDefault(); }
    else if (lower === "f" || lower === "u") { if (!e.repeat) tryBlast(); e.preventDefault(); }
    else if (lower === "k" || lower === "x") { G.keys.block = true; e.preventDefault(); }
    else if (lower === "l" || lower === "c" || lower === "shift") { if (!e.repeat) tryDash(); e.preventDefault(); }
    else if (lower === "b") { if (!e.repeat) attemptBuild(); e.preventDefault(); }
  });
  document.addEventListener("keyup", function (e) {
    var lower = (e.key || "").toLowerCase();
    if (lower === "arrowleft" || lower === "a") G.keys.left = false;
    else if (lower === "arrowright" || lower === "d") G.keys.right = false;
    else if (lower === "k" || lower === "x") G.keys.block = false;
  });
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", function () { if (document.hidden) clearInput(); });

  var fightButtons = document.querySelectorAll("[data-fight]");
  Array.prototype.forEach.call(fightButtons, function (btn) {
    var action = btn.getAttribute("data-fight");
    if (action === "left" || action === "right") {
      var flag = action;
      var on = function (e) { e.preventDefault(); G.touch[flag] = true; btn.classList.add("on"); };
      var off = function () { G.touch[flag] = false; btn.classList.remove("on"); };
      btn.addEventListener("pointerdown", on);
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { btn.addEventListener(ev, off); });
    } else if (action === "block") {
      var bon = function (e) { e.preventDefault(); G.touch.block = true; btn.classList.add("on"); };
      var boff = function () { G.touch.block = false; btn.classList.remove("on"); };
      btn.addEventListener("pointerdown", bon);
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { btn.addEventListener(ev, boff); });
    } else {
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        btn.classList.add("on");
        window.setTimeout(function () { btn.classList.remove("on"); }, 120);
        if (action === "jump") tryJump();
        else if (action === "attack") tryAttack();
        else if (action === "blast") tryBlast();
        else if (action === "dash") tryDash();
      });
    }
  });

  if (buildBtn) buildBtn.addEventListener("click", function () { attemptBuild(); });
  if (restartBtn) restartBtn.addEventListener("click", function () { retryLevel(); sfx(420, 0.08, "triangle", 0.04); });
  if (levelsBtn) levelsBtn.addEventListener("click", function () { showMenu(); });
  if (againBtn) againBtn.addEventListener("click", function () { doPrimary(); });
  if (menuBtn) menuBtn.addEventListener("click", function () { showMenu(); });

  function snapshot() {
    var p = G.player;
    return {
      mode: G.mode, level: G.level, levelName: (LEVELS[G.level] || LEVELS[0]).name,
      unlocked: G.unlocked, score: G.score, finalLevel: G.level === LEVELS.length - 1,
      player: p ? {
        x: p.x, y: p.y, hp: p.hp, maxHp: p.maxHp, onGround: p.onGround, onPlatform: p.onPlatform,
        blocking: p.blocking, attackTimer: p.attackTimer, dashTimer: p.dashTimer, invuln: p.invuln,
        energy: p.energy, face: p.face, dead: p.dead
      } : null,
      enemies: G.enemies.map(function (e) {
        return { type: e.type, name: e.name, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, phase: e.phase, dead: e.dead, tele: e.tele, attackType: e.attackType };
      }),
      castle: {
        built: G.castle.built, assembling: G.castle.assembling, assemble: G.castle.assemble,
        collected: G.castle.collected, need: G.castle.need, integrity: G.castle.integrity, maxIntegrity: G.castle.maxIntegrity,
        walls: G.castle.walls.map(function (w) { return { x: w.x, hp: w.hp, dead: w.dead }; })
      },
      hazards: G.hazards.map(function (h) { return { type: h.type, phase: h.phase, x: h.x, t: h.t }; }),
      projectiles: G.projectiles.length,
      banner: G.banner.text,
      overlayVisible: overlay ? !overlay.classList.contains("hide") : false
    };
  }

  window.NiamFight = {
    levels: LEVELS.map(function (l, i) {
      return { index: i, name: l.name, theme: l.theme, hazard: l.hazard, waves: l.waves, boss: l.waves.some(function (w) { return w.indexOf("godzilla") >= 0; }) };
    }),
    startLevel: function (n, keep) { startLevel(Number(n) || 0, !!keep); return G.mode; },
    collectAllBricks: function () { if (G.castle) G.castle.bricks.forEach(function (b) { if (!b.got) collectBrick(b); }); return G.castle ? G.castle.collected : 0; },
    buildCastle: function () { return attemptBuild(); },
    finishBuild: function () {
      if (G.mode === "build") {
        if (G.castle.collected < G.castle.need) G.castle.bricks.forEach(function (b) { if (!b.got) collectBrick(b); });
        if (!G.castle.assembling) { G.castle.assembling = true; G.castle.assemble = 1; }
        beginFight();
      }
      return G.mode;
    },
    winLevel: function () { if (G.mode === "fight") levelWon(); return G.mode; },
    lose: function () { if (G.mode === "build") G.mode = "fight"; if (G.mode === "fight") levelLost(); return G.mode; },
    killEnemy: function () { var e = G.enemies.filter(function (x) { return !x.dead; })[0]; if (e) damageEnemy(e, 99999, 1, 0); return G.enemies.filter(function (x) { return !x.dead; }).length; },
    damageEnemy: function (n) { var e = G.enemies.filter(function (x) { return !x.dead; })[0]; if (e) damageEnemy(e, Number(n) || 10, 1, 120); return e ? e.hp : null; },
    damagePlayer: function (n) { damagePlayer(Number(n) || 10, 0); return G.player ? G.player.hp : null; },
    setPlayerHealth: function (n) { if (G.player) { G.player.hp = clamp(Number(n) || 1, 1, G.player.maxHp); updateHud(); } return G.player ? G.player.hp : null; },
    unlockAll: function () { G.unlocked = LEVELS.length - 1; storeSet("niam.fight.unlocked", G.unlocked); buildLevelGrid(); updateHud(); return G.unlocked; },
    menu: function () { showMenu(); return G.mode; },
    state: function () { return snapshot(); },
    getState: function () { return snapshot(); }
  };

  var saved = parseInt(storeGet("niam.fight.unlocked", "0"), 10);
  G.unlocked = isFinite(saved) ? clamp(saved, 0, LEVELS.length - 1) : 0;
  G.level = G.unlocked;
  showMenu();
  var last = 0;
  function loop(now) {
    var t = now || 0;
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t;
    update(dt);
    draw();
    G.raf = window.requestAnimationFrame(loop);
  }
  G.raf = window.requestAnimationFrame(loop);
})();
})();
