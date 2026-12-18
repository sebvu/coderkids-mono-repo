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
  function fillChip(btn, iconText, label) {
    var span = document.createElement("span");
    span.textContent = label;
    btn.replaceChildren(document.createTextNode(iconText + " "), span);
  }
  function svgUse(size, href) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + size + " " + size);
    svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS(ns, "use");
    use.setAttribute("href", href);
    svg.append(use);
    return svg;
  }
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var rand = function (n) { return Math.floor(Math.random() * n); };
  var pick = function (arr) { return arr[rand(arr.length)]; };
  var clamp = function (v, min, max) { return Math.max(min, Math.min(max, v)); };
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var store = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch {}
    }
  };

  /* ---------------- sound effects ---------------- */
  var audio = null;
  var soundOn = store.get("oliver.sound") === "on";
  var soundBtn = $("#soundBtn");

  function ensureAudio() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try { audio = new AC(); } catch { audio = null; }
      }
    }
    if (audio && audio.state === "suspended" && audio.resume) {
      try { audio.resume(); } catch {}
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
      if (osc.frequency && osc.frequency.setValueAtTime) {
        osc.frequency.setValueAtTime(freq, start);
      }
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
    } catch {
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
    fillChip(soundBtn, soundOn ? "🔊" : "🔇", soundOn ? "Sound on" : "Sound off");
  }

  updateSoundButton();
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    updateSoundButton();
    store.set("oliver.sound", soundOn ? "on" : "off");
    if (soundOn) {
      ensureAudio();
      twinkle();
    }
  });

  /* ---------------- rain ---------------- */
  (function makeRain() {
    var box = $("#heroRain");
    if (!box) return;
    for (var i = 0; i < 42; i++) {
      var drop = document.createElement("i");
      drop.style.setProperty("--x", (Math.random() * 100).toFixed(2) + "%");
      drop.style.setProperty("--h", (26 + Math.random() * 58).toFixed(0) + "px");
      drop.style.setProperty("--o", (0.25 + Math.random() * 0.6).toFixed(2));
      drop.style.setProperty("--d", (0.8 + Math.random() * 1.1).toFixed(2) + "s");
      drop.style.setProperty("--delay", (-Math.random() * 2).toFixed(2) + "s");
      box.appendChild(drop);
    }
  })();

  var rainOn = store.get("oliver.rain") !== "off";
  var rainBtn = $("#rainBtn");

  function updateRainButton() {
    rainBtn.setAttribute("aria-pressed", rainOn ? "true" : "false");
    rainBtn.setAttribute("aria-label", rainOn ? "Turn rain off" : "Turn rain on");
    fillChip(rainBtn, rainOn ? "🌧" : "🌤", rainOn ? "Rain on" : "Rain off");
    document.body.classList.toggle("rain-off", !rainOn);
  }

  updateRainButton();
  rainBtn.addEventListener("click", function () {
    rainOn = !rainOn;
    updateRainButton();
    store.set("oliver.rain", rainOn ? "on" : "off");
    chirp(rainOn ? 420 : 620, 0.14, "sine", 0.035);
  });

  /* ---------------- shiny card ---------------- */
  (function shinyCard() {
    var card = $("#pcard");
    var button = $("#shinyBtn");
    if (!card || !button) return;
    var shiny = false;
    button.addEventListener("click", function () {
      shiny = !shiny;
      card.classList.toggle("shiny", shiny);
      button.setAttribute("aria-pressed", shiny ? "true" : "false");
      button.textContent = shiny ? "✨ Make it plain" : "✨ Make it shiny";
      twinkle();
    });
  })();

  /* ---------------- story reader ---------------- */
  (function rainyStory() {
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
    var saved = parseInt(store.get("oliver.page"), 10);
    if (!isNaN(saved) && saved >= 0 && saved < chapters.length) page = saved;
    var speaking = false;
    var readToken = 0;

    function chapterText() {
      return chapters[page].textContent.replace(/\s+/g, " ").trim();
    }

    function stopReading() {
      readToken += 1;
      if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch {}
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
      try { window.speechSynthesis.cancel(); } catch {}
      var token = ++readToken;
      speaking = true;
      readBtn.setAttribute("aria-pressed", "true");
      readBtn.textContent = "⏹ Stop reading";
      speakLong(chapterText(), 0.94, 1.02, function () { return token === readToken; }, function () {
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
      nextBtn.textContent = page === chapters.length - 1 ? "Start again ↺" : "Next chapter →";
      store.set("oliver.page", String(page));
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
    nextBtn.addEventListener("click", function () {
      showPage(page === chapters.length - 1 ? 0 : page + 1);
    });
    readBtn.addEventListener("click", function () {
      if (speaking) stopReading();
      else startReading();
    });
    window.addEventListener("pagehide", stopReading);

    showPage(page);
  })();

  /* ---------------- arcade tabs ---------------- */
  (function arcadeTabs() {
    var tabs = $$(".gtab");
    var panes = $$(".game-pane");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        tabs.forEach(function (other) {
          var on = other === tab;
          other.classList.toggle("on", on);
          other.setAttribute("aria-selected", on ? "true" : "false");
        });
        var target = tab.getAttribute("aria-controls");
        panes.forEach(function (pane) {
          pane.hidden = pane.id !== target;
        });
        chirp(660, 0.06, "sine", 0.03);
      });
    });
  })();

