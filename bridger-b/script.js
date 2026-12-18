/* Bridger's Zoo of Facts — interactions, both games, and the certificate */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const store = {
    get(k, fallback) {
      try { const v = localStorage.getItem(k); return v === null ? fallback : v; } catch { return fallback; }
    },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
  };

  /* ---------- theme ---------- */
  const root = document.documentElement;
  const metaScheme = $('meta[name="color-scheme"]');
  const themeBtn = $("#themeBtn");
  const themeIcon = $("#themeIcon");
  const themeLabel = $("#themeLabel");

  function systemDark() { return window.matchMedia("(prefers-color-scheme: dark)").matches; }
  function currentTheme() { return root.dataset.theme || (systemDark() ? "dark" : "light"); }

  function paintTheme(theme) {
    root.dataset.theme = theme;
    if (metaScheme) metaScheme.content = theme;
    const dark = theme === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeIcon.textContent = dark ? "🌙" : "☀️";
    themeLabel.textContent = dark ? "Night" : "Day";
  }

  paintTheme(store.get("bridger-theme", null) || (systemDark() ? "dark" : "light"));

  themeBtn.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    store.set("bridger-theme", next);
    paintTheme(next);
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!store.get("bridger-theme", null)) paintTheme(systemDark() ? "dark" : "light");
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "bridger-theme" && event.newValue) paintTheme(event.newValue);
  });

  /* ---------- music ---------- */
  const audio = $("#music");
  const musicBtn = $("#musicBtn");
  const nowPlaying = $("#nowPlaying");
  const songPlay = $("#songPlay");
  const playerTime = $("#playerTime");

  function paintMusic(playing) {
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.setAttribute("aria-label", playing ? "Pause Jack The Chameleon" : "Play Jack The Chameleon");
    songPlay.setAttribute("aria-pressed", String(playing));
    songPlay.textContent = playing ? "⏸ Pause the song" : "▶ Play the song";
    nowPlaying.textContent = playing ? "Jack the Chameleon · playing" : "Tape stopped";
  }

  function toggleMusic() {
    if (audio.paused) {
      const p = audio.play();
      if (p && p.catch) p.catch(() => paintMusic(false));
      paintMusic(true);
      store.set("bridger-music", "on");
    } else {
      audio.pause();
      paintMusic(false);
      store.set("bridger-music", "off");
    }
  }

  musicBtn.addEventListener("click", toggleMusic);
  songPlay.addEventListener("click", toggleMusic);
  audio.addEventListener("play", () => paintMusic(true));
  audio.addEventListener("pause", () => paintMusic(false));
  audio.addEventListener("timeupdate", () => {
    const s = Math.floor(audio.currentTime);
    const total = isFinite(audio.duration) ? Math.floor(audio.duration) : 178;
    playerTime.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} / ${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  });
  paintMusic(false);

  /* ---------- gate lightbox ---------- */
  const gateDialog = $("#gateLightbox");
  $("#gateBtn").addEventListener("click", () => gateDialog.showModal());

  /* ---------- fact plates ---------- */
  $$("[data-plate]").forEach((plate) => {
    const faces = $$(".plate-face", plate);
    const frontBtn = $(".stamp-btn", faces[0]);
    const backBtn = $(".stamp-btn", faces[1]);

    function flip(open) {
      plate.classList.toggle("flipped", open);
      frontBtn.setAttribute("aria-expanded", String(open));
      faces[0].inert = open;
      faces[1].inert = !open;
      (open ? backBtn : frontBtn).focus({ preventScroll: true });
    }

    frontBtn.addEventListener("click", () => flip(true));
    backBtn.addEventListener("click", () => flip(false));
  });

  /* ---------- fat animals ---------- */
  const animals = $$(".animal");
  animals.forEach((animal) => {
    animal.addEventListener("click", () => {
      const open = animal.getAttribute("aria-expanded") === "true";
      animals.forEach((other) => other.setAttribute("aria-expanded", "false"));
      animal.setAttribute("aria-expanded", String(!open));
    });
  });

  /* ---------- feed counter ---------- */
  const feedBtn = $("#feedBtn");
  const feedCountEl = $("#feedCount");
  const feedPile = $("#feedPile");
  let feedTotal = parseInt(store.get("bridger-feed", "0"), 10) || 0;

  function paintFeed(pop) {
    feedCountEl.textContent = String(feedTotal);
    feedPile.textContent = "🥬".repeat(Math.min(feedTotal, 48));
    if (pop) {
      feedCountEl.classList.remove("pop");
      void feedCountEl.offsetWidth;
      feedCountEl.classList.add("pop");
    }
  }
  paintFeed(false);

  feedBtn.addEventListener("click", () => {
    feedTotal += 1;
    store.set("bridger-feed", String(feedTotal));
    paintFeed(true);
    feedBtn.textContent = feedTotal === 1 ? "🥬 One bucket. They want more." : "🥬 Feed the animals";
    if (navigator.vibrate && !reduceMotion.matches) navigator.vibrate(12);
  });

  /* ---------- catch game ---------- */
  const canvas = $("#catchCanvas");
  const ctx = canvas.getContext("2d");
  const catchScore = $("#catchScore");
  const catchMsg = $("#catchMsg");
  const catchRestart = $("#catchRestart");
  const W = canvas.width;
  const H = canvas.height;
  const ANIMALS = ["🐘", "🦛", "🦫", "🦭", "🐼", "🐷", "🐹", "🐋"];
  const NEED = 15;
  const LIVES = 3;

  const game = {
    mode: "ready",
    score: 0,
    missed: 0,
    basketX: W / 2,
    targetX: W / 2,
    animals: [],
    spawnIn: 0,
    last: 0,
    raf: 0,
    keys: { left: false, right: false }
  };

  function catchStatus() {
    catchScore.textContent = `CATCH: ${game.score} / ${NEED} · MISSED: ${game.missed} / ${LIVES}`;
  }

  function catchMessage(text, tone) {
    catchMsg.textContent = text;
    catchMsg.classList.toggle("bad", tone === "bad");
    catchMsg.classList.toggle("good", tone === "good");
  }

  function resetCatch() {
    game.mode = "ready";
    game.score = 0;
    game.missed = 0;
    game.animals = [];
    game.basketX = game.targetX = W / 2;
    game.spawnIn = 400;
    game.last = 0;
    catchStatus();
    catchMessage("Ready. Press an arrow key or drag to move.");
    cancelAnimationFrame(game.raf);
    drawCatch();
  }

  function drawCatch() {
    ctx.clearRect(0, 0, W, H);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#f0d9a8");
    sky.addColorStop(0.7, "#dcbe86");
    sky.addColorStop(1, "#c9a267");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(250, 235, 190, 0.9)";
    ctx.beginPath();
    ctx.arc(628, 74, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#b98c56";
    ctx.fillRect(0, H - 42, W, 42);
    ctx.strokeStyle = "#9d7444";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x < W; x += 44) {
      ctx.moveTo(x, H - 42);
      ctx.lineTo(x + 12, H - 28);
    }
    ctx.stroke();

    // cacti
    ctx.strokeStyle = "#5f7340";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    [[70, H - 50], [658, H - 58]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 62);
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x - 17, y - 44);
      ctx.moveTo(x, y - 42);
      ctx.lineTo(x + 16, y - 54);
      ctx.stroke();
    });

    // falling animals
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    game.animals.forEach((a) => {
      ctx.font = `${a.size}px serif`;
      ctx.fillText(a.emoji, a.x, a.y);
    });

    // wheelbarrow
    const bx = game.basketX;
    const by = H - 52;
    ctx.strokeStyle = "#3a2c1c";
    ctx.lineWidth = 5;
    ctx.fillStyle = "#8f5c36";
    ctx.beginPath();
    ctx.moveTo(bx - 58, by);
    ctx.lineTo(bx + 44, by);
    ctx.lineTo(bx + 28, by + 30);
    ctx.lineTo(bx - 46, by + 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + 44, by + 4);
    ctx.lineTo(bx + 82, by - 4);
    ctx.stroke();
    ctx.fillStyle = "#3a2c1c";
    ctx.beginPath();
    ctx.arc(bx - 22, by + 40, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c9a76c";
    ctx.beginPath();
    ctx.arc(bx - 22, by + 40, 4, 0, Math.PI * 2);
    ctx.fill();

    if (game.mode === "ready") {
      ctx.fillStyle = "rgba(42, 42, 29, 0.82)";
      ctx.fillRect(0, H / 2 - 34, W, 68);
      ctx.fillStyle = "#f6eedb";
      ctx.font = "bold 26px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("MOVE THE WHEELBARROW", W / 2, H / 2);
    }
  }

  function spawnAnimal() {
    const size = 42 + Math.random() * 14;
    game.animals.push({
      x: 40 + Math.random() * (W - 80),
      y: -40,
      vy: 120 + Math.random() * 40 + game.score * 4,
      size,
      emoji: ANIMALS[Math.floor(Math.random() * ANIMALS.length)]
    });
  }

  function finishCatch(win) {
    game.mode = win ? "win" : "lose";
    cancelAnimationFrame(game.raf);
    catchMessage(
      win
        ? `Zoo fed! ${game.score} caught and not one dropped past ${game.missed}. Jack is proud.`
        : `The zoo is hungry. ${game.score} caught, ${game.missed} dropped. Try again.`,
      win ? "good" : "bad"
    );
    drawCatch();
  }

  function stepCatch(now) {
    if (game.mode !== "play") return;
    if (!game.last) game.last = now;
    const dt = Math.min(0.05, (now - game.last) / 1000);
    game.last = now;

    const dir = (game.keys.right ? 1 : 0) - (game.keys.left ? 1 : 0);
    if (dir) game.targetX += dir * 560 * dt;
    game.targetX = Math.max(64, Math.min(W - 64, game.targetX));
    game.basketX += (game.targetX - game.basketX) * Math.min(1, 14 * dt);

    game.spawnIn -= dt * 1000;
    if (game.spawnIn <= 0) {
      spawnAnimal();
      game.spawnIn = Math.max(430, 980 - game.score * 32);
    }

    game.animals.forEach((a) => { a.y += a.vy * dt; });

    game.animals = game.animals.filter((a) => {
      const inBasket = a.y > H - 74 && a.y < H - 16 && Math.abs(a.x - game.basketX) < 62;
      if (inBasket) {
        game.score += 1;
        catchStatus();
        if (game.score >= NEED) { finishCatch(true); return false; }
        return false;
      }
      if (a.y > H + 40) {
        game.missed += 1;
        catchStatus();
        if (game.missed >= LIVES) { finishCatch(false); return false; }
      }
      return true;
    });

    if (game.mode !== "play") game.animals = [];
    drawCatch();
    game.raf = requestAnimationFrame(stepCatch);
  }

  function startCatch() {
    if (game.mode === "play") return;
    if (game.mode === "win" || game.mode === "lose") resetCatch();
    game.mode = "play";
    game.last = 0;
    catchMessage("Catch them! Arrow keys, A and D, or drag the wheelbarrow.");
    cancelAnimationFrame(game.raf);
    game.raf = requestAnimationFrame(stepCatch);
    canvas.focus({ preventScroll: true });
  }

  function pointerToX(event) {
    const rect = canvas.getBoundingClientRect();
    return ((event.clientX - rect.left) / rect.width) * W;
  }

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (game.mode !== "play") startCatch();
    game.targetX = Math.max(64, Math.min(W - 64, pointerToX(event)));
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.buttons || event.pointerType === "touch") {
      game.targetX = Math.max(64, Math.min(W - 64, pointerToX(event)));
    }
  });

  const keyDir = (event) => {
    if (["ArrowLeft", "a", "A"].includes(event.key)) return "left";
    if (["ArrowRight", "d", "D"].includes(event.key)) return "right";
    return null;
  };
  canvas.addEventListener("keydown", (event) => {
    const dir = keyDir(event);
    if (dir) {
      event.preventDefault();
      game.keys[dir] = true;
      if (game.mode !== "play") startCatch();
    } else if ((event.key === " " || event.key === "Enter") && game.mode !== "play") {
      event.preventDefault();
      startCatch();
    }
  });
  canvas.addEventListener("keyup", (event) => {
    const dir = keyDir(event);
    if (dir) { event.preventDefault(); game.keys[dir] = false; }
  });
  window.addEventListener("blur", () => { game.keys.left = game.keys.right = false; });
  catchRestart.addEventListener("click", () => { resetCatch(); canvas.focus({ preventScroll: true }); });

  resetCatch();

  /* ---------- chameleon game ---------- */
  const chamScene = $("#chamScene");
  const chamCreature = $("#chamCreature");
  const chamBird = $("#chamBird");
  const chamLabel = $("#chamSkyLabel");
  const chamScore = $("#chamScore");
  const chamMsg = $("#chamMsg");
  const chamHold = $("#chamHold");
  const swatches = $$(".swatch");

  const zgame = { round: 1, score: 0, lives: 3, target: 100, chosen: null, busy: false, done: false, timer: 0 };
  const hueNames = [
    [0, "poppy red"], [35, "sand gold"], [55, "squash yellow"], [90, "leaf green"],
    [120, "jungle green"], [165, "swamp teal"], [200, "river blue"], [235, "storm blue"],
    [270, "dusk purple"], [315, "cactus flower"], [345, "sunset pink"]
  ];

  function nameFor(hue) {
    let best = hueNames[0];
    hueNames.forEach((pair) => {
      if (Math.abs(pair[0] - hue) < Math.abs(best[0] - hue)) best = pair;
    });
    return best[1];
  }

  function skyColor(hue) { return `hsl(${hue} 46% 56%)`; }

  function paintZoo() {
    chamScore.textContent = `ROUND ${zgame.round} · SCORE ${zgame.score} · LIVES ${"♥".repeat(zgame.lives)}${"♡".repeat(3 - zgame.lives)}`;
  }

  function zMessage(text, tone) {
    chamMsg.textContent = text;
    chamMsg.classList.toggle("good", tone === "good");
    chamMsg.classList.toggle("bad", tone === "bad");
  }

  function newSky() {
    const base = hueNames[Math.floor(Math.random() * (hueNames.length - 1))][0];
    zgame.target = (base + (Math.random() * 24 - 12) + 360) % 360;
    chamScene.style.backgroundColor = skyColor(zgame.target);
    chamLabel.textContent = `Sky colour: ${nameFor(zgame.target)}. Match it.`;
  }

  function pickChameleon(hue) {
    zgame.chosen = hue;
    swatches.forEach((s) => s.setAttribute("aria-pressed", String(Number(s.dataset.h) === hue)));
    chamCreature.style.filter = `hue-rotate(${hue - 100}deg) saturate(1.1)`;
  }

  function resetChameleon() {
    clearTimeout(zgame.timer);
    zgame.timer = 0;
    zgame.round = 1;
    zgame.score = 0;
    zgame.lives = 3;
    zgame.busy = false;
    zgame.done = false;
    zgame.chosen = null;
    chamHold.disabled = false;
    swatches.forEach((s) => s.setAttribute("aria-pressed", "false"));
    chamCreature.style.filter = "none";
    paintZoo();
    zMessage("Choose a colour that matches the sky, then hold still.");
    newSky();
    chamScene.style.backgroundColor = skyColor(zgame.target);
  }

  function finishChameleon(win) {
    zgame.done = true;
    chamHold.disabled = true;
    paintZoo();
    zMessage(
      win
        ? `You are the chameleon. ${zgame.score} perfect holds and the bird gave up. Restart to go again.`
        : `Spotted! ${zgame.score} survives. The bird is telling everyone. Restart to try again.`,
      win ? "good" : "bad"
    );
  }

  function holdStill() {
    if (zgame.busy || zgame.done) return;
    if (zgame.chosen === null) {
      zMessage("Pick a colour first. Any colour, then hold still.", "bad");
      return;
    }
    zgame.busy = true;
    chamHold.disabled = true;
    chamBird.classList.remove("swoop");
    void chamBird.offsetWidth;
    chamBird.classList.add("swoop");

    clearTimeout(zgame.timer);
    zgame.timer = setTimeout(() => {
      zgame.timer = 0;
      const gap = Math.abs(((zgame.chosen - zgame.target) + 540) % 360 - 180);
      if (gap <= 42) {
        zgame.score += 1;
        zMessage(`Spotted at ${Math.round(gap)}° off. The bird flew right past.`, "good");
      } else {
        zgame.lives -= 1;
        zMessage(`You were ${Math.round(gap)}° off. The bird saw you instantly.`, "bad");
      }

      zgame.busy = false;
      if (zgame.lives <= 0) { paintZoo(); finishChameleon(false); return; }
      if (zgame.score >= 8) { paintZoo(); finishChameleon(true); return; }

      zgame.round += 1;
      paintZoo();
      zgame.chosen = null;
      swatches.forEach((s) => s.setAttribute("aria-pressed", "false"));
      chamCreature.style.filter = "none";
      newSky();
      chamHold.disabled = false;
      chamHold.focus({ preventScroll: true });
    }, reduceMotion.matches ? 120 : 900);
  }

  swatches.forEach((swatch) => {
    swatch.addEventListener("click", () => pickChameleon(Number(swatch.dataset.h)));
  });
  document.addEventListener("keydown", (event) => {
    if (event.target.closest && event.target.closest("#games") && /^[1-6]$/.test(event.key)) {
      const swatch = swatches[Number(event.key) - 1];
      if (swatch) { event.preventDefault(); pickChameleon(Number(swatch.dataset.h)); }
    }
    if (event.key === " " && !zgame.done) {
      const tag = (event.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      // only when the games area is the current scroll position
      const rect = chamScene.getBoundingClientRect();
      if (rect.top < innerHeight && rect.bottom > 0) { event.preventDefault(); holdStill(); }
    }
  });
  chamHold.addEventListener("click", holdStill);
  $("#chamRestart").addEventListener("click", resetChameleon);

  resetChameleon();

  window.bridgerDebug = { game, zgame, stepCatch, finishCatch, finishChameleon };

  /* ---------- certificate + quiz ---------- */
  const quiz = $("#quiz");
  const result = $("#quizResult");
  const certPaper = $("#certPaper");
  const certName = $("#certName");
  const certNameInput = $("#certNameInput");
  const certDate = $("#certDate");
  const printBtn = $("#printBtn");
  const answers = { q1: "b", q2: "b", q3: "c", q4: "a", q5: "b" };

  certDate.textContent = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  certNameInput.addEventListener("input", () => {
    certName.textContent = certNameInput.value.trim() || "— your name here —";
  });

  quiz.addEventListener("submit", (event) => {
    event.preventDefault();
    let right = 0;
    Object.keys(answers).forEach((name) => {
      const chosen = quiz.querySelector(`input[name="${name}"]:checked`);
      const wrap = quiz.querySelector(`input[name="${name}"]`).closest(".q");
      const correct = chosen && chosen.value === answers[name];
      wrap.classList.toggle("correct", Boolean(correct));
      wrap.classList.toggle("wrong", !correct);
      if (correct) right += 1;
    });

    const passed = right >= 4;
    result.textContent = passed
      ? `${right}/5. Passed. The certificate is unclamped — print it and sign nothing.`
      : `${right}/5. You need 4. Read the plates again, zoologist.`;
    result.classList.toggle("good", passed);
    result.classList.toggle("bad", !passed);
    certPaper.classList.toggle("locked", !passed);
    certPaper.classList.toggle("unlocked", passed);
    printBtn.disabled = !passed;
    if (passed) {
      certName.textContent = certNameInput.value.trim() || "Qualified Zoo Keeper";
      printBtn.focus({ preventScroll: true });
    }
  });

  printBtn.addEventListener("click", () => window.print());
})();