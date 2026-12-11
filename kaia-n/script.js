(function () {
  "use strict";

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
      var utter = new window.SpeechSynthesisUtterance(chapterText());
      utter.rate = 0.95;
      utter.pitch = 1.05;
      utter.lang = "en-US";
      utter.onend = function () {
        if (token !== readToken) return;
        speaking = false;
        readBtn.setAttribute("aria-pressed", "false");
        readBtn.textContent = "🔊 Read to me";
      };
      utter.onerror = utter.onend;
      speaking = true;
      readBtn.setAttribute("aria-pressed", "true");
      readBtn.textContent = "⏹ Stop reading";
      window.speechSynthesis.speak(utter);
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
      panes.forEach(function (pane) { pane.hidden = pane.id !== target; });
      chirp(660, 0.06, "sine", 0.03);
    }
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { openTab(tab); });
    });
    var map = { penalty: "tabPenalty", block: "tabBlock", obby: "tabObby", poke: "tabPoke" };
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
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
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
      timer = setInterval(step, 16);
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
      if (running) raf = requestAnimationFrame(loop);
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
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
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
      timer = setInterval(step, 16);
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
      if (running) raf = requestAnimationFrame(loop);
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

    startBtn.addEventListener("click", startGame);
    canvas.addEventListener("pointerdown", function (e) {
      if (!running) return;
      dragging = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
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
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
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
      timer = setInterval(step, 16);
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
      raf = requestAnimationFrame(loop);
    }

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
    var NOTES = [130.81, 130.81, 196.0, 130.81, 164.81, 130.81, 196.0, 174.61];

    function stopBeat() {
      beatOn = false;
      if (beatTimer) window.clearInterval(beatTimer);
      beatTimer = 0;
      beatBtn.setAttribute("aria-pressed", "false");
      beatBtn.textContent = "▶ Play the beat";
    }

    function playBeatStep() {
      var freq = NOTES[beatStep % NOTES.length];
      var ac = ensureAudio();
      if (ac && soundOn) {
        tone(freq, ac.currentTime + 0.01, 0.18, "triangle", 0.035);
        if (beatStep % 2 === 0) tone(freq * 2, ac.currentTime + 0.01, 0.08, "square", 0.015);
      }
      var chars = $$(".brainrot", stage);
      if (chars.length) {
        var el = chars[beatStep % chars.length];
        el.classList.remove("pop");
        void el.offsetWidth;
        el.classList.add("pop");
      }
      beatStep += 1;
    }

    beatBtn.addEventListener("click", function () {
      if (beatOn) {
        stopBeat();
        return;
      }
      ensureAudio();
      beatOn = true;
      beatStep = 0;
      beatBtn.setAttribute("aria-pressed", "true");
      beatBtn.textContent = "⏹ Stop the beat";
      playBeatStep();
      beatTimer = window.setInterval(playBeatStep, 300);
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
      }
    });

    $$(".brainrot", stage).forEach(function (button) {
      button.addEventListener("click", function () {
        button.classList.remove("pop");
        void button.offsetWidth;
        button.classList.add("pop");
        var freq = parseFloat(button.getAttribute("data-note")) || 523.25;
        chirp(freq, 0.12, "triangle", 0.04);
        if (danceOn) burstConfetti(4);
      });
    });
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
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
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
      ctx.clearRect(0, 0, W, H);
      chirp(460, 0.08, "sine", 0.025);
    });

    function compose() {
      var out = document.createElement("canvas");
      out.width = W;
      out.height = H;
      var c = out.getContext("2d");
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, W, H);
      if (lineArt && lineArt.complete && lineArt.naturalWidth) {
        try { c.drawImage(lineArt, 0, 0, W, H); } catch (e) {}
      }
      try { c.drawImage(canvas, 0, 0); } catch (e) {}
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
    if (prev) prev.addEventListener("click", function () { load(index - 1); if (!player.paused) player.play(); });
    if (next) next.addEventListener("click", function () { load(index + 1); if (!player.paused) player.play(); });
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
      { src: "media/img/comic6.png", goose: 10, dragon: 0, cap: "First to ten. The goose gets there, and the scoreboard says exactly what Kaia asked for.",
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
    var PENGUIN = lineArt.getAttribute("src");

    $$(".sheet-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        var sheet = button.getAttribute("data-sheet");
        var name = button.getAttribute("data-name");
        if (sheet) lineArt.src = sheet;
        else lineArt.src = PENGUIN;
        lineArt.alt = "Line-art coloring page: " + button.textContent.replace(/[^\w\s]/g, "").trim() + ".";
        save.setAttribute("download", "kaia-" + name + ".png");
        save.setAttribute("href", "#");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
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

    function buildTower() {
      platforms = [];
      coins = [];
      var ground = { x: 0, y: 0, w: W, h: 60 };
      platforms.push(ground);
      for (var i = 1; i <= FLOORS; i++) {
        var w = i > 54 ? 74 : 96;
        var x = 40 + ((i * 137) % (W - 80 - w));
        var y = -i * 66;
        platforms.push({ x: x, y: y, w: w, h: 14 });
        if (i % 3 === 0 || i === 7 || i === 67) coins.push({ x: x + w / 2, y: y - 26, got: false });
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
      updateHud();
    }

    function updateHud() {
      var floor = Math.max(0, Math.min(FLOORS, Math.round(-player.y / 66)));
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
        text.textContent = "Sixty-seven seconds, gone. You were on floor " + Math.round(-player.y / 66) + " with " + coinsGot + " coins. The flag is still up there.";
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
      var best = platforms[1];
      for (var i = 0; i < platforms.length; i++) {
        if (platforms[i].y < player.y + 40 && platforms[i].y > best.y) best = platforms[i];
      }
      player.x = best.x + best.w / 2;
      player.y = best.y - player.h - 2;
      player.vx = 0;
      player.vy = 0;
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
        player.vy = -660;
        player.onGround = false;
        chirp(720, 0.07, "square", 0.035);
      }
      player.vy += 1900 * dt;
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

})();