/* ---------------- Gray Day Grand Prix ---------------- */
  (function grandPrix() {
    var canvas = $("#kartCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#kartOverlay");
    var startBtn = $("#kartStart");
    var title = $("#kartTitle");
    var text = $("#kartText");
    var cupEl = $("#kartCup");
    var lapEl = $("#kartLap");
    var posEl = $("#kartPos");
    var itemEl = $("#kartItem");
    var sixEl = $("#kartSixtySeven");

    var CUPS = [
      {
        name: "Sunset",
        tracks: [
          { name: "Sunset Circuit", sky: "#2a2030", road: "#3a3138", edge: "#5a4450", line: "#8a6a72", curve: 0.55, hue: "#fab387", speed: 3.5 },
          { name: "Toad Harbour", sky: "#161f2c", road: "#25303d", edge: "#3c5866", line: "#79a6b8", curve: 0.8, hue: "#94e2d5", speed: 3.7 },
          { name: "Choco Mountain", sky: "#241c20", road: "#3d2f2c", edge: "#604639", line: "#a08060", curve: 0.45, hue: "#fab387", speed: 3.9 }
        ]
      },
      {
        name: "Storm",
        tracks: [
          { name: "Bowser's Castle", sky: "#22151c", road: "#33232e", edge: "#6b2f3c", line: "#b75c5c", curve: 0.9, hue: "#eba0ac", speed: 4.1 },
          { name: "Sky Garden", sky: "#1a2420", road: "#2c3a30", edge: "#4d6b52", line: "#8fb394", curve: 0.65, hue: "#a6e3a1", speed: 4.2 },
          { name: "Daisy Dunes", sky: "#2a2519", road: "#40392a", edge: "#6e6148", line: "#c9b183", curve: 0.5, hue: "#f9e2af", speed: 4.3 }
        ]
      },
      {
        name: "Rainbow",
        tracks: [
          { name: "Rainbow Road", sky: "#111022", road: "#221d3a", edge: "#4b3f72", line: "#b4befe", curve: 1.05, hue: "#cba6f7", speed: 4.5 },
          { name: "Gray Day Gorge", sky: "#15171c", road: "#2b2e36", edge: "#4d525e", line: "#9aa0b5", curve: 0.75, hue: "#cbd0da", speed: 4.6 },
          { name: "67 Speedway", sky: "#1c1a22", road: "#2f2c39", edge: "#5a5268", line: "#f9e2af", curve: 0.6, hue: "#f9e2af", speed: 4.8 }
        ]
      }
    ];

    var cup = 0;
    var track = 0;
    var wins = [];
    try { wins = JSON.parse(store.get("oliver.cups") || "[]") || []; } catch { wins = []; }

    var lap = 1;
    var LAPS = 3;
    var LEN = 4200;
    var travel = 0;
    var pos = 8;
    var item = "";
    var coins = 0;
    var boost = 0;
    var charge = 0;
    var drifting = false;
    var running = false;
    var finished = false;
    var started = false;
    var raf = 0;
    var last = 0;
    var countdown = 0;
    var keys = { left: false, right: false };
    var dragging = false;
    var karts = [];
    var pickups = [];
    var hazards = [];
    var shells = [];
    var player = { x: W / 2, y: H - 96, speed: 0, wobble: 0 };

    function trackData() { return CUPS[cup].tracks[track]; }

    function centerAt(d) {
      var amp = 110 * trackData().curve;
      return W / 2 + Math.sin(d / 520 + cup) * amp + Math.sin(d / 217) * amp * 0.45;
    }

    function roadHalf(d) {
      return 176 - Math.sin(d / 900) * 26;
    }

    function resetRace() {
      lap = 1;
      travel = 0;
      pos = 8;
      item = "";
      coins = 0;
      boost = 0;
      charge = 0;
      drifting = false;
      finished = false;
      pickups = [];
      hazards = [];
      shells = [];
      karts = [];
      player.x = centerAt(0);
      player.speed = 0;
      for (var i = 0; i < 7; i++) {
        karts.push({
          x: centerAt(0) + (rand(200) - 100),
          y: 40 + rand(180),
          progress: 120 + i * 100 + rand(60),
          base: 0.86 + Math.random() * 0.22,
          color: ["#89b4fa", "#a6e3a1", "#f9e2af", "#cba6f7", "#fab387", "#94e2d5", "#eba0ac"][i],
          hit: 0,
          spin: 0
        });
      }
      updateHud();
    }

    function updateHud() {
      cupEl.textContent = trackData().name;
      lapEl.textContent = Math.min(lap, LAPS) + " / " + LAPS;
      posEl.textContent = pos + " / 8";
      itemEl.textContent = item ? ITEM_NAMES[item] : "—";
      sixEl.textContent = coins;
    }

    var ITEM_NAMES = { mushroom: "mushroom", shell: "green shell", banana: "banana" };

    function giveItem() {
      var roll = Math.random();
      item = roll < 0.42 ? "mushroom" : roll < 0.78 ? "shell" : "banana";
      updateHud();
      chirp(880, 0.07, "square", 0.03);
    }

    function useItem() {
      if (!item || !running) return;
      var used = item;
      item = "";
      if (used === "mushroom") {
        boost = 98;
      } else if (used === "shell") {
        shells.push({ x: player.x, y: player.y - 20, vy: -9 });
      } else {
        hazards.push({ type: "banana", x: player.x, y: player.y + 22, r: 10 });
      }
      if (used === "shell") chirp(520, 0.1, "sawtooth", 0.04);
      else chirp(660, 0.1, "square", 0.04);
      updateHud();
    }

    function finishRace() {
      if (finished) return;
      finished = true;
      running = false;
      window.cancelAnimationFrame(raf);
      var won = pos <= 3;
      var lastTrack = track >= CUPS[cup].tracks.length - 1;
      var finalCup = cup >= CUPS.length - 1;
      if (won && lastTrack && wins.indexOf(cup) === -1) {
        wins.push(cup);
        store.set("oliver.cups", JSON.stringify(wins));
      }
      title.textContent = pos === 1 ? "1st. Gray day, beaten." : won ? "Podium finish. " + pos + "nd/rd place energy." : "Finished " + pos + "th. It still counts.";
      text.textContent = won
        ? "Race time " + (timeNow() / 1000).toFixed(1) + "s. " + (lastTrack ? "That was the last track of the " + CUPS[cup].name + " cup." : "Next track is waiting.") + " 67s collected: " + coins + "."
        : "The CPU does not have to sit in a rainy house all day. Shake it off and go again. 67s collected: " + coins + ".";
      startBtn.textContent = lastTrack ? (won ? (finalCup ? "Race Cup 1 again" : "Race the next cup") : "Race this cup again") : (won ? "Next track" : "Retry track");
      startBtn.dataset.mode = lastTrack ? (won ? "nextcup" : "retrycup") : (won ? "next" : "retry");
      overlay.hidden = false;
      if (won) { confettiBurst(34); chirp(990, 0.12, "sine", 0.05); }
      startBtn.focus();
      updateCups();
    }

    var startTime = 0;
    function timeNow() { return startTime; }

    function start() {
      var mode = startBtn.dataset.mode || "new";
      startBtn.dataset.mode = "new";
      overlay.hidden = true;
      if (mode === "retry" || mode === "retrycup") {
        // same track, again
      } else if (mode === "next") {
        track += 1;
      } else if (mode === "nextcup") {
        cup = (cup + 1) % CUPS.length;
        track = 0;
      }
      startBtn.textContent = "Start race";
      resetRace();
      countdown = 165;
      startTime = 0;
      started = false;
      running = true;
      last = 0;
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(loop);
      chirp(520, 0.1, "triangle", 0.04);
    }

    function loop(ts) {
      var pane = canvas.closest(".game-pane");
      if (pane && pane.hidden) { last = 0; raf = window.requestAnimationFrame(loop); return; }
      if (!last) last = ts;
      var dt = Math.min(2.4, (ts - last) / 16.67);
      last = ts;
      if (running) update(dt);
      draw();
      if (running) raf = window.requestAnimationFrame(loop);
    }

    function update(dt) {
      var t = trackData();
      if (countdown > 0) {
        countdown -= dt;
        return;
      }
      if (!started) { started = true; chirp(660, 0.08, "square", 0.04); }
      startTime += dt * 16.67;

      var maxSpeed = t.speed * 1.9;
      var target = maxSpeed;
      if (drifting) { target = maxSpeed * 0.94; charge = Math.min(100, charge + dt * 2.4); }
      if (boost > 0) { target = maxSpeed * 1.55; boost -= dt; }
      player.speed += (target - player.speed) * 0.06 * dt;
      if (player.speed < 0.6 && countdown <= 0) player.speed = 0.6;

      var steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      player.wobble += (steer * 0.09 - player.wobble) * 0.18;
      player.x += steer * (2.5 + player.speed * 0.55) * dt;

      var d = travel;
      var mid = centerAt(d);
      var half = roadHalf(d);
      var off = Math.abs(player.x - mid) > half;
      if (off) { player.speed *= 0.94; }
      player.x = clamp(player.x, 26, W - 26);

      travel += player.speed * dt;
      if (travel > LEN * lap) {
        if (lap >= LAPS) { finishRace(); return; }
        lap += 1;
        chirp(880, 0.1, "triangle", 0.045);
        updateHud();
      }

      // CPU karts
      karts.forEach(function (k) {
        k.progress += (k.base * t.speed * 1.55) * dt * (1 - k.hit * 0.5);
        if (k.hit > 0) k.hit = Math.max(0, k.hit - dt * 0.03);
        var kd = k.progress % (LEN * LAPS);
        k.x += (centerAt(kd) + Math.sin(k.progress / 190) * 60 - k.x) * 0.06 * dt;
        k.x = clamp(k.x, 30, W - 30);
        k.y = H - 96 - (k.progress - travel) * 0.06;
        if (k.y < -40) { k.progress -= rand(30); }
        if (k.y > H + 40) { k.progress += 40; }
      });

      // items and hazards
      if (Math.random() < 0.012 && pickups.length < 6) {
        pickups.push({ x: rand(W - 160) + 80, y: -30, kind: "box" });
      }
      pickups.forEach(function (p) { p.y += player.speed * 1.35 * dt + 1; });
      pickups = pickups.filter(function (p) {
        if (Math.abs(p.y - player.y) < 26 && Math.abs(p.x - player.x) < 26) { giveItem(); return false; }
        return p.y < H + 40;
      });

      if (Math.random() < 0.004) hazards.push({ type: "67", x: rand(W - 120) + 60, y: -30, r: 14, sy: 1 });
      hazards.forEach(function (h) { h.y += player.speed * 1.4 * dt + 1; });
      hazards = hazards.filter(function (h) {
        if (Math.abs(h.y - player.y) < 22 && Math.abs(h.x - player.x) < 22) {
          if (h.type === "67") { coins += 1; chirp(1046, 0.08, "square", 0.03); updateHud(); }
          else { player.speed *= 0.55; player.spin = 16; chirp(300, 0.14, "sawtooth", 0.04); }
          return false;
        }
        return h.y < H + 40;
      });

      shells.forEach(function (s) { s.y += s.vy * dt; });
      shells = shells.filter(function (s) {
        var hitAny = false;
        karts.forEach(function (k) {
          if (Math.abs(k.x - s.x) < 22 && Math.abs(k.y - s.y) < 30) { k.hit = 1; hitAny = true; }
        });
        return s.y > -30 && !hitAny;
      });

      karts.forEach(function (k) {
        hazards.forEach(function (h) {
          if (h.type !== "67" && Math.abs(k.x - h.x) < 20 && Math.abs(k.y - h.y) < 20) k.hit = 1;
        });
      });

      var ahead = 0;
      karts.forEach(function (k) { if (k.progress > travel) ahead += 1; });
      pos = Math.min(8, ahead + 1);
      lapEl.textContent = Math.min(lap, LAPS) + " / " + LAPS;
      posEl.textContent = pos + " / 8";

      if (player.spin > 0) player.spin -= dt;
      if (countdown < 0) countdown = 0;
    }

    function draw() {
      var t = trackData();
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = t.sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = t.road;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (var d = 0; d <= H + 30; d += 12) {
        var world = travel + (H - d);
        ctx.lineTo(centerAt(world) - roadHalf(world), d);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = t.edge;
      ctx.lineWidth = 6;
      for (var d2 = 0; d2 <= H + 30; d2 += 12) {
        var wd = travel + (H - d2);
        ctx.beginPath();
        ctx.moveTo(centerAt(wd) - roadHalf(wd), d2);
        ctx.lineTo(centerAt(wd) - roadHalf(wd) - 26, d2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(centerAt(wd) + roadHalf(wd), d2);
        ctx.lineTo(centerAt(wd) + roadHalf(wd) + 26, d2);
        ctx.stroke();
      }

      ctx.setLineDash([26, 26]);
      ctx.strokeStyle = t.line;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (var d3 = 0; d3 <= H + 30; d3 += 10) {
        var ld = travel + (H - d3);
        ctx.lineTo(centerAt(ld), d3);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // start/finish stripes
      var lineAt = LEN * lap - travel;
      if (lineAt > -20 && lineAt < H + 20) {
        var ly = H - lineAt;
        for (var s = 0; s < 10; s++) {
          ctx.fillStyle = s % 2 ? "#eee9f5" : "#2b2d3a";
          var lx = centerAt(travel + 30) - roadHalf(travel) + s * 26;
          ctx.fillRect(lx, ly, 26, 9);
        }
      }

      shells.forEach(function (s) {
        ctx.fillStyle = "#a6e3a1";
        ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, Math.PI * 2); ctx.fill();
      });
      hazards.forEach(function (h) {
        if (h.type === "67") {
          ctx.fillStyle = "#f9e2af";
          ctx.fillRect(h.x - 14, h.y - 10, 28, 20);
          ctx.fillStyle = "#1b1d26";
          ctx.font = "bold 13px monospace";
          ctx.fillText("67", h.x - 9, h.y + 5);
        } else {
          ctx.fillStyle = "#f9e2af";
          ctx.beginPath(); ctx.ellipse(h.x, h.y, 12, 7, 0.4, 0, Math.PI * 2); ctx.fill();
        }
      });
      pickups.forEach(function (p) {
        ctx.fillStyle = "#cba6f7";
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-10, -10, 20, 20);
        ctx.restore();
        ctx.fillStyle = "#202538";
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      });

      karts.forEach(function (k) {
        drawKart(k.x, k.y, k.color, k.hit > 0 ? 0.5 : 1, false);
      });
      drawKart(player.x, player.y, wins.length >= CUPS.length ? "#f9e2af" : "#f38ba8", 1, true);

      if (countdown > 0) {
        var n = Math.ceil(countdown / 55);
        ctx.fillStyle = "rgba(14,16,23,0.6)";
        ctx.fillRect(0, H / 2 - 60, W, 110);
        ctx.fillStyle = "#f9e2af";
        ctx.font = "bold 74px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(n > 0 ? String(n) : "GO", W / 2, H / 2 + 24);
        ctx.textAlign = "start";
      }
      if (boost > 0) {
        ctx.fillStyle = "rgba(249,226,175,0.12)";
        ctx.fillRect(0, 0, W, H);
      }
      if (charge > 20 && drifting) {
        ctx.fillStyle = charge > 80 ? "#a6e3a1" : "#89b4fa";
        ctx.fillRect(W - 14, H - 30 - charge, 8, charge);
      }
      // HUD depth
      ctx.fillStyle = "rgba(14,16,23,0.72)";
      ctx.fillRect(0, 0, W, 20);
      ctx.fillStyle = "#77738a";
      ctx.font = "10px monospace";
      ctx.fillText("LAP " + lap + "/3 · POS " + pos + "/8 · " + t.name.toUpperCase(), 10, 14);
      ctx.textAlign = "right";
      ctx.fillStyle = "#f9e2af";
      ctx.fillText("67 " + coins, W - 10, 14);
      ctx.textAlign = "start";
    }

    function drawKart(x, y, color, alpha, mine) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate((player.spin > 0 && mine ? Math.sin(player.spin * 2) * 0.7 : 0) + (mine ? player.wobble * 0.3 : 0));
      ctx.fillStyle = "#101018";
      ctx.fillRect(-25, -9, 9, 18);
      ctx.fillRect(16, -9, 9, 18);
      ctx.fillStyle = "#232634";
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(7, -11);
      ctx.lineTo(-7, -11);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-11, -13, 22, 24, 8);
      else ctx.rect(-11, -13, 22, 24);
      ctx.fill();
      ctx.fillStyle = "#232634";
      ctx.fillRect(-8, -5, 16, 3);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 3, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#101018";
      ctx.beginPath();
      ctx.arc(0, 3, 1.6, 0, Math.PI * 2);
      ctx.fill();
      if (mine) {
        ctx.strokeStyle = "#f9e2af";
        ctx.lineWidth = 2;
        ctx.strokeRect(-14, -16, 28, 30);
      }
      ctx.restore();
    }

    function posHandleKey(e, down) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = down;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = down;
      if (down && e.key === "ArrowLeft" || down && e.key === "ArrowRight") e.preventDefault();
    }

    document.addEventListener("keydown", function (e) {
      if (!running) return;
      var pane = canvas.closest(".game-pane");
      if (pane && pane.hidden) return;
      if (e.key === "Shift") { drifting = true; return; }
      if (e.key === " " || e.key === "Spacebar") { e.preventDefault(); useItem(); return; }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
      posHandleKey(e, true);
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "Shift") {
        drifting = false;
        if (charge > 55) { boost = Math.floor(charge * 0.7); chirp(760, 0.12, "square", 0.05); }
        charge = 0;
        return;
      }
      posHandleKey(e, false);
    });

    function holdButton(btn, dir) {
      if (!btn) return;
      var set = function (on) { keys[dir < 0 ? "left" : "right"] = on; };
      btn.addEventListener("pointerdown", function (e) { e.preventDefault(); set(true); });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
        btn.addEventListener(evt, function () { set(false); });
      });
    }
    holdButton($("#kartLeft"), -1);
    holdButton($("#kartRight"), 1);

    var driftBtn = $("#kartDrift");
    driftBtn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      if (!running) return;
      drifting = true;
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      driftBtn.addEventListener(evt, function () {
        if (!drifting) return;
        drifting = false;
        if (charge > 55) { boost = Math.floor(charge * 0.7); chirp(760, 0.12, "square", 0.05); }
        charge = 0;
      });
    });
    $("#kartUse").addEventListener("click", useItem);

    canvas.addEventListener("pointerdown", function (e) {
      if (!running) return;
      dragging = true;
      var r = canvas.getBoundingClientRect();
      player.x = (e.clientX - r.left) * (W / r.width);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var r = canvas.getBoundingClientRect();
      player.x = clamp((e.clientX - r.left) * (W / r.width), 26, W - 26);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      canvas.addEventListener(evt, function () { dragging = false; });
    });

    function updateCups() {
      $$(".cup").forEach(function (b, i) {
        var unlocked = i === 0 || wins.indexOf(i - 1) !== -1;
        b.disabled = !unlocked;
        b.classList.toggle("locked", !unlocked);
        b.classList.toggle("won", wins.indexOf(i) !== -1);
        b.classList.toggle("on", i === cup);
        b.setAttribute("aria-pressed", i === cup ? "true" : "false");
        var small = b.querySelector("small");
        if (small) {
          small.textContent = unlocked
            ? (wins.indexOf(i) !== -1 ? "3 tracks · won" : "3 tracks · open")
            : "win cup " + i;
        }
      });
      var hc = $("#heroCups");
      if (hc) hc.textContent = wins.length + " / 3";
    }

    $$(".cup").forEach(function (b) {
      b.addEventListener("click", function () {
        if (running) return;
        cup = Number(b.dataset.cup) || 0;
        track = 0;
        updateCups();
        title.textContent = CUPS[cup].tracks[0].name;
        text.textContent = "Three laps, seven rivals, one cup. Drift on corners, collect item boxes, use what you get. Five minutes of gray day gone.";
        startBtn.textContent = "Start " + CUPS[cup].name + " cup";
        startBtn.dataset.mode = "new";
        overlay.hidden = false;
      });
    });

    startBtn.addEventListener("click", start);

    updateCups();
    resetRace();
    draw();
  })();
  /* ---------------- Creeper Catch ---------------- */
  (function creeperCatch() {
    var canvas = $("#creeperCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#creeperOverlay");
    var startBtn = $("#creeperStart");
    var title = $("#creeperTitle");
    var text = $("#creeperText");
    var scoreEl = $("#creeperScore");
    var livesEl = $("#creeperLives");
    var timeEl = $("#creeperTime");
    var cart = { x: W / 2, y: H - 54, half: 48 };
    var items = [];
    var clouds = [];
    var score = 0;
    var lives = 3;
    var timeLeft = 45;
    var running = false;
    var raf = 0;
    var last = 0;
    var spawnT = 0.45;
    var dir = 0;
    var keys = { left: false, right: false };
    var dragging = false;
    var KINDS = ["diamond", "diamond", "gold", "gold", "apple", "creeper", "creeper"];

    for (var cl = 0; cl < 5; cl++) {
      clouds.push({ x: Math.random() * W, y: 40 + Math.random() * 100, w: 70 + Math.random() * 60 });
    }

    function updateHud() {
      scoreEl.textContent = String(score);
      livesEl.textContent = lives > 0 ? "♥".repeat(lives) : "—";
      timeEl.textContent = String(Math.max(0, Math.ceil(timeLeft)));
    }

    function resetGame() {
      items = [];
      score = 0;
      lives = 3;
      timeLeft = 45;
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
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      chirp(430, 0.1, "square", 0.04);
    }

    function spawnItem() {
      var kind = pick(KINDS);
      items.push({
        kind: kind,
        x: 48 + Math.random() * (W - 96),
        y: -28,
        vy: 155 + Math.random() * 95 + (45 - timeLeft) * 1.2,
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
        spawnT = Math.max(0.32, 0.9 - (45 - timeLeft) * 0.012);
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
        ctx.moveTo(0, -16);
        ctx.lineTo(14, -2);
        ctx.lineTo(0, 16);
        ctx.lineTo(-14, -2);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#5fb8aa";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(5, -4);
        ctx.lineTo(0, 2);
        ctx.lineTo(-5, -4);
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
      ctx.beginPath();
      ctx.arc(-28, 24, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(28, 24, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#9aa0b5";
      ctx.beginPath();
      ctx.moveTo(-46, -20);
      ctx.lineTo(46, -20);
      ctx.lineTo(36, 24);
      ctx.lineTo(-36, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7d8297";
      for (var i = -30; i <= 30; i += 20) {
        ctx.fillRect(i, -16, 4, 36);
      }
      ctx.fillStyle = "#f9e2af";
      ctx.fillRect(-6, -12, 12, 8);
      ctx.fillStyle = "#1e1e2e";
      ctx.beginPath();
      ctx.arc(-15, 4, 2.4, 0, Math.PI * 2);
      ctx.arc(15, 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1e1e2e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 8, 6, 0.1, Math.PI - 0.1);
      ctx.stroke();
      ctx.restore();
    }

    function drawScene() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a2436");
      sky.addColorStop(0.56, "#24364b");
      sky.addColorStop(1, "#16241e");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      clouds.forEach(function (cloud) {
        ctx.fillStyle = "rgba(88,104,128,0.42)";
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
      var pane = canvas.closest(".game-pane");
      if (pane && pane.hidden) { last = now; raf = requestAnimationFrame(loop); return; }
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
      el.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        dir = value;
      });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        el.addEventListener(evt, function () { dir = 0; });
      });
    }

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
    holdButton($("#creeperLeft"), -1);
    holdButton($("#creeperRight"), 1);

    document.addEventListener("keydown", function (e) {
      if (!running) return;
      var pane = canvas.closest(".game-pane");
      if (pane && pane.hidden) return;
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
      { icon: "ico-chonk", name: "Chonkrat", color: "#f9e2af", fact: "Chonkrat can hear a snack wrapper open from three rooms away. It cannot hear the word \"diet.\"" },
      { icon: "ico-emberfox", name: "Emberfox", color: "#fab387", fact: "Emberfox keeps its tail warm by thinking about summer. In a power outage, it is the power." },
      { icon: "ico-dewdrop", name: "Dewdrop", color: "#89b4fa", fact: "Dewdrop is a raindrop that decided to become a Pokémon. It still misses the cloud sometimes." },
      { icon: "ico-leaflet", name: "Leaflet", color: "#a6e3a1", fact: "Leaflet grows a new leaf every time someone says something kind. It has a lot of leaves." },
      { icon: "ico-sparkmoth", name: "Sparkmoth", color: "#cba6f7", fact: "Sparkmoth's wings run on static from blankets. A fresh-from-the-dryer blanket is a full battery." },
      { icon: "ico-pebblet", name: "Pebblet", color: "#9aa0b5", fact: "Pebblet pretends to be a rock. It is very good at it. Its favorite game is also pretending to be a rock." }
    ];
    var first = null;
    var lock = false;
    var lockTimer = 0;
    var moves = 0;
    var pairs = 0;

    function updateFacts() {
      movesEl.textContent = String(moves);
      pairsEl.textContent = pairs + " / 6";
      moves2.textContent = String(moves);
      pairs2.textContent = pairs + " / 6";
    }

    function buildBoard() {
      window.clearTimeout(lockTimer);
      lockTimer = 0;
      first = null;
      lock = false;
      moves = 0;
      pairs = 0;
      updateFacts();
      winEl.textContent = "";
      grid.replaceChildren();
      var deck = [];
      KINDS.forEach(function (kind) {
        deck.push(kind);
        deck.push(kind);
      });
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
      back.append(svgUse(24, "#star"));
      var front = document.createElement("span");
      front.className = "mface mfront";
      front.append(svgUse(100, "#" + kind.icon));
      var nameEl = document.createElement("span");
      nameEl.className = "mname";
      nameEl.textContent = kind.name;
      front.append(nameEl);
      inner.append(back, front);
      card.append(inner);
        card.addEventListener("click", function () { flipCard(card, kind); });
        grid.appendChild(card);
      });
    }

    function showFact(kind) {
      var note = document.createElement("span");
      note.textContent = "FIELD NOTE · " + kind.name.toUpperCase();
      var fact = document.createElement("p");
      fact.textContent = kind.fact;
      factBox.replaceChildren(note, fact);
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
        if (pairs === 6) winEl.textContent = "All six pairs! Chonkrat is proud of you. ✨";
      } else {
        lock = true;
        var previous = first.card;
        first = null;
        lockTimer = window.setTimeout(function () {
          lockTimer = 0;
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

  /* ---------------- Obby Timing ---------------- */
  (function obbyTiming() {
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
    var raf = 0;
    var last = 0;
    var markerTime = 0;
    var marker = 0;
    var zoneCenter = 0.5;
    var zoneHalf = 0.14;
    var speed = 1.35;

    function updateHud() {
      levelEl.textContent = level + " / 10";
      livesEl.textContent = lives > 0 ? "♥".repeat(lives) : "—";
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
        text.textContent = "Ten platforms, three hearts, one very brave Blockarina. The view from up here is full of colors. Climb again?";
        twinkle();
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
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      chirp(500, 0.08, "square", 0.04);
    }

    function jump() {
      if (!running) return;
      if (Math.abs(marker - zoneCenter) <= zoneHalf) {
        level += 1;
        bump67(10);
        chirp(660 + level * 45, 0.09, "sine", 0.045);
        if (level >= 10) {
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
      sky.addColorStop(0, "#101827");
      sky.addColorStop(0.6, "#1a2740");
      sky.addColorStop(1, "#111522");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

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

      for (var i = 0; i < 10; i++) {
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
      ctx.fillStyle = "#343b57";
      ctx.fillRect(-13, 16, 26, 5);
      ctx.fillStyle = "#f38ba8";
      ctx.fillRect(-10, 4, 20, 22);
      ctx.fillStyle = "#cba6f7";
      ctx.beginPath();
      ctx.moveTo(-15, 18); ctx.lineTo(0, 26); ctx.lineTo(15, 18); ctx.lineTo(10, 24); ctx.lineTo(-10, 24);
      ctx.closePath(); ctx.fill();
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
      ctx.fillRect(-8, 26, 6, 10);
      ctx.fillRect(2, 26, 6, 10);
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
      var pane = canvas.closest(".game-pane");
      if (pane && pane.hidden) { last = now; raf = requestAnimationFrame(loop); return; }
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
    var color = "#f38ba8";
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
    function endStroke() {
      drawing = false;
      lastPoint = null;
    }
    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);
    canvas.addEventListener("pointerleave", function (e) {
      if (drawing && e.buttons === 0) endStroke();
    });

    swatches.forEach(function (swatch) {
      swatch.addEventListener("click", function () {
        setColor(swatch.getAttribute("data-color"), swatch);
      });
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
        try { c.drawImage(lineArt, 0, 0, W, H); } catch {}
      }
      c.save();
      c.globalCompositeOperation = "multiply";
      try { c.drawImage(canvas, 0, 0); } catch {}
      c.restore();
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

  /* ---------------- Light the Way melody ---------------- */
  (function melody() {
    var playBtn = $("#melodyBtn");
    var stopBtn = $("#melodyStop");
    var status = $("#melodyStatus");
    var disc = $("#disc");
    if (!playBtn) return;
    var nodes = [];
    var timer = 0;
    var token = 0;

    var NOTES = [
      [523.25, 0.55], [659.25, 0.45], [783.99, 0.55], [659.25, 0.45],
      [587.33, 0.55], [698.46, 0.45], [880.0, 0.7], [0, 0.25],
      [523.25, 0.45], [659.25, 0.45], [783.99, 0.45], [1046.5, 0.75], [0, 0.25],
      [987.77, 0.45], [783.99, 0.45], [659.25, 0.45], [523.25, 0.85]
    ];

    function cleanup() {
      token += 1;
      if (timer) window.clearTimeout(timer);
      timer = 0;
      nodes.forEach(function (node) {
        try { node.stop(); } catch {}
      });
      nodes = [];
      disc.classList.remove("playing");
      playBtn.disabled = false;
      stopBtn.disabled = true;
    }

    function play() {
      var ac = ensureAudio();
      if (!ac) {
        status.textContent = "This browser cannot play the tune. The words still work.";
        return;
      }
      cleanup();
      var myToken = token;
      var start = ac.currentTime + 0.14;
      var when = start;
      NOTES.forEach(function (note) {
        if (note[0] > 0) {
          var lead = tone(note[0], when, note[1] * 0.88, "triangle", 0.035);
          var soft = tone(note[0] / 2, when, note[1] * 0.88, "sine", 0.015);
          if (lead) nodes.push(lead);
          if (soft) nodes.push(soft);
        }
        when += note[1];
      });
      var total = (when - start) + 0.4;
      status.textContent = "Playing the tune…";
      disc.classList.add("playing");
      playBtn.disabled = true;
      stopBtn.disabled = false;
      timer = window.setTimeout(function () {
        if (myToken !== token) return;
        cleanup();
        status.textContent = "That was the tune. Hum it whenever the room gets too quiet.";
      }, total * 1000);
    }

    playBtn.addEventListener("click", play);
    stopBtn.addEventListener("click", function () {
      cleanup();
      status.textContent = "Stopped. The rain is still here.";
    });
  })();

  /* ---------------- Six Seven clap meter ---------------- */
  (function clapMeter() {
    var dotsBox = $("#clapDots");
    var clapBtn = $("#clapBtn");
    var status = $("#clapStatus");
    if (!dotsBox || !clapBtn) return;
    var timers = [];
    var dots = [];
    var i;

    for (i = 0; i < 6; i++) {
      var six = document.createElement("span");
      six.className = "clap-dot six";
      six.setAttribute("aria-hidden", "true");
      dotsBox.appendChild(six);
      dots.push(six);
    }
    for (i = 0; i < 7; i++) {
      var seven = document.createElement("span");
      seven.className = "clap-dot seven";
      seven.setAttribute("aria-hidden", "true");
      dotsBox.appendChild(seven);
      dots.push(seven);
    }

    function clearTimers() {
      timers.forEach(function (t) { window.clearTimeout(t); });
      timers = [];
    }

    clapBtn.addEventListener("click", function () {
      clearTimers();
      dots.forEach(function (dot) { dot.classList.remove("on"); });
      status.textContent = "Here we go — six, then seven!";
      dots.forEach(function (dot, index) {
        timers.push(window.setTimeout(function () {
          dot.classList.add("on");
          if (index < 6) chirp(620 + index * 18, 0.06, "triangle", 0.03);
          else chirp(760 + (index - 6) * 22, 0.06, "triangle", 0.03);
          if (index === 5) status.textContent = "Six! Now the seven…";
          if (index === dots.length - 1) status.textContent = "Six… seven! 👏 That is the whole poem's heartbeat.";
        }, 120 + index * 95));
      });
    });
  })();
/* ---------------- 67 counter, ticker, confetti ---------------- */
  var saved67 = store.get("oliver.67");
  var total67 = (saved67 === null || saved67 === "" || isNaN(Number(saved67))) ? 67 : Number(saved67);

  function paint67() {
    var c = $("#t67Count");
    if (c) c.textContent = total67;
    var h = $("#hero67");
    if (h) h.textContent = total67;
    var rail = $("#t67Rail");
    if (rail) rail.textContent = "6 7   ".repeat(27) + " 6 7";
    var obby = $("#obbySixtySeven");
    if (obby) obby.textContent = total67;
    var creeper = $("#creeperSixtySeven");
    if (creeper) creeper.textContent = total67;
  }

  function bump67(n) {
    total67 += n || 1;
    store.set("oliver.67", String(total67));
    paint67();
    chirp(760, 0.08, "square", 0.03);
    if (n && n >= 10) confettiBurst(24);
  }

  paint67();
  var t67Btn = $("#t67Btn");
  if (t67Btn) {
    t67Btn.addEventListener("click", function () {
      bump67(67);
      t67Btn.classList.add("pop");
      window.setTimeout(function () { t67Btn.classList.remove("pop"); }, 260);
    });
  }

  var confettiBox = $("#confetti");
  function confettiBurst(n) {
    if (!confettiBox || reduceMotion) return;
    var colors = ["#f38ba8", "#fab387", "#f9e2af", "#a6e3a1", "#94e2d5", "#89b4fa", "#b4befe", "#cba6f7"];
    for (var i = 0; i < (n || 30); i++) {
      var bit = document.createElement("i");
      bit.textContent = Math.random() < 0.45 ? "67" : "";
      bit.style.setProperty("--x", (Math.random() * 100).toFixed(1) + "vw");
      bit.style.setProperty("--d", (1.6 + Math.random() * 1.6).toFixed(2) + "s");
      bit.style.setProperty("--delay", (Math.random() * 0.5).toFixed(2) + "s");
      bit.style.setProperty("--c", pick(colors));
      bit.style.setProperty("--r", (Math.random() * 360).toFixed(0) + "deg");
      confettiBox.appendChild(bit);
      window.setTimeout(function (el) { return function () { el.remove(); }; }(bit), 4200);
    }
  }

  /* ---------------- theme toggle ---------------- */
  (function themeToggle() {
    var btn = $("#themeBtn");
    var meta = document.querySelector('meta[name="color-scheme"]');
    function current() {
      var set = document.documentElement.getAttribute("data-theme");
      if (set) return set;
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    function paint() {
      var mode = current();
      var light = mode === "light";
      btn.setAttribute("aria-pressed", light ? "true" : "false");
      btn.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
      fillChip(btn, light ? "🌙" : "☀", light ? "Dark" : "Light");
      if (document.documentElement.getAttribute("data-theme") !== mode) {
        document.documentElement.setAttribute("data-theme", mode);
      }
      if (meta) meta.setAttribute("content", mode);
    }
    paint();
    btn.addEventListener("click", function () {
      var next = current() === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      store.set("oliver.theme", next);
      paint();
      chirp(next === "light" ? 880 : 520, 0.1, "sine", 0.03);
    });
  })();

  /* ---------------- music ---------------- */
  (function music() {
    var track = $("#music");
    var btn = $("#musicBtn");
    var now = $("#nowPlaying");
    var state = $("#songState");
    if (!track || !btn) return;
    var playing = false;

    function label() {
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
      btn.setAttribute("aria-label", playing ? "Pause the Light the Way song" : "Play the Light the Way song");
      fillChip(btn, playing ? "❚❚" : "♪", playing ? "Music on" : "Music off");
      if (now) now.textContent = playing ? "Now playing · “Light the Way”" : "Music paused · “Light the Way”";
      if (state) state.textContent = playing ? "Playing “Light the Way”. 6 7." : "Stopped. Press play, or use ♪ Music in the header.";
    }

    function setPlaying(on) {
      if (on) {
        var promise = track.play();
        if (promise && promise.catch) promise.catch(function () { playing = false; label(); });
        playing = true;
      } else {
        track.pause();
        playing = false;
      }
      label();
    }

    label();
    btn.addEventListener("click", function () { setPlaying(!playing); });
    var songPlay = $("#songPlay");
    if (songPlay) {
      songPlay.addEventListener("click", function () { setPlaying(!playing); });
    }
    track.addEventListener("ended", function () { playing = false; label(); });
  })();

  /* ---------------- gallery lightbox ---------------- */
  (function gallery() {
    var dlg = $("#lightbox");
    var img = $("#lightboxImg");
    var cap = $("#lightboxCap");
    if (!dlg || !img) return;
    var lastFocus = null;

    $$(".shot-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var full = btn.getAttribute("data-full");
        if (!full) return;
        img.src = full;
        var shot = btn.querySelector("img");
        img.alt = shot ? shot.alt : "Gallery picture";
        cap.textContent = btn.getAttribute("data-cap") || "Gallery picture";
        lastFocus = document.activeElement;
        dlg.showModal();
        chirp(740, 0.08, "sine", 0.03);
      });
    });

    $("#lightboxClose").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", function () {
      img.removeAttribute("src");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    });
  })();

  /* ---------------- comic page dialog ---------------- */
  (function comicPage() {
    var dlg = $("#comicDialog");
    var img = $("#comicImg");
    if (!dlg || !img) return;
    function open() {
      dlg.showModal();
      chirp(700, 0.08, "sine", 0.03);
    }
    $$(".comic-panel").forEach(function (p) {
      p.setAttribute("data-big", "./media/img/oliver-coloring.png");
      p.addEventListener("click", open);
    });
    var openBtn = $("#comicOpen");
    if (openBtn) openBtn.addEventListener("click", open);
    $("#comicClose").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  })();

  /* ---------------- Minecraft sandbox ---------------- */
  (function sandbox() {
    var canvas = $("#mcCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var COLS = 16;
    var ROWS = 10;
    var cw = canvas.width / COLS;
    var ch = canvas.height / ROWS;
    var palette = $("#mcPalette");
    var countEl = $("#mcSixtySeven");
    var current = "grass";
    var map = [];
    var placed67 = 0;

    var COLORS = {
      grass: ["#6d8f4e", "#5a7a3f"],
      dirt: ["#7a5436", "#63422a"],
      stone: ["#8b8b94", "#71717a"],
      wood: ["#a9803f", "#8d6730"],
      obsidian: ["#3b2f52", "#2c2340"],
      67: ["#f9e2af", "#d9b96d"],
      empty: ["#181c26", "#141821"]
    };

    function blank() {
      map = [];
      for (var y = 0; y < ROWS; y++) {
        var row = [];
        for (var x = 0; x < COLS; x++) row.push("empty");
        map.push(row);
      }
      placed67 = 0;
    }

    try {
      var saved = JSON.parse(store.get("oliver.blocks") || "null");
      if (saved && saved.map && saved.map.length === ROWS) {
        map = saved.map;
        placed67 = Number(saved.placed67) || 0;
      } else blank();
    } catch { blank(); }

    function save() {
      store.set("oliver.blocks", JSON.stringify({ map: map, placed67: placed67 }));
    }

    function paintCount() {
      countEl.textContent = placed67;
      var h = $("#heroBlocks");
      if (h) h.textContent = placed67;
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#12151d";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          var kind = map[y][x];
          var c = COLORS[kind] || COLORS.empty;
          ctx.fillStyle = c[0];
          ctx.fillRect(x * cw, y * ch, cw, ch);
          ctx.fillStyle = c[1];
          if (kind !== "empty") {
            ctx.fillRect(x * cw, y * ch + ch - 5, cw, 5);
            ctx.fillRect(x * cw + cw - 5, y * ch, 5, ch);
          }
          ctx.strokeStyle = "rgba(0,0,0,0.28)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x * cw + 0.5, y * ch + 0.5, cw - 1, ch - 1);
          if (kind === "67") {
            ctx.fillStyle = "#1b1d26";
            ctx.font = "bold 15px monospace";
            ctx.textAlign = "center";
            ctx.fillText("67", x * cw + cw / 2, y * ch + ch / 2 + 5);
            ctx.textAlign = "start";
          }
        }
      }
    }

    function cell(e) {
      var r = canvas.getBoundingClientRect();
      var x = Math.floor((e.clientX - r.left) * (canvas.width / r.width) / cw);
      var y = Math.floor((e.clientY - r.top) * (canvas.height / r.height) / ch);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
      return { x: x, y: y };
    }

    function place(x, y, kind) {
      var before = map[y][x];
      if (kind === "erase" || kind === "empty") {
        map[y][x] = "empty";
        if (before === "67") {
          placed67 = Math.max(0, placed67 - 1);
          total67 = Math.max(0, total67 - 67);
          store.set("oliver.67", String(total67));
          paint67();
        }
      } else {
        map[y][x] = kind;
        if (kind === "67" && before !== "67") {
          placed67 += 1;
          bump67(67);
        } else if (before === "67" && kind !== "67") {
          placed67 = Math.max(0, placed67 - 1);
          total67 = Math.max(0, total67 - 67);
          store.set("oliver.67", String(total67));
          paint67();
        }
      }
      paintCount();
      save();
      draw();
    }

    function clearSandbox() {
      var removed = placed67;
      blank();
      if (removed) {
        total67 = Math.max(0, total67 - removed * 67);
        store.set("oliver.67", String(total67));
        paint67();
      }
      paintCount();
      save();
      draw();
    }

    function paintHint() {
      $$(".mc-swatch").forEach(function (b) {
        var on = b.getAttribute("data-block") === current;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    palette.addEventListener("click", function (e) {
      var btn = e.target.closest(".mc-swatch");
      if (!btn) return;
      current = btn.getAttribute("data-block");
      paintHint();
      chirp(560, 0.05, "square", 0.03);
    });

    canvas.addEventListener("click", function (e) {
      var c = cell(e);
      if (!c) return;
      var kind = current === "erase" ? "erase" : current;
      place(c.x, c.y, kind);
    });

    canvas.addEventListener("contextmenu", function (e) {
      e.preventDefault();
      var c = cell(e);
      if (!c) return;
      place(c.x, c.y, "erase");
    });

    $("#mcReset").addEventListener("click", function () {
      clearSandbox();
      chirp(400, 0.1, "triangle", 0.03);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "r" && e.key !== "R") return;
      if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      clearSandbox();
    });

    paintHint();
    paintCount();
    draw();
  })();

  /* ---------------- 67 wall + chant ---------------- */
  (function wall() {
    var wallBox = $("#wall67");
    if (!wallBox) return;
    var base = [67, 167, 267, 367, 467, 567, 667, 767, 867, 967, 1067, 1167];
    var notes = ["6 7", "sixty seven", "6 · 7", "sixty-seven", "SIXTY SEVEN", "6  7", "67!", "sixty 7", "67%", "6/7", "六十七", "6 7 6 7"];
    base.forEach(function (num, i) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "w67 c" + (i % 6);
      var b = document.createElement("b");
      b.textContent = num;
      var sp = document.createElement("span");
      sp.textContent = notes[i];
      card.replaceChildren(b, sp);
      card.addEventListener("click", function () {
        bump67(1);
        card.classList.add("lit");
        window.setTimeout(function () { card.classList.remove("lit"); }, 500);
        $("#chantText").textContent = num + ". 6 7. Counted.";
      });
      wallBox.appendChild(card);
    });

    var chantBtn = $("#chantBtn");
    var chantText = $("#chantText");
    var chantTimers = [];
    chantBtn.addEventListener("click", function () {
      chantTimers.forEach(function (t) { window.clearTimeout(t); });
      chantTimers = [];
      var lines = ["SIX!", "SEVEN!", "SIX — SEVEN!", "6 7!!!", "that's the whole chant.", "now everyone else: 6 7"];
      lines.forEach(function (line, i) {
        chantTimers.push(window.setTimeout(function () {
          chantText.textContent = line;
          chirp(i < 4 ? 620 + i * 70 : 320, 0.09, "triangle", 0.04);
          if (i === 5) { confettiBurst(20); bump67(6); }
        }, i * 420));
      });
    });
  })();

  /* ---------------- guestbook ---------------- */
  (function guestbook() {
    var form = $("#gbForm");
    var list = $("#gbList");
    if (!form || !list) return;
    var notes = [];
    try { notes = JSON.parse(store.get("oliver.guestbook") || "[]") || []; } catch { notes = []; }

    function render() {
      list.replaceChildren();
      if (!notes.length) {
        var empty = document.createElement("li");
        empty.className = "gb-empty";
        empty.textContent = "No notes yet. Be the first 67.";
        list.appendChild(empty);
        return;
      }
      notes.slice().reverse().forEach(function (note) {
        var li = document.createElement("li");
        var b = document.createElement("b");
        var p = document.createElement("span");
        b.textContent = note.name;
        p.textContent = note.text + " · 6 7";
        li.appendChild(b);
        li.appendChild(p);
        list.appendChild(li);
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = ($("#gbName").value || "somebody").trim().slice(0, 24);
      var text = ($("#gbText").value || "6 7").trim().slice(0, 90);
      if (!text) return;
      notes.push({ name: name, text: text });
      notes = notes.slice(-30);
      store.set("oliver.guestbook", JSON.stringify(notes));
      form.reset();
      render();
      bump67(1);
      confettiBurst(12);
    });

    render();
  })();

})();
