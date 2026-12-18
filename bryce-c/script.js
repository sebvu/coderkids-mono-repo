/* ==========================================================================
   Chicken Nugget: Coma Runner
   ========================================================================== */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);

  /* ------------------------------------------------------------------ theme */
  const html = document.documentElement;
  const themeBtn = $("#themeBtn");
  const themeIcon = $("#themeIcon");
  const themeLabel = $("#themeLabel");
  const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
  const metaScheme = $('meta[name="color-scheme"]');

  function storedTheme() {
    try { return localStorage.getItem("bryce.theme"); } catch { return null; }
  }
  function setTheme(theme, save) {
    html.dataset.theme = theme;
    if (metaScheme) metaScheme.content = theme;
    const dark = theme === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeIcon.textContent = dark ? "☀️" : "🌙";
    themeLabel.textContent = dark ? "Light" : "Dark";
    if (save) {
      try { localStorage.setItem("bryce.theme", theme); } catch { /* ignore */ }
    }
  }
  setTheme(html.dataset.theme || (mqDark.matches ? "dark" : "light"), false);
  themeBtn.addEventListener("click", () => {
    setTheme(html.dataset.theme === "dark" ? "light" : "dark", true);
  });
  mqDark.addEventListener("change", (e) => {
    if (!storedTheme()) setTheme(e.matches ? "dark" : "light", false);
  });

  /* ------------------------------------------------------------------ music */
  const audio = $("#music");
  const musicBtn = $("#musicBtn");
  const musicLabel = $("#musicLabel");
  const songPlay = $("#songPlay");
  const nowPlaying = $("#nowPlaying");
  const nowSub = $("#nowSub");

  function paintMusic(on, initial) {
    musicBtn.setAttribute("aria-pressed", String(on));
    musicBtn.setAttribute("aria-label", on ? "Pause the music" : "Play the Banana Rocket Ride music");
    musicLabel.textContent = on ? "Music on" : "Music off";
    songPlay.textContent = on ? "⏸ Pause" : "▶ Play";
    document.body.classList.toggle("music-on", on);
    if (on) {
      nowPlaying.textContent = "The Banana Rocket Ride";
      nowSub.textContent = "Original backing track · looped";
    } else {
      nowPlaying.textContent = "The Banana Rocket Ride";
      if (!initial) nowSub.textContent = "Paused. The pond can wait.";
    }
  }
  paintMusic(false, true);

  async function toggleMusic() {
    if (audio.paused) {
      try {
        await audio.play();
        paintMusic(true);
        try { localStorage.setItem("bryce.music", "on"); } catch { /* ignore */ }
      } catch {
        nowSub.textContent = "Browser blocked playback — press play again.";
      }
    } else {
      audio.pause();
      paintMusic(false);
      try { localStorage.setItem("bryce.music", "off"); } catch { /* ignore */ }
    }
  }
  musicBtn.addEventListener("click", toggleMusic);
  songPlay.addEventListener("click", toggleMusic);
  audio.addEventListener("play", () => paintMusic(true));
  audio.addEventListener("pause", () => paintMusic(false));

  /* -------------------------------------------------------------- story reader */
  const storyDialog = $("#storyDialog");
  const readerBody = $("#readerBody");
  const sourceStory = $("#storyBody");
  let storyCloned = false;

  function openStory() {
    if (!storyCloned && sourceStory) {
      const clone = sourceStory.cloneNode(true);
      clone.removeAttribute("id");
      clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      readerBody.replaceChildren(clone);
      storyCloned = true;
    }
    if (state.mode === "playing") togglePause();
    if (typeof storyDialog.showModal === "function") {
      if (!storyDialog.open) storyDialog.showModal();
      readerBody.scrollTop = 0;
    } else {
      storyDialog.setAttribute("open", "");
    }
  }
  $$("[data-open-story]").forEach((b) => b.addEventListener("click", openStory));

  /* --------------------------------------------------------------- lightbox */
  const lightbox = $("#lightbox");
  const lbImg = $("#lbImg");
  const lbCaption = $("#lbCaption");
  const lbPrint = $("#lbPrint");
  document.addEventListener("click", (e) => {
    const btn = e.target.closest?.(".zoom[data-lightbox]");
    if (!btn) return;
    if (state.mode === "playing") togglePause();
    const src = btn.dataset.lightbox;
    const img = $("img", btn);
    lbImg.src = src;
    lbImg.alt = img ? img.alt : "Coloring sheet";
    lbCaption.textContent = btn.dataset.caption || "";
    lbPrint.href = src;
    if (typeof lightbox.showModal === "function") lightbox.showModal();
    else lightbox.setAttribute("open", "");
  });

  /* ------------------------------------------------------------- name dept */
  const names = [
    ["ur mom", "Sad emoji required · official AI name"],
    ["Super Cool Guy", "Employee of the month · every month"],
    ["Chicken Nugget", "Banana goose · coma runner · galaxy saver"],
    ["The President", "Year 2046 · homework illegal in Texas"],
    ["The Real Zoologist", "Sahara penguins · trust him"],
    ["H.I.S.D. Says So", "Official education authority"],
    ["Banana Rocket Captain", "Cleared for light speed"],
    ["Definitely Not Cute", "Saving the galaxy, not cute"],
    ["Star Snack Inspector", "Do not eat the evidence"],
    ["Prickly-Pear Sand Penguin", "Grass eater · sand surfer"],
    ["Not An Idiot", "A demand, not a question"],
    ["Chief HONK Officer", "All sonic blasts approved"]
  ];
  const namePlate = $("#namePlate");
  const nameSub = $("#nameSub");
  let lastName = 1;
  function pickName() {
    let i = Math.floor(Math.random() * names.length);
    if (i === lastName) i = (i + 1) % names.length;
    lastName = i;
    namePlate.textContent = names[i][0];
    nameSub.textContent = names[i][1];
  }
  $("#nameBtn").addEventListener("click", pickName);
  $("#nameReset").addEventListener("click", () => {
    namePlate.textContent = "Super Cool Guy";
    nameSub.textContent = "Employee of the month · every month";
  });

  /* ================================================================== GAME == */
  const canvas = $("#gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = 880;
  const H = 520;

  const overlay = $("#overlay");
  const ovKicker = $("#ovKicker");
  const ovTitle = $("#ovTitle");
  const ovText = $("#ovText");
  const startBtn = $("#startBtn");
  const restartBtn = $("#restartBtn");
  const pauseBtn = $("#pauseBtn");
  const soundBtn = $("#soundBtn");
  const honkBtn = $("#honkBtn");
  const waveOut = $("#waveOut");
  const pointsOut = $("#pointsOut");
  const bestOut = $("#bestOut");
  const honkOut = $("#honkOut");
  const hpFill = $("#hpFill");
  const hpOut = $("#hpOut");
  const shopMsg = $("#shopMsg");
  const gameMsg = $("#gameMsg");
  const costEls = {
    damage: $("#costDamage"),
    health: $("#costHealth"),
    speed: $("#costSpeed")
  };
  const lvlEls = {
    damage: $("#lvlDamage"),
    health: $("#lvlHealth"),
    speed: $("#lvlSpeed")
  };

  const SAVE_KEY = "bryce.game.v1";
  const baseSave = { points: 0, best: 1, wins: 0, levels: { damage: 1, health: 1, speed: 1 }, sound: true };
  let save = loadSave();

  function loadSave() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!raw || typeof raw !== "object") return structuredClone(baseSave);
      return {
        points: Math.max(0, Number(raw.points) || 0),
        best: Math.max(1, Number(raw.best) || 1),
        wins: Math.max(0, Number(raw.wins) || 0),
        levels: {
          damage: Math.max(1, Number(raw.levels?.damage) || 1),
          health: Math.max(1, Number(raw.levels?.health) || 1),
          speed: Math.max(1, Number(raw.levels?.speed) || 1)
        },
        sound: raw.sound !== false
      };
    } catch {
      return structuredClone(baseSave);
    }
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
  }

  const TYPES = {
    alligator: { name: "Banana Alligator", hp: 3, speed: 42, reward: 6, r: 27, dmg: 8, zig: 0.5 },
    crocodile: { name: "Banana Crocodile", hp: 6, speed: 31, reward: 10, r: 31, dmg: 11, zig: 0.3 },
    frog: { name: "Banana Frog", hp: 2, speed: 64, reward: 5, r: 20, dmg: 6, zig: 1.7 },
    shark: { name: "Banana Shark", hp: 4, speed: 78, reward: 9, r: 23, dmg: 12, zig: 0.5 },
    wasp: { name: "Banana Wasp", hp: 2, speed: 96, reward: 7, r: 16, dmg: 7, zig: 2.2 },
    octopus: { name: "Banana Octopus", hp: 7, speed: 27, reward: 12, r: 27, dmg: 9, zig: 0.9 },
    bear: { name: "Banana Bear", hp: 10, speed: 23, reward: 14, r: 33, dmg: 14, zig: 0.3 },
    king: { name: "Banana Gator King", hp: 70, speed: 19, reward: 80, r: 46, dmg: 18, zig: 0.2, boss: true }
  };

  const WAVES = [
    ["alligator", "alligator", "alligator"],
    ["alligator", "alligator", "alligator", "frog", "frog"],
    ["crocodile", "crocodile", "alligator", "alligator", "frog", "frog"],
    ["shark", "shark", "shark", "crocodile", "crocodile", "frog", "frog"],
    ["wasp", "wasp", "wasp", "wasp", "shark", "shark", "alligator", "alligator", "alligator"],
    ["octopus", "octopus", "crocodile", "crocodile", "crocodile", "wasp", "wasp", "wasp", "bear"],
    ["bear", "bear", "octopus", "octopus", "shark", "shark", "shark", "shark", "wasp", "wasp", "wasp"],
    ["king", "alligator", "alligator", "crocodile", "crocodile", "frog", "frog", "wasp", "wasp"]
  ];

  const state = {
    mode: "idle",
    wave: 1,
    runPoints: 0,
    player: null,
    enemies: [],
    shots: [],
    bits: [],
    rings: [],
    queue: [],
    spawnTimer: 0,
    waveTimer: 0,
    fireTimer: 0,
    honkCd: 0,
    shake: 0,
    t: 0,
    msgT: 0
  };

  const keys = new Set();
  const pointer = { active: false, x: W / 2, y: H - 80 };
  let audioCtx = null;

  function beep(freq, dur = 0.07, type = "square", gain = 0.035) {
    if (!save.sound) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(gain, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch { /* ignore */ }
  }

  /* ---------------- upgrades / HUD ---------------- */
  function stats() {
    return {
      maxHp: 90 + (save.levels.health - 1) * 22,
      damage: 1 + (save.levels.damage - 1) * 0.65,
      speed: 225 + (save.levels.speed - 1) * 30
    };
  }
  function costs() {
    return {
      damage: 25 + (save.levels.damage - 1) * 20,
      health: 30 + (save.levels.health - 1) * 22,
      speed: 20 + (save.levels.speed - 1) * 18
    };
  }
  function canShop() {
    return state.mode !== "playing";
  }
  function paintShop() {
    const c = costs();
    const s = stats();
    for (const key of ["damage", "health", "speed"]) {
      costEls[key].textContent = c[key] + " pts";
      lvlEls[key].textContent = "Lv " + save.levels[key] + " → " + (save.levels[key] + 1);
    }
    hpOut.textContent = String(Math.ceil(state.player ? state.player.hp : s.maxHp));
    pointsOut.textContent = String(save.points);
    bestOut.textContent = String(save.best);
    hpFill.style.width = ((state.player ? state.player.hp / state.player.maxHp : 1) * 100) + "%";
    const ready = state.honkCd <= 0;
    honkOut.textContent = ready ? "READY" : state.honkCd.toFixed(1) + "s";
    honkOut.style.color = ready ? "var(--banana-text)" : "var(--muted)";
    $$(".up").forEach((b) => {
      const key = b.dataset.up;
      let short = save.points < (key === "heal" ? 15 : c[key]);
      if (key === "heal") short ||= !state.player || state.player.hp >= state.player.maxHp - 0.5;
      b.disabled = short || !canShop();
    });
  }
  function say(text, ms = 2400) {
    gameMsg.textContent = text;
    state.msgT = ms / 1000;
  }

  /* ---------------- lifecycle ---------------- */
  function resetRun() {
    const s = stats();
    state.player = { x: W / 2, y: H - 76, vx: 0, vy: 0, hp: s.maxHp, maxHp: s.maxHp, inv: 1.2, hitFlash: 0 };
    state.enemies = [];
    state.shots = [];
    state.bits = [];
    state.rings = [];
    state.queue = [];
    state.spawnTimer = 0;
    state.fireTimer = 0;
    state.honkCd = 0;
    state.runPoints = 0;
    state.wave = 1;
    state.shake = 0;
    pointer.active = false;
    pointer.x = W / 2;
    pointer.y = H - 76;
  }

  function showOverlay(kicker, title, text, startLabel) {
    ovKicker.textContent = kicker;
    ovTitle.textContent = title;
    ovText.textContent = text;
    startBtn.textContent = startLabel;
    startBtn.hidden = false;
    overlay.hidden = false;
    paintShop();
  }
  function hideOverlay() {
    overlay.hidden = true;
  }

  function startGame() {
    resetRun();
    state.mode = "playing";
    pauseBtn.setAttribute("aria-pressed", "false");
    pauseBtn.textContent = "⏸ Pause";
    hideOverlay();
    say("Wave 1 incoming. Move with arrows, WASD, or drag. Space = HONK.");
    beginWave(1);
    canvas.focus({ preventScroll: true });
    paintShop();
  }

  function beginWave(n) {
    state.wave = n;
    state.mode = "playing";
    save.best = Math.max(save.best, n);
    persist();
    state.queue = WAVES[n - 1].slice();
    state.spawnTimer = 0.7;
    waveOut.textContent = n + " / 8";
    beep(520, 0.1, "triangle", 0.05);
    if (n === WAVES.length) say("FINAL WAVE: the Banana Gator King. HONK like you mean it.");
    else say(n === 1 ? "Wave 1. Alligators first." : "Wave " + n + " incoming — more banana animals.");
    paintShop();
  }

  function nextWave() {
    if (state.wave >= WAVES.length) {
      winGame();
      return;
    }
    state.mode = "intermission";
    state.waveTimer = 3;
    const bonus = 12 + state.wave * 6;
    save.points += bonus;
    persist();
    say("Wave " + state.wave + " cleared. +" + bonus + " bonus points. Spend them below.", 3200);
    showOverlay("WAVE CLEARED", "Wave " + state.wave + " cleared!", "Bonus +" + bonus + " points. Upgrade Chicken Nugget, then launch wave " + (state.wave + 1) + ".", "▶ Launch wave " + (state.wave + 1));
    startBtn.hidden = true;
    setTimeout(() => {
      if (state.mode === "intermission") startBtn.hidden = false;
    }, 250);
  }

  function winGame() {
    state.mode = "won";
    save.wins += 1;
    const bonus = 40;
    save.points += bonus;
    persist();
    say("Galaxy saved. +" + bonus + " points.");
    showOverlay("MISSION COMPLETE", "🏆 Galaxy saved!", "Chicken Nugget beat all 8 waves and flew home at light speed. +" + bonus + " bonus points. Play again — the alligators are already regrouping.", "▶ Fly again");
    startBtn.hidden = false;
    paintShop();
  }

  function loseGame() {
    state.mode = "lost";
    beep(120, 0.5, "sawtooth", 0.05);
    say("Chicken Nugget is down. Retry — upgrades are permanent.");
    showOverlay("ROCKET DOWN", "💀 The banana animals won this one.", "Chicken Nugget reached wave " + state.wave + ". He keeps every point and every upgrade. Restart and get them back.", "🔄 Retry");
    startBtn.hidden = true;
    paintShop();
  }

  function togglePause(force) {
    if (state.mode === "playing") {
      state.mode = "paused";
      pauseBtn.setAttribute("aria-pressed", "true");
      pauseBtn.textContent = "▶ Resume";
      showOverlay("PAUSED", "Take a breath", "The banana animals are also taking a break. Press Resume, P, or Escape to fly again.", "▶ Resume");
      startBtn.hidden = true;
    } else if (state.mode === "paused" && force !== "stay") {
      state.mode = "playing";
      pauseBtn.setAttribute("aria-pressed", "false");
      pauseBtn.textContent = "⏸ Pause";
      hideOverlay();
      canvas.focus({ preventScroll: true });
    }
    paintShop();
  }

  /* ---------------- spawning ---------------- */
  function spawnEnemy(typeKey) {
    const t = TYPES[typeKey];
    const x = rand(50, W - 50);
    state.enemies.push({
      type: typeKey,
      name: t.name,
      x,
      y: -50 - rand(0, 60),
      baseX: x,
      hp: t.hp,
      maxHp: t.hp,
      speed: t.speed * (1 + (state.wave - 1) * 0.035),
      reward: t.reward,
      r: t.r,
      dmg: t.dmg,
      zig: t.zig,
      phase: rand(0, 6.28),
      hitCd: 0,
      flash: 0,
      boss: !!t.boss
    });
  }

  /* ---------------- actions ---------------- */
  function fire() {
    const p = state.player;
    if (!p) return;
    let target = null;
    let bestDist = Infinity;
    for (const e of state.enemies) {
      if (e.dead || e.y > p.y + 10) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestDist) { bestDist = d; target = e; }
    }
    const aim = target ? Math.atan2(target.y - p.y, target.x - p.x) : -Math.PI / 2;
    for (const side of [-1, 1]) {
      const a = aim + side * 0.055;
      state.shots.push({
        x: p.x + side * 8,
        y: p.y - 14,
        vx: Math.cos(a) * 640,
        vy: Math.sin(a) * 640,
        dmg: stats().damage
      });
    }
    beep(760, 0.035, "square", 0.012);
  }

  function honk() {
    if (state.mode !== "playing" || state.honkCd > 0 || !state.player) return;
    state.honkCd = 5.5;
    const p = state.player;
    p.inv = Math.max(p.inv, 0.55);
    state.rings.push({ x: p.x, y: p.y, r: 18, max: 210, life: 0.5 });
    const dmg = 4 + stats().damage * 2;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < 220) {
        e.hp -= dmg;
        e.flash = 0.2;
        e.y -= e.boss ? 16 : 48;
        burst(e.x, e.y, 6, "#7adcff");
        if (e.hp <= 0) killEnemy(e);
      }
    }
    beep(240, 0.22, "sawtooth", 0.06);
    setTimeout(() => beep(180, 0.18, "sawtooth", 0.04), 60);
    say("HONK! Sonic blast.");
  }

  function burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(40, 220);
      state.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.75), color, r: rand(1.5, 4) });
    }
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    save.points += e.reward;
    state.runPoints += e.reward;
    burst(e.x, e.y, e.boss ? 40 : 14, e.boss ? "#ffd93d" : "#b7f36a");
    beep(e.boss ? 90 : 320, e.boss ? 0.6 : 0.09, "square", e.boss ? 0.07 : 0.03);
    if (!e.boss) say("+" + e.reward + " points. " + e.name + " down.");
    else say("THE BANANA GATOR KING IS DOWN. +" + e.reward + " points!");
    persist();
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    state.t += dt;
    if (state.msgT > 0) state.msgT -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    if (state.mode === "intermission") {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0 && !startBtn.hidden) {
        beginWave(state.wave + 1);
        hideOverlay();
      }
      updateBits(dt);
      return;
    }

    if (state.mode !== "playing") {
      updateBits(dt);
      return;
    }

    const p = state.player;
    const s = stats();
    state.fireTimer -= dt;
    if (state.fireTimer <= 0) {
      state.fireTimer = 0.24;
      fire();
    }
    if (state.honkCd > 0) state.honkCd = Math.max(0, state.honkCd - dt);
    p.inv = Math.max(0, p.inv - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);

    let dx = 0;
    let dy = 0;
    if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) dx += 1;
    if (keys.has("ArrowUp") || keys.has("w") || keys.has("W")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("s") || keys.has("S")) dy += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy) || 1;
      p.x += (dx / len) * s.speed * dt;
      p.y += (dy / len) * s.speed * dt;
      pointer.active = false;
    } else if (pointer.active) {
      const px = pointer.x - p.x;
      const py = pointer.y - p.y;
      const d = Math.hypot(px, py);
      if (d > 5) {
        const step = Math.min(d, s.speed * 1.15 * dt);
        p.x += (px / d) * step;
        p.y += (py / d) * step;
      }
    }
    p.x = clamp(p.x, 30, W - 30);
    p.y = clamp(p.y, 90, H - 34);

    /* shots */
    for (const shot of state.shots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      if (shot.y < -20 || shot.x < -20 || shot.x > W + 20) shot.dead = true;
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.hypot(shot.x - e.x, shot.y - e.y) < e.r + 5) {
          e.hp -= shot.dmg;
          e.flash = 0.15;
          shot.dead = true;
          burst(shot.x, shot.y, 3, "#ffe066");
          beep(420, 0.03, "square", 0.014);
          if (e.hp <= 0) killEnemy(e);
          break;
        }
      }
    }
    state.shots = state.shots.filter((sh) => !sh.dead);

    /* enemies */
    for (const e of state.enemies) {
      if (e.dead) continue;
      e.y += e.speed * dt;
      e.x = clamp(e.baseX + Math.sin(state.t * e.zig + e.phase) * (e.boss ? 90 : 46), 34, W - 34);
      e.hitCd = Math.max(0, e.hitCd - dt);
      e.flash = Math.max(0, e.flash - dt);

      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < e.r + 18 && e.hitCd <= 0) {
        e.hitCd = 0.75;
        if (p.inv <= 0) {
          p.hp -= e.dmg;
          p.inv = 0.75;
          p.hitFlash = 0.35;
          state.shake = 1;
          beep(150, 0.18, "sawtooth", 0.05);
          burst(p.x, p.y, 8, "#ff7a7a");
          paintShop();
          if (p.hp <= 0) {
            p.hp = 0;
            loseGame();
            return;
          }
        }
      }
      if (e.y > H + 60) {
        e.y = -60;
        e.baseX = rand(50, W - 50);
      }
    }
    state.enemies = state.enemies.filter((e) => !e.dead);

    /* spawning */
    if (state.queue.length) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = 0.52;
        spawnEnemy(state.queue.shift());
      }
    } else if (!state.enemies.length && state.mode === "playing") {
      nextWave();
    }

    /* rings and bits */
    for (const ring of state.rings) {
      ring.life -= dt;
      ring.r += (ring.max - ring.r) * dt * 4;
    }
    state.rings = state.rings.filter((r) => r.life > 0);
    updateBits(dt);
    paintShop();
  }

  function updateBits(dt) {
    for (const b of state.bits) {
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 90 * dt;
      b.vx *= 0.99;
    }
    state.bits = state.bits.filter((b) => b.life > 0);
  }

  /* ---------------- rendering ---------------- */
  const stars = Array.from({ length: 90 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    z: Math.random(),
    s: rand(0.4, 1.8)
  }));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#060a1c");
    g.addColorStop(0.55, "#0a1230");
    g.addColorStop(1, "#040611");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = 0.16;
    for (const [x, y, r, c] of [[170, 120, 190, "#1f5fa8"], [720, 170, 230, "#5c2a8a"], [450, 420, 260, "#0d4a63"]]) {
      const neb = ctx.createRadialGradient(x, y, 0, x, y, r);
      neb.addColorStop(0, c);
      neb.addColorStop(1, "transparent");
      ctx.fillStyle = neb;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const drift = reduceMotion ? 0 : (state.t * 14) % H;
    for (const st of stars) {
      const y = (st.y + drift * (0.3 + st.z)) % H;
      ctx.globalAlpha = 0.35 + st.z * 0.6;
      ctx.fillStyle = st.z > 0.8 ? "#ffe9a8" : "#dfefff";
      ctx.fillRect(st.x, y, st.s, st.s);
    }
    ctx.globalAlpha = 1;

    if (!reduceMotion) {
      ctx.save();
      ctx.strokeStyle = "rgba(122,220,255,0.09)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(W / 2, H + 150, 330, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const tilt = clamp((pointer.active ? pointer.x - p.x : 0) / 90, -0.25, 0.25);
    ctx.rotate(tilt + Math.sin(state.t * 4) * 0.03);
    if (p.inv > 0) ctx.globalAlpha = 0.55 + Math.sin(state.t * 30) * 0.3;
    if (p.hitFlash > 0) ctx.filter = "brightness(1.8)";

    ctx.save();
    ctx.globalAlpha *= 0.85;
    const flame = 18 + Math.sin(state.t * 40) * 6;
    const fg = ctx.createLinearGradient(0, 22, 0, 22 + flame);
    fg.addColorStop(0, "#fff3a8");
    fg.addColorStop(0.5, "#ffb020");
    fg.addColorStop(1, "rgba(255,80,0,0)");
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, 22);
    ctx.quadraticCurveTo(-4, 30 + flame, 0, 32 + flame);
    ctx.quadraticCurveTo(4, 30 + flame, 10, 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#2a1a00";
    ctx.beginPath();
    ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#5a3a00";
    ctx.beginPath();
    ctx.ellipse(0, -24, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createLinearGradient(-18, 0, 18, 0);
    body.addColorStop(0, "#e0a800");
    body.addColorStop(0.42, "#ffe14d");
    body.addColorStop(1, "#f7c000");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-13, -22);
    ctx.bezierCurveTo(-24, -4, -22, 17, -8, 24);
    ctx.bezierCurveTo(0, 28, 8, 28, 12, 22);
    ctx.bezierCurveTo(22, 10, 20, -8, 13, -22);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(120,72,0,0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7, -16);
    ctx.quadraticCurveTo(-9, 2, -5, 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -14);
    ctx.quadraticCurveTo(8, 3, 5, 19);
    ctx.stroke();

    ctx.fillStyle = "#f0b400";
    ctx.beginPath();
    ctx.ellipse(-17, 2, 10, 17, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(17, 2, 10, 17, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ff8c1a";
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(13, 4);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#b55400";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#0b0b12";
    ctx.beginPath();
    ctx.arc(5, -10, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(6.4, -11.4, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(190,240,255,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -9, 18, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -9, 21, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();

    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.flash > 0) ctx.filter = "brightness(1.9)";
    const r = e.r;

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, r * 0.85, r * 0.9, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(0, -r, 0, r);
    bodyGrad.addColorStop(0, "#fff08a");
    bodyGrad.addColorStop(0.55, "#f4cf25");
    bodyGrad.addColorStop(1, "#b98a00");

    if (e.type === "alligator" || e.type === "crocodile" || e.type === "king") {
      const scale = e.type === "king" ? 1.5 : 1;
      ctx.scale(scale, scale);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      if (e.type !== "alligator") {
        ctx.fillStyle = "#8fae1d";
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 11 - 5, -r * 0.42);
          ctx.lineTo(i * 11, -r * 0.8);
          ctx.lineTo(i * 11 + 5, -r * 0.42);
          ctx.fill();
        }
      }
      ctx.fillStyle = "#e5b800";
      ctx.beginPath();
      ctx.ellipse(r * 0.68, r * 0.06, r * 0.62, r * 0.4, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff8e0";
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(r * 0.45 + i * 8, r * 0.1);
        ctx.lineTo(r * 0.49 + i * 8, r * 0.32);
        ctx.lineTo(r * 0.53 + i * 8, r * 0.1);
        ctx.fill();
      }
      ctx.strokeStyle = "#6b4a00";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.42, r * 0.32);
      ctx.quadraticCurveTo(r * 0.8, r * 0.36, r * 1.02, r * 0.05);
      ctx.stroke();
      ctx.fillStyle = "#14140f";
      for (const [ex, ey] of [[-r * 0.3, -r * 0.18], [r * 0.12, -r * 0.22]]) {
        ctx.beginPath();
        ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#ff4d4d";
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.18, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.12, -r * 0.22, 2, 0, Math.PI * 2);
      ctx.fill();
      if (e.type === "king") {
        ctx.fillStyle = "#ffd93d";
        ctx.strokeStyle = "#8a6200";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, -r * 0.55);
        ctx.lineTo(-15, -r * 0.95);
        ctx.lineTo(-4, -r * 0.68);
        ctx.lineTo(6, -r * 1.02);
        ctx.lineTo(17, -r * 0.68);
        ctx.lineTo(25, -r * 0.95);
        ctx.lineTo(22, -r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (e.type === "frog") {
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 4, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f7dd52";
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(sx * r * 0.5, -r * 0.55, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#101010";
        ctx.beginPath();
        ctx.arc(sx * r * 0.5, -r * 0.58, r * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f7dd52";
      }
      ctx.strokeStyle = "#7a5300";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 8, r * 0.6, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.fillStyle = "#e8b71d";
      ctx.beginPath();
      ctx.ellipse(-r * 0.85, r * 0.6, r * 0.35, r * 0.2, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 0.85, r * 0.6, r * 0.35, r * 0.2, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === "shark") {
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.72, r, Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c99a00";
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -2);
      ctx.lineTo(-r * 1.05, -r * 0.45);
      ctx.lineTo(-r * 0.45, -r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.62, 2);
      ctx.lineTo(r * 1.08, r * 0.42);
      ctx.lineTo(r * 0.42, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff8e0";
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.55);
      ctx.lineTo(0, r * 0.9);
      ctx.lineTo(r * 0.3, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.42, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.22, -r * 0.42, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === "wasp") {
      ctx.fillStyle = "#ffd93d";
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.55, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#241a00";
      for (const yy of [-6, 5]) {
        ctx.fillRect(-r * 0.5, yy, r, 4);
      }
      ctx.fillStyle = "rgba(210,240,255,0.65)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.85, -6, r * 0.7, r * 0.3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 0.85, -6, r * 0.7, r * 0.3, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a2a00";
      ctx.beginPath();
      ctx.moveTo(0, r);
      ctx.lineTo(-4, r + 10);
      ctx.lineTo(4, r + 10);
      ctx.fill();
    } else if (e.type === "octopus") {
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, -2, r * 0.8, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#c99a00";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 6, r * 0.45);
        ctx.quadraticCurveTo(i * 9 + Math.sin(state.t * 3 + i) * 4, r * 0.9, i * 12, r * 1.25);
        ctx.stroke();
      }
      for (const sx of [-1, 1]) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(sx * r * 0.3, -r * 0.2, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(sx * r * 0.3, -r * 0.2, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === "bear") {
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c99a00";
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(sx * r * 0.72, -r * 0.7, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#f6e6a0";
      ctx.beginPath();
      ctx.ellipse(0, r * 0.25, r * 0.45, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#241a00";
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.15, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.32, -r * 0.15, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    if (e.hp < e.maxHp) {
      const bw = Math.max(34, r * 1.7);
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(e.x - bw / 2, e.y - r - 14, bw, 5);
      ctx.fillStyle = e.hp / e.maxHp > 0.4 ? "#9df26d" : "#ff7a7a";
      ctx.fillRect(e.x - bw / 2, e.y - r - 14, bw * (e.hp / e.maxHp), 5);
    }
  }

  function render() {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate(rand(-4, 4) * state.shake, rand(-4, 4) * state.shake);
    }
    drawBackground();

    for (const e of state.enemies) drawEnemy(e);

    for (const shot of state.shots) {
      ctx.fillStyle = "#fff3a0";
      ctx.beginPath();
      ctx.ellipse(shot.x, shot.y, 3, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,217,61,0.35)";
      ctx.beginPath();
      ctx.ellipse(shot.x, shot.y + 10, 4, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.player) drawPlayer(state.player);

    for (const ring of state.rings) {
      ctx.globalAlpha = clamp(ring.life * 2, 0, 1);
      ctx.strokeStyle = "#7adcff";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (const b of state.bits) {
      ctx.globalAlpha = clamp(b.life * 2, 0, 1);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (state.mode === "intermission") {
      ctx.fillStyle = "rgba(4,6,16,0.35)";
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  /* ---------------- loop ---------------- */
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ---------------- input ---------------- */
  window.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(k)) {
      if (state.mode === "playing") e.preventDefault();
    }
    if (k === "p" || k === "P" || k === "Escape") {
      if (!overlay.hidden && state.mode === "paused") {
        togglePause();
        return;
      }
      if (state.mode === "playing" || state.mode === "paused") {
        e.preventDefault();
        togglePause();
      }
      return;
    }
    if (k === " " || k === "Spacebar") {
      if (state.mode === "playing") {
        e.preventDefault();
        honk();
      }
      return;
    }
    if (k === "Enter" && !overlay.hidden) {
      const ae = document.activeElement;
      if (ae && (ae.tagName === "BUTTON" || ae.tagName === "A")) return;
      e.preventDefault();
      if (state.mode === "intermission") {
        hideOverlay();
        state.waveTimer = 0;
      } else if (state.mode === "idle" || state.mode === "won" || state.mode === "lost") startGame();
      else if (state.mode === "paused") togglePause();
      return;
    }
    keys.add(k);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key));
  window.addEventListener("blur", () => keys.clear());

  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * W;
    pointer.y = ((e.clientY - r.top) / r.height) * H;
  }
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    pointer.active = true;
    pointerPos(e);
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (pointer.active) pointerPos(e);
  });
  canvas.addEventListener("pointerup", () => { pointer.active = false; });
  canvas.addEventListener("pointercancel", () => { pointer.active = false; });

  honkBtn.addEventListener("click", honk);
  pauseBtn.addEventListener("click", () => {
    if (state.mode === "playing" || state.mode === "paused") togglePause();
  });
  startBtn.addEventListener("click", () => {
    if (state.mode === "paused") togglePause();
    else if (state.mode === "intermission") {
      hideOverlay();
      state.waveTimer = 0;
    } else startGame();
  });
  restartBtn.addEventListener("click", () => {
    hideOverlay();
    startGame();
  });

  soundBtn.addEventListener("click", () => {
    save.sound = !save.sound;
    soundBtn.setAttribute("aria-pressed", String(save.sound));
    soundBtn.textContent = save.sound ? "🔊 Sound" : "🔇 Muted";
    persist();
  });
  soundBtn.setAttribute("aria-pressed", String(save.sound));
  soundBtn.textContent = save.sound ? "🔊 Sound" : "🔇 Muted";

  $$(".up").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.up;
      if (!canShop()) {
        shopMsg.textContent = "Finish the wave first — shopping opens between waves.";
        return;
      }
      if (key === "heal") {
        if (state.mode === "lost") { shopMsg.textContent = "Star snacks are for between waves — retry first."; return; }
        if (save.points < 15) { shopMsg.textContent = "Not enough points. Star snacks cost 15."; return; }
        if (!state.player || state.player.hp >= state.player.maxHp - 0.5) { shopMsg.textContent = "Health is already full."; return; }
        save.points -= 15;
        state.player.hp = state.player.maxHp;
        persist();
        shopMsg.textContent = "Star snack eaten. Health refilled.";
        beep(680, 0.15, "sine", 0.05);
        paintShop();
        return;
      }
      const cost = costs()[key];
      if (save.points < cost) {
        shopMsg.textContent = "Not enough points. That upgrade costs " + cost + ".";
        return;
      }
      save.points -= cost;
      save.levels[key] += 1;
      if (state.player && key === "health") {
        const s = stats();
        state.player.maxHp = s.maxHp;
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 22);
      }
      persist();
      const labels = { damage: "Sharper beak", health: "Thicker feathers", speed: "Rocket boots" };
      shopMsg.textContent = labels[key] + " is now level " + save.levels[key] + ".";
      beep(880, 0.12, "triangle", 0.05);
      paintShop();
    });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.mode === "playing") togglePause("stay");
  });

  /* ---------------- boot ---------------- */
  pauseBtn.setAttribute("aria-pressed", "false");
  resetRun();
  paintShop();
  showOverlay(
    "MISSION 01",
    "Protect Featherfall",
    "Fly with arrow keys, WASD, or drag. Chicken Nugget auto-fires. Space or HONK blasts everything nearby. Survive 8 waves of banana animals.",
    "▶ Start mission"
  );
  waveOut.textContent = "1 / 8";
  hpOut.textContent = String(stats().maxHp);
})();