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

  /* Arcade games register here so switching tabs pauses their animation loops. */
  var arcadeWatchers = [];
  function onArcadeChange(fn) {
    arcadeWatchers.push(fn);
    var active = document.querySelector(".game-pane:not([hidden])");
    fn(active ? active.id : "");
  }
  function notifyArcadeChange(activeId) {
    arcadeWatchers.forEach(function (fn) {
      try { fn(activeId); } catch {}
    });
  }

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
        notifyArcadeChange(target);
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
      if (!running) { raf = 0; return; }
      if (!last) last = ts;
      var dt = Math.min(2.4, (ts - last) / 16.67);
      last = ts;
      if (running) update(dt);
      draw();
      if (running) raf = window.requestAnimationFrame(loop);
      else raf = 0;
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

    onArcadeChange(function (activeId) {
      if (activeId !== "gameKart") {
        if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
        last = 0;
      } else if (running && !raf) {
        last = 0;
        raf = window.requestAnimationFrame(loop);
      } else if (!running) {
        draw();
      }
    });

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
      if (!running) { raf = 0; return; }
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      drawScene();
      if (running) raf = requestAnimationFrame(loop);
      else raf = 0;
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

    onArcadeChange(function (activeId) {
      if (activeId !== "gameCreeper") {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      } else if (running && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!running) {
        drawScene();
      }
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
    var lives = 5;
    var running = false;
    var raf = 0;
    var last = 0;
    var markerTime = 0;
    var marker = 0;
    var zoneCenter = 0.5;
    var zoneHalf = 0.22;
    var speed = 0.8;

    function updateHud() {
      levelEl.textContent = level + " / 10";
      livesEl.textContent = lives > 0 ? "♥".repeat(lives) : "—";
    }

    function newZone() {
      zoneCenter = 0.27 + Math.random() * 0.46;
      zoneHalf = Math.max(0.16, 0.22 - level * 0.006);
    }

    function resetGame() {
      level = 0;
      lives = 5;
      markerTime = 0;
      marker = 0;
      speed = 0.8;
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
        text.textContent = "Ten platforms, five hearts, one very brave Blockarina. The view from up here is full of colors. Climb again?";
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
        speed += 0.06;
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
      ctx.fillStyle = "rgba(166,227,161,0.72)";
      ctx.fillRect(zx, barY - 5, zw, 14);
      ctx.strokeStyle = "#a6e3a1";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(zx, barY - 5, zw, 14);
      ctx.fillStyle = "rgba(166,227,161,0.2)";
      ctx.fillRect(zx - 4, barY - 9, zw + 8, 22);
      var markerX = barX + marker * barW;
      ctx.fillStyle = "#f9e2af";
      ctx.fillRect(markerX - 4, barY - 12, 8, 28);
      ctx.fillStyle = "#f38ba8";
      ctx.beginPath();
      ctx.moveTo(markerX, barY - 18);
      ctx.lineTo(markerX - 7, barY - 29);
      ctx.lineTo(markerX + 7, barY - 29);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#a6e3a1";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("BIG SAFE JUMP ZONE", W / 2, barY + 28);
      ctx.textAlign = "left";

      var inZone = Math.abs(marker - zoneCenter) <= zoneHalf;
      canvas.setAttribute("data-in-zone", inZone ? "true" : "false");
      canvas.setAttribute("data-marker", marker.toFixed(3));
    }

    function loop(now) {
      if (!running) { raf = 0; return; }
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      markerTime += dt;
      marker = (Math.sin(markerTime * speed * 2.1) + 1) / 2;
      draw();
      if (running) raf = requestAnimationFrame(loop);
      else raf = 0;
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

    onArcadeChange(function (activeId) {
      if (activeId !== "gameObby") {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      } else if (running && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!running) {
        draw();
      }
    });

    resetGame();
    draw();
  })();

  /* ---------------- Merge Blockarina 3D arena ---------------- */
  (function mergeArena() {
    var canvas = $("#mergeCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    var overlay = $("#mergeOverlay");
    var startBtn = $("#mergeStart");
    var titleEl = $("#mergeTitle");
    var textEl = $("#mergeText");
    var opponentEl = $("#mergeOpponent");
    var waveEl = $("#mergeWave");
    var healthEl = $("#mergeHealth");
    var lootEl = $("#mergeLoot");
    var slotEls = $$(".merge-slot");
    var hintEl = $("#mergeSlotHint");

    var ITEMS = {
      rocket: { name: "Rocket Launcher", icon: "🚀", dmg: 34, ranged: true, color: "#f38ba8" },
      sword: { name: "Sword", icon: "⚔", dmg: 26, ranged: false, color: "#f9e2af" },
      blaster: { name: "Blaster", icon: "🔫", dmg: 20, ranged: true, color: "#94e2d5" },
      shield: { name: "Shield", icon: "🛡", dmg: 0, ranged: false, shield: true, color: "#89b4fa" },
      boots: { name: "Speed Boots", icon: "👟", dmg: 0, ranged: false, speed: true, color: "#a6e3a1" }
    };
    var ITEM_KEYS = Object.keys(ITEMS);
    var OPPONENTS = [
      { name: "SnackRat67", hp: 80, color: "#a6e3a1", attack: 6, interval: 2.6 },
      { name: "gray_day_guy", hp: 115, color: "#89b4fa", attack: 8, interval: 2.3 },
      { name: "Chonkrat_Official", hp: 150, color: "#f9e2af", attack: 10, interval: 2.0 }
    ];
    var OFFSETS = [[-5, 0], [0, -2], [5, 0], [0, 2]];

    var wave = 0;
    var running = false;
    var raf = 0;
    var last = 0;
    var health = 100;
    var maxHealth = 100;
    var shield = 0;
    var speedT = 0;
    var slots = [null, null, null, null, null];
    var selectedSlot = 0;
    var loot = 0;
    var player = { x: 0, z: 8 };
    var playerBase = null;
    var opponent = null;
    var particles = [];
    var flash = 0;
    var keys = { up: false, down: false, left: false, right: false };
    var time = 0;

    var CAM = { x: 0, y: 30, z: 34 };
    var FOCAL = 520;
    var camLen = Math.sqrt(30 * 30 + 34 * 34);
    var FWD = { y: -30 / camLen, z: -34 / camLen };
    var UP = { y: 34 / camLen, z: -30 / camLen };

    function project(x, y, z) {
      var rx = x - CAM.x, ry = y - CAM.y, rz = z - CAM.z;
      var yc = ry * UP.y + rz * UP.z;
      var zc = ry * FWD.y + rz * FWD.z;
      if (zc < 0.25) return null;
      return { x: W / 2 + (rx / zc) * FOCAL, y: H / 2 - (yc / zc) * FOCAL, z: zc, s: FOCAL / zc };
    }
    function shade(hex, f) {
      var n = parseInt(hex.slice(1), 16);
      var r = Math.min(255, Math.round(((n >> 16) & 255) * f));
      var g = Math.min(255, Math.round(((n >> 8) & 255) * f));
      var b = Math.min(255, Math.round((n & 255) * f));
      return "rgb(" + r + "," + g + "," + b + ")";
    }
    function faceDepth(pts) {
      var sum = 0;
      for (var i = 0; i < pts.length; i++) sum += pts[i].z;
      return sum / pts.length;
    }
    function cubeFaces(x, y, z, sx, sy, sz, base) {
      var hx = sx / 2, hy = sy / 2, hz = sz / 2;
      var cy = y + hy;
      var corners = {
        t0: [x - hx, cy + hy, z - hz], t1: [x + hx, cy + hy, z - hz],
        t2: [x + hx, cy + hy, z + hz], t3: [x - hx, cy + hy, z + hz],
        b0: [x - hx, cy - hy, z - hz], b1: [x + hx, cy - hy, z - hz],
        b2: [x + hx, cy - hy, z + hz], b3: [x - hx, cy - hy, z + hz]
      };
      var defs = [
        { p: ["t0", "t1", "t2", "t3"], c: shade(base, 1.12) },
        { p: ["b3", "b2", "b1", "b0"], c: shade(base, 0.5) },
        { p: ["t3", "t2", "b2", "b3"], c: shade(base, 0.95) },
        { p: ["t1", "t0", "b0", "b1"], c: shade(base, 0.72) },
        { p: ["t2", "t1", "b1", "b2"], c: shade(base, 0.82) },
        { p: ["t0", "t3", "b3", "b0"], c: shade(base, 0.68) }
      ];
      var out = [];
      defs.forEach(function (d) {
        var pts = [];
        for (var i = 0; i < d.p.length; i++) {
          var c = corners[d.p[i]];
          var pr = project(c[0], c[1], c[2]);
          if (!pr) return;
          pts.push(pr);
        }
        if (pts.length === 4) out.push({ pts: pts, color: d.c, depth: faceDepth(pts) });
      });
      return out;
    }
    function pushFaces(list, x, y, z, sx, sy, sz, base) {
      var faces = cubeFaces(x, y, z, sx, sy, sz, base);
      faces.forEach(function (f) { list.push(f); });
    }
    function drawFaces(faces) {
      faces.sort(function (a, b) { return b.depth - a.depth; });
      for (var i = 0; i < faces.length; i++) {
        var f = faces[i];
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.moveTo(f.pts[0].x, f.pts[0].y);
        for (var j = 1; j < f.pts.length; j++) ctx.lineTo(f.pts[j].x, f.pts[j].y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.16)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    function addParticles(x, z, color, n) {
      for (var i = 0; i < (n || 12); i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 2,
          y: 1.5 + Math.random() * 3,
          z: z + (Math.random() - 0.5) * 2,
          vx: (Math.random() - 0.5) * 4,
          vy: 2 + Math.random() * 5,
          vz: (Math.random() - 0.5) * 4,
          life: 0.6 + Math.random() * 0.5,
          color: color
        });
      }
    }
    function makeBase(x, z, isPlayer) {
      return { x: x, z: z, isPlayer: isPlayer, blocks: [], spawnT: 0.6, actionT: 1.4 };
    }
    function spawnBlock(base) {
      if (base.blocks.length >= 4) return false;
      var used = {};
      base.blocks.forEach(function (b) { used[b.offset] = true; });
      var slot = -1;
      for (var i = 0; i < OFFSETS.length; i++) if (!used[i]) { slot = i; break; }
      if (slot < 0) return false;
      var type;
      if (base.blocks.length && Math.random() < 0.55) type = pick(base.blocks).type;
      else type = pick(ITEM_KEYS);
      var off = OFFSETS[slot];
      base.blocks.push({ type: type, level: 1, offset: slot, x: base.x + off[0], z: base.z + off[1], bob: Math.random() * 6 });
      return true;
    }
    function produceItem(base, type, fromAI) {
      if (fromAI) {
        if (opponent && opponent.items.length < 5) opponent.items.push(type);
        addParticles(opponent.x, opponent.z, ITEMS[type].color, 14);
        chirp(760, 0.08, "triangle", 0.03);
        return;
      }
      var slot = slots.indexOf(null);
      if (slot < 0) {
        loot += 5;
        hintEl.textContent = "slots full — use an item first! (+5 loot)";
        updateHud(true);
        return;
      }
      slots[slot] = type;
      selectedSlot = slot;
      addParticles(base.x, base.z, ITEMS[type].color, 14);
      chirp(880, 0.09, "square", 0.04);
      updateHud(true);
    }
    function dist2(ax, az, bx, bz) {
      var dx = ax - bx, dz = az - bz;
      return dx * dx + dz * dz;
    }
    function updateHud(keepHint) {
      if (opponent) {
        opponentEl.textContent = opponent.name;
        waveEl.textContent = (wave + 1) + " / " + OPPONENTS.length;
      }
      healthEl.textContent = Math.max(0, Math.round(health)) + (shield ? " 🛡" : "");
      lootEl.textContent = loot;
      slotEls.forEach(function (el, i) {
        var key = slots[i];
        el.classList.toggle("filled", !!key);
        el.classList.toggle("selected", i === selectedSlot);
        el.textContent = key ? ITEMS[key].icon : "·";
        el.setAttribute("aria-label", "Item slot " + (i + 1) + ": " + (key ? ITEMS[key].name : "empty"));
        el.setAttribute("aria-pressed", i === selectedSlot ? "true" : "false");
      });
      if (hintEl && !keepHint) {
        var sel = slots[selectedSlot];
        hintEl.textContent = "slot " + (selectedSlot + 1) + ": " + (sel ? ITEMS[sel].name : "empty") + " · click a slot to pick it";
      }
    }
    function setupWave() {
      var spec = OPPONENTS[wave];
      playerBase = makeBase(0, 13, true);
      opponent = {
        name: spec.name, hp: spec.hp, maxHp: spec.hp, color: spec.color,
        attack: spec.attack, interval: spec.interval, attackT: spec.interval,
        base: makeBase(0, -13, false), items: [], x: 0, z: -8, defeated: false
      };
      spawnBlock(playerBase);
      spawnBlock(playerBase);
      spawnBlock(opponent.base);
      spawnBlock(opponent.base);
      opponent.base.spawnT = 0.7;
      opponent.base.actionT = 1.2;
    }
    function resetAll() {
      wave = 0;
      health = maxHealth;
      shield = 0;
      speedT = 0;
      slots = [null, null, null, null, null];
      selectedSlot = 0;
      loot = 0;
      player.x = 0;
      player.z = 8;
      particles = [];
      flash = 0;
      time = 0;
      setupWave();
      updateHud();
    }
    function defeatOpponent() {
      if (!opponent || opponent.defeated) return;
      opponent.defeated = true;
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      var stolen = [];
      (opponent.items || []).forEach(function (key) {
        var slot = slots.indexOf(null);
        if (slot >= 0) { slots[slot] = key; stolen.push(ITEMS[key].name); }
        else { loot += 15; }
      });
      var lootGain = 25 + (opponent.items ? opponent.items.length : 0) * 5;
      loot += lootGain;
      health = Math.min(maxHealth, health + 15);
      updateHud();
      var finalWin = wave >= OPPONENTS.length - 1;
      if (finalWin) {
        titleEl.textContent = "Arena champion! 🏆";
        textEl.textContent = "You beat " + opponent.name + " and stole their stuff" + (stolen.length ? " (" + stolen.join(", ") + ")" : "") + ". You cleared all three waves with " + loot + " loot. The arena is yours — play again?";
        startBtn.textContent = "Play again";
        startBtn.dataset.mode = "restart";
        confettiBurst(34);
        twinkle();
      } else {
        titleEl.textContent = opponent.name + " defeated! 💥";
        textEl.textContent = "You stole their stuff" + (stolen.length ? ": " + stolen.join(", ") : " — their slots were empty, so you took the loot") + ". +" + lootGain + " loot and a little health. Next opponent is waiting.";
        startBtn.textContent = "Next opponent";
        startBtn.dataset.mode = "next";
        chirp(990, 0.12, "sine", 0.05);
      }
      overlay.hidden = false;
      startBtn.focus();
    }
    function loseGame() {
      if (!running) return;
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      titleEl.textContent = "Knocked out! 🥊";
      textEl.textContent = opponent.name + " got you first. You made it to wave " + (wave + 1) + " and collected " + loot + " loot. Shake it off and jump back in.";
      startBtn.textContent = "Try again";
      startBtn.dataset.mode = "restart";
      overlay.hidden = false;
      chirp(150, 0.25, "sawtooth", 0.05);
      updateHud();
    }
    function hitOpponent(dmg) {
      if (!opponent || opponent.hp <= 0) return;
      opponent.hp -= dmg;
      flash = 0.2;
      addParticles(opponent.x, opponent.z, "#f38ba8", 16);
      chirp(220, 0.12, "sawtooth", 0.04);
      if (opponent.hp <= 0) defeatOpponent();
      updateHud();
    }
    function ownBaseNear() {
      return dist2(player.x, player.z, playerBase.x, playerBase.z) <= 14 * 14;
    }
    function punch() {
      if (!running) return;
      if (dist2(player.x, player.z, opponent.x, opponent.z) <= 7 * 7) {
        hitOpponent(10);
        addParticles(player.x, player.z, "#f9e2af", 6);
        return;
      }
      if (!ownBaseNear()) {
        hintEl.textContent = "move closer to your base to punch blocks";
        return;
      }
      if (!playerBase.blocks.length) spawnBlock(playerBase);
      var block = playerBase.blocks[0];
      if (!block) return;
      block.level += 1;
      addParticles(block.x, block.z, ITEMS[block.type].color, 8);
      chirp(320, 0.06, "square", 0.03);
      if (block.level >= 3) {
        playerBase.blocks.splice(playerBase.blocks.indexOf(block), 1);
        produceItem(playerBase, block.type, false);
      }
      updateHud();
    }
    function mergeBlocks() {
      if (!running) return;
      if (!ownBaseNear()) {
        hintEl.textContent = "move closer to your base to merge blocks";
        return;
      }
      if (playerBase.blocks.length < 2) {
        spawnBlock(playerBase);
        if (playerBase.blocks.length < 2) {
          hintEl.textContent = "wait for another block to spawn";
          return;
        }
      }
      var list = playerBase.blocks;
      var pair = null;
      for (var i = 0; i < list.length && !pair; i++) {
        for (var j = i + 1; j < list.length; j++) {
          if (list[i].type === list[j].type) { pair = [i, j]; break; }
        }
      }
      if (!pair) pair = [0, 1];
      var a = list[pair[0]], b = list[pair[1]];
      var newLevel = Math.max(a.level, b.level) + 1;
      var type = a.type;
      var x = a.x, z = a.z, offset = a.offset;
      list.splice(pair[1], 1);
      list.splice(pair[0], 1);
      addParticles(x, z, ITEMS[type].color, 12);
      chirp(520, 0.08, "triangle", 0.035);
      if (newLevel >= 3) {
        produceItem(playerBase, type, false);
      } else {
        list.push({ type: type, level: newLevel, offset: offset, x: x, z: z, bob: 0 });
        hintEl.textContent = "merged into a level " + newLevel + " block!";
      }
      updateHud(true);
    }
    function useItem() {
      if (!running) return;
      var key = slots[selectedSlot];
      if (!key) {
        for (var i = 0; i < slots.length; i++) {
          if (slots[i]) { selectedSlot = i; key = slots[i]; break; }
        }
      }
      if (!key) {
        hintEl.textContent = "no items yet — punch or merge blocks!";
        return;
      }
      var item = ITEMS[key];
      slots[selectedSlot] = null;
      if (item.shield) {
        shield = 1;
        addParticles(player.x, player.z, item.color, 14);
        hintEl.textContent = "shield up! next hit blocked";
        chirp(640, 0.1, "sine", 0.04);
      } else if (item.speed) {
        speedT = 7;
        addParticles(player.x, player.z, item.color, 14);
        hintEl.textContent = "speed boots on!";
        chirp(820, 0.1, "triangle", 0.04);
      } else {
        var dmg = item.dmg;
        var close = dist2(player.x, player.z, opponent.x, opponent.z) <= 8 * 8;
        if (!item.ranged && !close) {
          dmg = Math.round(dmg * 0.45);
          hintEl.textContent = item.name + " hit at range for " + dmg + " — get closer for full damage";
        }
        hitOpponent(dmg);
        addParticles(player.x, player.z, item.color, 10);
        chirp(key === "rocket" ? 140 : 620, 0.12, key === "rocket" ? "sawtooth" : "square", 0.045);
      }
      updateHud();
    }
    function aiBaseTick(base, dt) {
      base.spawnT -= dt;
      if (base.spawnT <= 0) { spawnBlock(base); base.spawnT = 1.3; }
      base.actionT -= dt;
      if (base.actionT <= 0) {
        base.actionT = 1.1 + Math.random() * 0.7;
        if (base.blocks.length >= 2 && Math.random() < 0.55) {
          var a = base.blocks[0], b = base.blocks[1];
          var lvl = Math.max(a.level, b.level) + 1;
          var type = a.type;
          base.blocks.splice(0, 2);
          if (lvl >= 3) produceItem(base, type, true);
          else base.blocks.push({ type: type, level: lvl, offset: a.offset, x: a.x, z: a.z, bob: 0 });
        } else if (base.blocks.length) {
          var blk = base.blocks[0];
          blk.level += 1;
          if (blk.level >= 3) {
            base.blocks.splice(0, 1);
            produceItem(base, blk.type, true);
          }
        }
      }
    }
    function update(dt) {
      time += dt;
      if (flash > 0) flash -= dt;
      var speed = speedT > 0 ? 15 : 9.5;
      if (speedT > 0) speedT -= dt;
      var dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      var dz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (dx || dz) {
        var len = Math.sqrt(dx * dx + dz * dz);
        player.x = clamp(player.x + (dx / len) * speed * dt, -16, 16);
        player.z = clamp(player.z + (dz / len) * speed * dt, -16, 16);
      }
      playerBase.spawnT -= dt;
      if (playerBase.spawnT <= 0) { spawnBlock(playerBase); playerBase.spawnT = 1.5; }
      aiBaseTick(opponent.base, dt);
      opponent.attackT -= dt;
      if (opponent.attackT <= 0) {
        opponent.attackT = opponent.interval;
        if (shield > 0) {
          shield = 0;
          addParticles(player.x, player.z, "#89b4fa", 12);
          hintEl.textContent = "shield blocked the hit!";
          chirp(420, 0.1, "sine", 0.04);
        } else {
          health -= opponent.attack;
          flash = 0.25;
          addParticles(player.x, player.z, "#f38ba8", 10);
          chirp(180, 0.12, "sawtooth", 0.035);
          if (health <= 0) {
            health = 0;
            updateHud();
            loseGame();
            return;
          }
        }
        updateHud();
      }
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 9 * dt;
      }
    }
    function drawBasePad(base, color) {
      var pts = [[base.x - 6, 0.05, base.z - 3.5], [base.x + 6, 0.05, base.z - 3.5], [base.x + 6, 0.05, base.z + 3.5], [base.x - 6, 0.05, base.z + 3.5]].map(function (c) {
        return project(c[0], c[1], c[2]);
      });
      if (!pts.every(function (p) { return p; })) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.16;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    function drawHealthBar(x, y, z, ratio, color, label) {
      var pr = project(x, y, z);
      if (!pr) return;
      var bw = 100, bh = 9;
      var bx = clamp(pr.x - bw / 2, 6, W - bw - 6);
      var by = clamp(pr.y - 18, 8, H - 40);
      ctx.fillStyle = "rgba(10,12,20,0.72)";
      ctx.fillRect(bx - 2, by - 14, bw + 4, bh + 18);
      ctx.fillStyle = "#eee9f5";
      ctx.font = "bold 10px monospace";
      ctx.fillText(label, bx + 2, by - 3);
      ctx.fillStyle = "rgba(238,233,245,0.16)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, Math.max(0, Math.min(1, ratio)) * bw, bh);
    }
    function draw() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#111426");
      sky.addColorStop(0.55, "#242342");
      sky.addColorStop(1, "#161624");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      var corners = [[-20, 0, -20], [20, 0, -20], [20, 0, 20], [-20, 0, 20]];
      var pts = corners.map(function (c) { return project(c[0], c[1], c[2]); });
      if (pts.every(function (p) { return p; })) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        var floorGrad = ctx.createLinearGradient(0, 80, 0, H);
        floorGrad.addColorStop(0, "#20233a");
        floorGrad.addColorStop(1, "#343052");
        ctx.fillStyle = floorGrad;
        ctx.fill();
        ctx.strokeStyle = "rgba(203,166,247,0.28)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(238,233,245,0.08)";
      ctx.lineWidth = 1;
      for (var g = -16; g <= 16; g += 4) {
        var a = project(g, 0.02, -20), b = project(g, 0.02, 20);
        if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        var c = project(-20, 0.02, g), d = project(20, 0.02, g);
        if (c && d) { ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
      }

      drawBasePad(playerBase, "#f38ba8");
      drawBasePad(opponent.base, "#89b4fa");

      var faces = [];
      pushFaces(faces, playerBase.x, 0, playerBase.z, 12, 0.8, 7, "#4b3d63");
      pushFaces(faces, opponent.base.x, 0, opponent.base.z, 12, 0.8, 7, "#3d4b63");
      [playerBase, opponent.base].forEach(function (base) {
        base.blocks.forEach(function (blk) {
          var col = ITEMS[blk.type].color;
          var h = 1.8 + blk.level * 0.5;
          pushFaces(faces, blk.x, 0.8, blk.z, 2.1, h, 2.1, col);
        });
      });
      opponent.items.forEach(function (key, idx) {
        var ang = idx * 1.25 + time * 0.7;
        pushFaces(faces, opponent.x + Math.cos(ang) * 3.2, 3.4, opponent.z + Math.sin(ang) * 2.2, 1.2, 1.2, 1.2, ITEMS[key].color);
      });
      pushFaces(faces, player.x, 0, player.z, 2.2, 3.0, 2.2, "#f38ba8");
      pushFaces(faces, player.x, 3.0, player.z, 1.9, 1.6, 1.9, "#e8c4a8");
      pushFaces(faces, opponent.x, 0, opponent.z, 2.3, 3.2, 2.3, opponent.color);
      pushFaces(faces, opponent.x, 3.2, opponent.z, 2.0, 1.7, 2.0, "#e8c4a8");
      drawFaces(faces);

      [playerBase, opponent.base].forEach(function (base) {
        base.blocks.forEach(function (blk) {
          var pr = project(blk.x, 0.8 + 1.8 + blk.level * 0.5 + 0.6, blk.z);
          if (!pr) return;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = "bold " + Math.max(10, Math.round(pr.s * 1.1)) + "px sans-serif";
          ctx.fillStyle = "#ffffff";
          ctx.fillText(ITEMS[blk.type].icon, pr.x, pr.y);
          ctx.font = "bold 10px monospace";
          ctx.fillText("L" + blk.level, pr.x, pr.y + 14);
        });
      });
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";

      drawHealthBar(player.x, 5.8, player.z, health / maxHealth, "#f38ba8", "YOU");
      drawHealthBar(opponent.x, 5.8, opponent.z, opponent.hp / opponent.maxHp, opponent.color, opponent.name);

      particles.forEach(function (p) {
        var pr = project(p.x, p.y, p.z);
        if (!pr) return;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, Math.max(2, pr.s * 0.25), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      if (flash > 0) {
        ctx.fillStyle = "rgba(243,139,168," + Math.max(0, flash * 0.8) + ")";
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = "rgba(10,12,20,0.62)";
      ctx.fillRect(10, H - 34, W - 20, 24);
      ctx.fillStyle = "#cbd0da";
      ctx.font = "11px monospace";
      ctx.fillText("Your base: punch / merge blocks for items. Walk north to the rival base. Use items to win!", 20, H - 17);
    }
    function loop(now) {
      if (!running) { raf = 0; return; }
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      draw();
      if (running) raf = requestAnimationFrame(loop);
      else raf = 0;
    }
    function startGame() {
      var mode = startBtn.dataset.mode || "new";
      if (mode === "next") {
        wave += 1;
        player.x = 0;
        player.z = 8;
        shield = 0;
        speedT = 0;
        particles = [];
        setupWave();
      } else {
        resetAll();
      }
      updateHud();
      startBtn.dataset.mode = "new";
      overlay.hidden = true;
      running = true;
      last = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      startBtn.blur();
      chirp(520, 0.1, "triangle", 0.04);
    }
    function hold(el, prop) {
      if (!el) return;
      el.addEventListener("pointerdown", function (e) { e.preventDefault(); keys[prop] = true; });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        el.addEventListener(evt, function () { keys[prop] = false; });
      });
    }
    hold($("#mergeLeft"), "left");
    hold($("#mergeRight"), "right");
    hold($("#mergeUp"), "up");
    hold($("#mergeDown"), "down");
    $("#mergePunch").addEventListener("click", punch);
    $("#mergeMerge").addEventListener("click", mergeBlocks);
    $("#mergeUse").addEventListener("click", useItem);
    slotEls.forEach(function (el, i) {
      el.addEventListener("click", function () {
        selectedSlot = i;
        updateHud();
        chirp(600, 0.04, "sine", 0.02);
      });
    });
    document.addEventListener("keydown", function (e) {
      var pane = $("#gameMerge");
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (running && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].indexOf(e.key) !== -1) e.preventDefault();
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") keys.up = true;
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") keys.down = true;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
      if (e.key === " ") punch();
      if (e.key === "m" || e.key === "M") mergeBlocks();
      if (e.key === "e" || e.key === "E") useItem();
      if (e.key >= "1" && e.key <= "5") {
        selectedSlot = Number(e.key) - 1;
        updateHud();
      }
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") keys.up = false;
      if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") keys.down = false;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
    });
    startBtn.addEventListener("click", startGame);
    onArcadeChange(function (activeId) {
      if (activeId !== "gameMerge") {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      } else if (running && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!running) {
        draw();
      }
    });
    resetAll();
    draw();
  })();

  /* ---------------- Block World 3D (voxel) ---------------- */
  (function voxelWorld() {
    var canvas = $("#voxelCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    var overlay = $("#voxelOverlay");
    var startBtn = $("#voxelStart");
    var selectedEl = $("#voxelSelected");
    var minedEl = $("#voxelMined");
    var placedEl = $("#voxelPlaced");
    var hotbar = $("#voxelHotbar");
    var hotbarBtns = $$(".hotbar-slot");
    var WORLD = 12, HEIGHT = 9;
    var BLOCKS = {
      1: { name: "Grass", top: "#7ea85a", side: "#5f7f43" },
      2: { name: "Dirt", top: "#8a6040", side: "#6b482d" },
      3: { name: "Stone", top: "#9a9aa4", side: "#777780" },
      4: { name: "Wood", top: "#b98f4c", side: "#8e6a32" },
      5: { name: "Leaves", top: "#5ca556", side: "#3f783d" },
      6: { name: "Water", top: "#62a8dc", side: "#3d76a6" }
    };
    var world = new Uint8Array(WORLD * WORLD * HEIGHT);
    var inventory = { 1: 16, 2: 16, 3: 16, 4: 12, 5: 12, 6: 12 };
    var selected = 1;
    var mined = 0, placed = 0;
    var running = false, raf = 0, last = 0;
    var keys = { fwd: false, back: false, left: false, right: false, turnL: false, turnR: false, lookU: false, lookD: false };
    var player = { x: 6.5, z: 9.5, yaw: 0, pitch: -0.35, jumpY: 0, vy: 0 };
    var cam = { x: 0, y: 0, z: 0, cy: 1, sy: 0, cp: 1, sp: 0 };
    var dragging = false, dragMoved = 0, lastPX = 0, lastPY = 0, dragButton = 0;
    var time = 0;

    function idx(x, y, z) { return x + z * WORLD + y * WORLD * WORLD; }
    function inBounds(x, y, z) { return x >= 0 && x < WORLD && y >= 0 && y < HEIGHT && z >= 0 && z < WORLD; }
    function getBlock(x, y, z) { if (!inBounds(x, y, z)) return 0; return world[idx(x, y, z)]; }
    function setBlock(x, y, z, v) { if (!inBounds(x, y, z)) return; world[idx(x, y, z)] = v; }
    function isSolid(v) { return v !== 0 && v !== 6; }
    function shadeColor(hex, f) {
      var n = parseInt(hex.slice(1), 16);
      var r = Math.min(255, Math.round(((n >> 16) & 255) * f));
      var g = Math.min(255, Math.round(((n >> 8) & 255) * f));
      var b = Math.min(255, Math.round((n & 255) * f));
      return "rgb(" + r + "," + g + "," + b + ")";
    }
    function generate() {
      world.fill(0);
      for (var z = 0; z < WORLD; z++) {
        for (var x = 0; x < WORLD; x++) {
          var h = 2 + Math.round(Math.sin(x * 0.72 + 0.6) * 1.1 + Math.cos(z * 0.65 + 0.4) * 1.0);
          h = clamp(h, 2, 5);
          var pond = (x < 3 && z < 3);
          for (var y = 0; y <= h; y++) {
            var kind = y === h ? 1 : (y >= h - 1 ? 2 : 3);
            if (pond && y === h) kind = 6;
            setBlock(x, y, z, kind);
          }
        }
      }
      var trees = [[3, 7], [8, 2], [9, 9], [2, 5]];
      trees.forEach(function (t) {
        var tx = t[0], tz = t[1];
        var base = 0;
        for (var y = 0; y < HEIGHT; y++) if (isSolid(getBlock(tx, y, tz))) base = y;
        if (base < 1) return;
        for (var ty = 1; ty <= 3; ty++) if (inBounds(tx, base + ty, tz)) setBlock(tx, base + ty, tz, 4);
        var top = base + 3;
        for (var dx = -1; dx <= 1; dx++) {
          for (var dz = -1; dz <= 1; dz++) {
            for (var dy = 0; dy <= 1; dy++) {
              if (dx === 0 && dz === 0 && dy === 0) continue;
              if (Math.abs(dx) + Math.abs(dz) > 1 && dy === 1) continue;
              var lx = tx + dx, lz = tz + dz, ly = top + dy;
              if (inBounds(lx, ly, lz) && getBlock(lx, ly, lz) === 0) setBlock(lx, ly, lz, 5);
            }
          }
        }
      });
      inventory = { 1: 16, 2: 16, 3: 16, 4: 12, 5: 12, 6: 12 };
      mined = 0;
      placed = 0;
      player.x = 6.5;
      player.z = 9.5;
      player.yaw = 0;
      player.pitch = -0.35;
      player.jumpY = 0;
      player.vy = 0;
      updateHud();
      updateHotbar();
    }
    function groundAt(x, z) {
      var bx = Math.floor(x), bz = Math.floor(z);
      if (!inBounds(bx, 0, bz)) return 0;
      for (var y = HEIGHT - 1; y >= 0; y--) {
        if (isSolid(getBlock(bx, y, bz))) return y + 1;
      }
      return 0;
    }
    function eyeHeight() {
      return groundAt(player.x, player.z) + 1.62 + player.jumpY;
    }
    function updateCamera() {
      cam.x = player.x;
      cam.z = player.z;
      cam.y = eyeHeight();
      cam.cy = Math.cos(player.yaw);
      cam.sy = Math.sin(player.yaw);
      cam.cp = Math.cos(player.pitch);
      cam.sp = Math.sin(player.pitch);
    }
    function projectPoint(px, py, pz) {
      var dx = px - cam.x, dy = py - cam.y, dz = pz - cam.z;
      var rx = dx * cam.cy - dz * cam.sy;
      var ry = dx * cam.sy * cam.sp + dy * cam.cp + dz * cam.cy * cam.sp;
      var rz = -dx * cam.sy * cam.cp + dy * cam.sp - dz * cam.cy * cam.cp;
      if (rz <= 0.12) return null;
      return { x: W / 2 + (rx / rz) * 480, y: H / 2 - (ry / rz) * 480, z: rz };
    }
    var FACE_DEFS = [
      { n: [0, 1, 0], v: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], kind: "top", f: 1 },
      { n: [0, -1, 0], v: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]], kind: "bottom", f: 0.45 },
      { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], kind: "side", f: 0.95 },
      { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], kind: "side", f: 0.72 },
      { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], kind: "side", f: 0.86 },
      { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], kind: "side", f: 0.66 }
    ];
    function faceVisible(v, n) {
      if (n === 0) return true;
      if (v === 6) return n !== 6;
      return n === 6;
    }
    function raycast() {
      var yaw = player.yaw, pitch = player.pitch;
      var fx = -Math.sin(yaw) * Math.cos(pitch);
      var fy = Math.sin(pitch);
      var fz = -Math.cos(yaw) * Math.cos(pitch);
      var ox = player.x, oy = eyeHeight(), oz = player.z;
      var prev = { x: Math.floor(ox), y: Math.floor(oy), z: Math.floor(oz) };
      for (var t = 0.08; t <= 5.5; t += 0.05) {
        var bx = Math.floor(ox + fx * t), by = Math.floor(oy + fy * t), bz = Math.floor(oz + fz * t);
        if (bx === prev.x && by === prev.y && bz === prev.z) continue;
        if (inBounds(bx, by, bz)) {
          var v = getBlock(bx, by, bz);
          if (isSolid(v)) return { x: bx, y: by, z: bz, prev: prev, block: v };
        }
        prev = { x: bx, y: by, z: bz };
      }
      return null;
    }
    function draw() {
      updateCamera();
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a2f5a");
      sky.addColorStop(0.5, "#3e6ea8");
      sky.addColorStop(1, "#8fc1e8");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      for (var cl = 0; cl < 5; cl++) {
        var cx = ((cl * 167 + time * 6) % (W + 140)) - 70;
        var cy = 34 + cl * 21;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.arc(cx + 24, cy - 8, 27, 0, Math.PI * 2);
        ctx.arc(cx + 52, cy, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      var faces = [];
      for (var y = 0; y < HEIGHT; y++) {
        for (var z = 0; z < WORLD; z++) {
          for (var x = 0; x < WORLD; x++) {
            var v = getBlock(x, y, z);
            if (!v) continue;
            var any = false;
            for (var fi = 0; fi < FACE_DEFS.length; fi++) {
              var def = FACE_DEFS[fi];
              var nv = getBlock(x + def.n[0], y + def.n[1], z + def.n[2]);
              if (faceVisible(v, nv)) { any = true; break; }
            }
            if (!any) continue;
            for (var fi2 = 0; fi2 < FACE_DEFS.length; fi2++) {
              var d = FACE_DEFS[fi2];
              var nb = getBlock(x + d.n[0], y + d.n[1], z + d.n[2]);
              if (!faceVisible(v, nb)) continue;
              var pts = [];
              var depth = 0;
              var ok = true;
              for (var k = 0; k < 4; k++) {
                var vv = d.v[k];
                var pr = projectPoint(x + vv[0], y + vv[1], z + vv[2]);
                if (!pr) { ok = false; break; }
                pts.push(pr);
                depth += pr.z;
              }
              if (!ok) continue;
              var base = d.kind === "top" ? BLOCKS[v].top : BLOCKS[v].side;
              faces.push({
                pts: pts,
                color: shadeColor(base, d.f),
                depth: depth / 4,
                alpha: v === 6 ? 0.72 : 1
              });
            }
          }
        }
      }
      faces.sort(function (a, b) { return b.depth - a.depth; });
      for (var i = 0; i < faces.length; i++) {
        var f = faces[i];
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.moveTo(f.pts[0].x, f.pts[0].y);
        for (var j = 1; j < f.pts.length; j++) ctx.lineTo(f.pts[j].x, f.pts[j].y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.1)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      var hit = raycast();
      if (hit) {
        for (var hfi = 0; hfi < FACE_DEFS.length; hfi++) {
          var hd = FACE_DEFS[hfi];
          var hn = getBlock(hit.x + hd.n[0], hit.y + hd.n[1], hit.z + hd.n[2]);
          if (!faceVisible(hit.block, hn)) continue;
          var hpts = [];
          var hok = true;
          for (var hk = 0; hk < 4; hk++) {
            var hv = hd.v[hk];
            var hpr = projectPoint(hit.x + hv[0], hit.y + hv[1], hit.z + hv[2]);
            if (!hpr) { hok = false; break; }
            hpts.push(hpr);
          }
          if (!hok) continue;
          ctx.beginPath();
          ctx.moveTo(hpts[0].x, hpts[0].y);
          for (var hj = 1; hj < hpts.length; hj++) ctx.lineTo(hpts[hj].x, hpts[hj].y);
          ctx.closePath();
          ctx.fillStyle = "rgba(249,226,175,0.16)";
          ctx.fill();
          ctx.strokeStyle = "#f9e2af";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 9, H / 2);
      ctx.lineTo(W / 2 + 9, H / 2);
      ctx.moveTo(W / 2, H / 2 - 9);
      ctx.lineTo(W / 2, H / 2 + 9);
      ctx.stroke();
      ctx.fillStyle = "rgba(10,12,20,0.6)";
      ctx.fillRect(10, H - 34, W - 20, 24);
      ctx.fillStyle = "#e6e2f0";
      ctx.font = "11px monospace";
      var hitText = hit ? "Target: " + BLOCKS[hit.block].name : "Target: —";
      ctx.fillText("WASD move · drag / arrows look · click or E mine · right-click or Q place · " + hitText, 20, H - 17);
    }
    function tryMove(nx, nz) {
      nx = clamp(nx, 0.35, WORLD - 0.35);
      nz = clamp(nz, 0.35, WORLD - 0.35);
      var gCur = groundAt(player.x, player.z);
      var gNew = groundAt(nx, nz);
      if (gNew - gCur > 1.05) return;
      if (gCur - gNew > 3) return;
      player.x = nx;
      player.z = nz;
    }
    function jump() {
      if (!running) return;
      if (player.jumpY <= 0 && player.vy <= 0) {
        player.vy = 4.8;
        player.jumpY = 0.01;
        chirp(560, 0.06, "sine", 0.025);
      }
    }
    function mineBlock() {
      if (!running) return;
      var hit = raycast();
      if (!hit) return;
      var v = getBlock(hit.x, hit.y, hit.z);
      if (!v) return;
      setBlock(hit.x, hit.y, hit.z, 0);
      inventory[v] = (inventory[v] || 0) + 1;
      mined += 1;
      updateHud();
      updateHotbar();
      chirp(300, 0.06, "square", 0.035);
    }
    function placeBlock() {
      if (!running) return;
      var hit = raycast();
      if (!hit) return;
      var px = hit.prev.x, py = hit.prev.y, pz = hit.prev.z;
      if (!inBounds(px, py, pz) || getBlock(px, py, pz) !== 0) return;
      if (px === Math.floor(player.x) && pz === Math.floor(player.z) && py >= groundAt(player.x, player.z)) return;
      if ((inventory[selected] || 0) <= 0) {
        chirp(180, 0.08, "triangle", 0.03);
        return;
      }
      setBlock(px, py, pz, selected);
      inventory[selected] -= 1;
      placed += 1;
      updateHud();
      updateHotbar();
      chirp(420, 0.06, "square", 0.035);
    }
    function selectBlock(id) {
      if (id < 1 || id > 6) return;
      selected = id;
      updateHotbar();
      chirp(600, 0.04, "sine", 0.02);
    }
    function updateHotbar() {
      hotbarBtns.forEach(function (btn) {
        var id = Number(btn.getAttribute("data-block"));
        var on = id === selected;
        btn.classList.toggle("on", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        var small = btn.querySelector("small");
        if (small) small.textContent = String(inventory[id] || 0);
      });
      if (selectedEl && BLOCKS[selected]) selectedEl.textContent = BLOCKS[selected].name;
    }
    function updateHud() {
      if (minedEl) minedEl.textContent = String(mined);
      if (placedEl) placedEl.textContent = String(placed);
    }
    function update(dt) {
      time += dt;
      var speed = 3.4;
      var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
      var rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      var mf = (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0);
      var mr = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (keys.turnL) player.yaw += 1.9 * dt;
      if (keys.turnR) player.yaw -= 1.9 * dt;
      if (keys.lookU) player.pitch += 1.3 * dt;
      if (keys.lookD) player.pitch -= 1.3 * dt;
      player.pitch = clamp(player.pitch, -1.15, 1.15);
      if (mf || mr) {
        var len = Math.sqrt(mf * mf + mr * mr);
        var nx = player.x + (fx * mf + rx * mr) / len * speed * dt;
        var nz = player.z + (fz * mf + rz * mr) / len * speed * dt;
        tryMove(nx, nz);
      }
      if (player.jumpY > 0 || player.vy > 0) {
        player.jumpY += player.vy * dt;
        player.vy -= 12 * dt;
        if (player.jumpY <= 0) { player.jumpY = 0; player.vy = 0; }
      }
    }
    function loop(now) {
      if (!running) { raf = 0; return; }
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      draw();
      if (running) raf = requestAnimationFrame(loop);
      else raf = 0;
    }
    function startGame() {
      overlay.hidden = true;
      running = true;
      last = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      startBtn.blur();
      chirp(520, 0.1, "triangle", 0.04);
    }
    function hold(el, prop) {
      if (!el) return;
      el.addEventListener("pointerdown", function (e) { e.preventDefault(); keys[prop] = true; });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        el.addEventListener(evt, function () { keys[prop] = false; });
      });
    }
    hold($("#voxelFwd"), "fwd");
    hold($("#voxelBack"), "back");
    hold($("#voxelLeft"), "left");
    hold($("#voxelRight"), "right");
    hold($("#voxelTurnL"), "turnL");
    hold($("#voxelTurnR"), "turnR");
    $("#voxelJump").addEventListener("click", jump);
    $("#voxelMine").addEventListener("click", mineBlock);
    $("#voxelPlace").addEventListener("click", placeBlock);
    hotbar.addEventListener("click", function (e) {
      var btn = e.target.closest(".hotbar-slot");
      if (!btn) return;
      selectBlock(Number(btn.getAttribute("data-block")));
    });
    document.addEventListener("keydown", function (e) {
      var pane = $("#gameVoxel");
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (!running) return;
      var k = e.key;
      if (k === "ArrowLeft" || k === "ArrowRight" || k === "ArrowUp" || k === "ArrowDown" || k === " ") e.preventDefault();
      if (k === "w" || k === "W") keys.fwd = true;
      if (k === "s" || k === "S") keys.back = true;
      if (k === "a" || k === "A") keys.left = true;
      if (k === "d" || k === "D") keys.right = true;
      if (k === "ArrowLeft") keys.turnL = true;
      if (k === "ArrowRight") keys.turnR = true;
      if (k === "ArrowUp") keys.lookU = true;
      if (k === "ArrowDown") keys.lookD = true;
      if (k === " ") jump();
      if (k === "e" || k === "E") mineBlock();
      if (k === "q" || k === "Q") placeBlock();
      if (k >= "1" && k <= "6") selectBlock(Number(k));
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
    canvas.addEventListener("pointerdown", function (e) {
      if (!running) return;
      if (e.button === 2) return;
      dragging = true;
      dragMoved = 0;
      dragButton = e.button;
      lastPX = e.clientX;
      lastPY = e.clientY;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!running || !dragging) return;
      var dx = e.clientX - lastPX, dy = e.clientY - lastPY;
      lastPX = e.clientX;
      lastPY = e.clientY;
      dragMoved += Math.abs(dx) + Math.abs(dy);
      if (dragMoved > 3) {
        player.yaw -= dx * 0.0045;
        player.pitch = clamp(player.pitch - dy * 0.0035, -1.15, 1.15);
      }
      e.preventDefault();
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      if (running && dragMoved < 5 && dragButton === 0 && (!e || e.pointerType !== "touch")) mineBlock();
    }
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("contextmenu", function (e) {
      e.preventDefault();
      if (running) placeBlock();
    });
    startBtn.addEventListener("click", startGame);
    onArcadeChange(function (activeId) {
      if (activeId !== "gameVoxel") {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        keys.fwd = keys.back = keys.left = keys.right = keys.turnL = keys.turnR = keys.lookU = keys.lookD = false;
        dragging = false;
      } else if (running && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!running) {
        draw();
      }
    });
    generate();
    draw();
  })();

  /* ---------------- Fall Bean Rush ---------------- */
  (function fallBean() {
    var canvas = $("#fallCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    var overlay = $("#fallOverlay");
    var startBtn = $("#fallStart");
    var titleEl = $("#fallTitle");
    var textEl = $("#fallText");
    var placeEl = $("#fallPlace");
    var timeEl = $("#fallTime");
    var qualEl = $("#fallQualified");
    var keys = { left: false, right: false };
    var running = false, raf = 0, last = 0;
    var time = 0, timeLeft = 45;
    var COURSE_LEN = 110;
    var player = { x: 0, z: 0, y: 0, vy: 0, stumble: 0, hits: 0, finished: false, finishRank: 0 };
    var beans = [];
    var obstacles = [];
    var qualifiers = 0;
    var finishCount = 0;
    var flash = 0;
    var COLORS = ["#f38ba8", "#89b4fa", "#a6e3a1", "#f9e2af", "#cba6f7", "#fab387", "#94e2d5", "#eba0ac"];
    var NAMES = ["Bean Bot", "Wobbles", "Tumble", "Jelly", "Pogo", "Bouncy", "Sprinkle"];

    function buildObstacles() {
      obstacles = [];
      var z = 16;
      var i = 0;
      while (z < COURSE_LEN - 8) {
        var type = i % 3 === 0 ? "sweeper" : (i % 3 === 1 ? "hurdle" : "ball");
        obstacles.push({
          z: z,
          type: type,
          baseX: Math.random() * 1.1 - 0.55,
          amp: type === "hurdle" ? 0 : 0.45 + Math.random() * 0.2,
          speed: 1.2 + Math.random() * 1.3,
          phase: Math.random() * Math.PI * 2,
          cool: 0
        });
        z += 8 + Math.random() * 4;
        i++;
      }
    }
    function resetRace() {
      time = 0;
      timeLeft = 45;
      qualifiers = 0;
      finishCount = 0;
      flash = 0;
      player = { x: 0, z: 0, y: 0, vy: 0, stumble: 0, hits: 0, finished: false, finishRank: 0 };
      beans = [];
      for (var i = 0; i < 7; i++) {
        beans.push({
          name: NAMES[i % NAMES.length],
          color: COLORS[(i + 1) % COLORS.length],
          progress: 2 + Math.random() * 4,
          x: Math.random() * 1.4 - 0.7,
          speed: 5.1 + Math.random() * 2.0,
          stumble: 0,
          finished: false,
          finishRank: 0,
          phase: Math.random() * Math.PI * 2,
          laneTarget: Math.random() * 1.2 - 0.6
        });
      }
      buildObstacles();
      updateHud();
    }
    function updateHud() {
      var ahead = 0;
      beans.forEach(function (b) {
        if (b.finished) ahead += 1;
        else if (b.progress > player.z) ahead += 1;
      });
      var place = clamp(1 + ahead, 1, 8);
      if (placeEl) placeEl.textContent = place + " / 8";
      if (timeEl) timeEl.textContent = String(Math.max(0, Math.ceil(timeLeft)));
      if (qualEl) qualEl.textContent = qualifiers + " / 4";
    }
    function jump() {
      if (!running || player.finished) return;
      if (player.y <= 0.001) {
        player.vy = 5.6;
        player.y = 0.001;
        chirp(620, 0.06, "sine", 0.025);
      }
    }
    function hitPlayer() {
      if (player.stumble > 0.25) return;
      player.stumble = 0.9;
      player.hits += 1;
      flash = 0.2;
      chirp(160, 0.16, "sawtooth", 0.045);
    }
    function update(dt) {
      time += dt;
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        finishRace("timeout");
        return;
      }
      if (flash > 0) flash -= dt;
      var move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      player.x = clamp(player.x + move * 2.4 * dt, -0.92, 0.92);
      if (player.y > 0 || player.vy > 0) {
        player.y += player.vy * dt;
        player.vy -= 14 * dt;
        if (player.y <= 0) { player.y = 0; player.vy = 0; }
      }
      if (player.stumble > 0) player.stumble -= dt;
      if (!player.finished) {
        var speed = 8.2 * (player.stumble > 0 ? 0.42 : 1);
        player.z += speed * dt;
      }
      beans.forEach(function (b) {
        if (b.finished) return;
        if (b.stumble > 0) b.stumble -= dt;
        b.x += (b.laneTarget - b.x) * Math.min(1, dt * 1.3);
        if (Math.random() < 0.0008) b.laneTarget = Math.random() * 1.4 - 0.7;
        if (Math.random() < 0.0025) b.stumble = 0.7;
        var bs = b.speed * (b.stumble > 0 ? 0.4 : 1);
        b.progress += bs * dt;
        if (b.progress >= COURSE_LEN) {
          b.progress = COURSE_LEN;
          b.finished = true;
          finishCount += 1;
          b.finishRank = finishCount;
          if (finishCount <= 4) qualifiers = Math.min(4, qualifiers + 1);
        }
      });
      obstacles.forEach(function (obs) {
        if (obs.cool > 0) obs.cool -= dt;
        var rel = obs.z - player.z;
        if (rel < -1 || rel > 2.5) return;
        if (obs.cool > 0) return;
        var ox = obs.baseX + Math.sin(time * obs.speed + obs.phase) * obs.amp;
        if (obs.type === "hurdle") {
          if (rel > -0.55 && rel < 0.55 && player.y < 0.55) { obs.cool = 1; hitPlayer(); }
        } else if (rel > -0.6 && rel < 0.6 && Math.abs(player.x - ox) < 0.42 && player.y < 0.75) {
          obs.cool = 1;
          hitPlayer();
        }
      });
      if (!player.finished && player.z >= COURSE_LEN) {
        player.z = COURSE_LEN;
        player.finished = true;
        finishCount += 1;
        player.finishRank = finishCount;
        if (finishCount <= 4) qualifiers = Math.min(4, qualifiers + 1);
        if (player.finishRank <= 4) finishRace("win");
        else finishRace("lose");
        return;
      }
      updateHud();
    }
    function finishRace(result) {
      if (!running) return;
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (result === "win") {
        titleEl.textContent = "QUALIFIED! 🎉";
        textEl.textContent = "You wobbled through in place #" + player.finishRank + " and grabbed a qualification spot. The beans are cheering. Race again?";
        startBtn.textContent = "Race again";
        confettiBurst(34);
        twinkle();
      } else if (result === "timeout") {
        titleEl.textContent = "Time's up! ⏰";
        textEl.textContent = "The course closed before you crossed the finish line. You made it to " + Math.round(player.z / COURSE_LEN * 100) + "% — one more run?";
        startBtn.textContent = "Race again";
        chirp(160, 0.24, "triangle", 0.05);
      } else {
        titleEl.textContent = "Eliminated — so close! 🫠";
        textEl.textContent = "You finished in place #" + player.finishRank + ", just outside the top four. Jump back in and qualify next time.";
        startBtn.textContent = "Race again";
        chirp(170, 0.24, "triangle", 0.05);
      }
      overlay.hidden = false;
      startBtn.focus();
      updateHud();
    }
    function proj(z, x, y) {
      var d = Math.max(0.1, z + 2.0);
      var scale = 1 / (1 + d * 0.16);
      var horizon = 122;
      var groundY = horizon + (H - horizon) * scale;
      var half = 280 * scale;
      return { x: W / 2 + x * half, y: groundY - (y || 0) * 90 * scale, s: scale, half: half, groundY: groundY };
    }
    function drawBean(cx, groundY, scale, color, jumpHeight) {
      var w = 46 * scale, h = 62 * scale;
      var lift = (jumpHeight || 0) * 70 * scale;
      var top = groundY - h - lift;
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 2 * scale, w * 0.55, Math.max(1, 7 * scale), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.22, groundY - lift, Math.max(1.5, w * 0.16), Math.max(2, h * 0.18), 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.22, groundY - lift, Math.max(1.5, w * 0.16), Math.max(2, h * 0.18), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - w / 2, top, w, h, w * 0.46);
      else ctx.ellipse(cx, top + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.16, top + h * 0.22, w * 0.13, h * 0.12, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1b1d26";
      var er = Math.max(1.2, w * 0.07);
      ctx.beginPath();
      ctx.arc(cx - w * 0.16, top + h * 0.33, er, 0, Math.PI * 2);
      ctx.arc(cx + w * 0.16, top + h * 0.33, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(cx - w * 0.18, top + h * 0.31, Math.max(0.6, er * 0.38), 0, Math.PI * 2);
      ctx.arc(cx + w * 0.14, top + h * 0.31, Math.max(0.6, er * 0.38), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1b1d26";
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.arc(cx, top + h * 0.42, w * 0.14, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
    function drawObstacle(obs, rel) {
      var pr = proj(rel, 0, 0);
      var scale = pr.s;
      if (obs.type === "hurdle") {
        var x0 = proj(rel, -1, 0), x1 = proj(rel, 1, 0);
        var h = 38 * scale;
        var y = pr.groundY - h;
        ctx.fillStyle = "#f38ba8";
        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(x0.x, y, x1.x - x0.x, h, Math.max(2, 8 * scale));
          ctx.fill();
        } else {
          ctx.fillRect(x0.x, y, x1.x - x0.x, h);
        }
        ctx.fillStyle = "#f9e2af";
        for (var i = 0; i < 6; i++) {
          var bx = x0.x + (i + 0.5) / 6 * (x1.x - x0.x);
          ctx.fillRect(bx - 6 * scale, y + 4 * scale, 12 * scale, Math.max(1, h - 8 * scale));
        }
      } else if (obs.type === "sweeper") {
        var ox = obs.baseX + Math.sin(time * obs.speed + obs.phase) * obs.amp;
        var p = proj(rel, ox, 0);
        var w = 150 * scale, h2 = 34 * scale;
        ctx.fillStyle = "#6c7086";
        ctx.fillRect(p.x - 3 * scale, p.groundY - 70 * scale, 6 * scale, 70 * scale);
        var ang = time * 3.2 + obs.phase;
        ctx.save();
        ctx.translate(p.x, p.groundY - 32 * scale);
        ctx.rotate(Math.sin(ang) * 0.9);
        ctx.fillStyle = "#f38ba8";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-w / 2, -h2 / 2, w, h2, h2 / 2);
        else ctx.rect(-w / 2, -h2 / 2, w, h2);
        ctx.fill();
        ctx.fillStyle = "#f9e2af";
        ctx.fillRect(-w * 0.3, -h2 * 0.15, w * 0.6, h2 * 0.3);
        ctx.restore();
      } else {
        var ox2 = obs.baseX + Math.sin(time * obs.speed + obs.phase) * obs.amp;
        var p2 = proj(rel, ox2, 0);
        var r = 22 * scale;
        var bounce = Math.abs(Math.sin(time * 3 + obs.phase)) * 14 * scale;
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.beginPath();
        ctx.ellipse(p2.x, p2.groundY, r, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#94e2d5";
        ctx.beginPath();
        ctx.arc(p2.x, p2.groundY - r - bounce, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(p2.x - r * 0.3, p2.groundY - r * 1.2 - bounce, r * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function draw() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#5ec8f2");
      sky.addColorStop(0.55, "#ffd6e7");
      sky.addColorStop(1, "#ffe9a8");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (var cl = 0; cl < 4; cl++) {
        var cx = ((cl * 210 + 90) % (W + 160)) - 80;
        var cy = 46 + (cl % 2) * 34;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.arc(cx + 26, cy - 9, 30, 0, Math.PI * 2);
        ctx.arc(cx + 58, cy, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      var farL = proj(100, -1, 0), farR = proj(100, 1, 0), nearL = proj(0, -1, 0), nearR = proj(0, 1, 0);
      ctx.fillStyle = "#8f7bd8";
      ctx.beginPath();
      ctx.moveTo(farL.x, farL.y);
      ctx.lineTo(farR.x, farR.y);
      ctx.lineTo(nearR.x, H);
      ctx.lineTo(nearL.x, H);
      ctx.closePath();
      ctx.fill();
      var offset = Math.floor(player.z / 5);
      for (var s = 0; s < 100; s += 5) {
        var z0 = s, z1 = s + 5;
        var col = ((Math.floor(s / 5) + offset) % 2 === 0) ? "#ffb3c7" : "#c8a8ff";
        var a0 = proj(z0, -1, 0), a1 = proj(z0, 1, 0), b0 = proj(z1, -1, 0), b1 = proj(z1, 1, 0);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(a0.x, a0.y);
        ctx.lineTo(a1.x, a1.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.lineTo(b0.x, b0.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 3;
      for (var lane = -1; lane <= 1; lane += 0.5) {
        var l0 = proj(0, lane, 0), l1 = proj(100, lane, 0);
        ctx.beginPath();
        ctx.moveTo(l0.x, l0.y);
        ctx.lineTo(l1.x, l1.y);
        ctx.stroke();
      }
      var finishRel = COURSE_LEN - player.z;
      if (finishRel >= 0 && finishRel <= 100) {
        var f0 = proj(finishRel, -1, 0), f1 = proj(finishRel, 1, 0);
        var fh = Math.max(5, 30 * f0.s);
        var cells = 10;
        for (var i = 0; i < cells; i++) {
          ctx.fillStyle = i % 2 ? "#1b1d26" : "#ffffff";
          var xa = f0.x + (f1.x - f0.x) * (i / cells);
          var xb = f0.x + (f1.x - f0.x) * ((i + 1) / cells);
          ctx.fillRect(xa, f0.groundY - fh, xb - xa, fh);
        }
      }
      var drawables = [];
      obstacles.forEach(function (obs) {
        var rel = obs.z - player.z;
        if (rel > -1 && rel < 100) drawables.push({ rel: rel, kind: "obs", obj: obs });
      });
      beans.forEach(function (b) {
        var rel = b.progress - player.z;
        if (rel > -2 && rel < 100) drawables.push({ rel: rel, kind: "bean", obj: b });
      });
      drawables.sort(function (a, b) { return b.rel - a.rel; });
      drawables.forEach(function (it) {
        if (it.kind === "obs") {
          drawObstacle(it.obj, it.rel);
        } else {
          var b = it.obj;
          var p = proj(it.rel, b.x, 0);
          drawBean(p.x, p.groundY, p.s, b.color, 0);
        }
      });
      var pp = proj(0, player.x, 0);
      drawBean(pp.x, pp.groundY, pp.s * 1.04, "#f38ba8", player.y);
      ctx.fillStyle = "rgba(10,12,20,0.62)";
      ctx.fillRect(pp.x - 24, pp.groundY - 100 * pp.s - 26, 48, 18);
      ctx.fillStyle = "#f9e2af";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText("YOU", pp.x, pp.groundY - 100 * pp.s - 13);
      ctx.textAlign = "left";
      if (player.stumble > 0) {
        ctx.fillStyle = "rgba(243,139,168,0.18)";
        ctx.fillRect(0, 0, W, H);
      }
      if (flash > 0) {
        ctx.fillStyle = "rgba(243,139,168," + Math.max(0, flash * 0.7) + ")";
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = "rgba(10,12,20,0.58)";
      ctx.fillRect(10, H - 34, W - 20, 24);
      ctx.fillStyle = "#e6e2f0";
      ctx.font = "11px monospace";
      ctx.fillText("Move left/right to dodge sweepers, jump hurdles & bouncy balls. Finish top 4 to qualify!", 20, H - 17);
    }
    function loop(now) {
      if (!running) { raf = 0; return; }
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      draw();
      if (running) raf = requestAnimationFrame(loop);
      else raf = 0;
    }
    function startRace() {
      resetRace();
      overlay.hidden = true;
      running = true;
      last = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      startBtn.blur();
      chirp(520, 0.1, "triangle", 0.04);
    }
    function hold(el, prop) {
      if (!el) return;
      el.addEventListener("pointerdown", function (e) { e.preventDefault(); keys[prop] = true; });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (evt) {
        el.addEventListener(evt, function () { keys[prop] = false; });
      });
    }
    hold($("#fallLeft"), "left");
    hold($("#fallRight"), "right");
    $("#fallJump").addEventListener("click", jump);
    document.addEventListener("keydown", function (e) {
      var pane = $("#gameFall");
      if (!pane || pane.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        keys.left = true;
        if (running) e.preventDefault();
      }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        keys.right = true;
        if (running) e.preventDefault();
      }
      if (e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        if (running) e.preventDefault();
        if (!e.repeat) jump();
      }
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
    });
    startBtn.addEventListener("click", startRace);
    onArcadeChange(function (activeId) {
      if (activeId !== "gameFall") {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        keys.left = keys.right = false;
      } else if (running && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!running) {
        draw();
      }
    });
    resetRace();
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
