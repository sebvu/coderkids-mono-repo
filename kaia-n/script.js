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
  var rand = function (n) { return Math.floor(Math.random() * n); };
  var pick = function (arr) { return arr[rand(arr.length)]; };
  var clamp = function (v, min, max) { return Math.max(min, Math.min(max, v)); };
  var SVGNS = "http://www.w3.org/2000/svg";
  function svgNS(tag, attrs) {
    var node = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  var store = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch (e) {}
    }
  };

  /* ---------------- sound ---------------- */
  var audio = null;
  var soundOn = store.get("kaia.sound") === "on";
  var soundBtn = $("#soundBtn");

  function ensureAudio() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try { audio = new AC(); } catch (e) { audio = null; }
      }
    }
    if (audio && audio.state === "suspended" && audio.resume) {
      try { audio.resume(); } catch (e) {}
    }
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
    } catch (e) {
      return null;
    }
  }

  function chirp(freq, dur, type, vol) {
    if (!soundOn) return;
    var ac = ensureAudio();
    if (!ac) return;
    tone(freq, ac.currentTime + 0.005, dur || 0.12, type, vol || 0.05);
  }

  function twinkle() {
    chirp(880, 0.1, "sine", 0.045);
    window.setTimeout(function () { chirp(1174.66, 0.14, "sine", 0.04); }, 90);
  }

  function updateSoundButton() {
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");
    soundBtn.textContent = soundOn ? "🔊 Sound on" : "🔇 Sound off";
  }

  updateSoundButton();
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    updateSoundButton();
    store.set("kaia.sound", soundOn ? "on" : "off");
    if (soundOn) {
      ensureAudio();
      twinkle();
    }
  });

  /* ---------------- confetti ---------------- */
  var confettiColors = ["#ff5252", "#2f80ed", "#35c759", "#ffd93d", "#9b5de5", "#ff9f1c", "#ff8fa3"];
  function burstConfetti(count) {
    for (var i = 0; i < count; i++) {
      var piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = (Math.random() * 100).toFixed(2) + "vw";
      piece.style.background = pick(confettiColors);
      piece.style.animationDelay = (Math.random() * 0.25).toFixed(2) + "s";
      piece.style.animationDuration = (1.2 + Math.random() * 0.9).toFixed(2) + "s";
      piece.style.transform = "rotate(" + rand(360) + "deg)";
      if (rand(3) === 0) piece.style.borderRadius = "50%";
      document.body.appendChild(piece);
      window.setTimeout(function (el) {
        return function () { if (el.parentNode) el.parentNode.removeChild(el); };
      }(piece), 2400);
    }
  }

  /* ---------------- story reader ---------------- */
  (function storyReader() {
    var chapters = $$(".chapter");
    var dots = $("#chapterDots");
    var prevBtn = $("#prevChapter");
    var nextBtn = $("#nextChapter");
    var readBtn = $("#readBtn");
    var countEl = $("#chapterCount");
    var titleEl = $("#chapterTitle");
    var bookmark = $("#bookmark");
    if (!chapters.length || !dots) return;

    var page = 0;
    var saved = parseInt(store.get("kaia.page"), 10);
    if (!isNaN(saved) && saved >= 0 && saved < chapters.length) page = saved;
    var speaking = false;
    var readToken = 0;

    function chapterText() {
      return chapters[page].textContent.replace(/\s+/g, " ").trim();
    }

    function stopReading() {
      readToken += 1;
      if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      speaking = false;
      readBtn.setAttribute("aria-pressed", "false");
      readBtn.textContent = "🔊 Read to me";
    }

    function startReading() {
      if (!("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) {
        readBtn.textContent = "Reading is not available";
        return;
      }
      try { window.speechSynthesis.cancel(); } catch (e) {}
      var token = ++readToken;
      speaking = true;
      readBtn.setAttribute("aria-pressed", "true");
      readBtn.textContent = "⏹ Stop reading";
      speakLong(chapterText(), 0.95, 1.05, function () { return token === readToken; }, function () {
        if (token !== readToken) return;
        speaking = false;
        readBtn.setAttribute("aria-pressed", "false");
        readBtn.textContent = "🔊 Read to me";
      });
    }

    function bookmarkLabel() {
      bookmark.textContent = "Bookmarked · chapter " + (page + 1);
    }

    function showPage(index) {
      page = clamp(index, 0, chapters.length - 1);
      chapters.forEach(function (chapter, i) {
        var on = i === page;
        chapter.classList.toggle("on", on);
        if (on) chapter.removeAttribute("hidden");
        else chapter.setAttribute("hidden", "");
      });
      $$("#chapterDots button").forEach(function (dot, i) {
        dot.setAttribute("aria-current", i === page ? "true" : "false");
      });
      countEl.textContent = String(page + 1);
      titleEl.textContent = chapters[page].getAttribute("data-title") || "Chapter " + (page + 1);
      prevBtn.disabled = page === 0;
      nextBtn.textContent = page === chapters.length - 1 ? "Back to kickoff ↺" : "Next chapter →";
      store.set("kaia.page", String(page));
      bookmarkLabel();
      stopReading();
    }

    chapters.forEach(function (chapter, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", "Chapter " + (i + 1) + ": " + (chapter.getAttribute("data-title") || ""));
      dot.textContent = String(i + 1);
      dot.addEventListener("click", function () { showPage(i); });
      dots.appendChild(dot);
    });

    prevBtn.addEventListener("click", function () { if (page > 0) showPage(page - 1); });
    nextBtn.addEventListener("click", function () { showPage(page === chapters.length - 1 ? 0 : page + 1); });
    readBtn.addEventListener("click", function () { if (speaking) stopReading(); else startReading(); });
    window.addEventListener("pagehide", stopReading);

    showPage(page);
  })();

  /* ---------------- arcade tabs + lineup links ---------------- */
  var arcadeStop = {};
  (function arcadeTabs() {
    var tabs = $$(".gtab");
    var panes = $$(".game-pane");
    function openTab(tab) {
      if (!tab) return;
      tabs.forEach(function (other) {
        var on = other === tab;
        other.classList.toggle("on", on);
        other.setAttribute("aria-selected", on ? "true" : "false");
      });
      var target = tab.getAttribute("aria-controls");
      var previous = panes.filter(function (pane) { return !pane.hidden; })[0];
      if (previous && previous.id !== target && arcadeStop[previous.id]) arcadeStop[previous.id]();
      panes.forEach(function (pane) { pane.hidden = pane.id !== target; });
      chirp(660, 0.06, "sine", 0.03);
    }
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { openTab(tab); });
    });
    var map = { penalty: "tabPenalty", block: "tabBlock", obby: "tabObby", poke: "tabPoke", freeKick: "tabFreeKick", keeper: "tabKeeper", merge: "tabMerge", mine: "tabMine" };
    $$("[data-open]").forEach(function (link) {
      link.addEventListener("click", function () {
        var id = map[link.getAttribute("data-open")];
        if (id) openTab(document.getElementById(id));
      });
    });
    if (tabs.length) openTab(tabs[0]);
  })();

  /* ---------------- Penalty Party ---------------- */
  (function penaltyParty() {
    var canvas = $("#penaltyCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#penaltyOverlay");
    var startBtn = $("#penaltyStart");
    var title = $("#penaltyTitle");
    var text = $("#penaltyText");
    var goalsEl = $("#penGoals");
    var shotsEl = $("#penShots");
    var bestEl = $("#penBest");
    var buttons = [$("#shootLeft"), $("#shootCenter"), $("#shootRight")];
    var zones = [230, 360, 490];
    var keeper = 1;
    var keeperClock = 0;
    var goals = 0;
    var shots = 0;
    var best = parseInt(store.get("kaia.penalty.best"), 10) || 0;
    var phase = "ready";
    var running = false;
    var timer = 0;
    var last = 0;
    var shotZone = 1;
    var animT = 0;
    var resultClock = 0;
    var lastResult = "";
    var crowd = [];

    for (var c = 0; c < 90; c++) {
      crowd.push({ x: rand(W), y: 26 + rand(78), r: 1.5 + Math.random() * 2.2, color: pick(["#ffd93d", "#ff5252", "#8fe0ff", "#ffffff", "#35c759"]) });
    }

    function updateHud() {
      goalsEl.textContent = String(goals);
      shotsEl.textContent = shots + " / 10";
      bestEl.textContent = String(best);
      canvas.setAttribute("data-goals", String(goals));
      canvas.setAttribute("data-shots", String(shots));
      canvas.setAttribute("data-keeper", String(keeper));
      canvas.setAttribute("data-phase", phase);
    }

    function setButtons(enabled) {
      buttons.forEach(function (button) { if (button) button.disabled = !enabled; });
    }

    function resetGame() {
      goals = 0;
      shots = 0;
      keeper = 1;
      keeperClock = 0;
      phase = "ready";
      lastResult = "";
      shotZone = 1;
      animT = 0;
      resultClock = 0;
      setButtons(true);
      updateHud();
    }

    function endGame() {
      running = false;
      phase = "over";
      setButtons(false);
      if (goals > best) {
        best = goals;
        store.set("kaia.penalty.best", String(best));
      }
      title.textContent = goals === 10 ? "Perfect penalty party! 🏆" : "Final whistle! ⚽";
      text.textContent = "You scored " + goals + " out of 10. The kiwi dragon keeper is still looking for the ball. One more shootout?";
      startBtn.textContent = "Play again";
      overlay.classList.remove("hide");
      updateHud();
      if (goals >= 7) twinkle();
    }

    function startGame() {
      resetGame();
      overlay.classList.add("hide");
      running = true;
      last = performance.now();
      clearInterval(timer);
      timer = setInterval(function () { loop(performance.now()); }, 16);
      chirp(520, 0.09, "square", 0.04);
    }

    function shoot(zone) {
      if (!running || phase !== "ready") return;
      shotZone = clamp(zone, 0, 2);
      phase = "kick";
      animT = 0;
      setButtons(false);
      chirp(740, 0.07, "square", 0.04);
      updateHud();
    }

    function resolveShot() {
      shots += 1;
      if (shotZone === keeper) {
        lastResult = "save";
        chirp(180, 0.2, "triangle", 0.05);
      } else {
        lastResult = "goal";
        goals += 1;
        chirp(980, 0.12, "sine", 0.05);
        burstConfetti(16);
      }
      phase = "result";
      resultClock = 0;
      updateHud();
    }

    function update(dt) {
      if (phase === "ready") {
        keeperClock += dt;
        if (keeperClock > 0.82) {
          keeperClock = 0;
          var next = keeper;
          while (next === keeper) next = rand(3);
          keeper = next;
        }
      } else if (phase === "kick") {
        animT += dt / 0.52;
        if (animT >= 1) {
          animT = 1;
          resolveShot();
        }
      } else if (phase === "result") {
        resultClock += dt;
        if (resultClock > 1.0) {
          if (shots >= 10) {
            endGame();
            return;
          }
          phase = "ready";
          lastResult = "";
          keeperClock = 0;
          setButtons(true);
        }
      }
      updateHud();
    }

    function roundRect(c, x, y, w, h, r) {
      c.beginPath();
      if (c.roundRect) c.roundRect(x, y, w, h, r);
      else {
        c.moveTo(x + r, y);
        c.lineTo(x + w - r, y);
        c.quadraticCurveTo(x + w, y, x + w, y + r);
        c.lineTo(x + w, y + h - r);
        c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        c.lineTo(x + r, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h - r);
        c.lineTo(x, y + r);
        c.quadraticCurveTo(x, y, x + r, y);
      }
      c.closePath();
    }

    function drawKeeper() {
      var x = zones[keeper];
      var y = 146 + Math.sin(performance.now() / 240) * 4;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 42, 34, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7bc96f";
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 4, 30, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#a8e39b";
      ctx.beginPath();
      ctx.ellipse(0, 8, 17, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#eaffd9";
      ctx.beginPath();
      ctx.arc(0, 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(-3, 6, 1.4, 0, Math.PI * 2);
      ctx.arc(3, 6, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd93d";
      ctx.beginPath();
      ctx.moveTo(-12, -26); ctx.lineTo(-4, -42); ctx.lineTo(2, -26);
      ctx.moveTo(2, -26); ctx.lineTo(10, -42); ctx.lineTo(16, -24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff5252";
      ctx.beginPath();
      ctx.arc(-27, 6, 8, 0, Math.PI * 2);
      ctx.arc(27, 6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function drawGoose() {
      ctx.save();
      ctx.translate(112, 330);
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.beginPath();
      ctx.ellipse(0, 34, 34, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, -22);
      ctx.quadraticCurveTo(22, -48, 8, -56);
      ctx.quadraticCurveTo(-6, -46, 0, -24);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6, -58, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff9f1c";
      ctx.beginPath();
      ctx.moveTo(16, -60); ctx.lineTo(28, -55); ctx.lineTo(16, -51);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(8, -61, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff9f1c";
      ctx.fillRect(-14, 28, 5, 10);
      ctx.fillRect(8, 28, 5, 10);
      ctx.restore();
    }

    function draw() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#9ee6ff");
      sky.addColorStop(0.55, "#dff6ff");
      sky.addColorStop(1, "#8fe0b0");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#123047";
      ctx.fillRect(0, 96, W, 92);
      crowd.forEach(function (person) {
        ctx.fillStyle = person.color;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(person.x, person.y, person.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#1e9e43";
      ctx.fillRect(0, 188, W, H - 188);
      ctx.fillStyle = "#35c759";
      for (var g = 0; g < W; g += 24) {
        ctx.fillRect(g, 188 + (g % 48 === 0 ? 0 : 4), 12, 6);
      }

      var gx = 160;
      var gy = 62;
      var gw = 400;
      var gh = 142;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 9;
      ctx.strokeRect(gx, gy, gw, gh);
      ctx.strokeStyle = "rgba(18,48,71,0.55)";
      ctx.lineWidth = 1.5;
      for (var nx = gx; nx <= gx + gw; nx += 24) {
        ctx.beginPath(); ctx.moveTo(nx, gy); ctx.lineTo(nx, gy + gh); ctx.stroke();
      }
      for (var ny = gy; ny <= gy + gh; ny += 20) {
        ctx.beginPath(); ctx.moveTo(gx, ny); ctx.lineTo(gx + gw, ny); ctx.stroke();
      }

      drawKeeper();
      drawGoose();

      var ballX = W / 2;
      var ballY = 330;
      if (phase === "kick" || phase === "result") {
        var targetX = zones[shotZone];
        var targetY = 128;
        var t = phase === "result" ? 1 : clamp(animT, 0, 1);
        ballX = W / 2 + (targetX - W / 2) * t;
        ballY = 330 + (targetY - 330) * t - Math.sin(t * Math.PI) * 70;
      }
      ctx.save();
      ctx.translate(ballX, ballY);
      ctx.rotate((phase === "kick" ? animT * 9 : 0));
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      for (var p = 0; p < 5; p++) {
        var ang = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 10, Math.sin(ang) * 10, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (lastResult) {
        ctx.save();
        ctx.font = "900 54px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#123047";
        ctx.fillStyle = lastResult === "goal" ? "#ffd93d" : "#ff5252";
        var word = lastResult === "goal" ? "GOAL!" : "SAVED!";
        ctx.strokeText(word, W / 2, 300);
        ctx.fillText(word, W / 2, 300);
        ctx.restore();
      }
    }

    function loop(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      draw();
    }

    buttons.forEach(function (button, zone) {
      if (!button) return;
      button.addEventListener("click", function () { shoot(zone); });
    });
    canvas.addEventListener("pointerdown", function (e) {
      if (!running || phase !== "ready") return;
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) * (rect.width ? W / rect.width : 1);
      shoot(x < W / 3 ? 0 : x > (W * 2) / 3 ? 2 : 1);
      e.preventDefault();
    });
    arcadeStop.gamePenalty = function () {
      clearInterval(timer);
      running = false;
      resetGame();
      overlay.classList.remove("hide");
      title.textContent = "Penalty Party!";
      text.textContent = "Ten shots. The kiwi dragon keeper is fast, but nobody is fast enough for a well-placed goose kick.";
      startBtn.textContent = "Take the first shot";
      draw();
    };
    startBtn.addEventListener("click", startGame);

    resetGame();
    draw();
  })();

  /* ---------------- Block Bash ---------------- */
  (function blockBash() {
    var canvas = $("#blockCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#blockOverlay");
    var startBtn = $("#blockStart");
    var title = $("#blockTitle");
    var text = $("#blockText");
    var scoreEl = $("#blockScore");
    var livesEl = $("#blockLives");
    var timeEl = $("#blockTime");
    var cart = { x: W / 2, y: H - 54, half: 48 };
    var items = [];
    var clouds = [];
    var score = 0;
    var lives = 3;
    var timeLeft = 40;
    var running = false;
    var timer = 0;
    var last = 0;
    var spawnT = 0.45;
    var dir = 0;
    var keys = { left: false, right: false };
    var dragging = false;
    var KINDS = ["diamond", "diamond", "gold", "gold", "apple", "creeper", "creeper"];

    for (var cl = 0; cl < 5; cl++) {
      clouds.push({ x: Math.random() * W, y: 34 + Math.random() * 82, w: 62 + Math.random() * 54 });
    }

    function updateHud() {
      scoreEl.textContent = String(score);
      livesEl.textContent = lives > 0 ? new Array(lives + 1).join("♥") : "—";
      timeEl.textContent = String(Math.max(0, Math.ceil(timeLeft)));
      canvas.setAttribute("data-score", String(score));
      canvas.setAttribute("data-lives", String(lives));
      canvas.setAttribute("data-time", String(Math.max(0, Math.ceil(timeLeft))));
    }

    function resetGame() {
      items = [];
      score = 0;
      lives = 3;
      timeLeft = 40;
      spawnT = 0.45;
      dir = 0;
      cart.x = W / 2;
      updateHud();
    }

    function stopGame(reason) {
      running = false;
      dir = 0;
      dragging = false;
      if (reason === "creeper") {
        title.textContent = "Creeper got you! 💥";
        text.textContent = "You mined " + score + " points. Creepers are definitely not collectible. Try again — the diamonds are down there.";
        chirp(160, 0.25, "sawtooth", 0.05);
      } else {
        title.textContent = "Time's up — good mining! ⛏";
        text.textContent = "You mined " + score + " points. The cave is proud of you. One more run?";
        twinkle();
      }
      startBtn.textContent = "Mine again";
      overlay.classList.remove("hide");
      updateHud();
    }

    function startGame() {
      resetGame();
      overlay.classList.add("hide");
      running = true;
      last = performance.now();
      clearInterval(timer);
      timer = setInterval(function () { loop(performance.now()); }, 16);
      chirp(430, 0.1, "square", 0.04);
    }

    function spawnItem() {
      var kind = pick(KINDS);
      items.push({
        kind: kind,
        x: 48 + Math.random() * (W - 96),
        y: -28,
        vy: 155 + Math.random() * 95 + (40 - timeLeft) * 1.25,
        phase: Math.random() * Math.PI * 2,
        wobble: 0.4 + Math.random() * 1.2
      });
    }

    function update(dt) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        updateHud();
        stopGame("time");
        return;
      }
      var speed = 510;
      if (keys.left) cart.x -= speed * dt;
      if (keys.right) cart.x += speed * dt;
      if (dir) cart.x += dir * speed * dt;
      cart.x = clamp(cart.x, cart.half + 12, W - cart.half - 12);

      spawnT -= dt;
      if (spawnT <= 0) {
        spawnItem();
        spawnT = Math.max(0.32, 0.9 - (40 - timeLeft) * 0.012);
      }

      for (var i = items.length - 1; i >= 0; i--) {
        var item = items[i];
        item.y += item.vy * dt;
        item.x += Math.sin(item.y * 0.02 + item.phase) * item.wobble * 20 * dt;
        var hit = item.y > cart.y - 38 && item.y < cart.y + 38 && Math.abs(item.x - cart.x) < cart.half + 8;
        if (hit) {
          items.splice(i, 1);
          if (item.kind === "creeper") {
            lives -= 1;
            updateHud();
            chirp(140, 0.22, "sawtooth", 0.05);
            if (lives <= 0) {
              stopGame("creeper");
              return;
            }
          } else {
            score += item.kind === "diamond" ? 3 : item.kind === "gold" ? 2 : 1;
            updateHud();
            chirp(item.kind === "diamond" ? 1040 : 720, 0.08, "square", 0.04);
          }
          continue;
        }
        if (item.y > H + 36) items.splice(i, 1);
      }
      updateHud();
    }

    function drawBlock(x, y, size, fill, stroke) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = stroke || "rgba(0,0,0,0.28)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }

    function drawItem(item) {
      ctx.save();
      ctx.translate(item.x, item.y);
      if (item.kind === "creeper") {
        ctx.shadowColor = "#a6e3a1";
        ctx.shadowBlur = 10;
        drawBlock(-16, -16, 32, "#4f9e5b", "#2f6b3a");
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#1a2b21";
        ctx.fillRect(-9, -8, 6, 6);
        ctx.fillRect(3, -8, 6, 6);
        ctx.fillRect(-3, 0, 6, 8);
        ctx.fillRect(-8, 6, 4, 6);
        ctx.fillRect(4, 6, 4, 6);
      } else if (item.kind === "diamond") {
        ctx.shadowColor = "#94e2d5";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#94e2d5";
        ctx.beginPath();
        ctx.moveTo(0, -16); ctx.lineTo(14, -2); ctx.lineTo(0, 16); ctx.lineTo(-14, -2);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#5fb8aa";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.moveTo(0, -12); ctx.lineTo(5, -4); ctx.lineTo(0, 2); ctx.lineTo(-5, -4);
        ctx.closePath();
        ctx.fill();
      } else if (item.kind === "gold") {
        ctx.shadowColor = "#f9e2af";
        ctx.shadowBlur = 8;
        drawBlock(-13, -13, 26, "#f9e2af", "#b99c58");
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#d9b96d";
        ctx.fillRect(-7, -5, 14, 4);
      } else {
        ctx.fillStyle = "#eba0ac";
        ctx.beginPath();
        ctx.arc(0, 1, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#b75773";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#5c3340";
        ctx.fillRect(-1, -6, 2, 7);
        ctx.fillStyle = "#a6e3a1";
        ctx.beginPath();
        ctx.ellipse(5, -11, 6, 4, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawCart() {
      var x = cart.x;
      var y = cart.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 34, 46, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6c7086";
      ctx.strokeStyle = "#3b3f52";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(-28, 24, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(28, 24, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#9aa0b5";
      ctx.beginPath();
      ctx.moveTo(-46, -20); ctx.lineTo(46, -20); ctx.lineTo(36, 24); ctx.lineTo(-36, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7d8297";
      for (var i = -30; i <= 30; i += 20) ctx.fillRect(i, -16, 4, 36);
      ctx.fillStyle = "#ffd93d";
      ctx.fillRect(-6, -12, 12, 8);
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(-15, 4, 2.4, 0, Math.PI * 2);
      ctx.arc(15, 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 8, 6, 0.1, Math.PI - 0.1);
      ctx.stroke();
      ctx.restore();
    }

    function drawScene() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a2436");
      sky.addColorStop(0.56, "#2f5b7a");
      sky.addColorStop(1, "#16241e");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      clouds.forEach(function (cloud) {
        ctx.fillStyle = "rgba(180,220,245,0.28)";
        ctx.beginPath();
        ctx.arc(cloud.x, cloud.y, 18, 0, Math.PI * 2);
        ctx.arc(cloud.x + 20, cloud.y - 8, 22, 0, Math.PI * 2);
        ctx.arc(cloud.x + 44, cloud.y, 17, 0, Math.PI * 2);
        ctx.rect(cloud.x, cloud.y, 44, 17);
        ctx.fill();
      });

      ctx.fillStyle = "#2e6b3d";
      for (var x = 0; x < W; x += 40) {
        var top = 128 + Math.sin(x * 0.02) * 18;
        ctx.fillRect(x, top, 40, 102 - (top - 128));
      }
      ctx.fillStyle = "#24552f";
      ctx.fillRect(0, 210, W, 56);
      ctx.fillStyle = "#6b513d";
      ctx.fillRect(0, 266, W, 20);
      ctx.fillStyle = "#4c392b";
      for (var b = 0; b < W; b += 60) ctx.fillRect(b + 10, 274, 26, 10);

      ctx.fillStyle = "#1d3322";
      ctx.fillRect(0, 286, W, H - 286);
      ctx.fillStyle = "#16241e";
      for (var gx = 0; gx < W; gx += 34) {
        for (var gy = 296; gy < H; gy += 34) {
          if ((gx + gy) % 68 === 0) ctx.fillRect(gx, gy, 34, 34);
        }
      }

      items.forEach(drawItem);
      drawCart();
    }

    function loop(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      drawScene();
    }

    function point(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) * (rect.width ? W / rect.width : 1) };
    }

    function holdButton(el, value) {
      if (!el) return;
      el.addEventListener("pointerdown", function (e) { e.preventDefault(); dir = value; });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        el.addEventListener(evt, function () { dir = 0; });
      });
    }

    arcadeStop.gameBlock = function () {
      clearInterval(timer);
      running = false;
      dir = 0;
      dragging = false;
      resetGame();
      overlay.classList.remove("hide");
      title.textContent = "Ready to mine?";
      text.textContent = "Move the minecart with the arrow keys, A/D, your finger, or the buttons. Catch the good blocks. Let the creepers fall.";
      startBtn.textContent = "Start mining";
      drawScene();
    };
    startBtn.addEventListener("click", startGame);
    canvas.addEventListener("pointerdown", function (e) {
      if (!running) return;
      dragging = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      cart.x = clamp(point(e).x, cart.half + 12, W - cart.half - 12);
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!running || !dragging) return;
      cart.x = clamp(point(e).x, cart.half + 12, W - cart.half - 12);
      e.preventDefault();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      canvas.addEventListener(evt, function () { dragging = false; });
    });
    holdButton($("#blockLeft"), -1);
    holdButton($("#blockRight"), 1);

    document.addEventListener("keydown", function (e) {
      if (!running) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
    });

    resetGame();
    drawScene();
  })();

  /* ---------------- Obby Sprint ---------------- */
  (function obbySprint() {
    var canvas = $("#obbyCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#obbyOverlay");
    var startBtn = $("#obbyStart");
    var jumpBtn = $("#obbyJump");
    var title = $("#obbyTitle");
    var text = $("#obbyText");
    var levelEl = $("#obbyLevel");
    var livesEl = $("#obbyLives");
    var level = 0;
    var lives = 3;
    var running = false;
    var timer = 0;
    var last = 0;
    var markerTime = 0;
    var marker = 0;
    var zoneCenter = 0.5;
    var zoneHalf = 0.14;
    var speed = 1.35;

    function updateHud() {
      levelEl.textContent = level + " / 8";
      livesEl.textContent = lives > 0 ? new Array(lives + 1).join("♥") : "—";
      canvas.setAttribute("data-level", String(level));
      canvas.setAttribute("data-lives", String(lives));
    }

    function newZone() {
      zoneCenter = 0.24 + Math.random() * 0.52;
      zoneHalf = Math.max(0.09, 0.15 - level * 0.007);
    }

    function resetGame() {
      level = 0;
      lives = 3;
      markerTime = 0;
      marker = 0;
      speed = 1.35;
      newZone();
      updateHud();
      canvas.setAttribute("data-in-zone", "false");
    }

    function stopGame(reason) {
      running = false;
      if (reason === "win") {
        title.textContent = "You reached the top! 🏆";
        text.textContent = "Eight platforms, three hearts, one very brave jump. The view from up here is full of colors. Climb again?";
        twinkle();
        burstConfetti(30);
      } else {
        title.textContent = "Oof — you fell! 🪂";
        text.textContent = "You made it to platform " + level + ". The tower is still there. So are your shoes. Try again?";
        chirp(170, 0.24, "triangle", 0.05);
      }
      startBtn.textContent = "Climb again";
      overlay.classList.remove("hide");
      updateHud();
    }

    function startGame() {
      resetGame();
      overlay.classList.add("hide");
      running = true;
      last = performance.now();
      clearInterval(timer);
      timer = setInterval(function () { loop(performance.now()); }, 16);
      chirp(500, 0.08, "square", 0.04);
    }

    function jump() {
      if (!running) return;
      if (Math.abs(marker - zoneCenter) <= zoneHalf) {
        level += 1;
        chirp(660 + level * 45, 0.09, "sine", 0.045);
        if (level >= 8) {
          stopGame("win");
          return;
        }
        speed += 0.16;
        newZone();
        updateHud();
        draw();
      } else {
        lives -= 1;
        chirp(180, 0.18, "triangle", 0.05);
        updateHud();
        if (lives <= 0) {
          stopGame("fall");
          return;
        }
        newZone();
        draw();
      }
    }

    function platformY(i) { return H - 72 - i * 39; }
    function platformX(i) { return W / 2 + Math.sin(i * 1.25) * 86; }

    function draw() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a2a4a");
      sky.addColorStop(0.6, "#24476b");
      sky.addColorStop(1, "#102033");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      var rainbow = ["#ff5252", "#ff9f1c", "#ffd93d", "#35c759", "#2f80ed", "#9b5de5"];
      for (var rb = 0; rb < rainbow.length; rb++) {
        ctx.strokeStyle = rainbow[rb];
        ctx.globalAlpha = 0.12;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(W / 2, H + 80, 320 - rb * 16, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      ctx.strokeStyle = "rgba(148,226,213,0.22)";
      ctx.lineWidth = 2;
      for (var r = 0; r < 24; r++) {
        var rx = (r * 83 + 17) % W;
        var ry = (r * 47 + 9) % H;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 13);
        ctx.stroke();
      }

      for (var i = 0; i < 8; i++) {
        var px = platformX(i) - 58;
        var py = platformY(i);
        ctx.fillStyle = i <= level ? "#4f8a9e" : "#3a4258";
        ctx.fillRect(px, py, 116, 15);
        ctx.fillStyle = i <= level ? "#356779" : "#2a3044";
        ctx.fillRect(px, py + 15, 116, 7);
        ctx.strokeStyle = "rgba(238,233,245,0.18)";
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 1, py + 1, 114, 13);
        if (i === level) {
          ctx.fillStyle = "rgba(249,226,175,0.22)";
          ctx.fillRect(px - 5, py - 3, 126, 3);
        }
      }

      var charX = platformX(level);
      var charY = platformY(level) - 30;
      ctx.save();
      ctx.translate(charX, charY);
      ctx.fillStyle = "#ffd93d";
      ctx.fillRect(-11, 4, 22, 24);
      ctx.fillStyle = "#2f80ed";
      ctx.fillRect(-11, 4, 22, 9);
      ctx.fillStyle = "#e8c4a8";
      ctx.beginPath();
      ctx.arc(0, -5, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2c2533";
      ctx.beginPath();
      ctx.arc(0, -8, 10, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#202538";
      ctx.beginPath();
      ctx.arc(-3, -4, 1.6, 0, Math.PI * 2);
      ctx.arc(3, -4, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#5c3340";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.fillStyle = "#343b57";
      ctx.fillRect(-8, 28, 6, 10);
      ctx.fillRect(2, 28, 6, 10);
      ctx.restore();

      var barX = 110;
      var barW = W - 220;
      var barY = H - 30;
      ctx.fillStyle = "rgba(10,12,18,0.7)";
      ctx.fillRect(barX - 8, barY - 10, barW + 16, 26);
      ctx.fillStyle = "rgba(238,233,245,0.12)";
      ctx.fillRect(barX, barY - 4, barW, 12);
      var zx = barX + (zoneCenter - zoneHalf) * barW;
      var zw = zoneHalf * 2 * barW;
      ctx.fillStyle = "rgba(166,227,161,0.62)";
      ctx.fillRect(zx, barY - 4, zw, 12);
      ctx.strokeStyle = "#a6e3a1";
      ctx.lineWidth = 2;
      ctx.strokeRect(zx, barY - 4, zw, 12);
      ctx.fillStyle = "#f9e2af";
      ctx.fillRect(barX + marker * barW - 3, barY - 10, 6, 24);
      ctx.fillStyle = "#f9e2af";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("JUMP ZONE", W / 2, barY + 26);
      ctx.textAlign = "left";

      var inZone = Math.abs(marker - zoneCenter) <= zoneHalf;
      canvas.setAttribute("data-in-zone", inZone ? "true" : "false");
      canvas.setAttribute("data-marker", marker.toFixed(3));
    }

    function loop(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      markerTime += dt;
      marker = (Math.sin(markerTime * speed * 2.1) + 1) / 2;
      draw();
    }

    arcadeStop.gameObby = function () {
      clearInterval(timer);
      running = false;
      resetGame();
      overlay.classList.remove("hide");
      title.textContent = "Ready to climb?";
      text.textContent = "Eight rainbow platforms. Three hearts. Press Jump when the marker crosses the green zone.";
      startBtn.textContent = "Start climbing";
      draw();
    };
    startBtn.addEventListener("click", startGame);
    jumpBtn.addEventListener("click", jump);
    document.addEventListener("keydown", function (e) {
      if (e.code !== "Space" && e.key !== " ") return;
      var pane = $("#gameObby");
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (!running) {
        var rect = canvas.getBoundingClientRect();
        var visible = rect.bottom > 0 && rect.top < (window.innerHeight || 800);
        if (!visible) return;
        e.preventDefault();
        startGame();
      } else {
        e.preventDefault();
        jump();
      }
    });

    resetGame();
    draw();
  })();

  /* ---------------- Poké-Pairs ---------------- */
  (function pokePairs() {
    var grid = $("#pokeGrid");
    if (!grid) return;
    var movesEl = $("#pokeMoves");
    var pairsEl = $("#pokePairs");
    var moves2 = $("#pokeMoves2");
    var pairs2 = $("#pokePairs2");
    var factBox = $("#pokeFact");
    var winEl = $("#pokeWin");
    var restart = $("#pokeRestart");
    var KINDS = [
      { icon: "ico-volti", name: "Volti", color: "#ffe680", fact: "Volti stores static from balloon rubs. One balloon is a whole afternoon of power." },
      { icon: "ico-leafling", name: "Leafling", color: "#c9f9d4", fact: "Leafling grows a new leaf whenever someone says \"good game.\" It has a lot of leaves." },
      { icon: "ico-splashy", name: "Splashy", color: "#cfeaff", fact: "Splashy is a raindrop that decided to become a Pokémon. It still sends postcards to the cloud." },
      { icon: "ico-ember", name: "Ember", color: "#ffd9b0", fact: "Ember's tail is warm enough to toast one marshmallow at a time. It refuses to share." },
      { icon: "ico-pebblet", name: "Pebblet", color: "#dbe3ea", fact: "Pebblet pretends to be a rock. It is very good at it. Its favorite game is also pretending to be a rock." },
      { icon: "ico-twinkle", name: "Twinkle", color: "#e6d4ff", fact: "Twinkle's wings run on static from blankets. A fresh-from-the-dryer blanket is a full battery." }
    ];
    var first = null;
    var lock = false;
    var moves = 0;
    var pairs = 0;

    function updateFacts() {
      movesEl.textContent = String(moves);
      pairsEl.textContent = pairs + " / 6";
      moves2.textContent = String(moves);
      pairs2.textContent = pairs + " / 6";
    }

    function buildBoard() {
      first = null;
      lock = false;
      moves = 0;
      pairs = 0;
      updateFacts();
      winEl.textContent = "";
      grid.replaceChildren();
      var deck = [];
      KINDS.forEach(function (kind) { deck.push(kind); deck.push(kind); });
      for (var i = deck.length - 1; i > 0; i--) {
        var j = rand(i + 1);
        var tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }
      deck.forEach(function (kind) {
        var card = document.createElement("button");
        card.type = "button";
        card.className = "mcard";
        card.setAttribute("data-kind", kind.name);
        card.setAttribute("aria-label", "Hidden Pokémon card");
        card.style.setProperty("--kind", kind.color);
        var inner = document.createElement("span");
        inner.className = "mcard-inner";
        var back = document.createElement("span");
        back.className = "mface mback";
        back.appendChild(svgNS("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }))
          .appendChild(svgNS("path", { d: "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z", fill: "currentColor" }));
        var front = document.createElement("span");
        front.className = "mface mfront";
        var iconSvg = svgNS("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" });
        var use = svgNS("use", {});
        use.setAttribute("href", "#" + kind.icon);
        iconSvg.appendChild(use);
        front.appendChild(iconSvg);
        var nameEl = document.createElement("span");
        nameEl.className = "mname";
        nameEl.textContent = kind.name;
        front.appendChild(nameEl);
        inner.append(back, front);
        card.appendChild(inner);
        card.addEventListener("click", function () { flipCard(card, kind); });
        grid.appendChild(card);
      });
    }

    function showFact(kind) {
      var label = document.createElement("span");
      label.textContent = "FIELD NOTE · " + kind.name.toUpperCase();
      var body = document.createElement("p");
      body.textContent = kind.fact;
      factBox.replaceChildren(label, body);
    }

    function flipCard(card, kind) {
      if (lock || card.classList.contains("flip") || card.classList.contains("matched")) return;
      card.classList.add("flip");
      card.setAttribute("aria-label", kind.name);
      chirp(640, 0.07, "sine", 0.035);
      if (!first) {
        first = { card: card, kind: kind };
        return;
      }
      moves += 1;
      updateFacts();
      if (first.kind.name === kind.name) {
        first.card.classList.add("matched");
        card.classList.add("matched");
        first.card.setAttribute("aria-label", kind.name + " — matched");
        card.setAttribute("aria-label", kind.name + " — matched");
        showFact(kind);
        pairs += 1;
        updateFacts();
        first = null;
        twinkle();
        if (pairs === 6) {
          winEl.textContent = "All six pairs! Kaia's team is unstoppable. 🏆";
          burstConfetti(24);
        }
      } else {
        lock = true;
        var previous = first.card;
        first = null;
        window.setTimeout(function () {
          previous.classList.remove("flip");
          card.classList.remove("flip");
          previous.setAttribute("aria-label", "Hidden Pokémon card");
          card.setAttribute("aria-label", "Hidden Pokémon card");
          lock = false;
        }, 750);
      }
    }

    restart.addEventListener("click", function () {
      buildBoard();
      chirp(600, 0.08, "sine", 0.03);
    });
    buildBoard();
  })();

  /* ---------------- comic reader ---------------- */
  (function comicReader() {
    var cards = $$(".comic-card");
    if (!cards.length) return;
    var modal = $("#comicModal");
    var big = $("#comicBig");
    var label = $("#comicModalLabel");
    var closeBtn = $("#comicClose");
    var prevBtn = $("#comicPrev");
    var nextBtn = $("#comicNext");
    var index = 0;
    var lastFocus = null;

    function show(i) {
      index = (i + cards.length) % cards.length;
      var img = cards[index].querySelector("img");
      var title = cards[index].getAttribute("data-title") || "Comic";
      big.src = img.getAttribute("src");
      big.alt = img.getAttribute("alt") || title;
      label.textContent = "Comic " + (index + 1) + " of " + cards.length + " · " + title;
    }

    function open(i) {
      show(i);
      lastFocus = document.activeElement;
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      closeBtn.focus();
      chirp(740, 0.08, "sine", 0.035);
    }

    function close() {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    cards.forEach(function (card, i) {
      card.addEventListener("click", function () { open(i); });
    });
    closeBtn.addEventListener("click", close);
    prevBtn.addEventListener("click", function () { show(index - 1); chirp(620, 0.06, "sine", 0.03); });
    nextBtn.addEventListener("click", function () { show(index + 1); chirp(700, 0.06, "sine", 0.03); });
    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
    });
  })();

  /* ---------------- brainrot stage ---------------- */
  (function brainrotStage() {
    var stage = $("#stage");
    var beatBtn = $("#beatBtn");
    var danceBtn = $("#danceBtn");
    if (!stage) return;
    var beatTimer = 0;
    var beatStep = 0;
    var beatOn = false;
    var danceOn = false;
    var chars = $$(".brainrot", stage);
    var MELODY = [0, 1, 2, 3, 4, 5, 0, 4];

    function wakeAudio() {
      if (!soundOn) {
        soundOn = true;
        updateSoundButton();
        store.set("kaia.sound", "on");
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

    /* Every brainrot character plays its own instrument. */
    function playCharacter(i, when) {
      var ac = wakeAudio();
      if (!ac) return;
      var t = when || ac.currentTime + 0.01;
      var kind = ((i % 6) + 6) % 6;
      if (kind === 0) {
        /* Tralalero: bubbly shark bass */
        tone(98, t, 0.24, "sine", 0.075);
        tone(196, t + 0.02, 0.12, "triangle", 0.03);
        tone(330, t + 0.1, 0.07, "sine", 0.025);
        tone(440, t + 0.16, 0.05, "sine", 0.02);
      } else if (kind === 1) {
        /* Cappuccina: music-box celesta */
        tone(659.25, t, 0.5, "triangle", 0.05);
        tone(1318.5, t, 0.28, "sine", 0.02);
        tone(1975.5, t + 0.04, 0.16, "sine", 0.012);
      } else if (kind === 2) {
        /* Bombardiro: bomber horn */
        tone(130.81, t, 0.42, "sawtooth", 0.05);
        tone(65.4, t, 0.42, "square", 0.035);
        tone(196, t + 0.02, 0.2, "triangle", 0.02);
      } else if (kind === 3) {
        /* Lirili: desert marimba */
        tone(523.25, t, 0.16, "sine", 0.06);
        tone(783.99, t + 0.005, 0.12, "triangle", 0.025);
        tone(1046.5, t + 0.03, 0.08, "sine", 0.012);
      } else if (kind === 4) {
        /* Patapim: leaf shaker and log thump */
        noise(ac, t, 0.16, 0.04, 4200, 1.2);
        tone(146.83, t, 0.18, "triangle", 0.055);
        noise(ac, t + 0.12, 0.1, 0.025, 5200, 1.5);
      } else {
        /* Tung Tung Tung Sahur: wooden log drum, double tap */
        tone(220, t, 0.09, "square", 0.05);
        tone(110, t, 0.14, "sine", 0.06);
        tone(220, t + 0.11, 0.09, "square", 0.04);
        tone(110, t + 0.11, 0.12, "sine", 0.05);
      }
    }

    function stopBeat() {
      beatOn = false;
      if (beatTimer) window.clearInterval(beatTimer);
      beatTimer = 0;
      beatBtn.setAttribute("aria-pressed", "false");
      beatBtn.textContent = "▶ Play the beat";
    }

    function playBeatStep() {
      var ac = wakeAudio();
      if (!ac) return;
      var t = ac.currentTime + 0.01;
      var s = beatStep % 16;
      if (s % 4 === 0) {
        tone(62, t, 0.14, "sine", 0.085);
        noise(ac, t, 0.03, 0.015, 180, 0.6);
      }
      if (s === 4 || s === 12) noise(ac, t, 0.08, 0.035, 1500, 0.9);
      if (s % 2 === 1) noise(ac, t, 0.035, 0.018, 7000, 0.8);
      if (s % 2 === 0) {
        var who = MELODY[(s / 2) % MELODY.length];
        playCharacter(who, t);
        if (chars[who]) {
          chars[who].classList.remove("pop");
          void chars[who].offsetWidth;
          chars[who].classList.add("pop");
        }
      }
      beatStep += 1;
    }

    beatBtn.addEventListener("click", function () {
      if (beatOn) {
        stopBeat();
        return;
      }
      wakeAudio();
      beatOn = true;
      beatStep = 0;
      beatBtn.setAttribute("aria-pressed", "true");
      beatBtn.textContent = "⏹ Stop the beat";
      playBeatStep();
      beatTimer = window.setInterval(playBeatStep, 130);
      chirp(520, 0.1, "square", 0.04);
    });

    danceBtn.addEventListener("click", function () {
      danceOn = !danceOn;
      stage.classList.toggle("dancing", danceOn);
      danceBtn.setAttribute("aria-pressed", danceOn ? "true" : "false");
      danceBtn.textContent = danceOn ? "🛑 Stop dancing" : "💃 Dance party";
      if (danceOn) {
        burstConfetti(20);
        twinkle();
        wakeAudio();
        var ac = ensureAudio();
        if (ac) noise(ac, ac.currentTime + 0.02, 0.22, 0.03, 2400, 0.8);
      }
    });

    chars.forEach(function (button, i) {
      button.addEventListener("click", function () {
        button.classList.remove("pop");
        void button.offsetWidth;
        button.classList.add("pop");
        playCharacter(i);
        if (danceOn) burstConfetti(4);
      });
    });

    window.addEventListener("pagehide", stopBeat);
  })();

  /* ---------------- coloring ---------------- */
  (function coloringPage() {
    var canvas = $("#paintCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var lineArt = $("#lineArt");
    var swatches = $$(".swatch");
    var eraserBtn = $("#eraserBtn");
    var color = "#ff5252";
    var brush = 18;
    var erasing = false;
    var drawing = false;
    var lastPoint = null;

    function point(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (rect.width ? W / rect.width : 1),
        y: (e.clientY - rect.top) * (rect.height ? H / rect.height : 1)
      };
    }

    function strokeTo(p) {
      if (!lastPoint) lastPoint = p;
      ctx.save();
      ctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = erasing ? brush * 2.2 : brush;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (lastPoint.x === p.x && lastPoint.y === p.y) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, (erasing ? brush * 2.2 : brush) / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.restore();
      lastPoint = p;
    }

    function drawArt() {
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      if (lineArt && lineArt.complete && lineArt.naturalWidth) {
        var scale = Math.max(W / lineArt.naturalWidth, H / lineArt.naturalHeight);
        var w = lineArt.naturalWidth * scale;
        var h = lineArt.naturalHeight * scale;
        ctx.drawImage(lineArt, (W - w) / 2, (H - h) / 2, w, h);
      }
      ctx.restore();
    }
    canvas.drawArt = drawArt;
    drawArt();
    lineArt.addEventListener("load", drawArt);

    function setColor(next, swatch) {
      color = next;
      erasing = false;
      eraserBtn.setAttribute("aria-pressed", "false");
      swatches.forEach(function (other) {
        other.setAttribute("aria-pressed", other === swatch ? "true" : "false");
      });
      chirp(720, 0.05, "sine", 0.025);
    }

    canvas.addEventListener("pointerdown", function (e) {
      drawing = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      lastPoint = point(e);
      strokeTo(lastPoint);
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!drawing) return;
      strokeTo(point(e));
      e.preventDefault();
    });
    function endStroke() { drawing = false; lastPoint = null; }
    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);
    canvas.addEventListener("pointerleave", function (e) { if (drawing && e.buttons === 0) endStroke(); });

    swatches.forEach(function (swatch) {
      swatch.addEventListener("click", function () { setColor(swatch.getAttribute("data-color"), swatch); });
    });

    $$("[data-size]").forEach(function (button) {
      button.addEventListener("click", function () {
        brush = parseInt(button.getAttribute("data-size"), 10) || 18;
        $$("[data-size]").forEach(function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
        chirp(620, 0.05, "sine", 0.02);
      });
    });

    eraserBtn.addEventListener("click", function () {
      erasing = !erasing;
      eraserBtn.setAttribute("aria-pressed", erasing ? "true" : "false");
      if (erasing) {
        swatches.forEach(function (swatch) { swatch.setAttribute("aria-pressed", "false"); });
      } else {
        swatches.forEach(function (swatch) {
          swatch.setAttribute("aria-pressed", swatch.getAttribute("data-color") === color ? "true" : "false");
        });
      }
      chirp(500, 0.06, "triangle", 0.025);
    });

    $("#surpriseColor").addEventListener("click", function () {
      var choices = swatches.filter(function (s) { return s.getAttribute("data-color") !== color; });
      var chosen = choices.length ? pick(choices) : swatches[0];
      setColor(chosen.getAttribute("data-color"), chosen);
      chosen.focus();
    });

    $("#clearColor").addEventListener("click", function () {
      if (canvas.drawArt) canvas.drawArt();
      else ctx.clearRect(0, 0, W, H);
      chirp(460, 0.08, "sine", 0.025);
    });

    function compose() {
      var out = document.createElement("canvas");
      out.width = W;
      out.height = H;
      var c = out.getContext("2d");
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, W, H);
      try { c.drawImage(canvas, 0, 0); } catch (e) {}
      if (lineArt && lineArt.complete && lineArt.naturalWidth) {
        var scale = Math.max(W / lineArt.naturalWidth, H / lineArt.naturalHeight);
        var w = lineArt.naturalWidth * scale;
        var h = lineArt.naturalHeight * scale;
        try { c.drawImage(lineArt, (W - w) / 2, (H - h) / 2, w, h); } catch (e) {}
      }
      return out;
    }

    var saveLink = $("#saveColor");
    saveLink.addEventListener("click", function () {
      saveLink.href = compose().toDataURL("image/png");
      chirp(780, 0.08, "sine", 0.03);
    });

    function preparePrint() {
      var printImage = $("#printImage");
      if (printImage) printImage.src = compose().toDataURL("image/png");
    }

    $("#printColor").addEventListener("click", function () {
      preparePrint();
      if (window.print) window.print();
    });
    window.addEventListener("beforeprint", preparePrint);
  })();

  /* ---------------- theme toggle ---------------- */
  (function themeToggle() {
    var root = document.documentElement;
    var btn = $("#themeBtn");
    if (!btn) return;

    function apply(theme) {
      root.setAttribute("data-theme", theme);
      var dark = theme === "dark";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      btn.textContent = dark ? "☀️ Light" : "🌙 Dark";
      var meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.setAttribute("content", dark ? "dark" : "light dark");
    }

    apply(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      apply(next);
      store.set("kaia.theme", next);
      chirp(next === "dark" ? 320 : 720, 0.09, "sine", 0.03);
    });
  })();

  /* ---------------- 67 honk counter ---------------- */
  (function honkCounter() {
    var btn = $("#honkBtn");
    var count = $("#honkCount");
    var note = $("#honkNote");
    var badge = $("#honkBadge");
    if (!btn) return;
    var honks = parseInt(store.get("kaia.honks"), 10) || 0;

    function render() {
      count.textContent = String(honks);
      var earned = store.get("kaia.badge67") === "yes";
      if (earned) {
        note.textContent = "· 67 badge earned";
        badge.hidden = false;
      } else {
        note.textContent = "· " + Math.max(0, 67 - honks) + " to the 67 badge";
      }
    }

    btn.addEventListener("click", function () {
      honks += 1;
      store.set("kaia.honks", String(honks));
      chirp(520 + (honks % 12) * 40, 0.07, "sawtooth", 0.035);
      if (honks === 67 && store.get("kaia.badge67") !== "yes") {
        store.set("kaia.badge67", "yes");
        burstConfetti(40);
        twinkle();
      }
      if (honks % 17 === 0) burstConfetti(6);
      render();
    });

    render();
  })();

  /* ---------------- two-track music player ---------------- */
  (function musicPlayer() {
    var player = $("#player");
    var navBtn = $("#musicBtn");
    var playBtn = $("#trackPlay");
    if (!player || !navBtn) return;

    var TRACKS = [
      { file: "media/music.mp3", title: "Brainrot", credit: "Kaia · track 1 of 2" },
      { file: "media/music2.mp3", title: "Orcalero Orcala", credit: "Kaia ft. Oliver · track 2 of 2" }
    ];
    var index = 0;

    function paint() {
      var track = TRACKS[index];
      var title = $("#trackTitle");
      var credit = $("#trackCredit");
      if (title) title.textContent = track.title;
      if (credit) credit.textContent = track.credit;
      player.src = track.file;
      $$(".track-pick").forEach(function (pick) {
        pick.setAttribute("aria-pressed", parseInt(pick.getAttribute("data-track"), 10) === index + 1 ? "true" : "false");
      });
      var book = $("#songbook");
      if (book) book.setAttribute("data-track", String(index + 1));
      $$("[data-track]").forEach(function (el) {
        var t = parseInt(el.getAttribute("data-track"), 10);
        if (!t || !el.classList.contains("song-card") && !el.classList.contains("track-head")) return;
        var on = t === index + 1;
        el.hidden = !on;
      });
    }

    function sync() {
      var playing = !player.paused;
      navBtn.setAttribute("aria-pressed", playing ? "true" : "false");
      navBtn.setAttribute("aria-label", playing ? "Pause the music" : "Play the music");
      navBtn.textContent = playing ? "⏸ ♪ " + TRACKS[index].title : "🎵 Music off";
      if (playBtn) {
        playBtn.setAttribute("aria-pressed", playing ? "true" : "false");
        playBtn.textContent = playing ? "⏸ Pause" : "▶ Play";
      }
    }

    function load(i) {
      index = (i + TRACKS.length) % TRACKS.length;
      paint();
      sync();
    }

    function toggle() {
      if (player.paused) {
        var go = player.play();
        if (go && go.catch) go.catch(function () { sync(); });
      } else {
        player.pause();
      }
    }

    navBtn.addEventListener("click", toggle);
    if (playBtn) playBtn.addEventListener("click", toggle);
    var prev = $("#trackPrev");
    var next = $("#trackNext");
    if (prev) prev.addEventListener("click", function () { var wasPlaying = !player.paused; load(index - 1); if (wasPlaying) player.play().catch(function () {}); });
    if (next) next.addEventListener("click", function () { var wasPlaying = !player.paused; load(index + 1); if (wasPlaying) player.play().catch(function () {}); });
    $$(".track-pick").forEach(function (pick) {
      pick.addEventListener("click", function () {
        var want = parseInt(pick.getAttribute("data-track"), 10) - 1;
        if (want === index) { toggle(); return; }
        load(want);
        player.play().catch(function () {});
      });
    });
    player.addEventListener("ended", function () {
      load(index + 1);
      player.play().catch(function () {});
    });
    player.addEventListener("play", sync);
    player.addEventListener("pause", sync);
    player.addEventListener("loadedmetadata", sync);

    load(0);
    sync();
  })();

  /* ---------------- Kiwi Dragon match book ---------------- */
  (function matchBook() {
    var dialog = $("#matchDialog");
    var openBtn = $("#matchOpen");
    if (!dialog || !openBtn) return;
    var big = $("#matchPage");
    var caption = $("#matchCaption");
    var label = $("#matchDialogLabel");
    var prev = $("#matchPrev");
    var next = $("#matchNext");
    var dots = $("#matchDots");
    var gooseEl = $("#matchGoose");
    var dragonEl = $("#matchDragon");
    var thumbs = $$(".match-thumb");
    var PAGES = [
      { src: "media/img/comic1.png", goose: 0, dragon: 0, cap: "Kickoff. The kiwi dragon brings troops. The goose brings attitude.",
        alt: "Comic page one: the kiwi dragon and its troops take the field against the little soccer-ball goose." },
      { src: "media/img/comic2.png", goose: 1, dragon: 0, cap: "1–0. The goose dodges the fire and slots the first one in.",
        alt: "Comic page two: the goose dodges dragon fire and scores to make it one nil." },
      { src: "media/img/comic3.png", goose: 1, dragon: 0, cap: "The armies turn up. A shark joins the dragons, and a dragon swaps sides to help the geese.",
        alt: "Comic page three: the goose army and the dragon army both arrive, plus a shark in goal for the dragons." },
      { src: "media/img/comic4.png", goose: 1, dragon: 0, cap: "Eleven geese against twenty dragons. The goose picks a defender, a striker, and a midfielder.",
        alt: "Comic page four: eleven geese line up against twenty kiwi dragons, with the goose defender, striker, and midfielder named." },
      { src: "media/img/comic5.png", goose: 2, dragon: 0, cap: "Then it goes one on one. Just the goose, just the dragon, and a whole field of nobody else.",
        alt: "Comic page five: a one against one between the goose and the kiwi dragon on an empty pitch." },
      { src: "media/img/comic6.png", goose: 10, dragon: 9, cap: "First to ten. The goose gets there, and the scoreboard says exactly what Kaia asked for.",
        alt: "Comic page six: the score climbs to ten and the goose wins the match ten nine." }
    ];
    var page = 0;

    PAGES.forEach(function () {
      var dot = document.createElement("i");
      dots.appendChild(dot);
    });

    function show(i) {
      page = (i + PAGES.length) % PAGES.length;
      var data = PAGES[page];
      big.src = data.src;
      big.alt = data.alt;
      caption.textContent = data.cap;
      label.textContent = "Kiwi Dragon match · page " + (page + 1) + " of " + PAGES.length;
      gooseEl.textContent = String(data.goose);
      dragonEl.textContent = String(data.dragon);
      $$("i", dots).forEach(function (dot, n) { dot.classList.toggle("on", n === page); });
      thumbs.forEach(function (thumb) {
        thumb.setAttribute("aria-pressed", parseInt(thumb.getAttribute("data-page"), 10) === page ? "true" : "false");
      });
      prev.disabled = page === 0;
      next.textContent = page === PAGES.length - 1 ? "Read it again ↺" : "Next page →";
    }

    openBtn.addEventListener("click", function () {
      show(page);
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute("open", "");
      chirp(700, 0.07, "sine", 0.03);
    });
    $("#matchClose").addEventListener("click", function () { dialog.close(); });
    prev.addEventListener("click", function () { show(page - 1); chirp(600, 0.05, "sine", 0.03); });
    next.addEventListener("click", function () { show(page === PAGES.length - 1 ? 0 : page + 1); chirp(760, 0.05, "sine", 0.03); });
    thumbs.forEach(function (thumb) {
      thumb.addEventListener("click", function () {
        show(parseInt(thumb.getAttribute("data-page"), 10));
        if (!dialog.open) { if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", ""); }
      });
    });
    document.addEventListener("keydown", function (e) {
      if (!dialog.open) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); show(page - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); show(page + 1); }
    });
    show(0);
  })();

  /* ---------------- colouring sheets ---------------- */
  (function colourSheets() {
    var lineArt = $("#lineArt");
    var canvas = $("#paintCanvas");
    var save = $("#saveColor");
    if (!lineArt || !canvas || !save) return;
    var ctx = canvas.getContext("2d");
    var PENGUIN = "data:image/webp;base64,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";

    $$(".sheet-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        var sheet = button.getAttribute("data-sheet");
        var name = button.getAttribute("data-name");
        if (sheet) lineArt.src = sheet;
        else lineArt.src = PENGUIN;
        lineArt.alt = "Line-art coloring page: " + button.textContent.replace(/[^\w\s]/g, "").trim() + ".";
        save.setAttribute("download", "kaia-" + name + ".png");
        save.setAttribute("href", "#");
        if (canvas.drawArt) canvas.drawArt();
        else ctx.clearRect(0, 0, canvas.width, canvas.height);
        $$(".sheet-btn").forEach(function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
        chirp(680, 0.06, "sine", 0.025);
      });
    });
  })();

  /* ---------------- Mega Tower 67 ---------------- */
  (function megaTower() {
    var canvas = $("#towerCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#towerOverlay");
    var startBtn = $("#towerStart");
    var restartBtn = $("#towerRestart");
    var title = $("#towerTitle");
    var text = $("#towerText");
    var heightEl = $("#towerHeight");
    var coinsEl = $("#towerCoins");
    var timeEl = $("#towerTime");
    var robuxEl = $("#towerRobux");
    var hint = $("#towerHint");
    var FLOORS = 67;
    var TIME = 67;

    var player = { x: W / 2, y: 0, w: 26, h: 32, vx: 0, vy: 0, onGround: false };
    var platforms = [];
    var coins = [];
    var camY = 0;
    var coinsGot = 0;
    var robux = 0;
    var timeLeft = TIME;
    var running = false;
    var won = false;
    var timer = 0;
    var last = 0;
    var keys = { left: false, right: false };
    var jumpHeld = false;
    var lastSafe = null;

    function floorOf(y) {
      return Math.max(0, Math.min(FLOORS, Math.floor(-(y + player.h) / 58)));
    }

    function buildTower() {
      platforms = [];
      coins = [];
      var ground = { x: 0, y: 0, w: W, h: 60 };
      platforms.push(ground);
      var lastX = 40;
      for (var i = 1; i <= FLOORS; i++) {
        var w = i > 54 ? 74 : 96;
        var drift = ((i * 53) % 161) - 80;
        var x = clamp(lastX + drift, 40, W - 40 - w);
        lastX = x;
        var y = -i * 58;
        platforms.push({ x: x, y: y, w: w, h: 14 });
        coins.push({ x: x + w / 2, y: y - 26, got: false });
      }
    }

    function reset() {
      buildTower();
      player.x = W / 2;
      player.y = -player.h - 2;
      player.vx = 0;
      player.vy = 0;
      camY = player.y - H * 0.7;
      coinsGot = 0;
      robux = 0;
      timeLeft = TIME;
      won = false;
      lastSafe = platforms[0];
      updateHud();
    }

    function updateHud() {
      canvas._tower = { platforms: platforms, player: player };
      var floor = floorOf(player.y);
      heightEl.textContent = floor + " / " + FLOORS;
      coinsEl.textContent = coinsGot + " / 67";
      timeEl.textContent = String(Math.max(0, Math.ceil(timeLeft)));
      robuxEl.textContent = won ? "∞" : String(robux);
      canvas.setAttribute("data-floor", String(floor));
      canvas.setAttribute("data-coins", String(coinsGot));
      canvas.setAttribute("data-time", String(Math.max(0, Math.ceil(timeLeft))));
      canvas.setAttribute("data-won", won ? "true" : "false");
    }

    function finish(reason) {
      running = false;
      clearInterval(timer);
      if (reason === "win") {
        won = true;
        title.textContent = "Top floor! 🍄 INFINITE ROBUX";
        text.textContent = "You crossed all sixty-seven floors, grabbed " + coinsGot + " coins, and found Mario at the flag. Robux: ∞. Money: also ∞.";
        startBtn.textContent = "Climb it again";
        burstConfetti(50);
        twinkle();
      } else {
        title.textContent = "Out of time ⏰";
        text.textContent = "Sixty-seven seconds, gone. You were on floor " + floorOf(player.y) + " with " + coinsGot + " coins. The flag is still up there.";
        startBtn.textContent = "Try again";
        chirp(180, 0.25, "triangle", 0.05);
      }
      overlay.classList.remove("hide");
      updateHud();
    }

    function start() {
      reset();
      overlay.classList.add("hide");
      hint.textContent = "Grab the coins. Mario is on floor 67.";
      running = true;
      last = performance.now();
      clearInterval(timer);
      timer = setInterval(step, 16);
      chirp(520, 0.08, "square", 0.04);
    }

    function respawn() {
      var best = lastSafe || platforms[0];
      player.x = best.x + best.w / 2 - player.w / 2;
      player.y = best.y - player.h - 2;
      player.vx = 0;
      player.vy = 0;
      player.onGround = true;
      if (best.y - H * 0.62 < camY) camY = best.y - H * 0.62;
      timeLeft = Math.max(1, timeLeft - 2);
      chirp(200, 0.18, "triangle", 0.04);
      hint.textContent = "Fell. Two seconds gone. Keep going.";
    }

    function update(dt) {
      timeLeft -= dt;
      if (timeLeft <= 0) { finish("time"); return; }

      var speed = 300;
      player.vx = (keys.right ? 1 : 0) * speed - (keys.left ? 1 : 0) * speed;
      if (jumpHeld && player.onGround) {
        player.vy = -590;
        player.onGround = false;
        chirp(720, 0.07, "square", 0.035);
      }
      player.vy += 1800 * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.x = clamp(player.x, 8, W - player.w - 8);

      player.onGround = false;
      for (var i = 0; i < platforms.length; i++) {
        var p = platforms[i];
        if (player.vy < 0) continue;
        var withinX = player.x + player.w > p.x && player.x < p.x + p.w;
        var feet = player.y + player.h;
        if (withinX && feet > p.y && feet < p.y + p.h + 18) {
          player.y = p.y - player.h;
          player.vy = 0;
          player.onGround = true;
          lastSafe = p;
        }
      }

      coins.forEach(function (coin) {
        if (coin.got) return;
        if (Math.abs(coin.x - (player.x + player.w / 2)) < 26 && Math.abs(coin.y - (player.y + player.h / 2)) < 30) {
          coin.got = true;
          coinsGot += 1;
          robux += 1;
          chirp(1040, 0.07, "square", 0.035);
        }
      });

      if (player.y - H * 0.62 < camY) camY = player.y - H * 0.62;
      if (player.y > camY + H + 60) respawn();

      var flag = platforms[FLOORS];
      if (player.y < flag.y - 30) { finish("win"); return; }
      updateHud();
    }

    function roundRect(c, x, y, w, h, r) {
      c.beginPath();
      if (c.roundRect) c.roundRect(x, y, w, h, r);
      else c.rect(x, y, w, h);
      c.closePath();
    }

    function drawBlockBrick(x, y, w, h) {
      ctx.fillStyle = "#8a5a3b";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      ctx.stroke();
    }

    function draw() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#0d2740");
      sky.addColorStop(0.55, "#2f7fa8");
      sky.addColorStop(1, "#7fd3ff");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (var c = 0; c < 14; c++) {
        var cx = (c * 97) % W;
        var cy = ((c * 61) - camY * 0.25) % H;
        if (cy < 0) cy += H;
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.arc(cx + 18, cy - 7, 20, 0, Math.PI * 2);
        ctx.arc(cx + 40, cy, 15, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(0, -camY);

      platforms.forEach(function (p, i) {
        if (p.y + p.h < camY - 40 || p.y > camY + H + 40) return;
        if (i === 0) {
          ctx.fillStyle = "#3f7d4f";
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = "#2b5c39";
          for (var g = 0; g < p.w; g += 26) ctx.fillRect(p.x + g + 6, p.y + 6, 12, 8);
          return;
        }
        drawBlockBrick(p.x, p.y, p.w, p.h);
      });

      coins.forEach(function (coin) {
        if (coin.got || coin.y < camY - 30 || coin.y > camY + H + 30) return;
        ctx.save();
        ctx.translate(coin.x, coin.y + Math.sin((performance.now() + coin.x) / 320) * 3);
        ctx.fillStyle = "#ffd93d";
        ctx.strokeStyle = "#b98a10";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#b98a10";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText("R", 0, 4);
        ctx.restore();
      });

      var flag = platforms[FLOORS];
      ctx.save();
      ctx.translate(flag.x + flag.w / 2, flag.y);
      ctx.fillStyle = "#c9ced6";
      ctx.fillRect(-2, -120, 5, 120);
      ctx.fillStyle = "#ff5252";
      ctx.beginPath();
      ctx.moveTo(3, -118);
      ctx.lineTo(52, -104);
      ctx.lineTo(3, -88);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#35c759";
      ctx.beginPath();
      ctx.arc(-16, -6, 15, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd93d";
      ctx.fillRect(-30, -6, 30, 12);
      ctx.fillStyle = "#e8c4a8";
      ctx.beginPath();
      ctx.arc(3, -6, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(-2, -8, 2, 0, Math.PI * 2);
      ctx.arc(8, -8, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff5252";
      ctx.fillRect(-12, -21, 30, 8);
      ctx.fillStyle = "#2f80ed";
      ctx.fillRect(-12, 8, 26, 16);
      ctx.restore();

      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(player.w / 2, player.h + 3, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd93d";
      roundRect(ctx, 0, 0, player.w, player.h, 7);
      ctx.fill();
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#2f80ed";
      ctx.fillRect(0, 0, player.w, 9);
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(8, 16, 2.4, 0, Math.PI * 2);
      ctx.arc(18, 16, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();

      ctx.fillStyle = "rgba(6,18,26,0.72)";
      roundRect(ctx, 12, 12, 176, 26, 8);
      ctx.fill();
      ctx.fillStyle = "#ffd93d";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "left";
      ctx.fillText("ROBUX " + (won ? "∞" : robux) + "  ·  COINS " + coinsGot, 22, 30);
    }

    function step() {
      if (!running) return;
      var now = performance.now();
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      if (running && !document.hidden) draw();
    }

    function hold(el, key) {
      if (!el) return;
      el.addEventListener("pointerdown", function (e) { e.preventDefault(); keys[key] = true; });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        el.addEventListener(evt, function () { keys[key] = false; });
      });
    }

    startBtn.addEventListener("click", start);
    restartBtn.addEventListener("click", start);
    hold($("#towerLeft"), "left");
    hold($("#towerRight"), "right");
    var jumpBtn = $("#towerJump");
    if (jumpBtn) {
      jumpBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); jumpHeld = true; });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        jumpBtn.addEventListener(evt, function () { jumpHeld = false; });
      });
    }

    document.addEventListener("keydown", function (e) {
      var pane = $("#tower");
      if (!pane) return;
      var rect = pane.getBoundingClientRect();
      var inView = rect.bottom > 120 && rect.top < (window.innerHeight || 800);
      if (!inView && !running) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { keys.left = true; e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { keys.right = true; e.preventDefault(); }
      if (e.key === " " || e.code === "Space" || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        if (!running) start();
        else jumpHeld = true;
      }
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
      if (e.key === " " || e.code === "Space" || e.key === "ArrowUp" || e.key === "w" || e.key === "W") jumpHeld = false;
    });

    reset();
    draw();
  })();

  /* ---------------- Free Kick Frenzy ---------------- */
  (function freeKickFrenzy() {
    var canvas = $("#freeKickCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#freeKickOverlay");
    var startBtn = $("#fkStart");
    var titleEl = $("#fkTitle");
    var textEl = $("#fkText");
    var goalsEl = $("#fkGoals");
    var shotsEl = $("#fkShots");
    var lastEl = $("#fkLast");
    var pane = $("#gameFreeKick");
    var DEFAULT_TITLE = "Free Kick Frenzy!";
    var DEFAULT_TEXT = "Five free kicks. Aim for a corner, bend the ball around the wall with curve, and catch the power meter in the sweet spot. Score three or more to win.";
    var DEFAULT_BTN = "Line up the first kick";
    var running = false;
    var raf = 0;
    var last = 0;
    var phase = "ready";
    var goals = 0;
    var shots = 0;
    var MAX_SHOTS = 5;
    var aim = 360;
    var curve = 0;
    var power = 0;
    var powerT = 0;
    var flightT = 0;
    var flightDur = 0.9;
    var shotAim = 360;
    var shotCurve = 0;
    var shotPower = 0;
    var shotKeeperX = 360;
    var wallHit = false;
    var keeperSave = false;
    var lastResult = "";
    var resultT = 0;
    var keys = { left: false, right: false, curveL: false, curveR: false };
    var confetti = [];
    var crowd = [];
    var WALL_X = [322, 360, 398];
    var WALL_HALF = 17;
    var WALL_Y = 228;
    var GOAL_X0 = 170;
    var GOAL_X1 = 550;
    var GOAL_TOP = 108;
    var GOAL_BOTTOM = 220;
    for (var c = 0; c < 100; c++) {
      crowd.push({ x: rand(W), y: 24 + rand(78), r: 1.4 + Math.random() * 2, color: pick(["#ffd93d", "#ff5252", "#8fe0ff", "#ffffff", "#35c759", "#9b5de5"]) });
    }

    function updateHud() {
      goalsEl.textContent = String(goals);
      shotsEl.textContent = shots + " / " + MAX_SHOTS;
      lastEl.textContent = lastResult || "—";
      canvas.setAttribute("data-state", running ? "playing" : (phase === "over" ? (goals >= 3 ? "won" : "lost") : "ready"));
      canvas.setAttribute("data-phase", phase);
      canvas.setAttribute("data-score", String(goals));
      canvas.setAttribute("data-shots", String(shots));
      canvas.setAttribute("data-aim", String(Math.round(aim)));
      canvas.setAttribute("data-curve", curve.toFixed(2));
      canvas.setAttribute("data-power", power.toFixed(2));
      canvas.setAttribute("data-last", lastResult || "none");
    }

    function resetGame() {
      goals = 0;
      shots = 0;
      phase = "ready";
      aim = 360;
      curve = 0;
      power = 0;
      powerT = 0;
      lastResult = "";
      resultT = 0;
      flightT = 0;
      wallHit = false;
      keeperSave = false;
      confetti = [];
      keys.left = keys.right = keys.curveL = keys.curveR = false;
      updateHud();
    }

    function startGame() {
      resetGame();
      overlay.classList.add("hide");
      running = true;
      last = performance.now();
      if (startBtn.blur) startBtn.blur();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      chirp(520, 0.08, "square", 0.035);
      updateHud();
    }

    function endGame() {
      running = false;
      phase = "over";
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      titleEl.textContent = goals >= 3 ? "Free kick hero! 🏆" : "Full time! ⚽";
      textEl.textContent = "You scored " + goals + " out of " + MAX_SHOTS + " free kicks. " + (goals >= 3 ? "The crowd is singing your name. Want another five?" : "Aim for the corners and bend it around the wall. One more go?");
      startBtn.textContent = "Take five more";
      overlay.classList.remove("hide");
      updateHud();
      if (goals >= 3) { twinkle(); burstConfetti(30); }
    }

    function kick() {
      if (!running || phase !== "ready") return;
      shotAim = aim;
      shotCurve = curve;
      shotPower = power;
      var tWall = (355 - WALL_Y) / (355 - GOAL_TOP);
      var xAtWall = 360 + (shotAim - 360) * tWall + shotCurve * 110 * Math.sin(Math.PI * tWall);
      wallHit = false;
      for (var i = 0; i < WALL_X.length; i++) if (Math.abs(xAtWall - WALL_X[i]) < WALL_HALF + 6) wallHit = true;
      if (shotPower < 0.18) wallHit = true;
      var guess = 360 + (shotAim - 360) * 0.55 + (Math.random() - 0.5) * 110;
      shotKeeperX = clamp(guess, 240, 480);
      keeperSave = Math.abs(shotAim - shotKeeperX) < 30 && shotPower > 0.12;
      flightT = 0;
      phase = "flight";
      lastResult = "";
      resultT = 0;
      chirp(700, 0.07, "square", 0.04);
      updateHud();
    }

    function resolveKick() {
      shots += 1;
      if (wallHit) {
        lastResult = "Blocked";
        chirp(160, 0.18, "triangle", 0.045);
      } else if (keeperSave) {
        lastResult = "Saved";
        chirp(190, 0.18, "triangle", 0.045);
      } else {
        lastResult = "Goal!";
        goals += 1;
        chirp(980, 0.14, "sine", 0.05);
        burstConfetti(20);
        for (var i = 0; i < 24; i++) {
          confetti.push({ x: W / 2 + (Math.random() - 0.5) * 80, y: 180, vx: (Math.random() - 0.5) * 240, vy: -80 - Math.random() * 180, life: 1 + Math.random(), color: pick(["#ffd93d", "#ff5252", "#35c759", "#2f80ed", "#9b5de5"]) });
        }
      }
      phase = "result";
      resultT = 0;
      updateHud();
    }

    function update(dt) {
      if (phase === "ready") {
        powerT += dt * 1.7;
        power = (Math.sin(powerT) + 1) / 2;
        if (keys.left) aim -= 230 * dt;
        if (keys.right) aim += 230 * dt;
        if (keys.curveL) curve -= 1.4 * dt;
        if (keys.curveR) curve += 1.4 * dt;
        aim = clamp(aim, 215, 505);
        curve = clamp(curve, -1, 1);
      } else if (phase === "flight") {
        flightT += dt / flightDur;
        if (flightT >= 1) {
          flightT = 1;
          resolveKick();
        }
      } else if (phase === "result") {
        resultT += dt;
        if (resultT >= 1.2) {
          if (shots >= MAX_SHOTS) { endGame(); return; }
          phase = "ready";
          lastResult = "";
          resultT = 0;
          powerT = 0;
        }
      }
      for (var i = confetti.length - 1; i >= 0; i--) {
        var p = confetti[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 240 * dt;
        p.life -= dt;
        if (p.life <= 0) confetti.splice(i, 1);
      }
      updateHud();
    }

    function ballPos(t) {
      return {
        x: 360 + (shotAim - 360) * t + shotCurve * 110 * Math.sin(Math.PI * t),
        y: 355 + (GOAL_TOP + 20 - 355) * t
      };
    }

    function drawFigure(x, y, shirt, shorts, skin, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale || 1, scale || 1);
      ctx.fillStyle = "rgba(18,48,71,0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 26, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shorts;
      ctx.fillRect(-10, 8, 20, 14);
      ctx.fillStyle = skin;
      ctx.fillRect(-10, 22, 7, 8);
      ctx.fillRect(3, 22, 7, 8);
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.moveTo(-13, -12);
      ctx.lineTo(13, -12);
      ctx.lineTo(11, 10);
      ctx.lineTo(-11, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(0, -22, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(-4, -24, 1.8, 0, Math.PI * 2);
      ctx.arc(4, -24, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#7fd4ff");
      sky.addColorStop(0.55, "#d9f4ff");
      sky.addColorStop(0.56, "#56b85a");
      sky.addColorStop(1, "#2f8f46");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // stadium stands and crowd
      ctx.fillStyle = "#17496b";
      ctx.fillRect(0, 0, W, 100);
      ctx.fillStyle = "#0f3550";
      for (var row = 0; row < 4; row++) ctx.fillRect(0, 16 + row * 20, W, 8);
      crowd.forEach(function (p) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "#123047";
      ctx.font = "900 13px 'Arial Black', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("KAIA STADIUM", W / 2, 94);

      // pitch stripes and penalty arc
      for (var s = 0; s < 8; s++) {
        ctx.fillStyle = s % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)";
        ctx.fillRect(s * 90, 250, 90, H - 250);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, 260, 110, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();

      // goal frame and net
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(GOAL_X0, GOAL_TOP, GOAL_X1 - GOAL_X0, GOAL_BOTTOM - GOAL_TOP);
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1;
      for (var gx = GOAL_X0 + 20; gx < GOAL_X1; gx += 20) {
        ctx.beginPath();
        ctx.moveTo(gx, GOAL_TOP);
        ctx.lineTo(gx, GOAL_BOTTOM);
        ctx.stroke();
      }
      for (var gy = GOAL_TOP + 18; gy < GOAL_BOTTOM; gy += 18) {
        ctx.beginPath();
        ctx.moveTo(GOAL_X0, gy);
        ctx.lineTo(GOAL_X1, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(GOAL_X0, GOAL_BOTTOM);
      ctx.lineTo(GOAL_X0, GOAL_TOP);
      ctx.lineTo(GOAL_X1, GOAL_TOP);
      ctx.lineTo(GOAL_X1, GOAL_BOTTOM);
      ctx.stroke();

      // wall defenders
      WALL_X.forEach(function (wx, i) {
        drawFigure(wx, WALL_Y, i === 1 ? "#ff5252" : "#2f80ed", "#123047", "#e8c4a8", 1.05);
      });

      // keeper
      var keeperX = phase === "flight" || phase === "result" ? 360 + (shotKeeperX - 360) * clamp(flightT * 1.25, 0, 1) : 360 + Math.sin(performance.now() / 420) * 22;
      ctx.save();
      ctx.translate(keeperX, 202);
      ctx.fillStyle = "#35c759";
      ctx.fillRect(-18, -8, 36, 38);
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-18, -8, 36, 38);
      ctx.fillStyle = "#ffd93d";
      ctx.beginPath();
      ctx.arc(0, -24, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff5252";
      ctx.fillRect(-17, -34, 34, 8);
      ctx.fillStyle = "#e8c4a8";
      ctx.beginPath();
      ctx.arc(-27, 4, 8, 0, Math.PI * 2);
      ctx.arc(27, 4, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(-5, -26, 2.2, 0, Math.PI * 2);
      ctx.arc(5, -26, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // aim reticle in ready
      if (running && phase === "ready") {
        ctx.save();
        ctx.strokeStyle = "#ffd93d";
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(aim, GOAL_TOP + 20);
        ctx.lineTo(aim, 350);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(aim, GOAL_TOP + 20, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(aim - 20, GOAL_TOP + 20);
        ctx.lineTo(aim + 20, GOAL_TOP + 20);
        ctx.moveTo(aim, GOAL_TOP);
        ctx.lineTo(aim, GOAL_TOP + 40);
        ctx.stroke();
        ctx.restore();
      }

      // ball
      var ballX = 360;
      var ballY = 355;
      var ballR = 13;
      if (phase === "flight" || phase === "result") {
        var bp = ballPos(flightT);
        ballX = bp.x;
        ballY = bp.y;
        ballR = 13 * (1 - 0.25 * flightT);
      }
      ctx.save();
      ctx.fillStyle = "rgba(18,48,71,0.2)";
      ctx.beginPath();
      ctx.ellipse(ballX, ballY + ballR + 3, ballR * 1.1, ballR * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#123047";
      for (var k = 0; k < 5; k++) {
        var ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(ballX + Math.cos(ang) * ballR * 0.55, ballY + Math.sin(ang) * ballR * 0.55, ballR * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // power meter
      if (running && phase === "ready") {
        var barW = 300;
        var barX = (W - barW) / 2;
        var barY = H - 46;
        ctx.fillStyle = "rgba(18,48,71,0.75)";
        ctx.fillRect(barX - 6, barY - 6, barW + 12, 26);
        var pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        pg.addColorStop(0, "#ff5252");
        pg.addColorStop(0.6, "#ffd93d");
        pg.addColorStop(1, "#35c759");
        ctx.fillStyle = pg;
        ctx.fillRect(barX, barY, barW, 14);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.strokeRect(barX + barW * 0.65, barY, barW * 0.25, 14);
        ctx.fillStyle = "#123047";
        ctx.fillRect(barX + barW * power - 4, barY - 4, 8, 22);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("POWER", W / 2, barY - 12);
      }

      // messages
      if (lastResult) {
        ctx.save();
        ctx.font = "900 54px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#123047";
        ctx.fillStyle = lastResult === "Goal!" ? "#ffd93d" : "#ff5252";
        ctx.strokeText(lastResult, W / 2, 300);
        ctx.fillText(lastResult, W / 2, 300);
        ctx.restore();
      }
      if (running && phase === "ready") {
        ctx.fillStyle = "rgba(18,48,71,0.78)";
        ctx.fillRect(14, H - 82, 210, 58);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("Aim: " + Math.round(aim) + " · Curve: " + (curve === 0 ? "straight" : (curve > 0 ? "right " : "left ") + Math.abs(Math.round(curve * 100)) + "%"), 22, H - 58);
        ctx.fillText("←/→ aim · A/D curve · Space kick", 22, H - 38);
      }

      confetti.forEach(function (p) {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 6, 10);
      });
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      draw();
      if (running) raf = requestAnimationFrame(frame);
      else raf = 0;
    }

    function hold(id, key) {
      var el = $(id);
      if (!el) return;
      function down(e) { keys[key] = true; if (e && e.preventDefault) e.preventDefault(); }
      function up() { keys[key] = false; }
      el.addEventListener("pointerdown", down);
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) { el.addEventListener(evt, up); });
      el.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") down(e); });
      el.addEventListener("keyup", up);
    }
    hold("#fkAimLeft", "left");
    hold("#fkAimRight", "right");
    hold("#fkCurveLeft", "curveL");
    hold("#fkCurveRight", "curveR");
    var kickBtn = $("#fkKick");
    if (kickBtn) kickBtn.addEventListener("click", kick);

    document.addEventListener("keydown", function (e) {
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      var k = e.key;
      if (k === "ArrowLeft" || k === "a" || k === "A") {
        if (k === "ArrowLeft") keys.left = true; else keys.curveL = true;
        e.preventDefault();
      } else if (k === "ArrowRight" || k === "d" || k === "D") {
        if (k === "ArrowRight") keys.right = true; else keys.curveR = true;
        e.preventDefault();
      } else if (k === " " || e.code === "Space") {
        e.preventDefault();
        if (!running) { if (phase === "ready" || phase === "over") startGame(); }
        else kick();
      }
    });
    document.addEventListener("keyup", function (e) {
      var k = e.key;
      if (k === "ArrowLeft") keys.left = false;
      if (k === "ArrowRight") keys.right = false;
      if (k === "a" || k === "A") keys.curveL = false;
      if (k === "d" || k === "D") keys.curveR = false;
    });

    var aimingPointer = false;
    function pointAim(e) {
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) * (rect.width ? W / rect.width : 1);
      aim = clamp(GOAL_X0 + (x / W) * (GOAL_X1 - GOAL_X0), 215, 505);
    }
    canvas.addEventListener("pointerdown", function (e) {
      if (!running || phase !== "ready") return;
      aimingPointer = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      pointAim(e);
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!running || !aimingPointer || phase !== "ready") return;
      pointAim(e);
      e.preventDefault();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      canvas.addEventListener(evt, function () { aimingPointer = false; });
    });

    startBtn.addEventListener("click", startGame);
    arcadeStop.gameFreeKick = function () {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      resetGame();
      phase = "ready";
      overlay.classList.remove("hide");
      titleEl.textContent = DEFAULT_TITLE;
      textEl.textContent = DEFAULT_TEXT;
      startBtn.textContent = DEFAULT_BTN;
      updateHud();
      draw();
    };

    resetGame();
    draw();
  })();

  /* ---------------- Keeper Hero ---------------- */
  (function keeperHero() {
    var canvas = $("#keeperCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#keeperOverlay");
    var startBtn = $("#keeperStart");
    var titleEl = $("#keeperTitle");
    var textEl = $("#keeperText");
    var savesEl = $("#keeperSaves");
    var shotsEl = $("#keeperShots");
    var statusEl = $("#keeperStatus");
    var pane = $("#gameKeeper");
    var DEFAULT_TITLE = "Keeper Hero!";
    var DEFAULT_TEXT = "You are the goalkeeper. Eight shots are coming. Slide left and right, then dive to stretch your reach. Save five or more to win the shootout.";
    var DEFAULT_BTN = "Take your gloves";
    var running = false;
    var raf = 0;
    var last = 0;
    var phase = "ready";
    var saves = 0;
    var shots = 0;
    var MAX_SHOTS = 8;
    var keeperX = 360;
    var diveT = 0;
    var shotDelay = 0.8;
    var ballT = 0;
    var ballDur = 1.0;
    var targetX = 360;
    var targetY = 160;
    var result = "";
    var resultT = 0;
    var keys = { left: false, right: false };
    var crowd = [];
    var GOAL_X0 = 165;
    var GOAL_X1 = 555;
    var GOAL_TOP = 95;
    var GOAL_BOTTOM = 225;
    for (var c = 0; c < 100; c++) {
      crowd.push({ x: rand(W), y: 22 + rand(68), r: 1.4 + Math.random() * 2, color: pick(["#ffd93d", "#ff5252", "#8fe0ff", "#ffffff", "#35c759", "#9b5de5"]) });
    }

    function updateHud() {
      savesEl.textContent = String(saves);
      shotsEl.textContent = shots + " / " + MAX_SHOTS;
      statusEl.textContent = phase === "ready" ? "Get ready…" : phase === "shot" ? "Dive!" : phase === "result" ? result : (saves >= 5 ? "Champion!" : "Full time");
      canvas.setAttribute("data-state", running ? "playing" : (phase === "over" ? (saves >= 5 ? "won" : "lost") : "ready"));
      canvas.setAttribute("data-phase", phase);
      canvas.setAttribute("data-saves", String(saves));
      canvas.setAttribute("data-shots", String(shots));
      canvas.setAttribute("data-keeper", String(Math.round(keeperX)));
      canvas.setAttribute("data-target-x", String(Math.round(targetX)));
      canvas.setAttribute("data-result", result || "none");
    }

    function resetGame() {
      saves = 0;
      shots = 0;
      phase = "ready";
      keeperX = 360;
      diveT = 0;
      shotDelay = 0.8;
      ballT = 0;
      result = "";
      resultT = 0;
      keys.left = keys.right = false;
      updateHud();
    }

    function startGame() {
      resetGame();
      overlay.classList.add("hide");
      running = true;
      last = performance.now();
      if (startBtn.blur) startBtn.blur();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      chirp(520, 0.08, "square", 0.035);
      updateHud();
    }

    function endGame() {
      running = false;
      phase = "over";
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      titleEl.textContent = saves >= 5 ? "Wall of gloves! 🧤" : "So close! 🦵";
      textEl.textContent = "You saved " + saves + " out of " + MAX_SHOTS + " shots. " + (saves >= 5 ? "Nothing gets past you today. Want to guard the goal again?" : "Watch the ball and dive early. One more round?");
      startBtn.textContent = "Guard the goal again";
      overlay.classList.remove("hide");
      updateHud();
      if (saves >= 5) { twinkle(); burstConfetti(30); }
    }

    function beginShot() {
      if (!running || phase !== "ready") return;
      var side = Math.random() < 0.65 ? (keeperX < 360 ? 1 : -1) : (Math.random() < 0.5 ? -1 : 1);
      targetX = clamp(360 + side * (95 + Math.random() * 155), 190, 530);
      targetY = 105 + Math.random() * 100;
      ballT = 0;
      shots += 1;
      diveT = 0;
      result = "";
      phase = "shot";
      chirp(680, 0.06, "square", 0.035);
      updateHud();
    }

    function dive() {
      if (!running || phase !== "shot" || diveT > 0) return;
      diveT = 0.42;
      chirp(440, 0.08, "triangle", 0.04);
    }

    function resolveShot() {
      var reach = diveT > 0 ? 98 : 44;
      var saved = Math.abs(keeperX - targetX) <= reach;
      if (saved) {
        saves += 1;
        result = "SAVED!";
        chirp(980, 0.12, "sine", 0.05);
        burstConfetti(16);
      } else {
        result = "GOAL!";
        chirp(160, 0.2, "triangle", 0.05);
      }
      phase = "result";
      resultT = 0;
      updateHud();
    }

    function update(dt) {
      if (phase === "ready") {
        shotDelay -= dt;
        if (shotDelay <= 0) beginShot();
      } else if (phase === "shot") {
        ballT += dt / ballDur;
        if (ballT >= 1) {
          ballT = 1;
          resolveShot();
        }
      } else if (phase === "result") {
        resultT += dt;
        if (resultT >= 1.15) {
          if (shots >= MAX_SHOTS) { endGame(); return; }
          phase = "ready";
          result = "";
          resultT = 0;
          shotDelay = 0.8;
          ballT = 0;
          diveT = 0;
        }
      }
      if (phase === "ready" || phase === "shot") {
        if (diveT > 0) diveT = Math.max(0, diveT - dt);
        var speed = diveT > 0 ? 260 : 410;
        if (keys.left) keeperX -= speed * dt;
        if (keys.right) keeperX += speed * dt;
        keeperX = clamp(keeperX, 185, 535);
      }
      updateHud();
    }

    function drawKeeper(x, y, diving) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "rgba(18,48,71,0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 30, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // legs
      ctx.fillStyle = "#ff9f1c";
      ctx.fillRect(-12, 14, 8, 16);
      ctx.fillRect(4, 14, 8, 16);
      // body
      ctx.fillStyle = "#35c759";
      ctx.beginPath();
      ctx.ellipse(0, 2, 19, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // belly
      ctx.fillStyle = "#d9f7d0";
      ctx.beginPath();
      ctx.ellipse(0, 8, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // head
      ctx.fillStyle = "#ffd93d";
      ctx.beginPath();
      ctx.arc(0, -26, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // crest
      ctx.fillStyle = "#ff5252";
      ctx.beginPath();
      ctx.moveTo(-8, -40);
      ctx.lineTo(0, -52);
      ctx.lineTo(8, -40);
      ctx.closePath();
      ctx.fill();
      // eyes
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(-6, -29, 2.4, 0, Math.PI * 2);
      ctx.arc(6, -29, 2.4, 0, Math.PI * 2);
      ctx.fill();
      // beak
      ctx.fillStyle = "#ff9f1c";
      ctx.beginPath();
      ctx.moveTo(-5, -21);
      ctx.lineTo(5, -21);
      ctx.lineTo(0, -12);
      ctx.closePath();
      ctx.fill();
      // gloves
      ctx.fillStyle = "#ff5252";
      var armY = diving ? -8 : 2;
      var spread = diving ? 36 : 25;
      ctx.beginPath();
      ctx.arc(-spread, armY, 10, 0, Math.PI * 2);
      ctx.arc(spread, armY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#7fd4ff");
      sky.addColorStop(0.5, "#d9f4ff");
      sky.addColorStop(0.52, "#56b85a");
      sky.addColorStop(1, "#2f8f46");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#17496b";
      ctx.fillRect(0, 0, W, 90);
      ctx.fillStyle = "#0f3550";
      for (var row = 0; row < 4; row++) ctx.fillRect(0, 12 + row * 18, W, 7);
      crowd.forEach(function (p) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // goal and net
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(GOAL_X0, GOAL_TOP, GOAL_X1 - GOAL_X0, GOAL_BOTTOM - GOAL_TOP);
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1;
      for (var gx = GOAL_X0 + 20; gx < GOAL_X1; gx += 20) {
        ctx.beginPath();
        ctx.moveTo(gx, GOAL_TOP);
        ctx.lineTo(gx, GOAL_BOTTOM);
        ctx.stroke();
      }
      for (var gy = GOAL_TOP + 18; gy < GOAL_BOTTOM; gy += 18) {
        ctx.beginPath();
        ctx.moveTo(GOAL_X0, gy);
        ctx.lineTo(GOAL_X1, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(GOAL_X0, GOAL_BOTTOM);
      ctx.lineTo(GOAL_X0, GOAL_TOP);
      ctx.lineTo(GOAL_X1, GOAL_TOP);
      ctx.lineTo(GOAL_X1, GOAL_BOTTOM);
      ctx.stroke();

      // pitch stripes and penalty spot
      for (var s = 0; s < 8; s++) {
        ctx.fillStyle = s % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)";
        ctx.fillRect(s * 90, 250, 90, H - 250);
      }
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.ellipse(360, 355, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // keeper
      drawKeeper(keeperX, 212, diveT > 0);

      // shooter kiwi dragon at the bottom
      ctx.save();
      ctx.translate(360, 382);
      ctx.fillStyle = "rgba(18,48,71,0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 18, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8b5a2b";
      ctx.beginPath();
      ctx.ellipse(0, 2, 23, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#a9743f";
      ctx.beginPath();
      ctx.arc(0, -18, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd93d";
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.lineTo(6, -15);
      ctx.lineTo(0, -5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#123047";
      ctx.beginPath();
      ctx.arc(-5, -22, 2.2, 0, Math.PI * 2);
      ctx.arc(5, -22, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // ball
      var bx = 360;
      var by = 352;
      var br = 13;
      if (phase === "shot" || phase === "result") {
        bx = 360 + (targetX - 360) * ballT;
        by = 352 + (targetY - 352) * ballT;
        br = 13 * (1 - 0.3 * ballT);
      }
      ctx.save();
      ctx.fillStyle = "rgba(18,48,71,0.2)";
      ctx.beginPath();
      ctx.ellipse(bx, by + br + 3, br * 1.1, br * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#123047";
      for (var k = 0; k < 5; k++) {
        var ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(bx + Math.cos(ang) * br * 0.55, by + Math.sin(ang) * br * 0.55, br * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (phase === "ready" && running) {
        ctx.fillStyle = "rgba(18,48,71,0.78)";
        ctx.fillRect(W / 2 - 110, 246, 220, 34);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 16px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Shot incoming…", W / 2, 269);
      }
      if (result) {
        ctx.save();
        ctx.font = "900 54px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#123047";
        ctx.fillStyle = result === "SAVED!" ? "#ffd93d" : "#ff5252";
        ctx.strokeText(result, W / 2, 310);
        ctx.fillText(result, W / 2, 310);
        ctx.restore();
      }
      if (running) {
        ctx.fillStyle = "rgba(18,48,71,0.78)";
        ctx.fillRect(14, H - 56, 290, 38);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("←/→ move · Space dive · or drag on the pitch", 22, H - 32);
      }
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      draw();
      if (running) raf = requestAnimationFrame(frame);
      else raf = 0;
    }

    function hold(id, key) {
      var el = $(id);
      if (!el) return;
      function down(e) { keys[key] = true; if (e && e.preventDefault) e.preventDefault(); }
      function up() { keys[key] = false; }
      el.addEventListener("pointerdown", down);
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) { el.addEventListener(evt, up); });
      el.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") down(e); });
      el.addEventListener("keyup", up);
    }
    hold("#keeperLeft", "left");
    hold("#keeperRight", "right");
    var diveBtn = $("#keeperDive");
    if (diveBtn) diveBtn.addEventListener("click", dive);

    document.addEventListener("keydown", function (e) {
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      var k = e.key;
      if (k === "ArrowLeft" || k === "a" || k === "A") { keys.left = true; e.preventDefault(); }
      else if (k === "ArrowRight" || k === "d" || k === "D") { keys.right = true; e.preventDefault(); }
      else if (k === " " || e.code === "Space") {
        e.preventDefault();
        if (!running) { if (phase === "ready" || phase === "over") startGame(); }
        else dive();
      }
    });
    document.addEventListener("keyup", function (e) {
      var k = e.key;
      if (k === "ArrowLeft" || k === "a" || k === "A") keys.left = false;
      if (k === "ArrowRight" || k === "d" || k === "D") keys.right = false;
    });

    var dragging = false;
    function pointMove(e) {
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) * (rect.width ? W / rect.width : 1);
      keeperX = clamp(GOAL_X0 + (x / W) * (GOAL_X1 - GOAL_X0), 185, 535);
    }
    canvas.addEventListener("pointerdown", function (e) {
      if (!running) return;
      dragging = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      pointMove(e);
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!running || !dragging) return;
      pointMove(e);
      e.preventDefault();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      canvas.addEventListener(evt, function () { dragging = false; });
    });

    startBtn.addEventListener("click", startGame);
    arcadeStop.gameKeeper = function () {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      resetGame();
      phase = "ready";
      overlay.classList.remove("hide");
      titleEl.textContent = DEFAULT_TITLE;
      textEl.textContent = DEFAULT_TEXT;
      startBtn.textContent = DEFAULT_BTN;
      updateHud();
      draw();
    };

    resetGame();
    draw();
  })();

  /* ---------------- Merge Blockarina ---------------- */
  (function mergeBlockarina() {
    var canvas = $("#mergeCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#mergeOverlay");
    var startBtn = $("#mergeStart");
    var titleEl = $("#mergeTitle");
    var textEl = $("#mergeText");
    var healthEl = $("#mergeHealth");
    var oppEl = $("#mergeOpponent");
    var lootEl = $("#mergeLoot");
    var slotsEl = $("#mergeSlots");
    var pane = $("#gameMerge");
    var DEFAULT_TITLE = "Merge Blockarina!";
    var DEFAULT_TEXT = "Blocks pop up on your blue base. Stand close and punch them for items, or merge two matching blocks into a bigger one for better loot. Pick a slot, use rockets, shields and boots, and defeat all three opponents. Defeated rivals drop their loot for you.";
    var DEFAULT_BTN = "Enter the arena";
    var running = false;
    var raf = 0;
    var last = 0;
    var state = "ready";
    var clock = 0;
    var round = 0;
    var loot = 0;
    var player = null;
    var opp = null;
    var slots = [];
    var blocks = [];
    var projectiles = [];
    var effects = [];
    var particles = [];
    var spawnP = 1.1;
    var spawnO = 1.4;
    var aiMergeT = 2.6;
    var aiPunchT = 2.8;
    var msg = "";
    var msgT = 0;
    var nextRoundT = 0;
    var pendingWin = false;
    var keys = { up: false, down: false, left: false, right: false };
    var slotBtns = [];
    var ITEMS = {
      rocket: { name: "Rocket", icon: "🚀", dmg: 28, color: "#ff5252" },
      blaster: { name: "Blaster", icon: "🔫", dmg: 12, color: "#2f80ed" },
      sword: { name: "Sword", icon: "⚔️", dmg: 24, color: "#9b5de5" },
      shield: { name: "Shield", icon: "🛡️", dur: 6, color: "#35c759" },
      boots: { name: "Boots", icon: "👟", dur: 7, color: "#ff9f1c" },
      heal: { name: "Heal", icon: "🍎", heal: 30, color: "#ff8fa3" }
    };
    var ITEM_KEYS = Object.keys(ITEMS);
    var OPPONENTS = [
      { name: "Block Bot", hp: 70, dmg: 7, atk: 2.6 },
      { name: "Rocket Rival", hp: 105, dmg: 10, atk: 2.2 },
      { name: "Mega Blockarina", hp: 150, dmg: 13, atk: 1.8 }
    ];
    var ARENA = { x0: -15, x1: 15, z0: -10, z1: 10 };
    var BASE_P = { x: -7, z: 0, r: 2.3 };
    var BASE_O = { x: 7, z: 0, r: 2.3 };
    var SLOT_OFFSETS = [];
    for (var sz = -1; sz <= 1; sz++) {
      for (var sx = -1; sx <= 1; sx++) SLOT_OFFSETS.push({ x: sx * 1.35, z: sz * 1.35 });
    }
    var LEVEL_COLORS = ["", "#35c759", "#2f80ed", "#ffd93d", "#9b5de5"];
    var cam = { x: 0, y: 0, z: 0 };
    var basis = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: -1 };
    var focal = 560;

    function blockColor(level) {
      return LEVEL_COLORS[level] || "#ffffff";
    }

    function shade(hex, f) {
      var n = parseInt(hex.slice(1), 16);
      var r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
      var g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
      var b = clamp(Math.round((n & 255) * f), 0, 255);
      return "rgb(" + r + "," + g + "," + b + ")";
    }

    function updateHud() {
      if (!player || !opp) return;
      healthEl.textContent = String(Math.ceil(player.hp));
      oppEl.textContent = (round + 1) + " / " + OPPONENTS.length;
      lootEl.textContent = String(loot);
      canvas.setAttribute("data-state", running ? "playing" : state);
      canvas.setAttribute("data-health", String(Math.ceil(player.hp)));
      canvas.setAttribute("data-opponent", String(round + 1));
      canvas.setAttribute("data-opponent-hp", String(opp.alive ? Math.ceil(opp.hp) : 0));
      canvas.setAttribute("data-loot", String(loot));
      canvas.setAttribute("data-slots", String(slots.filter(Boolean).length));
      canvas.setAttribute("data-shield", player.shieldT > 0 ? "true" : "false");
      canvas.setAttribute("data-boots", player.bootsT > 0 ? "true" : "false");
    }

    function renderSlots() {
      slotBtns.forEach(function (btn, i) {
        var s = slots[i];
        btn.classList.toggle("sel", i === player.slot);
        btn.setAttribute("aria-pressed", i === player.slot ? "true" : "false");
        if (s) {
          btn._ico.textContent = ITEMS[s.type].icon;
          btn._cnt.textContent = "×" + s.count;
          btn.setAttribute("aria-label", "Slot " + (i + 1) + ": " + ITEMS[s.type].name + " x" + s.count);
          btn.style.setProperty("--slot-color", ITEMS[s.type].color);
        } else {
          btn._ico.textContent = "·";
          btn._cnt.textContent = "empty";
          btn.setAttribute("aria-label", "Slot " + (i + 1) + ": empty");
          btn.style.removeProperty("--slot-color");
        }
      });
    }

    for (var si = 0; si < 5; si++) {
      (function (idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "slot-btn";
        btn.setAttribute("data-slot", String(idx));
        var keySpan = document.createElement("span");
        keySpan.className = "slot-key";
        keySpan.textContent = String(idx + 1);
        var icoSpan = document.createElement("span");
        icoSpan.className = "slot-ico";
        var cntSpan = document.createElement("span");
        cntSpan.className = "slot-count";
        btn.appendChild(keySpan);
        btn.appendChild(icoSpan);
        btn.appendChild(cntSpan);
        btn._ico = icoSpan;
        btn._cnt = cntSpan;
        btn.addEventListener("click", function () {
          if (!player) return;
          player.slot = idx;
          renderSlots();
          chirp(540, 0.04, "sine", 0.02);
        });
        slotsEl.appendChild(btn);
        slotBtns.push(btn);
      })(si);
    }

    function startRound(i) {
      round = i;
      var def = OPPONENTS[i];
      opp = { name: def.name, hp: def.hp, maxHp: def.hp, dmg: def.dmg, atk: def.atk, atkT: 1.8, alive: true, hitT: 0, x: BASE_O.x, z: BASE_O.z + 3.1 };
      blocks = blocks.filter(function (b) { return b.team === "player"; });
      spawnO = 1.2;
      aiMergeT = 2.6;
      aiPunchT = 2.8;
      pendingWin = false;
      nextRoundT = 0;
      updateHud();
    }

    function resetGame() {
      clock = 0;
      loot = 0;
      blocks = [];
      projectiles = [];
      effects = [];
      particles = [];
      spawnP = 1.1;
      spawnO = 1.4;
      aiMergeT = 2.6;
      aiPunchT = 2.8;
      msg = "Merge matching blocks. Punch them for loot!";
      msgT = 4;
      pendingWin = false;
      nextRoundT = 0;
      keys.up = keys.down = keys.left = keys.right = false;
      player = { x: -7, z: 3.1, hp: 100, maxHp: 100, shieldT: 0, bootsT: 0, slot: 0, cd: 0, hurtT: 0 };
      slots = [{ type: "rocket", count: 1 }, null, null, null, null];
      startRound(0);
      renderSlots();
      updateHud();
    }

    function startGame() {
      resetGame();
      overlay.classList.add("hide");
      state = "playing";
      running = true;
      last = performance.now();
      if (startBtn.blur) startBtn.blur();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      chirp(520, 0.08, "square", 0.035);
    }

    function endGame(kind) {
      running = false;
      state = kind === "win" ? "won" : "lost";
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (kind === "win") {
        titleEl.textContent = "Arena champion! 🏆";
        textEl.textContent = "You defeated all three opponents and stole " + loot + " loot. The whole arena is cheering for you. Play again?";
        startBtn.textContent = "Play again";
        twinkle();
        burstConfetti(30);
      } else {
        titleEl.textContent = "Knocked out! 💥";
        textEl.textContent = "You reached opponent " + (round + 1) + " of 3 and collected " + loot + " loot. Merge bigger blocks for rockets and shields, then try again.";
        startBtn.textContent = "Try again";
        chirp(150, 0.25, "sawtooth", 0.05);
      }
      overlay.classList.remove("hide");
      updateHud();
      draw();
    }

    function addItem(type) {
      if (!ITEMS[type]) return false;
      for (var i = 0; i < slots.length; i++) {
        if (slots[i] && slots[i].type === type && slots[i].count < 9) {
          slots[i].count += 1;
          renderSlots();
          return true;
        }
      }
      for (var j = 0; j < slots.length; j++) {
        if (!slots[j]) {
          slots[j] = { type: type, count: 1 };
          renderSlots();
          return true;
        }
      }
      loot += 4;
      return false;
    }

    function spawnBlock(team) {
      var base = team === "player" ? BASE_P : BASE_O;
      var used = {};
      blocks.forEach(function (b) { if (b.team === team) used[b.slot] = true; });
      var free = [];
      for (var i = 0; i < SLOT_OFFSETS.length; i++) if (!used[i]) free.push(i);
      if (!free.length) return false;
      var slot = pick(free);
      var r = Math.random();
      var level = r < 0.6 ? 1 : r < 0.85 ? 2 : 3;
      blocks.push({ team: team, slot: slot, level: level, x: base.x + SLOT_OFFSETS[slot].x, z: base.z + SLOT_OFFSETS[slot].z, hitT: 0, born: clock });
      return true;
    }

    function countTeam(team) {
      var n = 0;
      blocks.forEach(function (b) { if (b.team === team) n++; });
      return n;
    }

    function spawnParticles(x, y, z, color, count) {
      for (var i = 0; i < count; i++) {
        particles.push({
          x: x, y: y, z: z,
          vx: (Math.random() - 0.5) * 3.2,
          vy: 1 + Math.random() * 3.2,
          vz: (Math.random() - 0.5) * 3.2,
          t: 0, dur: 0.45 + Math.random() * 0.35,
          color: color, size: 3 + Math.random() * 3
        });
      }
    }

    function nearestBlock(maxDist) {
      var best = null;
      var bd = maxDist;
      blocks.forEach(function (b) {
        if (b.team !== "player") return;
        var d = Math.hypot(player.x - b.x, player.z - b.z);
        if (d < bd) { bd = d; best = b; }
      });
      return best;
    }

    function breakBlock(b) {
      var idx = blocks.indexOf(b);
      if (idx >= 0) blocks.splice(idx, 1);
      var level = b.level;
      var drops = [];
      if (level === 1) {
        if (Math.random() < 0.75) drops.push(pick(["blaster", "sword", "boots", "shield", "heal"]));
        else loot += 2;
      } else if (level === 2) {
        drops.push(pick(ITEM_KEYS));
      } else if (level === 3) {
        drops.push(pick(ITEM_KEYS));
        drops.push(pick(["rocket", "sword", "shield", "boots"]));
      } else {
        drops.push("rocket");
        drops.push(pick(ITEM_KEYS));
        loot += 5;
      }
      loot += level;
      drops.forEach(function (t) { addItem(t); });
      spawnParticles(b.x, 1.0, b.z, blockColor(level), 12);
      effects.push({ text: "+" + level + " loot", x: b.x, y: 1.7, z: b.z, t: 0, dur: 0.9, color: blockColor(level) });
      chirp(600 + level * 90, 0.08, "square", 0.035);
      msg = drops.length ? "Punched a level " + level + " block: got " + drops.map(function (t) { return ITEMS[t].name; }).join(" + ") : "Punched a block: +" + level + " loot";
      msgT = 2.2;
      updateHud();
      renderSlots();
    }

    function damageOpp(amount, source) {
      if (!opp.alive) return;
      opp.hp = Math.max(0, opp.hp - amount);
      opp.hitT = 0.25;
      effects.push({ text: "-" + amount + " " + source, x: opp.x, y: 2.4, z: opp.z, t: 0, dur: 0.9, color: "#ffd93d" });
      if (opp.hp <= 0) defeatOpponent();
      updateHud();
    }

    function defeatOpponent() {
      opp.alive = false;
      var stolen = [];
      for (var i = 0; i < 2; i++) {
        var t = pick(ITEM_KEYS);
        if (addItem(t)) stolen.push(ITEMS[t].name);
      }
      var bonus = 10 + round * 5;
      loot += bonus;
      effects.push({ text: "LOOT STOLEN!", x: opp.x, y: 2.8, z: opp.z, t: 0, dur: 1.6, color: "#ffd93d" });
      spawnParticles(opp.x, 1.2, opp.z, "#ffd93d", 22);
      msg = "Defeated " + opp.name + "! Stole " + (stolen.length ? stolen.join(" + ") : "loot") + " and +" + bonus + " loot.";
      msgT = 4;
      if (round >= OPPONENTS.length - 1) {
        pendingWin = true;
        nextRoundT = 1.6;
      } else {
        nextRoundT = 1.8;
      }
      chirp(820, 0.16, "sine", 0.05);
      twinkle();
      updateHud();
      renderSlots();
    }

    function damagePlayer(amount, source) {
      if (state !== "playing") return;
      if (player.shieldT > 0) {
        amount *= 0.25;
        player.shieldT = Math.max(0, player.shieldT - 1.0);
        msg = "Shield blocked most of " + source + "'s hit!";
        msgT = 1.3;
      }
      player.hp = Math.max(0, player.hp - amount);
      player.hurtT = 0.35;
      spawnParticles(player.x, 1.2, player.z, "#ff5252", 8);
      chirp(170, 0.12, "sawtooth", 0.04);
      if (player.hp <= 0) {
        endGame("lose");
        return;
      }
      updateHud();
    }

    function doPunch() {
      if (!running || state !== "playing" || player.cd > 0) return;
      player.cd = 0.32;
      var b = nearestBlock(2.7);
      if (b) {
        breakBlock(b);
        return;
      }
      if (opp.alive && Math.hypot(player.x - opp.x, player.z - opp.z) <= 3.7) {
        spawnParticles(opp.x, 1.3, opp.z, "#ffd93d", 6);
        chirp(420, 0.06, "square", 0.03);
        msg = "Punched " + opp.name + "!";
        msgT = 1.2;
        damageOpp(8, "Punch");
        return;
      }
      msg = "Get closer to a block on your base (or to a rival).";
      msgT = 1.4;
      chirp(220, 0.05, "square", 0.02);
    }

    function doMerge() {
      if (!running || state !== "playing" || player.cd > 0) return;
      if (Math.hypot(player.x - BASE_P.x, player.z - BASE_P.z) > 4.6) {
        msg = "Stand near your blue base to merge blocks.";
        msgT = 1.8;
        chirp(200, 0.05, "triangle", 0.02);
        return;
      }
      var mine = blocks.filter(function (b) { return b.team === "player" && b.level < 4; });
      var pair = null;
      for (var i = 0; i < mine.length && !pair; i++) {
        for (var j = i + 1; j < mine.length; j++) {
          if (mine[i].level === mine[j].level) {
            pair = [mine[i], mine[j]];
            break;
          }
        }
      }
      if (!pair) {
        msg = "Need two matching blocks below level 4 to merge.";
        msgT = 1.8;
        chirp(200, 0.05, "triangle", 0.02);
        return;
      }
      var keep = pair[0];
      var level = keep.level + 1;
      blocks.splice(blocks.indexOf(pair[0]), 1);
      blocks.splice(blocks.indexOf(pair[1]), 1);
      blocks.push({ team: "player", slot: keep.slot, level: level, x: keep.x, z: keep.z, hitT: 0, born: clock });
      player.cd = 0.25;
      spawnParticles(keep.x, 1.0, keep.z, blockColor(level), 14);
      effects.push({ text: "Merge!", x: keep.x, y: 1.8, z: keep.z, t: 0, dur: 0.9, color: "#ffd93d" });
      chirp(760 + level * 60, 0.09, "sine", 0.035);
      msg = "Merged into a level " + level + " block! Punch it for better loot.";
      msgT = 2.2;
      updateHud();
      renderSlots();
    }

    function useItem() {
      if (!running || state !== "playing") return;
      var slot = slots[player.slot];
      if (!slot || slot.count <= 0) {
        msg = "That slot is empty. Pick another slot with 1–5.";
        msgT = 1.4;
        return;
      }
      var type = slot.type;
      var def = ITEMS[type];
      if (type === "shield") {
        player.shieldT = def.dur;
        msg = "Shield up for " + def.dur + " seconds!";
        msgT = 1.5;
      } else if (type === "boots") {
        player.bootsT = def.dur;
        msg = "Speed boots on for " + def.dur + " seconds!";
        msgT = 1.5;
      } else if (type === "heal") {
        player.hp = Math.min(player.maxHp, player.hp + def.heal);
        spawnParticles(player.x, 1.2, player.z, "#ff8fa3", 10);
        msg = "Healed +" + def.heal + " HP!";
        msgT = 1.5;
      } else if (type === "sword") {
        if (!opp.alive) { msg = "No rival in range right now."; msgT = 1.2; return; }
        if (Math.hypot(player.x - opp.x, player.z - opp.z) > 5.2) {
          msg = "Too far for the sword — get closer!";
          msgT = 1.4;
          chirp(180, 0.06, "triangle", 0.025);
          return;
        }
        spawnParticles(opp.x, 1.4, opp.z, def.color, 12);
        msg = "Sword slash! -" + def.dmg + " HP";
        msgT = 1.2;
        damageOpp(def.dmg, "Sword");
      } else {
        if (!opp.alive) { msg = "No rival in range right now."; msgT = 1.2; return; }
        firePlayerProjectile(type, def.dmg);
      }
      slot.count -= 1;
      if (slot.count <= 0) slots[player.slot] = null;
      chirp(type === "rocket" ? 240 : type === "blaster" ? 420 : 620, 0.08, type === "rocket" ? "sawtooth" : "square", 0.04);
      renderSlots();
      updateHud();
    }

    function firePlayerProjectile(type, dmg) {
      projectiles.push({
        team: "player", type: type,
        x: player.x, y: 1.25, z: player.z,
        sx: player.x, sy: 1.25, sz: player.z,
        tx: opp.x, ty: 1.15, tz: opp.z,
        t: 0, dur: type === "rocket" ? 0.8 : 0.35,
        dmg: dmg, color: ITEMS[type].color
      });
      msg = type === "rocket" ? "Rocket away! 🚀" : "Blaster shot!";
      msgT = 1.2;
    }

    function fireOppProjectile() {
      projectiles.push({
        team: "opp", type: "blaster",
        x: opp.x, y: 1.3, z: opp.z,
        sx: opp.x, sy: 1.3, sz: opp.z,
        tx: player.x, ty: 1.1, tz: player.z,
        t: 0, dur: 0.55, dmg: opp.dmg, color: "#ff5252"
      });
      effects.push({ text: opp.name + " attacks!", x: opp.x, y: 2.3, z: opp.z, t: 0, dur: 0.7, color: "#ff8fa3" });
      chirp(300, 0.07, "square", 0.03);
    }

    function aiMerge() {
      var list = blocks.filter(function (b) { return b.team === "opp" && b.level < 4; });
      for (var i = 0; i < list.length; i++) {
        for (var j = i + 1; j < list.length; j++) {
          if (list[i].level === list[j].level) {
            var keep = list[i];
            var level = keep.level + 1;
            blocks.splice(blocks.indexOf(list[i]), 1);
            blocks.splice(blocks.indexOf(list[j]), 1);
            blocks.push({ team: "opp", slot: keep.slot, level: level, x: keep.x, z: keep.z, hitT: 0, born: clock });
            spawnParticles(keep.x, 1.0, keep.z, blockColor(level), 8);
            effects.push({ text: "Rival merge!", x: keep.x, y: 1.7, z: keep.z, t: 0, dur: 0.9, color: "#ff8fa3" });
            return true;
          }
        }
      }
      return false;
    }

    function aiPunch() {
      var list = blocks.filter(function (b) { return b.team === "opp"; });
      if (!list.length) return;
      list.sort(function (a, b) { return b.level - a.level; });
      var b = list[0];
      blocks.splice(blocks.indexOf(b), 1);
      opp.hp = Math.min(opp.maxHp, opp.hp + b.level * 2);
      spawnParticles(b.x, 1.0, b.z, blockColor(b.level), 8);
      effects.push({ text: "Rival loot +" + b.level, x: b.x, y: 1.6, z: b.z, t: 0, dur: 0.9, color: "#ff8fa3" });
    }

    function update(dt) {
      if (state !== "playing") return;
      clock += dt;
      player.cd = Math.max(0, player.cd - dt);
      player.shieldT = Math.max(0, player.shieldT - dt);
      player.bootsT = Math.max(0, player.bootsT - dt);
      player.hurtT = Math.max(0, player.hurtT - dt);
      if (msgT > 0) {
        msgT -= dt;
        if (msgT <= 0) msg = "";
      }

      var mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      var mz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      var len = Math.hypot(mx, mz);
      if (len > 0) {
        var spd = 5.4 * (player.bootsT > 0 ? 1.65 : 1);
        player.x += (mx / len) * spd * dt;
        player.z += (mz / len) * spd * dt;
        player.x = clamp(player.x, ARENA.x0 + 0.8, ARENA.x1 - 0.8);
        player.z = clamp(player.z, ARENA.z0 + 0.8, ARENA.z1 - 0.8);
      }

      spawnP -= dt;
      if (spawnP <= 0) {
        spawnP = Math.max(1.15, 1.9 - round * 0.12);
        if (countTeam("player") < 6) spawnBlock("player");
      }
      spawnO -= dt;
      if (spawnO <= 0) {
        spawnO = 2.2;
        if (opp.alive && nextRoundT <= 0 && countTeam("opp") < 6) spawnBlock("opp");
      }

      if (opp.alive && nextRoundT <= 0) {
        aiMergeT -= dt;
        if (aiMergeT <= 0) {
          aiMergeT = 2.8 + Math.random() * 1.2;
          aiMerge();
        }
        aiPunchT -= dt;
        if (aiPunchT <= 0) {
          aiPunchT = 2.5 + Math.random() * 1.4;
          aiPunch();
        }
        opp.atkT -= dt;
        if (opp.atkT <= 0) {
          opp.atkT = opp.atk + Math.random() * 0.7;
          fireOppProjectile();
        }
      }

      blocks.forEach(function (b) { if (b.hitT > 0) b.hitT -= dt; });

      for (var i = projectiles.length - 1; i >= 0; i--) {
        var p = projectiles[i];
        p.t += dt / p.dur;
        var tt = Math.min(1, p.t);
        p.x = p.sx + (p.tx - p.sx) * tt;
        p.z = p.sz + (p.tz - p.sz) * tt;
        p.y = p.sy + (p.ty - p.sy) * tt + (p.type === "rocket" ? Math.sin(tt * Math.PI) * 2.2 : 0);
        if (p.t >= 1) {
          if (p.team === "player") {
            if (opp.alive) {
              spawnParticles(p.tx, 1.2, p.tz, p.color, 14);
              damageOpp(p.dmg, p.type === "rocket" ? "Rocket" : "Blaster");
            }
          } else {
            var md = Math.hypot(player.x - p.tx, player.z - p.tz);
            if (md <= 1.7) {
              spawnParticles(p.tx, 1.0, p.tz, "#ff5252", 10);
              damagePlayer(p.dmg, opp.name);
            } else {
              effects.push({ text: "Dodged!", x: player.x, y: 2.2, z: player.z, t: 0, dur: 0.9, color: "#8fe0ff" });
              msg = "Dodged " + opp.name + "'s shot!";
              msgT = 1.1;
            }
          }
          projectiles.splice(i, 1);
        }
      }

      for (var e = effects.length - 1; e >= 0; e--) {
        effects[e].t += dt;
        if (effects[e].t >= effects[e].dur) effects.splice(e, 1);
      }
      for (var q = particles.length - 1; q >= 0; q--) {
        var pt = particles[q];
        pt.t += dt;
        if (pt.t >= pt.dur) { particles.splice(q, 1); continue; }
        pt.vy -= 9.5 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        if (pt.y < 0.05) { pt.y = 0.05; pt.vy = 0; }
      }

      if (nextRoundT > 0) {
        nextRoundT -= dt;
        if (nextRoundT <= 0) {
          nextRoundT = 0;
          if (pendingWin) {
            endGame("win");
            return;
          }
          startRound(round + 1);
          msg = "Round " + (round + 1) + ": " + opp.name + " enters the arena!";
          msgT = 2.4;
        }
      }
      updateHud();
    }

    function setupCamera() {
      cam.x = player.x * 0.25;
      cam.y = 11.5;
      cam.z = player.z + 14;
      var tx = player.x * 0.25;
      var ty = 0.8;
      var tz = player.z - 1;
      var fx = tx - cam.x;
      var fy = ty - cam.y;
      var fz = tz - cam.z;
      var fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl;
      fy /= fl;
      fz /= fl;
      var rx = -fz;
      var ry = 0;
      var rz = fx;
      var rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl;
      ry /= rl;
      rz /= rl;
      var ux = ry * fz - rz * fy;
      var uy = rz * fx - rx * fz;
      var uz = rx * fy - ry * fx;
      basis.rx = rx; basis.ry = ry; basis.rz = rz;
      basis.ux = ux; basis.uy = uy; basis.uz = uz;
      basis.fx = fx; basis.fy = fy; basis.fz = fz;
    }

    function project(x, y, z) {
      var dx = x - cam.x;
      var dy = y - cam.y;
      var dz = z - cam.z;
      var cx = dx * basis.rx + dy * basis.ry + dz * basis.rz;
      var cy = dx * basis.ux + dy * basis.uy + dz * basis.uz;
      var cz = dx * basis.fx + dy * basis.fy + dz * basis.fz;
      if (cz < 0.4) return null;
      var s = focal / cz;
      return { x: W / 2 + cx * s, y: H / 2 - cy * s, z: cz, s: s };
    }

    function drawBox(cx, cy, cz, sx, sy, sz, topColor, sideColor, alpha) {
      var x0 = cx - sx / 2;
      var x1 = cx + sx / 2;
      var y0 = cy;
      var y1 = cy + sy;
      var z0 = cz - sz / 2;
      var z1 = cz + sz / 2;
      var faces = [
        { n: [0, 1, 0], pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c: topColor },
        { n: [0, -1, 0], pts: [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], c: shade(sideColor, 0.55) },
        { n: [0, 0, 1], pts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c: shade(sideColor, 1.0) },
        { n: [0, 0, -1], pts: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], c: shade(sideColor, 0.78) },
        { n: [1, 0, 0], pts: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], c: shade(sideColor, 0.88) },
        { n: [-1, 0, 0], pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c: shade(sideColor, 0.7) }
      ];
      faces.forEach(function (f) {
        var fcx = (f.pts[0][0] + f.pts[1][0] + f.pts[2][0] + f.pts[3][0]) / 4;
        var fcy = (f.pts[0][1] + f.pts[1][1] + f.pts[2][1] + f.pts[3][1]) / 4;
        var fcz = (f.pts[0][2] + f.pts[1][2] + f.pts[2][2] + f.pts[3][2]) / 4;
        if (f.n[0] * (cam.x - fcx) + f.n[1] * (cam.y - fcy) + f.n[2] * (cam.z - fcz) <= 0) return;
        var ps = [];
        for (var i = 0; i < 4; i++) {
          var pp = project(f.pts[i][0], f.pts[i][1], f.pts[i][2]);
          if (!pp) return;
          ps.push(pp);
        }
        ctx.beginPath();
        ctx.moveTo(ps[0].x, ps[0].y);
        for (var k = 1; k < 4; k++) ctx.lineTo(ps[k].x, ps[k].y);
        ctx.closePath();
        if (alpha !== undefined) ctx.globalAlpha = alpha;
        ctx.fillStyle = f.c;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(18,48,71,0.35)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
    }

    function drawBlock(b) {
      var y = 0.22 + Math.sin(clock * 3 + b.slot * 1.7) * 0.07;
      var x = b.x;
      if (b.hitT > 0) x += Math.sin(b.hitT * 70) * 0.12;
      var top = blockColor(b.level);
      var side = shade(top, 0.72);
      drawBox(x, y, b.z, 0.86, 0.86, 0.86, top, side);
      var p = project(x, y + 1.3, b.z);
      if (p && p.z < 40) {
        ctx.save();
        ctx.font = "900 " + Math.min(20, Math.max(10, 420 / p.z)) + "px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#123047";
        ctx.fillStyle = "#ffffff";
        var label = "Lv " + b.level;
        ctx.strokeText(label, p.x, p.y);
        ctx.fillText(label, p.x, p.y);
        ctx.restore();
      }
    }

    function drawCharacter(ent, isOpp) {
      var base = isOpp ? BASE_O : BASE_P;
      var onBase = Math.hypot(ent.x - base.x, ent.z - base.z) < base.r;
      var baseY = onBase ? 0.18 : 0.05;
      var bob = Math.sin(clock * 6 + (isOpp ? 1 : 0)) * 0.04;
      var body = isOpp ? "#ff5252" : "#2f80ed";
      var side = isOpp ? "#b93838" : "#1f5fa8";
      var hit = isOpp ? ent.hitT : 0;
      var hx = hit > 0 ? Math.sin(hit * 80) * 0.15 : 0;
      drawBox(ent.x + hx, baseY + bob, ent.z, 0.82, 0.86, 0.82, body, side);
      drawBox(ent.x + hx, baseY + bob + 0.86, ent.z, 0.64, 0.58, 0.64, "#ffe066", "#d9a400");
      drawBox(ent.x + hx, baseY + bob + 1.44, ent.z, 0.26, 0.22, 0.26, isOpp ? "#9b5de5" : "#ff5252", isOpp ? "#6c3bb8" : "#b93838");
      if (!isOpp) {
        if (player.shieldT > 0) {
          var sp = project(ent.x, baseY + 0.9, ent.z);
          if (sp) {
            ctx.save();
            ctx.strokeStyle = "rgba(143,224,255," + (0.65 + 0.25 * Math.sin(clock * 10)) + ")";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, Math.max(18, sp.s * 1.35), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        if (player.hurtT > 0) {
          var hp = project(ent.x, baseY + 0.9, ent.z);
          if (hp) {
            ctx.save();
            ctx.strokeStyle = "rgba(255,82,82," + (0.7 * player.hurtT / 0.35) + ")";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(hp.x, hp.y, Math.max(20, hp.s * 1.5), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        var yp = project(ent.x, baseY + 2.25, ent.z);
        if (yp && yp.z < 40) {
          ctx.save();
          ctx.font = "900 12px 'Arial Black', sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 4;
          ctx.strokeStyle = "#123047";
          ctx.fillStyle = "#8fe0ff";
          ctx.strokeText("YOU", yp.x, yp.y);
          ctx.fillText("YOU", yp.x, yp.y);
          ctx.restore();
        }
      } else if (opp.alive) {
        var op = project(opp.x, 2.85, opp.z);
        if (op && op.z < 40) {
          ctx.save();
          var bw = 68;
          var bh = 9;
          var bx = op.x - bw / 2;
          var by = op.y;
          ctx.fillStyle = "rgba(18,48,71,0.85)";
          ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
          ctx.fillStyle = "#35c759";
          ctx.fillRect(bx, by, bw * Math.max(0, opp.hp / opp.maxHp), bh);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.font = "900 12px 'Arial Black', sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 4;
          ctx.strokeStyle = "#123047";
          ctx.fillStyle = "#ff8fa3";
          ctx.strokeText(opp.name, op.x, by - 8);
          ctx.fillText(opp.name, op.x, by - 8);
          ctx.restore();
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#0d2b45");
      sky.addColorStop(0.5, "#1b4a6b");
      sky.addColorStop(1, "#2f8f46");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      if (!player || !opp) return;
      setupCamera();

      // arena floor tiles
      var tile = 2.5;
      for (var gx = ARENA.x0; gx < ARENA.x1; gx += tile) {
        for (var gz = ARENA.z0; gz < ARENA.z1; gz += tile) {
          var x2 = Math.min(ARENA.x1, gx + tile);
          var z2 = Math.min(ARENA.z1, gz + tile);
          var a = project(gx, 0.02, gz);
          var b = project(x2, 0.02, gz);
          var c = project(x2, 0.02, z2);
          var d = project(gx, 0.02, z2);
          if (!a || !b || !c || !d) continue;
          ctx.fillStyle = ((Math.round(gx / tile) + Math.round(gz / tile)) % 2 === 0) ? "#2f8f46" : "#287c3d";
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineTo(c.x, c.y);
          ctx.lineTo(d.x, d.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(18,48,71,0.18)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // centre circle
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2;
      for (var seg = 0; seg < 24; seg++) {
        var a1 = (seg / 24) * Math.PI * 2;
        var a2 = ((seg + 1) / 24) * Math.PI * 2;
        var c1 = project(Math.cos(a1) * 3, 0.04, Math.sin(a1) * 3);
        var c2 = project(Math.cos(a2) * 3, 0.04, Math.sin(a2) * 3);
        if (!c1 || !c2) continue;
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.stroke();
      }

      // bases
      drawBox(BASE_P.x, 0.02, BASE_P.z, 4.6, 0.16, 4.6, "#2f80ed", "#1f5fa8");
      drawBox(BASE_O.x, 0.02, BASE_O.z, 4.6, 0.16, 4.6, "#ff5252", "#b93838");

      // sorted 3D objects
      var list = [];
      function addObj(x, z, fn) {
        var dx = x - cam.x;
        var dy = 0.5 - cam.y;
        var dz = z - cam.z;
        list.push({ d: dx * dx + dy * dy + dz * dz, fn: fn });
      }
      blocks.forEach(function (b) { addObj(b.x, b.z, function () { drawBlock(b); }); });
      addObj(player.x, player.z, function () { drawCharacter(player, false); });
      if (opp.alive) addObj(opp.x, opp.z, function () { drawCharacter(opp, true); });
      projectiles.forEach(function (p) {
        addObj(p.x, p.z, function () {
          var pp = project(p.x, p.y, p.z);
          if (!pp) return;
          var r = Math.max(3, pp.s * 0.38);
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pp.x, pp.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (p.type === "rocket") {
            ctx.fillStyle = "#ffd93d";
            ctx.beginPath();
            ctx.arc(pp.x, pp.y + r * 1.2, r * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      });
      list.sort(function (a, b) { return b.d - a.d; });
      list.forEach(function (o) { o.fn(); });

      // particles
      particles.forEach(function (p) {
        var pp = project(p.x, p.y, p.z);
        if (!pp) return;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p.t / p.dur);
        ctx.fillStyle = p.color;
        var sz = Math.max(2, p.size * (pp.s / 33));
        ctx.fillRect(pp.x - sz / 2, pp.y - sz / 2, sz, sz);
        ctx.restore();
      });

      // floating effects
      effects.forEach(function (e) {
        var pp = project(e.x, e.y + e.t * 0.9, e.z);
        if (!pp) return;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - e.t / e.dur);
        ctx.font = "900 15px 'Arial Black', sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#123047";
        ctx.fillStyle = e.color;
        ctx.strokeText(e.text, pp.x, pp.y);
        ctx.fillText(e.text, pp.x, pp.y);
        ctx.restore();
      });

      // HUD: round and opponent health
      ctx.save();
      ctx.fillStyle = "rgba(9,25,40,0.78)";
      ctx.fillRect(12, 12, 262, 62);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 14px 'Arial Black', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("ROUND " + (round + 1) + " / " + OPPONENTS.length + " · " + opp.name, 22, 33);
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fillRect(22, 44, 238, 14);
      ctx.fillStyle = "#ff5252";
      ctx.fillRect(22, 44, 238 * (opp.alive ? Math.max(0, opp.hp / opp.maxHp) : 0), 14);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 44, 238, 14);
      ctx.fillStyle = "#ffd93d";
      ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
      ctx.fillText(opp.alive ? "Opponent HP " + Math.ceil(opp.hp) + " / " + opp.maxHp : "Opponent defeated!", 24, 68);
      ctx.restore();

      // status pills
      var sx = W - 12;
      if (player.bootsT > 0) {
        var btxt = "👟 Boots " + Math.ceil(player.bootsT) + "s";
        ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
        var bw2 = ctx.measureText(btxt).width + 22;
        sx -= bw2;
        ctx.fillStyle = "rgba(9,25,40,0.8)";
        ctx.fillRect(sx, 14, bw2, 28);
        ctx.fillStyle = "#ff9f1c";
        ctx.textAlign = "left";
        ctx.fillText(btxt, sx + 10, 33);
        sx -= 8;
      }
      if (player.shieldT > 0) {
        var stxt = "🛡️ Shield " + Math.ceil(player.shieldT) + "s";
        ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
        var sw2 = ctx.measureText(stxt).width + 22;
        sx -= sw2;
        ctx.fillStyle = "rgba(9,25,40,0.8)";
        ctx.fillRect(sx, 14, sw2, 28);
        ctx.fillStyle = "#8fe0ff";
        ctx.textAlign = "left";
        ctx.fillText(stxt, sx + 10, 33);
      }

      // message bar
      if (msg) {
        ctx.save();
        ctx.font = "bold 14px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        var mw = Math.min(W - 24, ctx.measureText(msg).width + 28);
        ctx.fillStyle = "rgba(9,25,40,0.82)";
        ctx.fillRect((W - mw) / 2, H - 46, mw, 32);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(msg, W / 2, H - 25);
        ctx.restore();
      }
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      draw();
      if (running) raf = requestAnimationFrame(frame);
      else raf = 0;
    }

    function hold(id, key) {
      var el = $(id);
      if (!el) return;
      function down(e) { keys[key] = true; if (e && e.preventDefault) e.preventDefault(); }
      function up() { keys[key] = false; }
      el.addEventListener("pointerdown", down);
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) { el.addEventListener(evt, up); });
      el.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") down(e); });
      el.addEventListener("keyup", up);
    }
    hold("#mergeUp", "up");
    hold("#mergeDown", "down");
    hold("#mergeLeft", "left");
    hold("#mergeRight", "right");
    var punchBtn = $("#mergePunch");
    if (punchBtn) punchBtn.addEventListener("click", doPunch);
    var mergeBtn = $("#mergeDoMerge");
    if (mergeBtn) mergeBtn.addEventListener("click", doMerge);
    var useBtn = $("#mergeUse");
    if (useBtn) useBtn.addEventListener("click", useItem);

    document.addEventListener("keydown", function (e) {
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      var k = e.key;
      if (k === "ArrowUp" || k === "w" || k === "W") { keys.up = true; e.preventDefault(); }
      else if (k === "ArrowDown" || k === "s" || k === "S") { keys.down = true; e.preventDefault(); }
      else if (k === "ArrowLeft" || k === "a" || k === "A") { keys.left = true; e.preventDefault(); }
      else if (k === "ArrowRight" || k === "d" || k === "D") { keys.right = true; e.preventDefault(); }
      else if (k === " " || e.code === "Space") {
        e.preventDefault();
        if (!running) { if (state === "ready" || state === "won" || state === "lost") startGame(); }
        else doPunch();
      } else if (k === "e" || k === "E") { e.preventDefault(); doMerge(); }
      else if (k === "f" || k === "F") { e.preventDefault(); useItem(); }
      else if (k >= "1" && k <= "5") {
        if (player) { player.slot = parseInt(k, 10) - 1; renderSlots(); }
      }
    });
    document.addEventListener("keyup", function (e) {
      var k = e.key;
      if (k === "ArrowUp" || k === "w" || k === "W") keys.up = false;
      if (k === "ArrowDown" || k === "s" || k === "S") keys.down = false;
      if (k === "ArrowLeft" || k === "a" || k === "A") keys.left = false;
      if (k === "ArrowRight" || k === "d" || k === "D") keys.right = false;
    });

    startBtn.addEventListener("click", startGame);
    arcadeStop.gameMerge = function () {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      state = "ready";
      resetGame();
      overlay.classList.remove("hide");
      titleEl.textContent = DEFAULT_TITLE;
      textEl.textContent = DEFAULT_TEXT;
      startBtn.textContent = DEFAULT_BTN;
      updateHud();
      draw();
    };

    resetGame();
    draw();
  })();

  /* ---------------- 3D Minecraft ---------------- */
  (function minecraft3D() {
    var canvas = $("#mineCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#mineOverlay");
    var startBtn = $("#mineStart");
    var titleEl = $("#mineTitle");
    var textEl = $("#mineText");
    var brokenEl = $("#mineBroken");
    var placedEl = $("#minePlaced");
    var holdingEl = $("#mineHolding");
    var hotbarEl = $("#mineHotbar");
    var pane = $("#gameMine");
    var DEFAULT_TITLE = "3D Minecraft";
    var DEFAULT_TEXT = "Explore a real 3D block world. Walk with WASD, look around by dragging or with the arrow keys, break blocks with a click or Space, and place the block in your hotbar with right-click or R. Trees, water, sand, stone and grass are all waiting.";
    var DEFAULT_BTN = "Enter the world";
    var running = false;
    var raf = 0;
    var last = 0;
    var SX = 16;
    var SY = 8;
    var SZ = 16;
    var AIR = 0;
    var GRASS = 1;
    var DIRT = 2;
    var STONE = 3;
    var WOOD = 4;
    var LEAVES = 5;
    var SAND = 6;
    var WATER = 7;
    var INFO = {};
    INFO[GRASS] = { name: "Grass", top: "#5fb85a", side: "#7a5a3a", color: "#5fb85a" };
    INFO[DIRT] = { name: "Dirt", top: "#8b5a2b", side: "#7a4e26", color: "#8b5a2b" };
    INFO[STONE] = { name: "Stone", top: "#9aa3ad", side: "#7f8891", color: "#9aa3ad" };
    INFO[WOOD] = { name: "Wood", top: "#b9854f", side: "#8a5a30", color: "#a9743f" };
    INFO[LEAVES] = { name: "Leaves", top: "#2f9e4f", side: "#237a3d", color: "#2f9e4f" };
    INFO[SAND] = { name: "Sand", top: "#e8d28a", side: "#cdb46b", color: "#e8d28a" };
    var HOTBAR = [GRASS, DIRT, STONE, WOOD, LEAVES, SAND];
    var world = new Uint8Array(SX * SY * SZ);
    var mesh = [];
    var inventory = {};
    var selected = 0;
    var broken = 0;
    var placed = 0;
    var msg = "";
    var msgT = 0;
    var player = null;
    var keys = { fwd: false, back: false, left: false, right: false, turnL: false, turnR: false, lookU: false, lookD: false };
    var hotBtns = [];
    var cam = { x: 0, y: 0, z: 0 };
    var basis = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: -1 };
    var focal = 340;
    var FACE_DEFS = [
      { off: [0, 1, 0], n: [0, 1, 0], corners: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], top: true, shade: 1 },
      { off: [0, -1, 0], n: [0, -1, 0], corners: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]], bottom: true, shade: 0.55 },
      { off: [1, 0, 0], n: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.82 },
      { off: [-1, 0, 0], n: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.72 },
      { off: [0, 0, 1], n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.9 },
      { off: [0, 0, -1], n: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.64 }
    ];

    function shade(hex, f) {
      var n = parseInt(hex.slice(1), 16);
      var r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
      var g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
      var b = clamp(Math.round((n & 255) * f), 0, 255);
      return "rgb(" + r + "," + g + "," + b + ")";
    }

    function blockFaceColor(type, def, water) {
      if (water) return "#4fb8f0";
      var info = INFO[type];
      if (!info) return "#ffffff";
      if (def.top) return info.top;
      if (def.bottom) return shade(info.side, 0.55);
      return shade(info.side, def.shade || 1);
    }

    function idx(x, y, z) {
      return (y * SZ + z) * SX + x;
    }

    function getBlock(x, y, z) {
      if (x < 0 || x >= SX || z < 0 || z >= SZ || y >= SY) return AIR;
      if (y < 0) return STONE;
      return world[idx(x, y, z)];
    }

    function setBlock(x, y, z, t) {
      if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return false;
      world[idx(x, y, z)] = t;
      return true;
    }

    function solidTopAt(x, z) {
      var bx = Math.floor(x);
      var bz = Math.floor(z);
      if (bx < 0 || bx >= SX || bz < 0 || bz >= SZ) return 0;
      for (var y = SY - 1; y >= 0; y--) {
        var t = getBlock(bx, y, bz);
        if (t && t !== WATER) return y + 1;
      }
      return 0;
    }

    function waterTopAt(x, z) {
      var bx = Math.floor(x);
      var bz = Math.floor(z);
      if (bx < 0 || bx >= SX || bz < 0 || bz >= SZ) return 0;
      for (var y = SY - 1; y >= 0; y--) {
        if (getBlock(bx, y, bz) === WATER) return y + 1;
      }
      return 0;
    }

    function targetEyeY() {
      if (!player) return 6;
      return Math.max(solidTopAt(player.x, player.z), waterTopAt(player.x, player.z)) + 1.65;
    }

    function rebuildMesh() {
      mesh = [];
      for (var y = 0; y < SY; y++) {
        for (var z = 0; z < SZ; z++) {
          for (var x = 0; x < SX; x++) {
            var t = world[idx(x, y, z)];
            if (!t) continue;
            if (t === WATER) {
              if (getBlock(x, y + 1, z) === AIR) {
                var wdef = FACE_DEFS[0];
                mesh.push({ x: x, y: y, z: z, type: t, face: 0, water: true, color: blockFaceColor(t, wdef, true) });
              }
              continue;
            }
            for (var f = 0; f < FACE_DEFS.length; f++) {
              var def = FACE_DEFS[f];
              var nb = getBlock(x + def.off[0], y + def.off[1], z + def.off[2]);
              if (nb === AIR || nb === WATER) {
                mesh.push({ x: x, y: y, z: z, type: t, face: f, water: false, color: blockFaceColor(t, def, false) });
              }
            }
          }
        }
      }
    }

    function resetWorld() {
      world.fill(0);
      for (var x = 0; x < SX; x++) {
        for (var z = 0; z < SZ; z++) {
          var h = Math.round(3.2 + Math.sin(x * 0.55 + 1.3) * 1.05 + Math.cos(z * 0.5 - 0.7) * 0.95 + Math.sin((x + z) * 0.32) * 0.6);
          h = clamp(h, 1, 5);
          var pond = Math.hypot(x - 12.5, z - 12.5) < 2.8;
          if (pond) h = 1;
          for (var y = 0; y <= h; y++) {
            var t;
            if (y === h) t = pond ? SAND : (h <= 2 ? SAND : GRASS);
            else if (y >= h - 2) t = DIRT;
            else t = STONE;
            setBlock(x, y, z, t);
          }
          if (pond) {
            for (var wy = h + 1; wy <= 2; wy++) setBlock(x, wy, z, WATER);
          }
        }
      }
      var trees = [[3, 4], [12, 5], [4, 12], [9, 3], [7, 13]];
      trees.forEach(function (tr) {
        var tx = tr[0];
        var tz = tr[1];
        var gy = -1;
        for (var ty = SY - 1; ty >= 0; ty--) {
          var tb = getBlock(tx, ty, tz);
          if (tb && tb !== WATER) { gy = ty; break; }
        }
        if (gy < 0 || gy > 5) return;
        var baseType = getBlock(tx, gy, tz);
        if (baseType === SAND || baseType === WATER) return;
        for (var trunk = gy + 1; trunk <= gy + 3 && trunk < SY; trunk++) setBlock(tx, trunk, tz, WOOD);
        var topY = Math.min(SY - 1, gy + 3);
        for (var lx = tx - 1; lx <= tx + 1; lx++) {
          for (var lz = tz - 1; lz <= tz + 1; lz++) {
            for (var ly = topY; ly <= topY + 1 && ly < SY; ly++) {
              if (lx < 0 || lx >= SX || lz < 0 || lz >= SZ) continue;
              if (lx === tx && lz === tz && ly === topY) continue;
              if (Math.abs(lx - tx) === 1 && Math.abs(lz - tz) === 1 && ly === topY + 1) continue;
              if (getBlock(lx, ly, lz) === AIR) setBlock(lx, ly, lz, LEAVES);
            }
          }
        }
        if (topY + 1 < SY && getBlock(tx, topY + 1, tz) === AIR) setBlock(tx, topY + 1, tz, LEAVES);
      });
      inventory = {};
      HOTBAR.forEach(function (type) { inventory[type] = 8; });
      selected = 0;
      broken = 0;
      placed = 0;
      msg = "";
      msgT = 0;
      keys.fwd = keys.back = keys.left = keys.right = keys.turnL = keys.turnR = keys.lookU = keys.lookD = false;
      player = { x: 8.5, z: 8.5, yaw: Math.PI, pitch: -0.12, y: 0 };
      player.y = targetEyeY();
      rebuildMesh();
      updateHud();
      updateHotbar();
      updateData();
    }

    function updateHud() {
      if (!player) return;
      brokenEl.textContent = String(broken);
      placedEl.textContent = String(placed);
      holdingEl.textContent = INFO[HOTBAR[selected]].name;
      canvas.setAttribute("data-state", running ? "playing" : "ready");
      canvas.setAttribute("data-breaks", String(broken));
      canvas.setAttribute("data-places", String(placed));
      canvas.setAttribute("data-selected", String(HOTBAR[selected]));
      canvas.setAttribute("data-inv", String(inventory[HOTBAR[selected]] || 0));
    }

    function updateData() {
      if (!player) return;
      canvas.setAttribute("data-x", player.x.toFixed(2));
      canvas.setAttribute("data-z", player.z.toFixed(2));
      canvas.setAttribute("data-yaw", player.yaw.toFixed(3));
      canvas.setAttribute("data-pitch", player.pitch.toFixed(3));
    }

    function updateHotbar() {
      hotBtns.forEach(function (btn, i) {
        var type = HOTBAR[i];
        var info = INFO[type];
        var count = inventory[type] || 0;
        btn.classList.toggle("sel", i === selected);
        btn.setAttribute("aria-pressed", i === selected ? "true" : "false");
        btn._cnt.textContent = String(count);
        btn.setAttribute("aria-label", info.name + " block, " + count + " left");
      });
      var current = HOTBAR[selected];
      holdingEl.textContent = INFO[current].name;
      canvas.setAttribute("data-selected", String(current));
      canvas.setAttribute("data-inv", String(inventory[current] || 0));
    }

    HOTBAR.forEach(function (type, i) {
      var info = INFO[type];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hot-btn";
      btn.setAttribute("data-block", String(type));
      var keySpan = document.createElement("span");
      keySpan.className = "hot-key";
      keySpan.textContent = String(i + 1);
      var sw = document.createElement("span");
      sw.className = "hot-swatch";
      sw.style.background = info.color;
      var nameSpan = document.createElement("span");
      nameSpan.className = "hot-name";
      nameSpan.textContent = info.name;
      var cntSpan = document.createElement("span");
      cntSpan.className = "hot-count";
      btn.appendChild(keySpan);
      btn.appendChild(sw);
      btn.appendChild(nameSpan);
      btn.appendChild(cntSpan);
      btn._cnt = cntSpan;
      btn.addEventListener("click", function () {
        selected = i;
        updateHotbar();
        chirp(520, 0.04, "sine", 0.02);
      });
      hotbarEl.appendChild(btn);
      hotBtns.push(btn);
    });

    function startGame() {
      resetWorld();
      overlay.classList.add("hide");
      running = true;
      last = performance.now();
      if (startBtn.blur) startBtn.blur();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      chirp(520, 0.08, "square", 0.035);
      updateHud();
    }

    function getDir() {
      var cp = Math.cos(player.pitch);
      return { x: Math.sin(player.yaw) * cp, y: Math.sin(player.pitch), z: Math.cos(player.yaw) * cp };
    }

    function raycast() {
      if (!player) return null;
      var dir = getDir();
      var ox = player.x;
      var oy = player.y;
      var oz = player.z;
      var prev = { x: Math.floor(ox), y: Math.floor(oy), z: Math.floor(oz) };
      for (var d = 0.08; d < 6; d += 0.05) {
        var px = ox + dir.x * d;
        var py = oy + dir.y * d;
        var pz = oz + dir.z * d;
        var bx = Math.floor(px);
        var by = Math.floor(py);
        var bz = Math.floor(pz);
        if (bx === prev.x && by === prev.y && bz === prev.z) continue;
        if (bx < 0 || bx >= SX || by < 0 || by >= SY || bz < 0 || bz >= SZ) {
          prev = { x: bx, y: by, z: bz };
          continue;
        }
        var t = getBlock(bx, by, bz);
        if (t && t !== WATER) {
          return { x: bx, y: by, z: bz, type: t, prev: { x: prev.x, y: prev.y, z: prev.z }, dist: d };
        }
        prev = { x: bx, y: by, z: bz };
      }
      return null;
    }

    function mineBlock() {
      if (!running) return;
      var hit = raycast();
      if (!hit) {
        msg = "Aim at a block to mine.";
        msgT = 1.2;
        return;
      }
      setBlock(hit.x, hit.y, hit.z, AIR);
      inventory[hit.type] = (inventory[hit.type] || 0) + 1;
      broken += 1;
      rebuildMesh();
      chirp(360, 0.06, "square", 0.03);
      msg = "Mined " + INFO[hit.type].name + "! +1 in your hotbar.";
      msgT = 1.4;
      updateHud();
      updateHotbar();
    }

    function placeBlock() {
      if (!running) return;
      var type = HOTBAR[selected];
      if ((inventory[type] || 0) <= 0) {
        msg = "Out of " + INFO[type].name + " blocks!";
        msgT = 1.4;
        return;
      }
      var hit = raycast();
      if (!hit) {
        msg = "Aim at a block to place next to it.";
        msgT = 1.4;
        return;
      }
      var p = hit.prev;
      if (p.x < 0 || p.x >= SX || p.y < 0 || p.y >= SY || p.z < 0 || p.z >= SZ) {
        msg = "Can't place outside the world.";
        msgT = 1.4;
        return;
      }
      var existing = getBlock(p.x, p.y, p.z);
      if (existing !== AIR && existing !== WATER) return;
      var pbx = Math.floor(player.x);
      var pby = Math.floor(player.y);
      var pbz = Math.floor(player.z);
      if (p.x === pbx && p.z === pbz && (p.y === pby || p.y === pby - 1)) {
        msg = "You're standing there!";
        msgT = 1.2;
        return;
      }
      setBlock(p.x, p.y, p.z, type);
      inventory[type] -= 1;
      placed += 1;
      rebuildMesh();
      chirp(520, 0.06, "sine", 0.03);
      msg = "Placed " + INFO[type].name + ".";
      msgT = 1.2;
      updateHud();
      updateHotbar();
    }

    function update(dt) {
      if (!player) return;
      if (msgT > 0) {
        msgT -= dt;
        if (msgT <= 0) msg = "";
      }
      var fwd = (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0);
      var strafe = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (fwd !== 0 || strafe !== 0) {
        var sy = Math.sin(player.yaw);
        var cy = Math.cos(player.yaw);
        var mx = sy * fwd - cy * strafe;
        var mz = cy * fwd + sy * strafe;
        var ml = Math.hypot(mx, mz) || 1;
        var speed = 4.3;
        var nx = clamp(player.x + (mx / ml) * speed * dt, 0.6, SX - 0.6);
        var nz = clamp(player.z + (mz / ml) * speed * dt, 0.6, SZ - 0.6);
        var curFeet = solidTopAt(player.x, player.z);
        if (solidTopAt(nx, nz) - curFeet <= 1.2) {
          player.x = nx;
          player.z = nz;
        } else {
          if (solidTopAt(nx, player.z) - curFeet <= 1.2) player.x = nx;
          if (solidTopAt(player.x, nz) - curFeet <= 1.2) player.z = nz;
        }
      }
      if (keys.turnL) player.yaw += 1.9 * dt;
      if (keys.turnR) player.yaw -= 1.9 * dt;
      if (keys.lookU) player.pitch += 1.4 * dt;
      if (keys.lookD) player.pitch -= 1.4 * dt;
      player.pitch = clamp(player.pitch, -1.15, 1.15);
      var ty = targetEyeY();
      player.y += (ty - player.y) * Math.min(1, dt * 10);
      updateData();
    }

    function setupCamera() {
      cam.x = player.x;
      cam.y = player.y;
      cam.z = player.z;
      var cp = Math.cos(player.pitch);
      var sp = Math.sin(player.pitch);
      var sy = Math.sin(player.yaw);
      var cy = Math.cos(player.yaw);
      var fx = sy * cp;
      var fy = sp;
      var fz = cy * cp;
      var rx = -cy;
      var ry = 0;
      var rz = sy;
      var ux = ry * fz - rz * fy;
      var uy = rz * fx - rx * fz;
      var uz = rx * fy - ry * fx;
      basis.rx = rx; basis.ry = ry; basis.rz = rz;
      basis.ux = ux; basis.uy = uy; basis.uz = uz;
      basis.fx = fx; basis.fy = fy; basis.fz = fz;
    }

    function project(x, y, z) {
      var dx = x - cam.x;
      var dy = y - cam.y;
      var dz = z - cam.z;
      var cx = dx * basis.rx + dy * basis.ry + dz * basis.rz;
      var cy = dx * basis.ux + dy * basis.uy + dz * basis.uz;
      var cz = dx * basis.fx + dy * basis.fy + dz * basis.fz;
      if (cz < 0.08) return null;
      var s = focal / cz;
      return { x: W / 2 + cx * s, y: H / 2 - cy * s, z: cz, s: s };
    }

    function drawHighlight(hit) {
      var x0 = hit.x;
      var y0 = hit.y;
      var z0 = hit.z;
      var x1 = x0 + 1;
      var y1 = y0 + 1;
      var z1 = z0 + 1;
      var pts = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
      var proj = [];
      for (var i = 0; i < pts.length; i++) {
        var pp = project(pts[i][0], pts[i][1], pts[i][2]);
        if (!pp) return;
        proj.push(pp);
      }
      var edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      ctx.save();
      ctx.strokeStyle = "rgba(18,48,71,0.9)";
      ctx.lineWidth = 4;
      edges.forEach(function (e) {
        ctx.beginPath();
        ctx.moveTo(proj[e[0]].x, proj[e[0]].y);
        ctx.lineTo(proj[e[1]].x, proj[e[1]].y);
        ctx.stroke();
      });
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      edges.forEach(function (e) {
        ctx.beginPath();
        ctx.moveTo(proj[e[0]].x, proj[e[0]].y);
        ctx.lineTo(proj[e[1]].x, proj[e[1]].y);
        ctx.stroke();
      });
      ctx.restore();
    }

    function render() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#67c7ff");
      sky.addColorStop(0.6, "#bfe9ff");
      sky.addColorStop(1, "#e8f7ff");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff4b0";
      ctx.beginPath();
      ctx.arc(100, 70, 34, 0, Math.PI * 2);
      ctx.fill();
      if (!player) return;
      setupCamera();
      var list = [];
      for (var i = 0; i < mesh.length; i++) {
        var f = mesh[i];
        var def = FACE_DEFS[f.face];
        var n = def.n;
        var cx = f.x + 0.5 + n[0] * 0.5;
        var cy = f.y + 0.5 + n[1] * 0.5;
        var cz = f.z + 0.5 + n[2] * 0.5;
        if (n[0] * (cam.x - cx) + n[1] * (cam.y - cy) + n[2] * (cam.z - cz) <= 0) continue;
        var dx = cx - cam.x;
        var dy = cy - cam.y;
        var dz = cz - cam.z;
        if (dx * dx + dy * dy + dz * dz > 24 * 24) continue;
        var corners = def.corners;
        var ps = [];
        var ok = true;
        for (var c = 0; c < 4; c++) {
          var p = project(f.x + corners[c][0], f.y + corners[c][1], f.z + corners[c][2]);
          if (!p) { ok = false; break; }
          ps.push(p);
        }
        if (!ok) continue;
        var minX = Math.min(ps[0].x, ps[1].x, ps[2].x, ps[3].x);
        var maxX = Math.max(ps[0].x, ps[1].x, ps[2].x, ps[3].x);
        if (maxX < -20 || minX > W + 20) continue;
        var minY = Math.min(ps[0].y, ps[1].y, ps[2].y, ps[3].y);
        var maxY = Math.max(ps[0].y, ps[1].y, ps[2].y, ps[3].y);
        if (maxY < -20 || minY > H + 20) continue;
        list.push({ z: (ps[0].z + ps[1].z + ps[2].z + ps[3].z) / 4, f: f, ps: ps });
      }
      list.sort(function (a, b) { return b.z - a.z; });
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        var quad = item.ps;
        ctx.beginPath();
        ctx.moveTo(quad[0].x, quad[0].y);
        ctx.lineTo(quad[1].x, quad[1].y);
        ctx.lineTo(quad[2].x, quad[2].y);
        ctx.lineTo(quad[3].x, quad[3].y);
        ctx.closePath();
        if (item.f.water) ctx.globalAlpha = 0.62;
        ctx.fillStyle = item.f.color;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = item.f.water ? "rgba(255,255,255,0.35)" : "rgba(18,48,71,0.16)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      var hit = raycast();
      if (hit && hit.dist < 5.5) drawHighlight(hit);

      var eyeBlock = getBlock(Math.floor(player.x), Math.floor(player.y), Math.floor(player.z));
      if (eyeBlock === WATER) {
        ctx.fillStyle = "rgba(47,128,237,0.28)";
        ctx.fillRect(0, 0, W, H);
      }

      // crosshair
      ctx.save();
      ctx.strokeStyle = "rgba(18,48,71,0.85)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 12, H / 2);
      ctx.lineTo(W / 2 + 12, H / 2);
      ctx.moveTo(W / 2, H / 2 - 12);
      ctx.lineTo(W / 2, H / 2 + 12);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 12, H / 2);
      ctx.lineTo(W / 2 + 12, H / 2);
      ctx.moveTo(W / 2, H / 2 - 12);
      ctx.lineTo(W / 2, H / 2 + 12);
      ctx.stroke();
      ctx.restore();

      // held block card
      var heldType = HOTBAR[selected];
      var heldInfo = INFO[heldType];
      ctx.save();
      ctx.fillStyle = "rgba(9,25,40,0.75)";
      ctx.fillRect(W - 150, H - 74, 138, 60);
      ctx.fillStyle = heldInfo.color;
      ctx.fillRect(W - 138, H - 62, 34, 34);
      ctx.strokeStyle = "#123047";
      ctx.lineWidth = 2;
      ctx.strokeRect(W - 138, H - 62, 34, 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(heldInfo.name, W - 96, H - 46);
      ctx.fillText("×" + (inventory[heldType] || 0), W - 96, H - 26);
      ctx.restore();

      if (msg) {
        ctx.save();
        ctx.font = "bold 14px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        var mw = Math.min(W - 24, ctx.measureText(msg).width + 28);
        ctx.fillStyle = "rgba(9,25,40,0.82)";
        ctx.fillRect((W - mw) / 2, H - 46, mw, 32);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(msg, W / 2, H - 25);
        ctx.restore();
      }
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      render();
      if (running) raf = requestAnimationFrame(frame);
      else raf = 0;
    }

    function hold(id, key) {
      var el = $(id);
      if (!el) return;
      function down(e) { keys[key] = true; if (e && e.preventDefault) e.preventDefault(); }
      function up() { keys[key] = false; }
      el.addEventListener("pointerdown", down);
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) { el.addEventListener(evt, up); });
      el.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "Enter") down(e); });
      el.addEventListener("keyup", up);
    }
    hold("#mineUp", "fwd");
    hold("#mineDown", "back");
    hold("#mineLeft", "left");
    hold("#mineRight", "right");
    hold("#mineLookLeft", "turnL");
    hold("#mineLookRight", "turnR");
    var breakBtn = $("#mineBreak");
    if (breakBtn) breakBtn.addEventListener("click", mineBlock);
    var placeBtn = $("#minePlace");
    if (placeBtn) placeBtn.addEventListener("click", placeBlock);

    document.addEventListener("keydown", function (e) {
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      var k = e.key;
      if (k === "w" || k === "W") { keys.fwd = true; e.preventDefault(); }
      else if (k === "s" || k === "S") { keys.back = true; e.preventDefault(); }
      else if (k === "a" || k === "A") { keys.left = true; e.preventDefault(); }
      else if (k === "d" || k === "D") { keys.right = true; e.preventDefault(); }
      else if (k === "ArrowLeft") { keys.turnL = true; e.preventDefault(); }
      else if (k === "ArrowRight") { keys.turnR = true; e.preventDefault(); }
      else if (k === "ArrowUp") { keys.lookU = true; e.preventDefault(); }
      else if (k === "ArrowDown") { keys.lookD = true; e.preventDefault(); }
      else if (k === " " || e.code === "Space") {
        e.preventDefault();
        if (!running) { if (overlay.classList.contains("hide") === false) startGame(); }
        else mineBlock();
      } else if (k === "r" || k === "R") { e.preventDefault(); placeBlock(); }
      else if (k >= "1" && k <= "6") {
        selected = parseInt(k, 10) - 1;
        updateHotbar();
        chirp(520, 0.04, "sine", 0.02);
      }
    });
    document.addEventListener("keyup", function (e) {
      var k = e.key;
      if (k === "w" || k === "W") keys.fwd = false;
      if (k === "s" || k === "S") keys.back = false;
      if (k === "a" || k === "A") keys.left = false;
      if (k === "d" || k === "D") keys.right = false;
      if (k === "ArrowLeft") keys.turnL = false;
      if (k === "ArrowRight") keys.turnR = false;
      if (k === "ArrowUp") keys.lookU = false;
      if (k === "ArrowDown") keys.lookD = false;
    });

    var dragging = false;
    var dragMoved = false;
    var dragButton = 0;
    var lastPX = 0;
    var lastPY = 0;
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    canvas.addEventListener("pointerdown", function (e) {
      if (!running) return;
      dragging = true;
      dragMoved = false;
      dragButton = e.button || 0;
      lastPX = e.clientX;
      lastPY = e.clientY;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!running || !dragging) return;
      var dx = e.clientX - lastPX;
      var dy = e.clientY - lastPY;
      if (Math.abs(dx) + Math.abs(dy) > 2) dragMoved = true;
      lastPX = e.clientX;
      lastPY = e.clientY;
      if (dragMoved && player) {
        player.yaw -= dx * 0.006;
        player.pitch = clamp(player.pitch - dy * 0.005, -1.15, 1.15);
      }
      e.preventDefault();
    });
    ["pointerup", "pointercancel"].forEach(function (evt) {
      canvas.addEventListener(evt, function (e) {
        if (!dragging) return;
        dragging = false;
        if (evt === "pointerup" && !dragMoved && running) {
          if (dragButton === 2) placeBlock();
          else mineBlock();
        }
        e.preventDefault();
      });
    });

    startBtn.addEventListener("click", startGame);
    arcadeStop.gameMine = function () {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      resetWorld();
      overlay.classList.remove("hide");
      titleEl.textContent = DEFAULT_TITLE;
      textEl.textContent = DEFAULT_TEXT;
      startBtn.textContent = DEFAULT_BTN;
      updateHud();
      updateHotbar();
      render();
    };

    resetWorld();
    render();
  })();

  /* __NEW_GAMES__ */

})();
