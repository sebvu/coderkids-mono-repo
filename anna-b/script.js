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
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function onScreen(el) {
    if (!el || !el.getClientRects().length) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  /* ---------- fireflies ---------- */
  const flies = document.getElementById("fireflies");
  if (flies && !reduce) {
    for (let i = 0; i < 22; i++) {
      const f = document.createElement("span");
      f.className = "fly";
      f.style.left = Math.random() * 100 + "%";
      f.style.top = 15 + Math.random() * 70 + "%";
      f.style.animationDelay = (-Math.random() * 8).toFixed(2) + "s";
      f.style.animationDuration = (5 + Math.random() * 6).toFixed(2) + "s";
      flies.appendChild(f);
    }
  }

  /* ---------- reveal ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- sound ---------- */
  const soundBtn = document.getElementById("soundBtn");
  let audio = null, soundOn = false;
  function ensureAudio() {
    if (!audio) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audio = new AC();
    }
    if (audio && audio.state === "suspended") audio.resume();
  }
  function chirp(freq, dur, kind) {
    if (!soundOn || !audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = kind || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + (dur || 0.25));
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + (dur || 0.25) + 0.05);
  }
  function setSound(on) {
    soundOn = on;
    if (on) ensureAudio();
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.textContent = on ? "🔊 Sound on" : "🔇 Sound off";
    soundBtn.setAttribute("aria-label", on ? "Turn forest sounds off" : "Turn forest sounds on");
    if (on) chirp(660, 0.18);
  }
  soundBtn.addEventListener("click", function () { setSound(!soundOn); });

  /* ---------- story ---------- */
  const chapters = Array.from(document.querySelectorAll(".chapter"));
  const dots = document.getElementById("chapterDots");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const readBtn = document.getElementById("readBtn");
  const startLink = document.getElementById("startStory");
  let page = 0;
  let readToken = 0;

  chapters.forEach(function (ch, i) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = String(i + 1);
    b.setAttribute("aria-label", "Chapter " + (i + 1));
    b.addEventListener("click", function () { show(i); });
    dots.appendChild(b);
  });

  function stopSpeech() {
    readToken += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    readBtn.setAttribute("aria-pressed", "false");
    readBtn.textContent = "🔊 Read to me";
  }

  function show(i) {
    page = Math.max(0, Math.min(chapters.length - 1, i));
    chapters.forEach(function (ch, n) {
      const on = n === page;
      ch.classList.toggle("on", on);
      ch.hidden = !on;
    });
    Array.from(dots.children).forEach(function (d, n) {
      d.setAttribute("aria-current", n === page ? "true" : "false");
    });
    prevBtn.disabled = page === 0;
    nextBtn.disabled = page === chapters.length - 1;
    stopSpeech();
    try { localStorage.setItem("annab.page", String(page)); } catch {}
    if (startLink) startLink.textContent = page > 0 ? "🌿 Continue chapter " + (page + 1) : "🌿 Start the story";
  }

  prevBtn.addEventListener("click", function () { show(page - 1); });
  nextBtn.addEventListener("click", function () { show(page + 1); });
  startLink.addEventListener("click", function () {
    setTimeout(function () { document.getElementById("story").scrollIntoView(); }, 10);
  });

  readBtn.addEventListener("click", function () {
    if (!("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) {
      readBtn.textContent = "Reading is not supported here";
      return;
    }
    if (readBtn.getAttribute("aria-pressed") === "true") { stopSpeech(); return; }
    const text = chapters[page].textContent.replace(/\s+/g, " ").trim();
    const token = ++readToken;
    window.speechSynthesis.cancel();
    readBtn.setAttribute("aria-pressed", "true");
    readBtn.textContent = "⏹ Stop reading";
    speakLong(text, 0.9, 1.05, function () { return token === readToken; }, function () {
      if (token !== readToken) return;
      readToken += 1;
      readBtn.setAttribute("aria-pressed", "false");
      readBtn.textContent = "🔊 Read to me";
    });
  });
  window.addEventListener("pagehide", stopSpeech);

  try {
    const saved = parseInt(localStorage.getItem("annab.page") || "0", 10);
    show(Number.isFinite(saved) ? saved : 0);
  } catch { show(0); }

  /* ---------- care club ---------- */
  const careMsgs = [
    "You kneel down low. Moss's ears lift a little. “That's it,” Pip whispers. “Let him come to you.”",
    "Pip sniffs each berry first, then nods. Moss eats them gently from your palm.",
    "Clean water from the stream. Moss drinks, then licks your fingers.",
    "A broad leaf, folded soft. Moss holds still while you cover the hurt paw.",
    "You sit and wait. No hurry. Moss shuffles closer and leans on your leg."
  ];
  const bubbles = [
    "Moss stops trembling. Soft voices help.",
    "Safe berries. Pip checked them twice.",
    "Slurp, slurp. Much better.",
    "The leaf is cool on his paw.",
    "Waiting is care too. He trusts you now."
  ];
  const careBtns = Array.from(document.querySelectorAll(".care-btn"));
  const bubble = document.getElementById("careBubble");
  const fill = document.getElementById("trustFill");
  const meter = document.getElementById("trustMeter");
  const careDone = document.getElementById("careDone");
  const badge = document.getElementById("careBadge");
  let trust = 0;

  careBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const i = Number(btn.dataset.care);
      btn.disabled = true;
      trust = Math.min(5, trust + 1);
      fill.style.width = (trust / 5) * 100 + "%";
      meter.setAttribute("aria-valuenow", String(trust));
      bubble.textContent = bubbles[i];
      bubble.classList.add("show");
      chirp(440 + i * 70, 0.2);
      if (trust === 5) {
        careDone.classList.add("show");
        badge.classList.add("show");
        bubble.textContent = careMsgs[4];
        chirp(880, 0.3);
        setTimeout(function () { chirp(1100, 0.35); }, 180);
      } else {
        setTimeout(function () { if (trust < 5) bubble.classList.remove("show"); }, 4200);
      }
    });
  });

  /* ---------- storm rescue ---------- */
  (function stormGame() {
    const cv = document.getElementById("storm");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const overlay = document.getElementById("gameOverlay");
    const overlayTitle = document.getElementById("overlayTitle");
    const overlayText = document.getElementById("overlayText");
    const overlayBtn = document.getElementById("overlayBtn");
    const scoreEl = document.getElementById("rescueScore");
    const statusEl = document.getElementById("rescueStatus");
    const keys = { left: false, right: false };
    const KINDS = ["🐶", "🐿️", "🐰", "🦊", "🐦", "🦔"];
    let mode = "idle", robotX = 90, carried = [], animals = [], logs = [], rescued = 0;
    let waterY = H, elapsed = 0, drown = 0, last = 0, spawnT = 0, msgT = 0, msg = "";
    let visible = true;

    const HILL_X = 620;
    const ROBOT_Y = 344;

    function reset() {
      mode = "playing";
      robotX = 90;
      carried = [];
      rescued = 0;
      waterY = H;
      elapsed = 0;
      drown = 0;
      spawnT = 0;
      msg = "Touch an animal to bring it along.";
      animals = KINDS.map(function (kind, i) {
        return { kind: kind, x: 120 + i * 92, y: 330 + (i % 3) * 8, home: false, safe: false };
      });
      logs = [];
      scoreEl.textContent = "Rescued: 0 / 6";
      overlay.classList.add("hide");
      last = performance.now();
      window.requestAnimationFrame(loop);
    }

    function end(win) {
      mode = win ? "won" : "over";
      overlay.classList.remove("hide");
      overlayTitle.textContent = win ? "Everyone is safe!" : "The bank went under";
      overlayText.textContent = win
        ? "All six animals are on the high rocks. R0-Z did not stop for the storm. The forest will remember this."
        : "The water rose too fast this time. Take a breath and try again. You know the way now.";
      overlayBtn.textContent = win ? "Play again" : "Try again";
      statusEl.textContent = win ? "Safe on the hill." : "The river won this round.";
      if (win) { chirp(760, 0.2); setTimeout(function () { chirp(980, 0.3); }, 160); }
    }

    function spawnLog() {
      const fromLeft = Math.random() < 0.5;
      logs.push({
        x: fromLeft ? -80 : W + 80,
        y: 312 + Math.random() * 50,
        vx: (fromLeft ? 1 : -1) * (90 + Math.random() * 80),
        w: 56 + Math.random() * 34
      });
    }

    function update(dt) {
      elapsed += dt;
      waterY = H - (H - 300) * Math.min(1, elapsed / 52);
      const speed = 280;
      if (keys.left) robotX -= speed * dt;
      if (keys.right) robotX += speed * dt;
      robotX = Math.max(30, Math.min(W - 30, robotX));

      spawnT -= dt;
      if (spawnT <= 0) { spawnLog(); spawnT = 1.5 + Math.random() * 1.2; }
      logs.forEach(function (l) { l.x += l.vx * dt; });
      logs = logs.filter(function (l) { return l.x > -140 && l.x < W + 140; });

      animals.forEach(function (a) {
        if (a.home) return;
        if (carried.length < 3 && Math.hypot(a.x - robotX, a.y - ROBOT_Y) < 36) {
          a.home = true;
          carried.push(a.kind);
          chirp(620 + carried.length * 80, 0.12);
          msg = "Hold on. " + carried.length + " with you. Bring them to the rocks.";
          msgT = 3;
        }
      });

      if (robotX > HILL_X && carried.length) {
        carried.forEach(function (kind) {
          const a = animals.find(function (x) { return x.kind === kind && !x.safe; });
          if (a) a.safe = true;
        });
        rescued += carried.length;
        scoreEl.textContent = "Rescued: " + rescued + " / 6";
        carried = [];
        chirp(500, 0.16);
        msg = rescued >= 6 ? "All safe!" : "Safe. Go back for the rest.";
        msgT = 3;
        if (rescued >= 6) { end(true); return; }
      }

      for (let i = 0; i < logs.length; i++) {
        const l = logs[i];
        if (Math.abs(l.x - robotX) < l.w / 2 + 20 && Math.abs(l.y - ROBOT_Y) < 34) {
          if (carried.length) {
            const dropped = carried.pop();
            const a = animals.find(function (x) { return x.kind === dropped && !x.safe; });
            if (a) { a.home = false; a.x = 120 + Math.random() * 460; }
            msg = "Driftwood! You dropped one.";
            msgT = 3;
            chirp(220, 0.25, "triangle");
          }
          logs.splice(i, 1);
          break;
        }
      }

      if (ROBOT_Y > waterY && robotX <= HILL_X) {
        drown += dt;
        if (drown > 2.2) {
          robotX = 90;
          drown = 0;
          if (carried.length) {
            carried.forEach(function (kind) {
              const a = animals.find(function (x) { return x.kind === kind && !x.safe; });
              if (a) a.home = false;
            });
            carried = [];
            msg = "Washed back. The animals need picking up again.";
            msgT = 3;
          }
          chirp(260, 0.3, "sawtooth");
        }
      } else {
        drown = 0;
      }

      if (msgT > 0) { msgT -= dt; } else if (!msg) { msg = ""; }
      if (elapsed > 75) end(false);
    }

    function drawTree(x, y, s) {
      ctx.fillStyle = "#5b4330";
      ctx.fillRect(x - 7 * s, y - 30 * s, 14 * s, 80 * s);
      ctx.fillStyle = "#4f7f45";
      ctx.beginPath();
      ctx.arc(x, y - 44 * s, 30 * s, 0, Math.PI * 2);
      ctx.arc(x - 22 * s, y - 28 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(x + 22 * s, y - 30 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    function draw() {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#5c7590");
      sky.addColorStop(0.55, "#8fb0b8");
      sky.addColorStop(1, "#c9ddc4");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(235,245,255,0.45)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const x = (i * 97 + elapsed * 60 * (1 + (i % 4) * 0.4)) % (W + 40) - 20;
        const y = (i * 53 + elapsed * 420) % (H - 80);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 8, y + 20);
        ctx.stroke();
      }

      ctx.fillStyle = "#5b8550";
      ctx.fillRect(0, 296, W, H - 296);
      ctx.fillStyle = "#6f9d5c";
      ctx.fillRect(0, 296, W, 16);
      ctx.fillStyle = "#527a47";
      for (let i = 0; i < 26; i++) {
        const gx = 18 + i * 29;
        ctx.fillRect(gx, 302, 3, 7);
        ctx.fillRect(gx + 4, 305, 3, 5);
      }

      drawTree(52, 262, 0.8);
      drawTree(268, 258, 0.65);

      // high rocks
      ctx.fillStyle = "#6c7066";
      ctx.beginPath();
      ctx.moveTo(HILL_X - 10, H);
      ctx.lineTo(HILL_X - 10, 300);
      ctx.quadraticCurveTo(690, 272, 730, 300);
      ctx.lineTo(730, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#82877a";
      ctx.beginPath();
      ctx.moveTo(HILL_X - 10, 302);
      ctx.quadraticCurveTo(690, 276, 730, 302);
      ctx.lineTo(730, 322);
      ctx.lineTo(HILL_X - 10, 322);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e9f2dd";
      ctx.font = "700 12px ui-rounded, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("HIGH ROCKS", 668, 288);

      // river
      ctx.fillStyle = "rgba(72, 128, 158, 0.78)";
      ctx.beginPath();
      ctx.moveTo(0, waterY);
      for (let x = 0; x <= W; x += 24) {
        ctx.lineTo(x, waterY + Math.sin((x + elapsed * 90) / 38) * 4);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(225, 242, 250, 0.7)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const y = waterY + Math.sin((x + elapsed * 90) / 38) * 4;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // animals
      ctx.textAlign = "center";
      ctx.font = "30px serif";
      animals.forEach(function (a) {
        if (a.home) return;
        const bob = Math.sin(elapsed * 3 + a.x) * 3;
        ctx.fillText(a.kind, a.x, a.y + bob);
      });

      // logs
      logs.forEach(function (l) {
        ctx.fillStyle = "#7a5636";
        ctx.strokeStyle = "#553a22";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(l.x - l.w / 2, l.y - 9, l.w, 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#9a7048";
        ctx.beginPath();
        ctx.arc(l.x - l.w / 2 + 8, l.y, 5, 0, Math.PI * 2);
        ctx.fill();
      });

      // carried friends
      carried.forEach(function (kind, i) {
        ctx.font = "20px serif";
        ctx.fillText(kind, robotX - 26 + i * 26, ROBOT_Y - 34);
      });

      // robot
      ctx.save();
      ctx.translate(robotX, ROBOT_Y);
      ctx.fillStyle = "rgba(20,35,20,0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 40, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#cfd6d8";
      ctx.strokeStyle = "#68777a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-19, -26, 38, 56, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#22363a";
      ctx.beginPath();
      ctx.roundRect(-14, -20, 28, 20, 10);
      ctx.fill();
      ctx.fillStyle = "#b6f6ff";
      ctx.beginPath();
      ctx.arc(-6, -10, 3.6, 0, Math.PI * 2);
      ctx.arc(6, -10, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6f9b4f";
      ctx.beginPath();
      ctx.arc(15, -28, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f2b94b";
      ctx.beginPath();
      ctx.arc(0, 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (msg && msgT > 0) {
        ctx.fillStyle = "rgba(22,48,31,0.82)";
        ctx.beginPath();
        ctx.roundRect(14, 14, 356, 34, 12);
        ctx.fill();
        ctx.fillStyle = "#fff6e2";
        ctx.font = "700 13px ui-rounded, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(msg, 28, 36);
      }
    }

    function loop(now) {
      if (mode !== "playing") { draw(); return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (visible) update(dt);
      draw();
      if (mode === "playing") window.requestAnimationFrame(loop);
    }

    document.addEventListener("keydown", function (e) {
      if (!onScreen(cv)) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { keys.left = true; e.preventDefault(); }
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { keys.right = true; e.preventDefault(); }
      if (e.key === " " && (mode === "over" || mode === "won" || mode === "idle") && document.activeElement === document.body) {
        e.preventDefault();
        reset();
      }
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
    });
    window.addEventListener("blur", function () { keys.left = keys.right = false; });

    function hold(id, key) {
      const el = document.getElementById(id);
      el.addEventListener("pointerdown", function (e) { e.preventDefault(); keys[key] = true; });
      el.addEventListener("pointerup", function () { keys[key] = false; });
      el.addEventListener("pointerleave", function () { keys[key] = false; });
      el.addEventListener("pointercancel", function () { keys[key] = false; });
    }
    hold("leftBtn", "left");
    hold("rightBtn", "right");

    let dragging = false;
    cv.addEventListener("pointerdown", function (e) {
      dragging = true;
      movePointer(e);
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener("pointermove", function (e) { if (dragging) movePointer(e); });
    cv.addEventListener("pointerup", function () { dragging = false; });
    cv.addEventListener("pointercancel", function () { dragging = false; });
    function movePointer(e) {
      const r = cv.getBoundingClientRect();
      robotX = Math.max(30, Math.min(W - 30, ((e.clientX - r.left) / r.width) * W));
    }

    overlayBtn.addEventListener("click", function () {
      if (mode === "playing") return;
      reset();
    });

    // pause drawing when scrolled away
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (!visible && mode === "playing") keys.left = keys.right = false;
      }, { threshold: 0 }).observe(cv);
    }

    draw();
  })();

  /* ---------- stickers ---------- */
  (function stickers() {
    const frame = document.getElementById("spaFrame");
    const tray = document.getElementById("stickerTray");
    const clearBtn = document.getElementById("clearStickers");
    let drag = null;

    function place(sym, x, y) {
      const s = document.createElement("span");
      s.className = "sticker";
      s.textContent = sym;
      s.style.left = x + "px";
      s.style.top = y + "px";
      s.tabIndex = 0;
      s.setAttribute("role", "img");
      s.setAttribute("aria-label", "Spa sticker: " + sym);
      s.addEventListener("pointerdown", startDrag);
      s.addEventListener("dblclick", function () { s.remove(); });
      frame.appendChild(s);
      return s;
    }

    function startDrag(e) {
      e.preventDefault();
      drag = {
        el: e.currentTarget,
        dx: e.offsetX,
        dy: e.offsetY
      };
      if (drag.el.parentElement !== frame) {
        const r = frame.getBoundingClientRect();
        place(drag.el.textContent, e.clientX - r.left - 18, e.clientY - r.top - 18);
        drag.el = frame.lastElementChild;
        drag.dx = 18;
        drag.dy = 18;
      }
      drag.el.classList.add("dragging");
      drag.el.setPointerCapture(e.pointerId);
      drag.el.addEventListener("pointermove", moveDrag);
      drag.el.addEventListener("pointerup", endDrag);
      drag.el.addEventListener("pointercancel", endDrag);
    }

    function moveDrag(e) {
      if (!drag) return;
      const r = frame.getBoundingClientRect();
      const x = Math.max(0, Math.min(r.width - 34, e.clientX - r.left - drag.dx));
      const y = Math.max(0, Math.min(r.height - 34, e.clientY - r.top - drag.dy));
      drag.el.style.left = x + "px";
      drag.el.style.top = y + "px";
    }

    function endDrag() {
      if (!drag) return;
      drag.el.classList.remove("dragging");
      drag.el.removeEventListener("pointermove", moveDrag);
      drag.el.removeEventListener("pointerup", endDrag);
      drag.el.removeEventListener("pointercancel", endDrag);
      drag = null;
    }

    Array.from(tray.querySelectorAll(".sticker")).forEach(function (s) {
      s.addEventListener("pointerdown", startDrag);
      s.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          const r = frame.getBoundingClientRect();
          place(s.dataset.symbol, 20 + Math.random() * (r.width - 60), 20 + Math.random() * (r.height - 60));
        }
      });
    });

    clearBtn.addEventListener("click", function () {
      Array.from(frame.querySelectorAll(".sticker")).forEach(function (s) { s.remove(); });
    });
  })();

  /* ---------- theme ---------- */
  (function theme() {
    const btn = document.getElementById("themeBtn");
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (!btn) return;
    function paint(mode) {
      document.documentElement.dataset.theme = mode;
      if (meta) meta.content = mode;
      const lit = mode === "light";
      btn.textContent = lit ? "🌙" : "☀️";
      btn.setAttribute("aria-pressed", String(lit));
      btn.setAttribute("aria-label", lit ? "Switch to true black dark mode" : "Switch to bone-white light mode");
      try { localStorage.setItem("anna-b.theme", mode); } catch {}
    }
    paint(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    btn.addEventListener("click", function () {
      paint(document.documentElement.dataset.theme === "light" ? "dark" : "light");
    });
  })();

  /* ---------- music ---------- */
  (function music() {
    const track = document.getElementById("music");
    const btn = document.getElementById("musicBtn");
    const label = document.getElementById("nowPlaying");
    const songAudio = document.getElementById("songAudio");
    const songBtn = document.getElementById("songPlay");
    if (!track || !btn) return;

    function say(playing) {
      btn.setAttribute("aria-pressed", String(playing));
      btn.textContent = playing ? "⏸" : "🎵";
      btn.setAttribute("aria-label", playing ? "Pause The Light of My Life" : "Play The Light of My Life");
      if (label) label.textContent = playing ? "♪ The Light of My Life" : "Music off";
    }
    btn.addEventListener("click", function () {
      if (track.paused) {
        if (songAudio && !songAudio.paused) songAudio.pause();
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        track.play().catch(function () {
          say(false);
          if (label) label.textContent = "No audio here";
        });
      } else {
        track.pause();
      }
    });
    track.addEventListener("play", function () { say(true); });
    track.addEventListener("pause", function () { say(false); });
    if (songAudio) {
      songAudio.addEventListener("play", function () {
        if (!track.paused) track.pause();
        say(false);
        if (songBtn) { songBtn.textContent = "⏸ Pause the song"; songBtn.setAttribute("aria-pressed", "true"); }
      });
      songAudio.addEventListener("pause", function () {
        if (songBtn) { songBtn.textContent = "▶ Play the song"; songBtn.setAttribute("aria-pressed", "false"); }
      });
    }
    if (songBtn && songAudio) {
      songBtn.addEventListener("click", function () {
        if (songAudio.paused) songAudio.play().catch(function () {});
        else songAudio.pause();
      });
    }
  })();

  /* ---------- the murder mystery film ---------- */
  (function film() {
    const screenEl = document.getElementById("screen");
    if (!screenEl) return;
    const plate = document.getElementById("plate");
    const subText = document.getElementById("subText");
    const whoEl = document.querySelector("#subtitle .who");
    const lamp = document.getElementById("lamp");
    const actors = Array.from(document.querySelectorAll(".actor"));
    const playBtn = document.getElementById("playBtn");
    const skipBtn = document.getElementById("skipBtn");
    const restartBtn = document.getElementById("restartBtn");
    const muteBtn = document.getElementById("muteDlg");
    const list = document.getElementById("sceneList");
    const note = document.getElementById("movieNote");

    const CAST = {
      NARRATOR: { pitch: 1, rate: 0.94 },
      "R0-Z": { pitch: 0.72, rate: 0.9 },
      PIP: { pitch: 1.55, rate: 1.12 },
      MOSS: { pitch: 1.35, rate: 0.98 },
      FEN: { pitch: 0.9, rate: 0.88 },
    };

    const scenes = [
      {
        title: "The lamp goes dark",
        lamp: "out", on: ["r0z", "pip"],
        lines: [
          { who: "NARRATOR", text: "Fen's lamp went out at midnight. By morning the lantern is in pieces on the path, and Fen is not on the step." },
          { who: "R0-Z", text: "Lantern keeper missing. Lamp broken. Nobody leaves a lamp like that." },
          { who: "PIP", text: "R0-Z, look. The rope is cut. Clean through." },
        ],
      },
      {
        title: "The broken lantern",
        lamp: "smashed", on: ["r0z", "pip", "moss"],
        lines: [
          { who: "R0-Z", text: "Cut, not burned. And wax on the rail. Someone carried this a long way before it dropped." },
          { who: "MOSS", text: "...it fell when the wasps came." },
          { who: "R0-Z", text: "Wasps." },
        ],
      },
      {
        title: "What Pip found",
        lamp: "smashed", on: ["r0z", "pip"],
        lines: [
          { who: "PIP", text: "Then I found this under the porch. Papery thing. A nest, folded flat." },
          { who: "R0-Z", text: "A wasp nest hung right over Fen's step. So Fen climbed up to move it?" },
          { who: "PIP", text: "And the rope gave way." },
        ],
      },
      {
        title: "Moss is hiding",
        lamp: "smashed", on: ["r0z", "pip", "moss"],
        lines: [
          { who: "NARRATOR", text: "Moss is not with them. He is under the log, and his nose is covered in wax." },
          { who: "PIP", text: "Moss. Your teeth are all over that rope." },
          { who: "MOSS", text: "I only chewed a little. It was a wasp rope. It needed chewing." },
        ],
      },
      {
        title: "Where is Fen",
        lamp: "smashed", on: ["r0z", "moss"],
        lines: [
          { who: "R0-Z", text: "Then where is Fen?" },
          { who: "MOSS", text: "...hollow. By the water. He ran from the wasps, and I brought him wax for the stings." },
          { who: "R0-Z", text: "You brought him wax." },
        ],
      },
      {
        title: "The reveal",
        lamp: "", on: ["r0z", "pip", "moss", "fen"],
        lines: [
          { who: "NARRATOR", text: "Fen is in the hollow, alive, wrapped in his own coat, and not cross about the wasps at all." },
          { who: "FEN", text: "Best lamp I ever had, and the mouse ate the rope out from under it. Then he sat with me till the wasps went home." },
          { who: "R0-Z", text: "Case closed. Culprit: Moss. Motive: wasps. Sentence: one new rope, chewed to fit." },
          { who: "NARRATOR", text: "The lamp is lit again that night. Moss does the knots. Nobody lets him near the rope." },
        ],
      },
    ];

    let playing = false, si = 0, li = 0, run = 0, voiceOn = true, typeTimer = null, lineSkip = null;
    const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
    const movieEl = document.querySelector("#movie .movie");
    const VOICE = "media/voice/";
    const SFX = "media/sfx/";
    const SCENE_FX = {
      1: { amb: ["rain", 0.4], once: [["thunder", 0.9, 120], ["thunder", 0.55, 2400]] },
      2: { amb: ["wind", 0.26], once: [["smash", 0.7, 260]] },
      3: { amb: ["rain", 0.34], once: [["thunder", 0.5, 500]] },
      4: { amb: ["wasp", 0.45], once: [] },
      5: { amb: ["wasp", 0.3], once: [["wind", 0.35, 200]] },
      6: { amb: null, once: [["sting", 0.75, 120], ["chime", 0.5, 2200]] },
    };
    let lineAudio = null, amb = null, ambName = "", fxTimers = [];
    let voices = [];
    function loadVoices() {
      if (!synth) return;
      voices = synth.getVoices().filter(function (v) { return v.lang && v.lang.startsWith("en"); });
    }
    if (synth) { loadVoices(); synth.addEventListener("voiceschanged", loadVoices); }
    muteBtn.addEventListener("click", function () {
      voiceOn = !voiceOn;
      muteBtn.setAttribute("aria-pressed", String(!voiceOn));
      muteBtn.textContent = voiceOn ? "🔊 Voices on" : "🔇 Voices off";
      if (!voiceOn) {
        if (lineSkip) lineSkip();
        if (synth) synth.cancel();
        if (lineAudio) lineAudio.pause();
        setAmb("");
        return;
      }
      if (playing && SCENE_FX[si + 1] && SCENE_FX[si + 1].amb) setAmb(SCENE_FX[si + 1].amb[0], SCENE_FX[si + 1].amb[1]);
    });
    function playSfx(name, vol, delay) {
      fxTimers.push(setTimeout(function () {
        if (!voiceOn || !playing) return;
        const a = new Audio(SFX + name + ".mp3");
        a.volume = Math.min(1, vol || 0.5);
        a.play().catch(function () {});
      }, delay || 0));
    }
    function setAmb(name, vol) {
      if (ambName === name) return;
      if (amb) { amb.pause(); amb = null; }
      ambName = name || "";
      if (!name || !voiceOn) return;
      amb = new Audio(SFX + name + ".mp3");
      amb.loop = true;
      amb.volume = vol || 0.3;
      amb.play().catch(function () {});
    }
    function clearFx() {
      fxTimers.forEach(clearTimeout);
      fxTimers = [];
      setAmb("");
      screenEl.classList.remove("thunder", "shake", "closed", "ended");
    }
    function runSceneFx() {
      const fx = SCENE_FX[si + 1] || {};
      if (fx.amb) setAmb(fx.amb[0], fx.amb[1]); else setAmb("");
      (fx.once || []).forEach(function (o) { playSfx(o[0], o[1], o[2]); });
      if (si < 2) {
        screenEl.classList.add("thunder", "shake");
        setTimeout(function () { screenEl.classList.remove("thunder", "shake"); }, 1300);
      }
    }

    scenes.forEach(function (sc, i) {
      const item = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = i + 1 + ". " + sc.title;
      b.addEventListener("click", function () { jumpTo(i, playing); });
      item.appendChild(b);
      list.appendChild(item);
    });

    function paintScene() {
      const sc = scenes[si];
      screenEl.classList.remove("thunder", "shake", "closed", "ended");
      screenEl.dataset.scene = String(si + 1);
      plate.textContent = "Scene " + (si + 1) + " · " + sc.title;
      lamp.className = "lamp " + sc.lamp;
      actors.forEach(function (a) { a.classList.toggle("on", sc.on.includes(a.dataset.who)); });
      Array.from(list.children).forEach(function (li2, i) {
        li2.firstChild.setAttribute("aria-current", String(i === si));
      });
    }
    function showLine() {
      const line = scenes[si].lines[li];
      if (!line) return;
      whoEl.textContent = line.who;
      screenEl.classList.toggle("closed", si === 5 && li === 2);
      actors.forEach(function (a) { a.classList.toggle("talk", a.dataset.who.toLowerCase() === line.who.toLowerCase()); });
    }
    function typeText(text, done) {
      clearInterval(typeTimer);
      if (reduce) { subText.textContent = text; done(); return; }
      let i = 0;
      subText.textContent = "";
      typeTimer = setInterval(function () {
        i += 1;
        subText.textContent = text.slice(0, i);
        if (i >= text.length) { clearInterval(typeTimer); done(); }
      }, 26);
    }
    function speakSynth(text, who, once) {
      if (!synth) { once(); return; }
      const u = new SpeechSynthesisUtterance(text);
      const cfg = CAST[who] || CAST.NARRATOR;
      u.pitch = cfg.pitch;
      u.rate = cfg.rate;
      if (voices.length) {
        const names = Object.keys(CAST);
        const idx = names.indexOf(who);
        u.voice = voices[(idx + 2) % voices.length];
      }
      u.onend = once;
      u.onerror = once;
      synth.speak(u);
    }
    function speak(text, who, done) {
      if (!voiceOn) {
        setTimeout(function () { done(); }, Math.max(1600, text.length * 48));
        return;
      }
      const mine = new Audio(VOICE + "s" + (si + 1) + "-" + (li + 1) + ".mp3");
      lineAudio = mine;
      let fired = false;
      let guard = 0;
      const once = function () {
        if (fired) return;
        fired = true;
        lineSkip = null;
        clearTimeout(guard);
        done();
      };
      lineSkip = once;
      // a missing recording or a slow browser should never stall the film
      guard = setTimeout(once, Math.max(3400, text.length * 105 + 1400));
      mine.onended = once;
      mine.onerror = function () { if (!fired) speakSynth(text, who, once); };
      mine.play().catch(function () { if (!fired) speakSynth(text, who, once); });
    }
    function step() {
      if (!playing) return;
      if (li >= scenes[si].lines.length) {
        if (si + 1 >= scenes.length) { finish(); return; }
        si += 1; li = 0; paintScene(); runSceneFx();
      }
      showLine();
      const line = scenes[si].lines[li];
      const mine = run;
      let typed = false, spoke = false;
      const go = function () {
        if (!typed || !spoke || mine !== run || !playing) return;
        setTimeout(function () { if (mine === run && playing) { li += 1; step(); } }, 620);
      };
      typeText(line.text, function () { typed = true; go(); });
      speak(line.text, line.who, function () { spoke = true; go(); });
    }
    function finish() {
      playing = false;
      run += 1;
      li = scenes[si].lines.length;
      lineSkip = null;
      clearInterval(typeTimer);
      if (synth) synth.cancel();
      if (lineAudio) { lineAudio.pause(); lineAudio = null; }
      clearFx();
      setAmb("");
      screenEl.classList.add("ended");
      playBtn.textContent = "▶ Play again";
      note.textContent = "Case closed. Moss did it, for the wasps' sake. Start over to watch it again.";
      actors.forEach(function (a) { a.classList.remove("talk"); });
    }
    function stop() {
      playing = false;
      run += 1;
      clearInterval(typeTimer);
      if (synth) synth.cancel();
      if (lineAudio) { lineAudio.pause(); lineAudio = null; }
      clearFx();
      movieEl.classList.remove("playing");
      screenEl.classList.remove("playing");
      actors.forEach(function (a) { a.classList.remove("talk"); });
      playBtn.textContent = "▶ Play";
    }
    function jumpTo(i, resume) {
      stop();
      si = Math.min(i, scenes.length - 1);
      li = 0;
      paintScene();
      whoEl.textContent = "NARRATOR";
      subText.textContent = scenes[si].lines[0].text;
      if (resume) {
        playing = true;
        playBtn.textContent = "⏸ Pause";
        movieEl.classList.add("playing");
        screenEl.classList.add("playing");
        runSceneFx();
        step();
      }
    }
    playBtn.addEventListener("click", function () {
      if (playing) { stop(); return; }
      if (screenEl.classList.contains("ended") || (si === scenes.length - 1 && li >= scenes[si].lines.length)) { si = 0; li = 0; paintScene(); }
      playing = true;
      playBtn.textContent = "⏸ Pause";
      movieEl.classList.add("playing");
      screenEl.classList.add("playing");
      runSceneFx();
      step();
    });
    skipBtn.addEventListener("click", function () {
      if (si + 1 >= scenes.length) { stop(); finish(); return; }
      jumpTo(si + 1, playing);
    });
    restartBtn.addEventListener("click", function () { stop(); jumpTo(0, false); });

    paintScene();
    if (!synth && !window.Audio) note.textContent = "This browser has no speech or audio, so the film plays with captions only.";
  })();

  /* ---------- lightbox ---------- */
  (function lightbox() {
    const dlg = document.getElementById("lightbox");
    if (!dlg) return;
    const img = document.getElementById("lightboxImg");
    const cap = document.getElementById("lightboxCap");
    const count = document.getElementById("lbCount");
    const shots = Array.from(document.querySelectorAll(".shot"));
    let at = 0, lastFocus = null;

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    }
    function open(i) {
      at = (i + shots.length) % shots.length;
      const s = shots[at];
      img.src = s.dataset.full;
      img.alt = s.querySelector("img").alt;
      cap.textContent = s.dataset.caption;
      count.textContent = at + 1 + " of " + shots.length;
      if (!dlg.open) { lastFocus = document.activeElement; dlg.showModal(); }
    }
    shots.forEach(function (s, i) { s.addEventListener("click", function () { open(i); }); });
    document.getElementById("lbPrev").addEventListener("click", function () { open(at - 1); });
    document.getElementById("lbNext").addEventListener("click", function () { open(at + 1); });
    document.getElementById("lbClose").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); open(at - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); open(at + 1); }
    });
    dlg.addEventListener("close", function () { if (lastFocus) lastFocus.focus(); });
  })();

  /* ---------- mango mouse ---------- */
  (function mango() {
    const cv = document.getElementById("mangoCanvas");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const scoreEl = document.getElementById("mangoScore");
    const W = cv.width, H = cv.height;
    const GOAL = 10;
    const keys = { up: false, down: false, left: false, right: false };
    const map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
    let mouse, mangoes, dragon, score, over, won, started, target, sparkles;

    function reset() {
      keys.up = keys.down = keys.left = keys.right = false;
      mouse = { x: W / 2, y: H / 2, r: 15 };
      dragon = { x: 90, y: 90, r: 26, t: 0 };
      mangoes = [];
      for (let i = 0; i < 5; i++) mangoes.push(newMango());
      score = 0; over = false; won = false; started = false; target = null; sparkles = [];
      scoreEl.textContent = "🍋 Mangoes 0 / " + GOAL;
    }
    function newMango() {
      return { x: 50 + Math.random() * (W - 100), y: 50 + Math.random() * (H - 100), r: 13, seed: Math.random() * 6 };
    }
    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

    function draw() {
      ctx.fillStyle = "#0f2419";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#1b4a30";
      ctx.beginPath(); ctx.ellipse(W / 2, H / 2, W * 0.46, H * 0.44, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#163c27";
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse(80 + i * 92, 40 + (i % 3) * 22, 46, 26, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // mangoes
      mangoes.forEach(function (m) {
        ctx.fillStyle = "#f2b94b";
        ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r, m.r * 1.22, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#8a5c14"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#2f6b3a";
        ctx.beginPath(); ctx.ellipse(m.x + 8, m.y - 12, 7, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
      });
      // dragon
      ctx.save();
      ctx.translate(dragon.x, dragon.y);
      ctx.fillStyle = "#7fd3b4";
      ctx.beginPath(); ctx.arc(0, 0, dragon.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b7a5b";
      ctx.beginPath(); ctx.moveTo(-dragon.r * 0.7, -dragon.r * 0.7); ctx.lineTo(-dragon.r * 1.5, -dragon.r * 1.6); ctx.lineTo(-dragon.r * 0.2, -dragon.r * 1.1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(dragon.r * 0.7, -dragon.r * 0.7); ctx.lineTo(dragon.r * 1.5, -dragon.r * 1.6); ctx.lineTo(dragon.r * 0.2, -dragon.r * 1.1); ctx.fill();
      ctx.fillStyle = "#08130e";
      ctx.beginPath(); ctx.arc(-8, -5, 4, 0, Math.PI * 2); ctx.arc(8, -5, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#08130e"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 6, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.restore();
      // mouse
      ctx.save();
      ctx.translate(mouse.x, mouse.y);
      ctx.fillStyle = "#d8cfc0";
      ctx.beginPath(); ctx.arc(0, 0, mouse.r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-mouse.r * 0.7, -mouse.r * 0.7, mouse.r * 0.5, 0, Math.PI * 2); ctx.arc(mouse.r * 0.7, -mouse.r * 0.7, mouse.r * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b2318";
      ctx.beginPath(); ctx.arc(-5, -2, 2.6, 0, Math.PI * 2); ctx.arc(5, -2, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e79aa0";
      ctx.beginPath(); ctx.arc(0, 5, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // sparkles
      sparkles = sparkles.filter(function (s) { return s.life > 0; });
      sparkles.forEach(function (s) {
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = "#ffe6a2";
        ctx.fillRect(s.x, s.y, 3, 3);
        s.x += s.vx; s.y += s.vy; s.life -= 0.03;
        ctx.globalAlpha = 1;
      });

      if (!started || over) {
        ctx.fillStyle = "rgba(5,7,6,0.82)";
        ctx.fillRect(0, 0, W, H);
        let head = "Mango Mouse";
        let hint = "Arrows, WASD, the pad, or drag";
        if (won) { head = "Basket full of mangoes!"; hint = "Tap or press a key to go again"; }
        else if (over) { head = "The dragon got you"; hint = "Tap or press a key to try again"; }
        ctx.fillStyle = "#f3efe2";
        ctx.textAlign = "center";
        ctx.font = "800 30px Nunito, system-ui, sans-serif";
        ctx.fillText(head, W / 2, H / 2 - 12);
        ctx.font = "700 17px Nunito, system-ui, sans-serif";
        ctx.fillStyle = "#c2cabb";
        ctx.fillText(hint, W / 2, H / 2 + 26);
        ctx.textAlign = "start";
      }
    }

    let lastTick = 0;
    function tick(now) {
      if (!lastTick) lastTick = now || 0;
      const dt = Math.min(0.05, ((now || 0) - lastTick) / 1000) || 0.016;
      lastTick = now || 0;
      const step = dt * 60;
      if (started && !over) {
        const sp = 3.4 * step;
        let dx = 0, dy = 0;
        if (keys.up) dy -= sp;
        if (keys.down) dy += sp;
        if (keys.left) dx -= sp;
        if (keys.right) dx += sp;
        if (target && !dx && !dy) {
          const tx = target.x - mouse.x, ty = target.y - mouse.y;
          const m = Math.hypot(tx, ty);
          if (m > 4) { dx = (tx / m) * sp; dy = (ty / m) * sp; }
          else target = null;
        }
        mouse.x = Math.max(20, Math.min(W - 20, mouse.x + dx));
        mouse.y = Math.max(20, Math.min(H - 20, mouse.y + dy));

        // dragon: circles, then leans after the mouse
        const near = dist(dragon, mouse) < 150;
        dragon.t += 0.02 * step;
        const cx = W / 2 + Math.cos(dragon.t * (near ? 2.2 : 1)) * (W * 0.3);
        const cy = H / 2 + Math.sin(dragon.t * (near ? 2.2 : 1) * 1.3) * (H * 0.3);
        const ease = 1 - Math.pow(0.97, step);
        dragon.x += (cx - dragon.x) * ease;
        dragon.y += (cy - dragon.y) * ease;

        for (let i = mangoes.length - 1; i >= 0; i--) {
          if (dist(mouse, mangoes[i]) < mouse.r + mangoes[i].r) {
            const got = mangoes[i];
            for (let k = 0; k < 8; k++) {
              sparkles.push({ x: got.x, y: got.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 1 });
            }
            mangoes[i] = newMango();
            score += 1;
            scoreEl.textContent = "🍋 Mangoes " + score + " / " + GOAL;
            if (score >= GOAL) { won = true; over = true; }
          }
        }
        if (dist(mouse, dragon) < mouse.r + dragon.r - 6) { over = true; }
      }
      draw();
      requestAnimationFrame(tick);
    }

    function begin() { started = true; over = false; won = false; }
    function onKey(e) {
      const k = map[e.key];
      if (!k) return;
      if (!onScreen(cv)) return;
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (document.activeElement !== cv) e.preventDefault();
      keys[k] = true;
      if (!started || over) { reset(); begin(); }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", function (e) { const k = map[e.key]; if (k) keys[k] = false; });
    window.addEventListener("blur", function () { keys.up = keys.down = keys.left = keys.right = false; });

    document.querySelectorAll(".mango-pad button").forEach(function (b) {
      const set = function (v) { keys[b.dataset.dir] = v; };
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); set(true); if (!started || over) { reset(); begin(); } });
      b.addEventListener("pointerup", function () { set(false); });
      b.addEventListener("pointerleave", function () { set(false); });
      b.addEventListener("pointercancel", function () { set(false); });
    });

    function point(e) {
      const r = cv.getBoundingClientRect();
      target = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    }
    cv.addEventListener("pointerdown", function (e) {
      cv.focus({ preventScroll: true });
      cv.setPointerCapture(e.pointerId);
      if (!started || over) { reset(); begin(); }
      point(e);
    });
    cv.addEventListener("pointermove", function (e) { if (e.buttons) point(e); });
    cv.addEventListener("pointerup", function () { target = null; });
    document.getElementById("mangoRestart").addEventListener("click", function () { reset(); begin(); });

    reset();
    tick();
  })();

  /* ---------- comic ---------- */
  document.querySelectorAll(".sayToggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const say = btn.nextElementSibling;
      const on = say.classList.toggle("show");
      btn.setAttribute("aria-expanded", String(on));
    });
  });
})();
