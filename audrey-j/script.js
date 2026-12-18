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
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch {} }
  };
  var reduce = false;
  try { reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { reduce = false; }
  function onScreen(el) {
    if (!el || !el.getClientRects().length) return false;
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  /* ---------- sound ---------- */
  var audio = null;
  var soundOn = store.get("audrey.sound") === "on";
  var soundBtn = $("#soundBtn");

  function ensureAudio() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { audio = new AC(); } catch (e) { audio = null; } }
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
    } catch (e) { return null; }
  }
  function blip(freq, dur, type, vol) {
    if (!soundOn) return;
    var ac = ensureAudio();
    if (ac) tone(freq, ac.currentTime + 0.005, dur || 0.1, type, vol || 0.045);
  }
  function updateSound() {
    if (!soundBtn) return;
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");
    soundBtn.innerHTML = (soundOn ? "🔊" : "🔇") + " <span>" + (soundOn ? "Sound on" : "Sound off") + "</span>";
  }
  updateSound();
  if (soundBtn) {
    soundBtn.addEventListener("click", function () {
      soundOn = !soundOn;
      updateSound();
      store.set("audrey.sound", soundOn ? "on" : "off");
      if (soundOn) { ensureAudio(); blip(740); }
    });
  }

  /* ---------- confetti ---------- */
  var colors = ["#e63946", "#f78c1f", "#ffc94d", "#79c98c", "#2a6f97", "#96d3f7", "#b8a6f0", "#ff8fb1"];
  function confetti(count) {
    if (reduce) return;
    for (var i = 0; i < count; i++) {
      var piece = document.createElement("span");
      piece.className = "confetti";
      piece.style.left = (Math.random() * 100).toFixed(2) + "vw";
      piece.style.background = pick(colors);
      piece.style.animationDelay = (Math.random() * 0.4).toFixed(2) + "s";
      piece.style.animationDuration = (1.3 + Math.random() * 1.1).toFixed(2) + "s";
      if (rand(3) === 0) piece.style.borderRadius = "50%";
      document.body.appendChild(piece);
      window.setTimeout(function (el) { return function () { if (el.parentNode) el.parentNode.removeChild(el); }; }(piece), 2800);
    }
  }

  function best(key, value) {
    var prev = parseInt(store.get(key), 10) || 0;
    if (value > prev) { store.set(key, String(value)); return value; }
    return prev;
  }

  /* ---------- scene helpers ---------- */
  function scene(ctx, W, H, top, bottom) {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, top);
    sky.addColorStop(1, bottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
  }
  function sun(ctx, x, y, r) {
    ctx.save();
    ctx.fillStyle = "#ffd93d";
    ctx.strokeStyle = "#17324a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7));
      ctx.lineTo(x + Math.cos(a) * (r + 18), y + Math.sin(a) * (r + 18));
      ctx.stroke();
    }
    ctx.restore();
  }
  function flower(ctx, x, y, color) {
    ctx.save();
    ctx.strokeStyle = "#2f8c4c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 13);
    ctx.stroke();
    ctx.fillStyle = color;
    for (var i = 0; i < 5; i++) {
      var a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 4, y - 15 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ffd93d";
    ctx.beginPath();
    ctx.arc(x, y - 15, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function shadow(ctx, x, y, rx) {
    ctx.fillStyle = "rgba(23,50,74,0.16)";
    ctx.beginPath();
    ctx.ellipse(x, y, rx, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function girl(ctx, x, y, scale, pose) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "#17324a";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    /* legs */
    ctx.strokeStyle = "#17324a";
    ctx.lineWidth = 11;
    if (pose === "split") {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-34, 16); ctx.moveTo(0, 0); ctx.lineTo(34, 14); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-6, 32); ctx.moveTo(5, 0); ctx.lineTo(8, 30); ctx.stroke();
    }
    ctx.strokeStyle = "#ffc2d6";
    ctx.lineWidth = 6;
    if (pose === "split") {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-31, 14); ctx.moveTo(0, 0); ctx.lineTo(31, 12); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-6, 28); ctx.moveTo(5, 0); ctx.lineTo(7, 26); ctx.stroke();
    }
    /* body */
    ctx.fillStyle = "#ff8fb1";
    ctx.strokeStyle = "#17324a";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-13, -42);
    ctx.quadraticCurveTo(0, -48, 13, -42);
    ctx.lineTo(10, 2);
    ctx.quadraticCurveTo(0, 8, -10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    /* arms */
    ctx.strokeStyle = "#ffd9b3";
    ctx.lineWidth = 7;
    if (pose === "reach") {
      ctx.beginPath(); ctx.moveTo(9, -34); ctx.lineTo(38, -54); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -33); ctx.lineTo(-25, -42); ctx.lineTo(-34, -31); ctx.stroke();
    } else if (pose === "balance") {
      ctx.beginPath(); ctx.moveTo(9, -34); ctx.lineTo(44, -27); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -34); ctx.lineTo(-44, -29); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(9, -32); ctx.lineTo(26, -14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -32); ctx.lineTo(-26, -16); ctx.stroke();
    }
    /* head */
    ctx.fillStyle = "#ffd9b3";
    ctx.strokeStyle = "#17324a";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -60, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    /* hair */
    ctx.fillStyle = "#6b4223";
    ctx.beginPath();
    ctx.arc(0, -63, 16, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-15, -63, 5, 0, Math.PI * 2);
    ctx.arc(15, -63, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#17324a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -63, 16, Math.PI, Math.PI * 2);
    ctx.stroke();
    /* face */
    ctx.fillStyle = "#17324a";
    ctx.beginPath();
    ctx.arc(-5, -60, 2, 0, Math.PI * 2);
    ctx.arc(5, -60, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#17324a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -55, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    /* bow */
    ctx.fillStyle = "#ff8fb1";
    ctx.beginPath();
    ctx.arc(-5, -77, 5, 0, Math.PI * 2);
    ctx.arc(5, -77, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#17324a";
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- ribbon game ---------- */
  (function ribbonGame() {
    var canvas = $("#ribbonCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var W = 760, H = 420;
    var over = $("#ribbonOver");
    var startBtn = $("#ribbonStart");
    var catchBtn = $("#ribbonCatch");
    var movesEl = $("#ribbonMoves");
    var scoreEl = $("#ribbonScore");
    var bestEl = $("#ribbonBest");
    var CX = W / 2, GY = H - 128;
    var state = { on: false, moves: 0, score: 0, angle: 0, target: 0, dir: 1, speed: 1.5, flash: 0, label: "", labelLife: 0, spin: 0, hold: 0 };
    var raf = 0, last = 0;
    bestEl.textContent = store.get("audrey.ribbonBest") || "0";

    function targetAngle() {
      var spread = 1.15 - state.moves * 0.04;
      state.target = (Math.random() - 0.5) * 2 * Math.max(0.6, spread);
    }
    function reset() {
      state.on = false; state.moves = 0; state.score = 0; state.angle = -1.1; state.dir = 1; state.speed = 1.5;
      state.flash = 0; state.label = ""; state.labelLife = 0; state.hold = 0;
      targetAngle();
      movesEl.textContent = "0 / 10";
      scoreEl.textContent = "0";
      draw();
    }
    function start() {
      ensureAudio();
      reset();
      state.on = true;
      over.classList.add("hide");
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
      blip(600, 0.08, "sine", 0.03);
    }
    function tip() {
      var len = 152;
      return { x: CX + Math.cos(state.angle) * len, y: GY - 84 + Math.sin(state.angle) * len };
    }
    function attempt() {
      if (!state.on) return;
      var t = tip();
      var tx = CX + Math.cos(state.target) * 152;
      var ty = GY - 84 + Math.sin(state.target) * 152;
      var dist = Math.hypot(t.x - tx, t.y - ty);
      state.moves += 1;
      state.flash = 0.5;
      if (dist < 34) {
        var pts = dist < 16 ? 15 : 8;
        state.score += pts;
        state.label = dist < 16 ? "PERFECT! +15" : "Nice! +8";
        confetti(dist < 16 ? 14 : 6);
        blip(760 + state.moves * 12, 0.14, "triangle", 0.04);
      } else {
        state.score = Math.max(0, state.score - 2);
        state.label = dist < 70 ? "Close!" : "Whoops!";
        blip(220, 0.16, "sawtooth", 0.03);
      }
      state.labelLife = 1;
      movesEl.textContent = state.moves + " / 10";
      scoreEl.textContent = String(state.score);
      state.hold = 0.55;
      state.speed += 0.14;
      if (state.moves >= 10) finish();
    }
    function stars() {
      if (state.score >= 105) return "🌟🌟🌟 Gold ribbon!";
      if (state.score >= 70) return "🌟🌟 Great routine!";
      if (state.score >= 40) return "🌟 Good job!";
      return "Keep practicing — you've got this.";
    }
    function finish() {
      state.on = false;
      var prevBest = parseInt(store.get("audrey.ribbonBest"), 10) || 0;
      var b = best("audrey.ribbonBest", state.score);
      bestEl.textContent = String(b);
      over.classList.remove("hide");
      over.querySelector("h4").textContent = "Routine complete!";
      over.querySelector("p").textContent = stars() + " You scored " + state.score + "."
        + (state.score > prevBest && state.score > 0 ? " That's a new best!" : " Best so far: " + b + ".");
      startBtn.textContent = "Try the routine again";
      if (state.score >= 70) confetti(40);
    }
    function draw() {
      scene(ctx, W, H, "#eef8ff", "#d7ecff");
      ctx.fillStyle = "#cfe9ff";
      ctx.fillRect(0, H - 96, W, 96);
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, H - 96);
      ctx.lineTo(W, H - 96);
      ctx.stroke();
      for (var i = 0; i < 5; i++) {
        ctx.strokeStyle = "rgba(23,50,74,0.12)";
        ctx.beginPath();
        ctx.moveTo(80 + i * 160, H - 96);
        ctx.lineTo(80 + i * 160, H - 40);
        ctx.stroke();
      }
      sun(ctx, W - 88, 72, 30);
      /* ribbon */
      var t = tip();
      ctx.lineCap = "round";
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(CX + 12, GY - 84);
      ctx.quadraticCurveTo(CX + Math.cos(state.angle + 0.6) * 80, GY - 84 + Math.sin(state.angle + 0.6) * 80, t.x, t.y);
      ctx.stroke();
      var g = ctx.createLinearGradient(CX, GY - 84, t.x, t.y);
      g.addColorStop(0, "#ff8fb1");
      g.addColorStop(1, "#b8a6f0");
      ctx.strokeStyle = g;
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CX + 12, GY - 84, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      /* target ring */
      var tx = CX + Math.cos(state.target) * 152;
      var ty = GY - 84 + Math.sin(state.target) * 152;
      ctx.save();
      ctx.strokeStyle = "#2a6f97";
      ctx.fillStyle = "rgba(150,211,247,0.45)";
      ctx.lineWidth = 6;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.arc(tx, ty, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      /* sparkles on ring */
      for (var s = 0; s < 4; s++) {
        var sa = state.spin * 2 + s * Math.PI / 2;
        ctx.fillStyle = "#ffd93d";
        ctx.beginPath();
        ctx.arc(tx + Math.cos(sa) * 43, ty + Math.sin(sa) * 43, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      shadow(ctx, CX, GY + 4, 38);
      girl(ctx, CX, GY, 1.5, state.flash > 0.2 ? "split" : "reach");
      if (state.labelLife > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(state.labelLife * 2, 0, 1);
        ctx.font = "900 30px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 7;
        ctx.strokeStyle = "#fff";
        ctx.strokeText(state.label, W / 2, 92);
        ctx.fillStyle = /^(PERFECT|NICE)/.test(state.label.toUpperCase()) ? "#4f9e64" : "#e63946";
        ctx.fillText(state.label, W / 2, 92);
        ctx.restore();
      }
      ctx.fillStyle = "#17324a";
      ctx.font = "bold 15px 'Trebuchet MS', sans-serif";
      ctx.fillText("Press Space or tap when the ribbon tip is in the ring", 22, 30);
    }
    function loop(now) {
      var dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      state.spin += dt;
      if (state.on && onScreen(canvas)) {
        if (state.hold > 0) {
          state.hold -= dt;
          if (state.hold <= 0) { state.angle = 0; state.dir = Math.random() < 0.5 ? -1 : 1; targetAngle(); }
        } else {
          state.angle += state.dir * state.speed * dt;
          if (state.angle > 1.15) state.dir = -1;
          if (state.angle < -1.15) state.dir = 1;
        }
        if (state.flash > 0) state.flash -= dt;
        if (state.labelLife > 0) state.labelLife -= dt * 1.4;
      }
      draw();
      raf = requestAnimationFrame(loop);
    }
    startBtn.addEventListener("click", start);
    catchBtn.addEventListener("click", attempt);
    canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); attempt(); });
    document.addEventListener("keydown", function (e) {
      if (e.key !== " " && e.code !== "Space") return;
      if (!$("#paneRibbon") || $("#paneRibbon").hidden) return;
      var box = canvas.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      e.preventDefault();
      attempt();
    });
    reset();
    raf = requestAnimationFrame(loop);
    window.__audreyRibbon = { state: state, attempt: attempt, start: start, reset: reset };
  })();

  /* ---------- balance beam ---------- */
  (function beamGame() {
    var canvas = $("#beamCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var W = 760, H = 420;
    var over = $("#beamOver");
    var startBtn = $("#beamStart");
    var leftBtn = $("#beamLeft");
    var rightBtn = $("#beamRight");
    var steadyBtn = $("#beamCatch");
    var timeEl = $("#beamTime");
    var wobbleEl = $("#beamWobble");
    var bestEl = $("#beamBest");
    var state = { on: false, angle: 0, vel: 0, time: 30, wobble: 0, push: 0, shake: 0, fall: 0 };
    var raf = 0, last = 0;
    bestEl.textContent = store.get("audrey.beamBest") || "0";
    function reset() {
      state.on = false; state.angle = 0; state.vel = 0; state.time = 30; state.wobble = 0; state.push = 0; state.shake = 0; state.fall = 0;
      timeEl.textContent = "30";
      wobbleEl.textContent = "0";
      draw();
    }
    function start() {
      ensureAudio();
      reset();
      state.on = true;
      over.classList.add("hide");
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
      blip(500, 0.08, "sine", 0.03);
    }
    function push(direction) {
      if (!state.on) return;
      state.push = direction;
      state.vel += direction * 0.9;
      blip(direction < 0 ? 420 : 500, 0.05, "triangle", 0.022);
    }
    function finish(won) {
      state.on = false;
      over.classList.remove("hide");
      if (won) {
        var secs = 30;
        var b = best("audrey.beamBest", secs);
        bestEl.textContent = String(b);
        over.querySelector("h4").textContent = "You stayed up!";
        over.querySelector("p").textContent = "Thirty whole seconds on the beam. That's a gold-star balance.";
        startBtn.textContent = "Go again";
        confetti(40);
        blip(880, 0.2, "triangle", 0.04);
      } else {
        over.querySelector("h4").textContent = "Wobbled off!";
        over.querySelector("p").textContent = "The beam got the better of you. Try small taps instead of big ones.";
        startBtn.textContent = "Climb back up";
        blip(200, 0.2, "sawtooth", 0.035);
      }
    }
    function draw() {
      scene(ctx, W, H, "#eef8ff", "#dff2ff");
      for (var i = 0; i < 6; i++) {
        ctx.strokeStyle = "rgba(21,103,151,0.16)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(60 + i * 130, 0);
        ctx.lineTo(40 + i * 130, H);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffe9bf";
      ctx.fillRect(0, H - 70, W, 70);
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, H - 70);
      ctx.lineTo(W, H - 70);
      ctx.stroke();
      var tilt = state.angle + (state.shake ? Math.sin(state.shake * 40) * state.shake * 0.1 : 0);
      ctx.save();
      ctx.translate(W / 2, H - 120);
      ctx.rotate(tilt);
      ctx.fillStyle = "#b8824f";
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 4;
      ctx.fillRect(-W * 0.44, -7, W * 0.88, 14);
      ctx.strokeRect(-W * 0.44, -7, W * 0.88, 14);
      ctx.strokeStyle = "rgba(124,79,40,0.5)";
      ctx.lineWidth = 2;
      for (var w = -W * 0.4; w < W * 0.4; w += 60) {
        ctx.beginPath();
        ctx.moveTo(w, -4);
        ctx.lineTo(w + 26, 5);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(W / 2, H - 120);
      ctx.rotate(tilt);
      shadow(ctx, 0, -6, 30);
      girl(ctx, 0, -40, 1.02, "balance");
      ctx.restore();
      /* wobble meter */
      var pct = clamp(Math.abs(state.angle) / 0.5, 0, 1);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(W / 2 - 130, 30, 260, 26, 12) : ctx.rect(W / 2 - 130, 30, 260, 26);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pct > 0.8 ? "#e63946" : pct > 0.5 ? "#f78c1f" : "#79c98c";
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(W / 2 - 126, 34, 252 * pct, 18, 9) : ctx.rect(W / 2 - 126, 34, 252 * pct, 18);
      ctx.fill();
      ctx.fillStyle = "#17324a";
      ctx.font = "bold 14px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("WOBBLE", W / 2, 78);
      ctx.textAlign = "left";
      if (state.fall > 0) {
        ctx.fillStyle = "#e63946";
        ctx.font = "900 30px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("WOBBLE!", W / 2, 116);
        ctx.textAlign = "left";
      }
    }
    function loop(now) {
      var dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      if (state.on && onScreen($("#paneBeam"))) {
        state.time -= dt;
        if (state.time <= 0) { state.time = 0; finish(true); }
        var difficulty = 1 + (30 - state.time) * 0.045;
        state.vel += (Math.random() - 0.5) * 1.5 * difficulty * dt;
        state.vel += -state.angle * 1.15 * dt;
        if (state.push && state.push !== 0) {
          state.vel += state.push * 1.35 * dt;
        }
        state.vel *= 0.995;
        state.angle += state.vel * dt;
        state.wobble = Math.abs(state.angle) > 0.35 ? state.wobble + dt : Math.max(0, state.wobble - dt);
        state.shake = Math.abs(state.angle) > 0.38 ? Math.min(1, state.shake + dt) : Math.max(0, state.shake - dt * 2);
        if (Math.abs(state.angle) > 0.5) { state.fall = 1; finish(false); }
        timeEl.textContent = String(Math.ceil(state.time));
        wobbleEl.textContent = state.wobble > 0.1 ? "😬" : "🙂";
      }
      draw();
      raf = requestAnimationFrame(loop);
    }
    function releasePush() { state.push = 0; }
    [leftBtn, rightBtn].forEach(function (btn, i) {
      var dir = i === 0 ? -1 : 1;
      btn.addEventListener("pointerdown", function (e) { e.preventDefault(); push(dir); });
      btn.addEventListener("pointerup", releasePush);
      btn.addEventListener("pointercancel", releasePush);
      btn.addEventListener("pointerleave", releasePush);
    });
    window.addEventListener("pointerup", releasePush);
    window.addEventListener("pointercancel", releasePush);
    window.addEventListener("blur", releasePush);
    steadyBtn.addEventListener("click", function () { state.vel *= 0.4; blip(540, 0.06, "sine", 0.02); });
    startBtn.addEventListener("click", start);
    document.addEventListener("keydown", function (e) {
      if (!$("#paneBeam") || $("#paneBeam").hidden) return;
      if (e.repeat) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { push(-1); e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { push(1); e.preventDefault(); }
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A" || e.key === "ArrowRight" || e.key === "d" || e.key === "D") releasePush();
    });
    reset();
    raf = requestAnimationFrame(loop);
    window.__audreyBeam = { state: state, start: start, push: push, reset: reset };
  })();

  /* ---------- soccer ---------- */
  (function soccerGame() {
    var canvas = $("#soccerCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var W = 760, H = 420;
    var over = $("#soccerOver");
    var startBtn = $("#soccerStart");
    var goalsEl = $("#soccerGoals");
    var shotsEl = $("#soccerShots");
    var bestEl = $("#soccerBest");
    var GOAL = { x: 206, y: 112, w: 348, h: 168 };
    var state = {
      on: false, goals: 0, shots: 0, keeper: 0.5, keeperDir: 1, keeperSpeed: 0.45,
      aim: 0.5, shot: null, message: "", msgLife: 0, keeperDive: 0
    };
    var raf = 0, last = 0;
    bestEl.textContent = store.get("audrey.soccerBest") || "0";
    function reset() {
      state.on = false; state.goals = 0; state.shots = 0; state.shot = null; state.message = ""; state.msgLife = 0; state.keeperDive = 0;
      goalsEl.textContent = "0";
      shotsEl.textContent = "0 / 8";
      draw();
    }
    function start() {
      ensureAudio();
      reset();
      state.on = true;
      over.classList.add("hide");
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
      blip(600, 0.08, "sine", 0.03);
    }
    function finish() {
      state.on = false;
      over.classList.remove("hide");
      var prevBest = parseInt(store.get("audrey.soccerBest"), 10) || 0;
      var b = best("audrey.soccerBest", state.goals);
      bestEl.textContent = String(b);
      over.querySelector("h4").textContent = state.goals === 8 ? "Perfect cup!" : state.goals >= 5 ? "What a striker!" : "Good hustle!";
      over.querySelector("p").textContent = state.goals + " goal" + (state.goals === 1 ? "" : "s") + " out of 8."
        + (state.goals > prevBest && state.goals > 0 ? " New best!" : " Best so far: " + b + ".");
      startBtn.textContent = "Take eight more";
      if (state.goals >= 5) confetti(40);
    }
    function shoot(clientX) {
      if (!state.on || state.shot) return;
      var rect = canvas.getBoundingClientRect();
      var mx = (clientX - rect.left) * (rect.width ? W / rect.width : 1);
      var aim = clamp((mx - GOAL.x) / GOAL.w, 0.08, 0.92);
      state.shots += 1;
      shotsEl.textContent = state.shots + " / 8";
      var keeperGuess = clamp(state.keeper + (Math.random() - 0.5) * 0.34, 0.1, 0.9);
      var saved = Math.abs(keeperGuess - aim) < 0.19;
      state.shot = { aim: aim, keeper: keeperGuess, t: 0, saved: saved, ty: GOAL.y + GOAL.h * (0.18 + Math.random() * 0.34), x: W / 2, y: H - 60 };
      state.keeperDive = keeperGuess;
      blip(320, 0.08, "square", 0.04);
    }
    function settle() {
      var saved = state.shot.saved;
      if (saved) {
        state.message = "Saved!";
        blip(220, 0.14, "sawtooth", 0.03);
      } else {
        state.goals += 1;
        goalsEl.textContent = String(state.goals);
        state.message = pick(["GOAL!", "Top corner!", "Bulging net!", "What a kick!"]);
        confetti(16);
        blip(700, 0.14, "triangle", 0.045);
        blip(950, 0.18, "sine", 0.03);
      }
      state.msgLife = 1.2;
      state.shot = null;
      state.keeperDive = 0;
      if (state.shots >= 8) finish();
    }
    function draw() {
      scene(ctx, W, H, "#dff2ff", "#eaf9e7");
      sun(ctx, W - 70, 60, 26);
      ctx.fillStyle = "#8fd6a2";
      ctx.fillRect(0, H - 130, W, 130);
      ctx.strokeStyle = "#4f9e64";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, H - 130);
      ctx.lineTo(W, H - 130);
      ctx.stroke();
      for (var f = 0; f < 8; f++) flower(ctx, 40 + f * 96, H - 34, f % 2 ? "#ff8fb1" : "#fff");
      /* goal */
      ctx.fillStyle = "rgba(255,255,255,0.32)";
      ctx.fillRect(GOAL.x, GOAL.y, GOAL.w, GOAL.h);
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 6;
      ctx.strokeRect(GOAL.x, GOAL.y, GOAL.w, GOAL.h);
      ctx.strokeStyle = "rgba(23,50,74,0.28)";
      ctx.lineWidth = 2;
      for (var gx = GOAL.x + 24; gx < GOAL.x + GOAL.w; gx += 24) {
        ctx.beginPath(); ctx.moveTo(gx, GOAL.y); ctx.lineTo(gx, GOAL.y + GOAL.h); ctx.stroke();
      }
      for (var gy = GOAL.y + 24; gy < GOAL.y + GOAL.h; gy += 24) {
        ctx.beginPath(); ctx.moveTo(GOAL.x, gy); ctx.lineTo(GOAL.x + GOAL.w, gy); ctx.stroke();
      }
      /* keeper */
      var kx = GOAL.x + 32 + (state.keeperDive || state.keeper) * (GOAL.w - 64);
      var ky = GOAL.y + GOAL.h - 10;
      ctx.save();
      ctx.translate(kx, ky);
      var dive = state.shot ? Math.sin(state.shot.t * Math.PI) * (state.shot.keeper - 0.5) * 90 : 0;
      ctx.rotate(dive * 0.004);
      ctx.fillStyle = "#ffc94d";
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-16, -62, 32, 50, 5) : ctx.rect(-16, -62, 32, 50);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -76, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd9b3";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6b4223";
      ctx.beginPath();
      ctx.arc(0, -79, 14, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffc94d";
      ctx.fillRect(-22, -60, 8, 34);
      ctx.strokeRect(-22, -60, 8, 34);
      ctx.fillRect(14, -60, 8, 34);
      ctx.strokeRect(14, -60, 8, 34);
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-18, -24, 6.5, 0, Math.PI * 2);
      ctx.arc(18, -24, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#17324a";
      ctx.beginPath();
      ctx.arc(-4, -80, 2, 0, Math.PI * 2);
      ctx.arc(4, -80, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -75, 4, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.restore();
      /* aim marker */
      if (state.on) {
        var ax = GOAL.x + state.aim * GOAL.w;
        ctx.save();
        ctx.strokeStyle = "#e63946";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(ax, GOAL.y - 8);
        ctx.lineTo(ax, GOAL.y + GOAL.h + 8);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#e63946";
        ctx.beginPath();
        ctx.moveTo(ax, GOAL.y - 16);
        ctx.lineTo(ax - 7, GOAL.y - 28);
        ctx.lineTo(ax + 7, GOAL.y - 28);
        ctx.closePath();
        ctx.fill();
      }
      /* ball */
      var bx = W / 2, by = H - 58;
      if (state.shot) {
        var t = clamp(state.shot.t, 0, 1);
        bx = (W / 2) + (GOAL.x + state.shot.aim * GOAL.w - W / 2) * t;
        by = (H - 58) + (state.shot.ty - (H - 58)) * t - Math.sin(t * Math.PI) * 70;
        state.shot.x = bx;
        state.shot.y = by;
      }
      shadow(ctx, W / 2, H - 46, 24);
      if (state.shot) {
        for (var tr = 1; tr <= 3; tr++) {
          ctx.fillStyle = "rgba(255,255,255," + (0.4 - tr * 0.1) + ")";
          ctx.beginPath();
          ctx.arc(bx - (bx - W / 2) * 0.045 * tr, by + tr * 4, 13 - tr * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#17324a";
      ctx.beginPath();
      for (var pn = 0; pn < 5; pn++) {
        var pa = (pn / 5) * Math.PI * 2 - Math.PI / 2;
        if (pn === 0) ctx.moveTo(bx + Math.cos(pa) * 6.5, by + Math.sin(pa) * 6.5);
        else ctx.lineTo(bx + Math.cos(pa) * 6.5, by + Math.sin(pa) * 6.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#17324a";
      ctx.lineWidth = 2;
      for (var pn2 = 0; pn2 < 5; pn2++) {
        var pa2 = (pn2 / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(pa2) * 7, by + Math.sin(pa2) * 7);
        ctx.lineTo(bx + Math.cos(pa2) * 13, by + Math.sin(pa2) * 13);
        ctx.stroke();
      }
      /* message */
      if (state.msgLife > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(state.msgLife, 0, 1);
        ctx.font = "900 38px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#fff";
        ctx.strokeText(state.message, W / 2, 100);
        ctx.fillStyle = state.message === "Saved!" ? "#e63946" : "#4f9e64";
        ctx.fillText(state.message, W / 2, 100);
        ctx.restore();
      }
      ctx.fillStyle = "#17324a";
      ctx.font = "bold 15px 'Trebuchet MS', sans-serif";
      ctx.fillText(state.shots + " of 8 shots · tap where you want it to go", 22, 30);
    }
    function loop(now) {
      var dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      if (state.on && onScreen(canvas)) {
        state.keeper += state.keeperDir * state.keeperSpeed * dt;
        if (state.keeper > 0.92) { state.keeper = 0.92; state.keeperDir = -1; }
        if (state.keeper < 0.08) { state.keeper = 0.08; state.keeperDir = 1; }
        if (state.shot) {
          state.shot.t += dt * 1.55;
          if (state.shot.t >= 1) settle();
        }
        if (state.msgLife > 0) state.msgLife -= dt;
        state.aim = (state.aim + dt * 0.22) % 1;
      }
      draw();
      raf = requestAnimationFrame(loop);
    }
    canvas.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      shoot(e.clientX);
    });
    document.addEventListener("keydown", function (e) {
      if (e.code !== "Space" && e.key !== " ") return;
      if (!$("#paneSoccer") || $("#paneSoccer").hidden) return;
      e.preventDefault();
      var box = canvas.getBoundingClientRect();
      shoot(box.left + state.aim * box.width);
    });
    startBtn.addEventListener("click", start);
    reset();
    raf = requestAnimationFrame(loop);
    window.__audreySoccer = { state: state, start: start, shoot: shoot, reset: reset };
  })();


  /* ---------- gym: stick the landing ---------- */
  (function landingGame() {
    var canvas = $("#landCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var W = 740, H = 430;
    var over = $("#landOver"), startBtn = $("#landStart"), hitBtn = $("#landHit");
    var cleanEl = $("#landClean"), wobEl = $("#landWobble"), bestEl = $("#landBest");
    var PX = W / 2, PY = 70, LEN = 262, GY = H - 84;
    var state = { on: false, clean: 0, wob: 0, angle: -0.75, dir: 1, speed: 1.7, flash: 0, msg: "", msgLife: 0, swing: 0 };
    var tol = 0.42, raf = 0, last = 0;
    bestEl.textContent = store.get("audrey.landBest") || "0";

    function reset() {
      state.on = false; state.clean = 0; state.wob = 0; state.angle = -0.75; state.dir = 1;
      state.speed = 1.7; state.flash = 0; state.msg = ""; state.msgLife = 0;
      tol = 0.42;
      cleanEl.textContent = "0 / 8"; wobEl.textContent = "0 / 3";
      draw();
    }
    function start() {
      ensureAudio(); reset(); state.on = true;
      over.classList.add("hide");
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
      blip(560, 0.08, "sine", 0.03);
    }
    function press() {
      if (!state.on) return;
      var dist = Math.abs(state.angle);
      state.flash = 0.45;
      if (dist <= tol) {
        state.clean += 1;
        state.msg = dist <= tol * 0.5 ? "STUCK IT!" : "Stuck, just";
        confetti(dist <= tol * 0.5 ? 14 : 6);
        blip(780 + state.clean * 14, 0.12, "triangle", 0.04);
        tol = Math.max(0.16, tol - 0.032);
      } else {
        state.wob += 1;
        state.msg = dist < 1.1 ? "Wobble!" : "Over-rotated!";
        blip(210, 0.16, "sawtooth", 0.03);
      }
      state.msgLife = 1;
      state.speed += 0.1;
      cleanEl.textContent = state.clean + " / 8";
      wobEl.textContent = state.wob + " / 3";
      if (state.clean >= 8 || state.wob >= 3) finish();
    }
    function finish() {
      state.on = false;
      var b = best("audrey.landBest", state.clean);
      bestEl.textContent = String(b);
      over.classList.remove("hide");
      over.querySelector("h4").textContent = state.clean >= 8 ? "Every landing stuck!" : "Chalk up!";
      over.querySelector("p").textContent = state.clean + " of 8 landings, " + state.wob
        + " wobbles. Your best is " + b + ". The green patch shrinks every time.";
      startBtn.textContent = "Swing again";
      if (state.clean >= 6) confetti(34);
    }
    function draw() {
      scene(ctx, W, H, "#eef8ff", "#d7ecff");
      ctx.fillStyle = "#cfe9ff";
      ctx.fillRect(0, GY + 18, W, H - GY - 18);
      ctx.strokeStyle = "#17324a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, GY + 18); ctx.lineTo(W, GY + 18); ctx.stroke();
      /* mat */
      var matW = 190 + tol * 160;
      ctx.fillStyle = "#79c98c"; ctx.strokeStyle = "#17324a";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(PX - matW / 2, GY + 4, matW, 16, 6);
      else ctx.rect(PX - matW / 2, GY + 4, matW, 16);
      ctx.fill(); ctx.stroke();
      /* frame */
      ctx.strokeStyle = "#17324a"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(PX - 96, PY); ctx.lineTo(PX + 96, PY); ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(PX - 70, PY); ctx.lineTo(PX - 70, 14); ctx.moveTo(PX + 70, PY); ctx.lineTo(PX + 70, 14); ctx.stroke();
      /* rope + gymnast */
      var gx = PX + Math.sin(state.angle) * LEN;
      var gy = PY + Math.cos(state.angle) * LEN;
      ctx.strokeStyle = "#4b6b82"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(PX, PY); ctx.lineTo(gx, gy); ctx.stroke();
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(-state.angle * 0.8);
      ctx.scale(1.7, 1.7);
      ctx.fillStyle = "#ff8fb1"; ctx.strokeStyle = "#17324a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-7, -16, 14, 22, 5) : ctx.rect(-7, -16, 14, 22);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd9b3";
      ctx.beginPath(); ctx.arc(0, -24, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#6b4223";
      ctx.beginPath(); ctx.arc(0, -25, 9, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#17324a"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(-17, -24); ctx.moveTo(6, -14); ctx.lineTo(17, -22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5, 6); ctx.lineTo(-9, 20); ctx.moveTo(5, 6); ctx.lineTo(9, 20); ctx.stroke();
      ctx.restore();
      /* guide */
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = "rgba(23,50,74,0.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(PX, PY); ctx.lineTo(PX, GY + 6); ctx.stroke();
      ctx.setLineDash([]);
      if (state.msgLife > 0) {
        ctx.save(); ctx.globalAlpha = clamp(state.msgLife, 0, 1);
        ctx.font = "900 30px 'Arial Black', sans-serif"; ctx.textAlign = "center";
        ctx.lineWidth = 7; ctx.strokeStyle = "#fff"; ctx.strokeText(state.msg, W / 2, 54);
        ctx.fillStyle = state.msg.indexOf("Sk") === 0 ? "#3a7a4c" : "#c23368";
        ctx.fillText(state.msg, W / 2, 54); ctx.restore();
      }
      ctx.fillStyle = "#17324a"; ctx.font = "bold 14px 'Trebuchet MS', sans-serif";
      ctx.fillText("Press when she is over the green mat", 20, 26);
    }
    function loop(now) {
      var dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      if (state.on && onScreen(canvas)) {
        state.angle += state.dir * state.speed * dt;
        if (state.angle > 1.15) { state.angle = 1.15; state.dir = -1; }
        if (state.angle < -1.15) { state.angle = -1.15; state.dir = 1; }
        if (state.msgLife > 0) state.msgLife -= dt;
        if (state.flash > 0) state.flash -= dt;
      }
      draw();
      raf = requestAnimationFrame(loop);
    }
    canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); press(); });
    document.addEventListener("keydown", function (e) {
      if (e.key !== " " && e.code !== "Space") return;
      if (!state.on || !onScreen(canvas)) return;
      e.preventDefault(); press();
    });
    startBtn.addEventListener("click", start);
    hitBtn.addEventListener("click", press);
    reset();
    raf = requestAnimationFrame(loop);
  })();

  /* ---------- gym: leaping horse ---------- */
  (function horseGame() {
    var canvas = $("#horseCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var W = 740, H = 430;
    var over = $("#horseOver"), startBtn = $("#horseStart"), jumpBtn = $("#horseJump");
    var distEl = $("#horseDist"), railEl = $("#horseRail"), bestEl = $("#horseBest");
    var GY = H - 58, EDGE = 118;
    var state = { on: false, dist: 0, rails: 0, y: 0, vy: 0, speed: 3.1, world: 0, msg: "", msgLife: 0, invuln: 0, jumping: false };
    var ground = [], raf = 0, last = 0;
    bestEl.textContent = store.get("audrey.horseBest") || "0";

    function seed() {
      ground = [];
      for (var i = 0; i < 3; i++) ground.push({ x: W * 0.5 + i * 210, kind: i % 2 ? "water" : "hay", hit: false });
    }
    function reset() {
      state.on = false; state.dist = 0; state.rails = 0; state.y = 0; state.vy = 0;
      state.speed = 3.1; state.world = 0; state.msg = ""; state.msgLife = 0; state.invuln = 0;
      distEl.textContent = "0"; railEl.textContent = "0 / 3";
      seed(); draw();
    }
    function start() {
      ensureAudio(); reset(); state.on = true;
      over.classList.add("hide");
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
      blip(520, 0.09, "sine", 0.03);
    }
    function jump() {
      if (!state.on || state.y > 0.5) return;
      state.vy = -13.4;
      state.jumping = true;
      blip(660, 0.09, "triangle", 0.03);
    }
    function finish(clear) {
      state.on = false;
      var score = Math.floor(state.dist);
      var b = best("audrey.horseBest", score);
      bestEl.textContent = String(b);
      over.classList.remove("hide");
      over.querySelector("h4").textContent = clear ? "Clear round!" : "Rails down";
      over.querySelector("p").textContent = clear
        ? "You jumped " + score + " metres with " + state.rails + " rails down. That is a clear round — best " + b + " m."
        : state.dist.toFixed(0) + " metres before three rails went down. Best " + b + " m. Deep breath, ride again.";
      startBtn.textContent = "Ride again";
      if (clear) confetti(36);
    }
    function draw() {
      scene(ctx, W, H, "#e9f7ff", "#cfeaff");
      sun(ctx, W - 64, 104, 22);
      ctx.fillStyle = "#bfe6ff"; ctx.fillRect(0, GY - 26, W, 30);
      /* ground */
      ctx.fillStyle = "#79c98c"; ctx.fillRect(0, GY, W, H - GY);
      ctx.strokeStyle = "#17324a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, GY); ctx.lineTo(W, GY); ctx.stroke();
      ctx.fillStyle = "rgba(23,50,74,0.18)";
      for (var gx = -((state.world * 1.0) % 60); gx < W; gx += 60) ctx.fillRect(gx, GY + 10, 22, 4);
      /* obstacles */
      ground.forEach(function (o) {
        if (o.kind === "hay") {
          ctx.fillStyle = "#ffe28a"; ctx.strokeStyle = "#17324a"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.rect(o.x, GY - 34, 34, 34); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(o.x, GY - 20); ctx.lineTo(o.x + 34, GY - 20); ctx.moveTo(o.x + 17, GY - 34); ctx.lineTo(o.x + 17, GY); ctx.stroke();
        } else {
          ctx.fillStyle = "#96d3f7"; ctx.strokeStyle = "#17324a"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(o.x + 26, GY + 4, 30, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      });
      /* horse */
      var hx = EDGE, hy = GY - 6 + state.y;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(1.25, 1.25);
      ctx.strokeStyle = "#17324a"; ctx.lineWidth = 2.8;
      ctx.fillStyle = "#a9713f";
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-34, -40, 62, 28, 12) : ctx.rect(-34, -40, 62, 28); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, -38); ctx.lineTo(38, -58); ctx.lineTo(48, -56); ctx.lineTo(42, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#7c4f28";
      ctx.beginPath(); ctx.moveTo(30, -58); ctx.lineTo(34, -68); ctx.lineTo(40, -58); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#17324a";
      ctx.beginPath(); ctx.arc(34, -52, 2.4, 0, Math.PI * 2); ctx.fill();
      var legFat = Math.sin(state.world * 0.35) * (state.y > 0.5 ? 10 : 0);
      ctx.strokeStyle = "#7c4f28"; ctx.lineWidth = 5;
      [-22, -8, 14, 24].forEach(function (lx, i) {
        ctx.beginPath(); ctx.moveTo(lx, -14);
        ctx.lineTo(lx + (i % 2 ? legFat : -legFat), 6); ctx.stroke();
      });
      ctx.strokeStyle = "#17324a"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-34, -36); ctx.quadraticCurveTo(-52, -30, -48, -12); ctx.stroke();
      ctx.restore();
      if (state.invuln > 0 && Math.floor(state.invuln * 10) % 2 === 0) {
        ctx.globalAlpha = 0.5; ctx.fillStyle = "#c23368";
        ctx.beginPath(); ctx.rect(hx - 38, hy - 70, 90, 80); ctx.fill(); ctx.globalAlpha = 1;
      }
      if (state.msgLife > 0) {
        ctx.save(); ctx.globalAlpha = clamp(state.msgLife, 0, 1);
        ctx.font = "900 28px 'Arial Black', sans-serif"; ctx.textAlign = "center";
        ctx.lineWidth = 7; ctx.strokeStyle = "#fff"; ctx.strokeText(state.msg, W / 2, 50);
        ctx.fillStyle = "#c23368"; ctx.fillText(state.msg, W / 2, 50); ctx.restore();
      }
      ctx.fillStyle = "#17324a"; ctx.font = "bold 14px 'Trebuchet MS', sans-serif";
      ctx.fillText("Space, ↑, the button, or tap to jump · clear 500 m", 20, 26);
      ctx.textAlign = "right";
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#17324a"; ctx.lineWidth = 4;
      ctx.font = "900 22px 'Arial Black', sans-serif";
      ctx.strokeText(Math.floor(state.dist) + " m", W - 18, 32);
      ctx.fillText(Math.floor(state.dist) + " m", W - 18, 32);
      ctx.textAlign = "left";
    }
    function loop(now) {
      var dt = Math.min(0.05, (now - last) / 1000) || 0.016;
      last = now;
      if (state.on && onScreen(canvas)) {
        var step = dt * 60;
        state.vy += 0.62 * step;
        state.y += state.vy * step;
        if (state.y > 0) { state.y = 0; state.vy = 0; state.jumping = false; }
        state.speed += dt * 0.22;
        state.world += state.speed * step;
        state.dist += state.speed * 0.16 * step;
        distEl.textContent = String(Math.floor(state.dist));
        if (state.invuln > 0) state.invuln -= dt;
        if (state.msgLife > 0) state.msgLife -= dt;
        ground.forEach(function (o) {
          o.x -= state.speed * step;
          var hitBox = state.y > -26;
          if (!o.hit && hitBox && o.x < EDGE + 30 && o.x + 34 > EDGE - 26) {
            o.hit = true;
            if (state.invuln <= 0) {
              state.rails += 1; state.invuln = 1.1; state.msg = "Rail down!"; state.msgLife = 1.1;
              railEl.textContent = state.rails + " / 3";
              blip(200, 0.18, "sawtooth", 0.035);
              if (state.rails >= 3) finish(false);
            }
          }
        });
        ground = ground.filter(function (o) { return o.x > -70; });
        var far = ground.length ? ground[ground.length - 1].x : W;
        if (far < W + 60) ground.push({ x: far + 150 + Math.random() * 130, kind: Math.random() < 0.55 ? "hay" : "water", hit: false });
        if (state.dist >= 500) finish(true);
      }
      draw();
      raf = requestAnimationFrame(loop);
    }
    canvas.addEventListener("pointerdown", function (e) { e.preventDefault(); jump(); });
    document.addEventListener("keydown", function (e) {
      if (e.key !== " " && e.code !== "Space" && e.key !== "ArrowUp" && e.code !== "ArrowUp") return;
      if (!state.on || !onScreen(canvas)) return;
      e.preventDefault(); jump();
    });
    startBtn.addEventListener("click", start);
    jumpBtn.addEventListener("click", jump);
    reset();
    raf = requestAnimationFrame(loop);
  })();

  /* ---------- gym: floor routine ---------- */
  (function floorGame() {
    var canvas = $("#floorCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var W = 740, H = 430;
    var over = $("#floorOver"), startBtn = $("#floorStart");
    var levelEl = $("#floorLevel"), livesEl = $("#floorLives"), bestEl = $("#floorBest");
    var pads = $$("[data-move]");
    var NAMES = ["Roll", "Leap", "Spin", "Splits"];
    var state = { on: false, level: 0, lives: 3, seq: [], input: 0, demo: -1, accept: false, msg: "", msgLife: 0, flash: -1, flashT: 0, raf: 0 };
    var matRects = [], timers = [];
    bestEl.textContent = store.get("audrey.floorBest") || "0";

    function mats() {
      matRects = [];
      for (var i = 0; i < 4; i++) matRects.push({ x: 70 + i * 160, y: H - 150, w: 124, h: 118 });
    }
    function clearTimers() { timers.forEach(function (t) { clearTimeout(t); }); timers = []; }
    function reset() {
      clearTimers();
      state.on = false; state.level = 0; state.lives = 3; state.seq = []; state.input = 0;
      state.demo = -1; state.accept = false; state.msg = ""; state.flash = -1;
      levelEl.textContent = "0"; livesEl.textContent = "3";
      draw();
    }
    function start() {
      ensureAudio(); reset(); state.on = true;
      over.classList.add("hide");
      state.seq = [];
      nextBeat();
    }
    function nextBeat() {
      state.level += 1;
      state.input = 0;
      state.accept = false;
      levelEl.textContent = String(state.level);
      state.seq.push(rand(4));
      demo();
    }
    function demo() {
      clearTimers();
      state.msg = "Watch…"; state.msgLife = 2.4;
      state.seq.forEach(function (m, i) {
        timers.push(setTimeout(function () {
          state.demo = m; state.flashT = 0.4; blip(420 + m * 90, 0.1, "triangle", 0.03);
          timers.push(setTimeout(function () { state.demo = -1; }, 340));
        }, 420 + i * 520));
      });
      timers.push(setTimeout(function () {
        state.accept = true; state.msg = "Your turn"; state.msgLife = 1.6;
      }, 520 + state.seq.length * 520));
    }
    function wrong() {
      state.lives -= 1;
      livesEl.textContent = String(state.lives);
      state.accept = false;
      state.msg = "Oops — watch again"; state.msgLife = 1.6;
      blip(190, 0.2, "sawtooth", 0.04);
      state.input = 0;
      if (state.lives <= 0) { finish(false); return; }
      clearTimers();
      timers.push(setTimeout(demo, 900));
    }
    function hit(m) {
      if (!state.on || !state.accept) return;
      state.flash = m; state.flashT = 0.35;
      if (state.seq[state.input] !== m) { wrong(); return; }
      state.input += 1;
      blip(620 + m * 60, 0.08, "sine", 0.03);
      if (state.input >= state.seq.length) {
        state.accept = false;
        confetti(6);
        if (state.level >= 8) { finish(true); return; }
        state.msg = "Beat " + state.level + " held"; state.msgLife = 1.2;
        clearTimers();
        timers.push(setTimeout(nextBeat, 950));
      }
    }
    function finish(won) {
      state.on = false; state.accept = false; clearTimers();
      var b = best("audrey.floorBest", state.level);
      bestEl.textContent = String(b);
      over.classList.remove("hide");
      over.querySelector("h4").textContent = won ? "Ten from the judges!" : "The routine breaks";
      over.querySelector("p").textContent = won
        ? "Eight beats, all of them. That is a perfect routine and a new best of " + b + "."
        : "You held " + state.level + " beats. Best so far: " + b + ". Watch the mats, then copy them.";
      startBtn.textContent = "Start another routine";
      if (won) confetti(40);
    }
    function draw() {
      scene(ctx, W, H, "#f4fbff", "#dbeefc");
      ctx.fillStyle = "#cfe9ff"; ctx.fillRect(0, H - 40, W, 40);
      ctx.font = "bold 14px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#17324a";
      ctx.fillText("Copy the mats in order with 1-4, the pads, or a tap", 22, 30);
      matRects.forEach(function (r, i) {
        var hot = state.demo === i || state.flash === i;
        ctx.fillStyle = hot ? "#ffe28a" : "#fff";
        ctx.strokeStyle = "#17324a"; ctx.lineWidth = hot ? 6 : 3.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(r.x, r.y, r.w, r.h, 12);
        else ctx.rect(r.x, r.y, r.w, r.h);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = hot ? "#17324a" : "#4b6b82";
        ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + 46, 26, 0, Math.PI * 2);
        if (hot) { ctx.fillStyle = "#ff8fb1"; ctx.fill(); ctx.strokeStyle = "#17324a"; ctx.stroke(); }
        ctx.fillStyle = "#17324a";
        ctx.font = "900 26px 'Arial Black', sans-serif"; ctx.textAlign = "center";
        ctx.fillText(String(i + 1), r.x + r.w / 2, r.y + 55);
        ctx.font = "bold 14px 'Trebuchet MS', sans-serif";
        ctx.fillText(NAMES[i], r.x + r.w / 2, r.y + 92);
        ctx.textAlign = "left";
      });
      if (state.msgLife > 0) {
        ctx.save(); ctx.globalAlpha = clamp(state.msgLife, 0, 1);
        ctx.font = "900 26px 'Arial Black', sans-serif"; ctx.textAlign = "center";
        ctx.lineWidth = 7; ctx.strokeStyle = "#fff"; ctx.strokeText(state.msg, W / 2, 70);
        ctx.fillStyle = state.msg === "Oops — watch again" ? "#c23368" : "#2a6f97";
        ctx.fillText(state.msg, W / 2, 70); ctx.restore();
      }
    }
    function loop() {
      if (state.msgLife > 0) state.msgLife -= 0.016;
      if (state.flashT > 0) { state.flashT -= 0.016; if (state.flashT <= 0) state.flash = -1; }
      draw();
      state.raf = requestAnimationFrame(loop);
    }
    canvas.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      var box = canvas.getBoundingClientRect();
      var x = (e.clientX - box.left) * (W / box.width);
      var y = (e.clientY - box.top) * (H / box.height);
      matRects.forEach(function (r, i) {
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit(i);
      });
    });
    document.addEventListener("keydown", function (e) {
      var n = ["1", "2", "3", "4"].indexOf(e.key);
      if (n < 0) return;
      if (!state.on || !onScreen(canvas)) return;
      e.preventDefault(); hit(n);
    });
    pads.forEach(function (pad) {
      pad.addEventListener("click", function () { hit(Number(pad.getAttribute("data-move")) - 1); });
    });
    startBtn.addEventListener("click", start);
    mats();
    reset();
    loop();
  })();

  /* ---------- would you rather ---------- */
  (function rather() {
    var say = $("#ratherSay");
    if (!say) return;
    var PAIRS = [
      ["Breathe underwater", "Talk to animals"],
      ["Be a famous gymnast", "Be a famous singer"],
      ["Never lose a race", "Never come last at a fair"],
      ["Own a flying horse", "Own a talking dog"],
      ["Have chalk hands forever", "Have springy legs forever"],
      ["Do a perfect routine once", "Do a wobbly one every day"],
      ["Have a gym in your garden", "Have a circus in your street"],
      ["Be the ribbon champion", "Be the beam champion"]
    ];
    var order = PAIRS.slice(), idx = 0, a = 0, b = 0, locked = false;
    var countEl = $("#ratherCount"), tallyEl = $("#ratherTally");
    var pickA = $("#pickA"), pickB = $("#pickB");
    function paint() {
      var pair = order[idx % order.length];
      $("#pickAText").textContent = pair[0];
      $("#pickBText").textContent = pair[1];
      countEl.textContent = "Card " + ((idx % order.length) + 1) + " of " + order.length;
      tallyEl.textContent = "A " + a + " · B " + b;
      pickA.setAttribute("aria-pressed", "false");
      pickB.setAttribute("aria-pressed", "false");
      locked = false;
      say.textContent = "Press A or B, or tap a card.";
    }
    function choose(which) {
      if (locked) return;
      locked = true;
      if (which === "A") { a += 1; pickA.setAttribute("aria-pressed", "true"); }
      else { b += 1; pickB.setAttribute("aria-pressed", "true"); }
      tallyEl.textContent = "A " + a + " · B " + b;
      say.textContent = pick(["Loud answer. No notes.", "The judges agree.", "Bold. Very bold.", "That is a real field-day choice."]);
      blip(680, 0.07, "sine", 0.03);
    }
    pickA.addEventListener("click", function () { choose("A"); });
    pickB.addEventListener("click", function () { choose("B"); });
    $("#ratherNext").addEventListener("click", function () { idx += 1; paint(); });
    $("#ratherReset").addEventListener("click", function () { idx = 0; a = 0; b = 0; paint(); });
    document.addEventListener("keydown", function (e) {
      if (!onScreen($("#rather"))) return;
      var tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      var k = e.key.toLowerCase();
      if (k === "a") choose("A");
      else if (k === "b") choose("B");
    });
    paint();
  })();

  /* ---------- picture viewer ---------- */
  (function viewer() {
    var dlg = $("#viewer");
    if (!dlg || !dlg.showModal) return;
    var img = $("#viewerImg"), cap = $("#viewerCap"), title = $("#viewerTitle");
    function open(btn) {
      img.src = btn.getAttribute("data-lightbox") || "";
      img.alt = btn.getAttribute("data-alt") || "";
      cap.textContent = btn.getAttribute("data-caption") || "";
      title.textContent = btn.getAttribute("data-caption") || "Picture";
      dlg.showModal();
    }
    document.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest("[data-lightbox]") : null;
      if (!btn) return;
      e.preventDefault(); open(btn);
    });
    $("#viewerClose").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", function () { img.removeAttribute("src"); img.alt = ""; });
  })();

  /* ---------- tabs ---------- */
  (function tabs() {
    var tabs = $$(".gtab");
    function show(i) {
      tabs.forEach(function (tab, idx) {
        var on = idx === i;
        tab.setAttribute("aria-selected", on ? "true" : "false");
        var pane = $("#" + tab.getAttribute("aria-controls"));
        if (pane) pane.hidden = !on;
      });
      var pane = $("#" + tabs[i].getAttribute("aria-controls"));
      if (pane) {
        var top = pane.getBoundingClientRect().top + window.scrollY - 100;
        if (pane.getBoundingClientRect().top < 0) window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
      }
      blip(660, 0.05, "sine", 0.025);
    }
    tabs.forEach(function (tab, i) { tab.addEventListener("click", function () { show(i); }); });
  })();

  /* ---------- books ---------- */
  (function books() {
    var pages = $$(".page");
    if (!pages.length) return;
    var shelf = $$(".shelf [data-book]");
    var prev = $("#bookPrev");
    var next = $("#bookNext");
    var readBtn = $("#bookRead");
    var count = $("#readerCount");
    var mark = $("#bookMark");
    var speaking = false;
    var token = 0;
    var book = parseInt(store.get("audrey.book"), 10) || 0;
    if (book < 0 || book > 2) book = 0;
    var page = parseInt(store.get("audrey.page." + book), 10);
    if (isNaN(page)) page = parseInt(store.get("audrey.page"), 10) || 0;
    var bookPages = pages.filter(function (p) { return Number(p.dataset.book) === book; });
    if (page >= bookPages.length || page < 0) page = 0;

    function stop() {
      token += 1;
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch {} }
      speaking = false;
      readBtn.setAttribute("aria-pressed", "false");
      readBtn.textContent = "🔊 Read to me";
    }
    function say() {
      if (!window.SpeechSynthesisUtterance || !window.speechSynthesis) { readBtn.textContent = "Reading unavailable"; return; }
      stop();
      var my = ++token;
      var text = bookPages[page].querySelector(".page-text").textContent.replace(/\s+/g, " ").trim();
      speaking = true;
      readBtn.setAttribute("aria-pressed", "true");
      readBtn.textContent = "⏹ Stop";
      speakLong(text, 0.95, 1.05, function () { return my === token; }, function () {
        if (my !== token) return;
        speaking = false;
        readBtn.setAttribute("aria-pressed", "false");
        readBtn.textContent = "🔊 Read to me";
      });
    }
    function render() {
      pages.forEach(function (p) {
        var on = Number(p.dataset.book) === book && Number(p.dataset.page) === page;
        p.classList.toggle("on", on);
        if (on) p.removeAttribute("hidden"); else p.setAttribute("hidden", "");
      });
      shelf.forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.book) === book ? "true" : "false"); });
      count.textContent = "Page " + (page + 1) + " of " + bookPages.length;
      prev.disabled = page === 0;
      next.textContent = page === bookPages.length - 1 ? "Back to page 1 ↺" : "Next →";
      mark.textContent = "Saved · book " + (book + 1) + ", page " + (page + 1);
      store.set("audrey.book", String(book));
      store.set("audrey.page", String(page));
      store.set("audrey.page." + book, String(page));
      stop();
    }
    function choose(i) {
      book = i;
      page = parseInt(store.get("audrey.page." + i), 10) || 0;
      bookPages = pages.filter(function (p) { return Number(p.dataset.book) === book; });
      if (page >= bookPages.length) page = 0;
      render();
      blip(580, 0.05, "sine", 0.025);
    }
    shelf.forEach(function (btn) { btn.addEventListener("click", function () { choose(Number(btn.dataset.book)); }); });
    prev.addEventListener("click", function () { if (page > 0) { page -= 1; render(); } });
    next.addEventListener("click", function () {
      if (page === bookPages.length - 1) { page = 0; render(); return; }
      page += 1;
      render();
    });
    readBtn.addEventListener("click", function () { if (speaking) stop(); else say(); });
    window.addEventListener("pagehide", stop);
    render();
    window.__audreyBooks = { choose: choose, save: function () { store.set("audrey.page." + book, String(page)); }, state: function () { return { book: book, page: page }; } };
  })();

  /* ---------- songs ---------- */
  (function songs() {
    var playing = { november: false, pumpkin: false };
    var timers = {};
    function stopSong(which) {
      playing[which] = false;
      if (timers[which]) { window.clearInterval(timers[which]); timers[which] = 0; }
      var btn = $("#play" + which.charAt(0).toUpperCase() + which.slice(1));
      if (btn) { btn.setAttribute("aria-pressed", "false"); btn.textContent = which === "pumpkin" ? "▶ Play Pumpkin Rock" : "▶ Play the tune"; }
    }
    function startSong(which) {
      if (playing[which]) { stopSong(which); return; }
      var ac = ensureAudio();
      if (!ac) return;
      if (!soundOn) { soundOn = true; updateSound(); store.set("audrey.sound", "on"); }
      playing[which] = true;
      var btn = $("#play" + which.charAt(0).toUpperCase() + which.slice(1));
      if (btn) { btn.setAttribute("aria-pressed", "true"); btn.textContent = "⏹ Stop the tune"; }
      var step = 0;
      var november = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23, 261.63, 329.63, 392, 523.25, 493.88, 392, 329.63, 293.66];
      var pumpkin = [164.81, 164.81, 196, 164.81, 220, 196, 164.81, 246.94, 164.81, 164.81, 196, 220, 246.94, 220, 196, 164.81];
      function tick() {
        if (!playing[which]) return;
        var t = ac.currentTime + 0.02;
        if (which === "november") {
          var n = november[step % november.length];
          tone(n, t, 0.5, "triangle", 0.035);
          if (step % 4 === 0) tone(n * 0.5, t, 0.9, "sine", 0.03);
        } else {
          var p = pumpkin[step % pumpkin.length];
          tone(p, t, 0.16, "square", 0.035);
          tone(p * 2, t, 0.1, "sawtooth", 0.012);
          if (step % 2 === 0) tone(82.41, t, 0.1, "triangle", 0.05);
        }
        step += 1;
      }
      tick();
      timers[which] = window.setInterval(tick, which === "november" ? 430 : 210);
    }
    var playPumpkin = $("#playPumpkin");
    if (playPumpkin) playPumpkin.addEventListener("click", function () { startSong("pumpkin"); });
    $("#openPumpkin").addEventListener("click", function () {
      var d = $("#lyricsPumpkin");
      d.open = true;
      d.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    });
    window.__audreySongs = { start: startSong, stop: stopSong, playing: playing };
  })();

  /* ---------- coloring ---------- */
  (function coloring() {
    var paint = $("#paintCanvas");
    if (!paint) return;
    var pctx = paint.getContext("2d");
    var PW = paint.width, PH = paint.height;
    var lineArt = $("#lineArt");
    var swatches = $$(".swatch");
    var eraserBtn = $("#eraserBtn");
    var color = "#e63946";
    var size = 20;
    var erasing = false;
    var drawing = false;
    var lastPoint = null;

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
      pctx.lineWidth = erasing ? size * 2.1 : size;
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
      if (paint.setPointerCapture && e.pointerId !== undefined) { try { paint.setPointerCapture(e.pointerId); } catch (err) {} }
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
    $$("[data-size]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        size = parseInt(btn.getAttribute("data-size"), 10) || 20;
        $$("[data-size]").forEach(function (el) { el.setAttribute("aria-pressed", el === btn ? "true" : "false"); });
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
      var opts = swatches.filter(function (el) { return el.getAttribute("data-color") !== color; });
      var chosen = pick(opts.length ? opts : swatches);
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
      if (lineArt && lineArt.complete && lineArt.naturalWidth) { try { c.drawImage(lineArt, 0, 0, PW, PH); } catch {} }
      try { c.drawImage(paint, 0, 0); } catch {}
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

  /* ---------- colored-page modal ---------- */
  (function modal() {
    var box = $("#colorModal");
    var big = $("#colorBig");
    var thumb = $("#coloredThumb");
    var close = $("#colorClose");
    var lastFocus = null;
    if (!box || !thumb) return;
    function open() {
      big.src = thumb.src;
      big.alt = thumb.alt;
      lastFocus = document.activeElement;
      box.classList.add("open");
      box.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      close.focus();
      blip(760, 0.06, "sine", 0.03);
    }
    function shut() {
      box.classList.remove("open");
      box.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    [$("#showColored"), $("#showColored2")].forEach(function (el) { if (el) el.addEventListener("click", open); });
    close.addEventListener("click", shut);
    box.addEventListener("click", function (e) { if (e.target === box) shut(); });
    document.addEventListener("keydown", function (e) {
      if (!box.classList.contains("open")) return;
      if (e.key === "Escape") shut();
    });
  })();
})();

/* ---------- theme + music toggles ---------- */
(function toggles() {
  var themeBtn = document.getElementById("themeBtn");
  var themeIcon = document.getElementById("themeIcon");
  var root = document.documentElement;
  function paintTheme() {
    var dark = root.dataset.theme === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeIcon.textContent = dark ? "☀️" : "🌙";
    if (themeWord) themeWord.textContent = dark ? "Light" : "Dark";
  }
  try {
    var saved = localStorage.getItem("audrey.theme");
    root.dataset.theme = saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  } catch { root.dataset.theme = "light"; }
  paintTheme();
  themeBtn.addEventListener("click", function () {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("audrey.theme", root.dataset.theme); } catch {}
    paintTheme();
  });

  var musicBtn = document.getElementById("musicBtn");
  var musicIcon = document.getElementById("musicIcon");
  var musicWord = document.getElementById("musicWord");
  var track = document.getElementById("music");
  function paintMusic() {
    var on = track.paused ? false : true;
    musicBtn.setAttribute("aria-pressed", String(on));
    musicBtn.setAttribute("aria-label", on ? "Pause Pumpkin Rock and Roll" : "Play Pumpkin Rock and Roll");
    musicIcon.textContent = on ? "🔊" : "🔇";
    musicWord.textContent = on ? "Music on" : "Music off";
  }
  paintMusic();
  musicBtn.addEventListener("click", function () {
    if (track.paused) { track.play().catch(function () {}); } else { track.pause(); }
  });
  track.addEventListener("play", paintMusic);
  track.addEventListener("pause", paintMusic);
})();
