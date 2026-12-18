/* ============================================================
   JAY B. — Banana Goose Empire
   Theme, music, lightbox, print, arcade games.
   ============================================================ */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, val) { try { localStorage.setItem(key, val); } catch { /* ignore */ } },
    del(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } }
  };

  /* ---------------- theme ---------------- */

  const themeBtn = $("#themeBtn");
  const themeIcon = $("#themeIcon");
  const mqDark = window.matchMedia("(prefers-color-scheme: dark)");

  const resolvedTheme = () =>
    document.documentElement.dataset.theme || (mqDark.matches ? "dark" : "light");

  function paintTheme() {
    const theme = resolvedTheme();
    const dark = theme === "dark";
    themeIcon.textContent = dark ? "☾" : "☀";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }

  paintTheme();

  themeBtn.addEventListener("click", () => {
    const next = resolvedTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    store.set("jb-theme", next);
    paintTheme();
  });

  mqDark.addEventListener("change", () => {
    if (store.get("jb-theme")) return;
    document.documentElement.dataset.theme = mqDark.matches ? "dark" : "light";
    paintTheme();
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== "jb-theme") return;
    if (event.newValue) document.documentElement.dataset.theme = event.newValue;
    else delete document.documentElement.dataset.theme;
    paintTheme();
  });

  /* ---------------- music ---------------- */

  const track = $("#track");
  const musicBtn = $("#musicBtn");
  const musicIcon = $("#musicIcon");
  const nowPlaying = $("#nowPlaying");
  const playBtn = $("#playBtn");
  const tracks = ["./media/music.mp3"];
  let trackIndex = Number(store.get("jb-track")) || 0;
  if (trackIndex >= tracks.length) trackIndex = 0;
  track.src = tracks[trackIndex];

  function musicLabel() {
    const playing = !track.paused;
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.setAttribute("aria-label", playing ? "Pause the walk-up song" : "Play the walk-up song");
    musicIcon.textContent = playing ? "❚❚" : "♪";
    nowPlaying.textContent = playing ? "♪ Der" : "music off";
    if (playBtn) {
      playBtn.setAttribute("aria-pressed", String(playing));
      playBtn.textContent = playing ? "❚❚ Pause music" : "▶ Play “Der”";
    }
  }

  async function playMusic() {
    let blocked = false;
    try {
      await track.play();
      store.set("jb-music", "on");
    } catch {
      blocked = true;
    }
    musicLabel();
    if (blocked) nowPlaying.textContent = "press play";
  }

  function pauseMusic() {
    track.pause();
    store.set("jb-music", "off");
    musicLabel();
  }

  function toggleMusic() {
    if (track.paused) playMusic(); else pauseMusic();
  }

  musicBtn.addEventListener("click", toggleMusic);
  if (playBtn) playBtn.addEventListener("click", toggleMusic);

  track.addEventListener("play", musicLabel);
  track.addEventListener("pause", musicLabel);

  track.addEventListener("ended", () => {
    if (tracks.length > 1) {
      trackIndex = (trackIndex + 1) % tracks.length;
      store.set("jb-track", String(trackIndex));
      track.src = tracks[trackIndex];
      playMusic();
    } else {
      playMusic();
    }
  });

  if (store.get("jb-music") === "on") playMusic();
  musicLabel();

  /* ---------------- lightbox ---------------- */

  const lightbox = $("#lightbox");
  const lbImg = $("#lbImg");
  const lbCap = $("#lbCap");
  const lbClose = $("#lbClose");
  let lbInvoker = null;

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-lightbox]");
    if (!trigger) return;
    const img = trigger.querySelector("img");
    lbImg.src = trigger.dataset.lightbox;
    lbImg.alt = img ? img.alt : "";
    lbCap.textContent = trigger.dataset.caption || "";
    lbInvoker = trigger;
    lightbox.showModal();
  });

  lbClose.addEventListener("click", () => lightbox.close());
  lightbox.addEventListener("click", (event) => {
    if (event.target !== lightbox) return;
    const r = lightbox.getBoundingClientRect();
    const outside = event.clientX < r.left || event.clientX > r.right ||
      event.clientY < r.top || event.clientY > r.bottom;
    if (outside) lightbox.close();
  });
  lightbox.addEventListener("close", () => {
    if (lbInvoker) lbInvoker.focus({ preventScroll: true });
    lbInvoker = null;
  });

  /* ---------------- print ---------------- */

  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-print]");
    if (!btn) return;
    const imageUrl = new URL(btn.dataset.print, location.href).href;
    const html =
      `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Rat coloring page — Jay B.</title>` +
      `<style>@page{margin:12mm}body{margin:0;display:grid;place-items:center;min-height:100vh;font-family:Verdana,sans-serif}` +
      `img{max-width:100%;max-height:92vh}h1{font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin:0 0 8px}</style></head>` +
      `<body><div><h1>Rat coloring page — Jay B.</h1><img alt="Printable ugly rat coloring page" src="${imageUrl}"></div>` +
      `<script>addEventListener('load',()=>setTimeout(()=>print(),350))<\/script></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    if (!/^blob:/.test(url)) return;
    // pi-lens-ignore: no-open-redirect-js -- blob: URL built locally from a fixed template
    const win = window.open(url, "_blank", "width=900,height=1000");
    if (!win) { URL.revokeObjectURL(url); return; }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });

  /* ---------------- soccer ---------------- */

  const goalsEl = $("#goals");
  const pitch = $("#pitch");
  const soccerScore = $(".soccer-score");
  let goals = 0;
  let passTo = null;

  function soccerMsg(text) {
    if (!soccerScore) return;
    soccerScore.replaceChildren(
      document.createTextNode("Goals: "),
      goalsEl,
      document.createTextNode(`. ${text}`)
    );
  }

  $$(".kid").forEach((kid) => {
    kid.addEventListener("click", () => {
      const name = kid.id === "niam" ? "Niam" : "Henrick";
      if (passTo === kid.id) {
        kid.classList.add("shooting");
        setTimeout(() => kid.classList.remove("shooting"), 300);
        if (Math.random() < 0.72) {
          goals += 1;
          goalsEl.textContent = String(goals);
          soccerMsg(Math.random() < 0.5 ? `GOAL! ${name} buries it top corner. 🥅` : `GOAL! ${name} slots it past the keeper. ⚽`);
          passTo = null;
        } else {
          soccerMsg(`Saved! ${name} hit it straight at the keeper. Tap a friend to try again.`);
          passTo = null;
        }
      } else {
        passTo = kid.id;
        soccerMsg(`Passed to ${name}. Tap ${name} again to shoot.`);
        kid.focus({ preventScroll: true });
      }
    });
  });

  pitch?.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".kid")) return;
    soccerMsg("Out of play. Tap Niam or Henrick.");
    passTo = null;
  });

  /* ---------------- game 1: goose vs gator ---------------- */

  const canvas = $("#g1canvas");
  const ctx = canvas.getContext("2d");
  const g1overlay = $("#g1overlay");
  const g1ovTitle = $("#g1ovtitle");
  const g1ovtext = $("#g1ovtext");
  const g1start = $("#g1start");
  const g1restart = $("#g1restart");
  const g1scoreEl = $("#g1score");
  const g1waveEl = $("#g1wave");
  const g1livesEl = $("#g1lives");

  const W = canvas.width;
  const H = canvas.height;

  const G1 = {
    state: "idle",
    score: 0,
    wave: 1,
    lives: 5,
    left: 0,
    spawnTimer: 0,
    spawnGap: 900,
    gators: [],
    slashes: [],
    bits: [],
    player: { x: 92, y: H / 2, targetY: H / 2, swing: 0 },
    keys: { up: false, down: false },
    last: 0,
    raf: 0,
    banner: 0,
    pointer: false
  };

  const MAX_WAVE = 5;

  function g1Hud() {
    g1scoreEl.textContent = String(G1.score);
    g1waveEl.textContent = String(G1.wave);
    g1livesEl.textContent = "♥".repeat(Math.max(0, G1.lives)) || "—";
  }

  function g1Overlay(kicker, title, text, btn) {
    g1overlay.hidden = false;
    g1overlay.querySelector(".ov-kicker").textContent = kicker;
    g1ovTitle.textContent = title;
    g1ovtext.textContent = text;
    g1start.textContent = btn;
  }

  function resetG1() {
    G1.score = 0;
    G1.wave = 1;
    G1.lives = 5;
    G1.left = 0;
    G1.spawnTimer = 0;
    G1.gators = [];
    G1.slashes = [];
    G1.bits = [];
    G1.player.y = H / 2;
    G1.player.targetY = H / 2;
    G1.player.swing = 0;
    G1.banner = 0;
    g1Hud();
  }

  function startG1() {
    resetG1();
    G1.state = "playing";
    G1.spawnGap = 1000;
    G1.left = 3;
    g1overlay.hidden = true;
    canvas.focus({ preventScroll: true });
    g1lastStart();
  }

  function spawnG1() {
    const speed = 62 + G1.wave * 10;
    G1.gators.push({
      x: W + 40 + Math.random() * 120,
      y: 40 + Math.random() * (H - 90),
      r: 20 + Math.random() * 8,
      speed: speed + Math.random() * 22,
      wob: Math.random() * 6,
      dead: false
    });
  }

  function swing() {
    if (G1.state !== "playing" || G1.player.swing > 0) return;
    G1.player.swing = 0.24;
    G1.slashes.push({ x: G1.player.x + 40, y: G1.player.y, t: 0.24 });
  }

  function moveBy(dy) {
    G1.player.targetY = clamp(G1.player.targetY + dy, 42, H - 42);
  }

  function onG1Key(e) {
    if (G1.state !== "playing") return;
    const k = e.key;
    if (k === " " || k === "Spacebar" || k === "Enter") { e.preventDefault(); swing(); return; }
    if (["ArrowUp", "w", "W"].includes(k)) { e.preventDefault(); moveBy(-52); return; }
    if (["ArrowDown", "s", "S"].includes(k)) { e.preventDefault(); moveBy(52); }
  }

  window.addEventListener("keydown", (e) => {
    if (!g1Visible()) return;
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (["INPUT", "TEXTAREA", "BUTTON", "A", "SUMMARY", "SELECT"].includes(tag)) return;
    onG1Key(e);
  });

  function g1Visible() {
    const r = canvas.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (G1.state !== "playing") return;
    canvas.setPointerCapture(e.pointerId);
    G1.pointer = true;
    const rect = canvas.getBoundingClientRect();
    G1.player.targetY = clamp(((e.clientY - rect.top) / rect.height) * H, 42, H - 42);
    swing();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!G1.pointer || G1.state !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    G1.player.targetY = clamp(((e.clientY - rect.top) / rect.height) * H, 42, H - 42);
  });

  ["pointerup", "pointercancel", "pointerleave"].forEach((type) =>
    canvas.addEventListener(type, () => { G1.pointer = false; })
  );

  function resumeG1() {
    if (G1.state !== "paused") return;
    G1.state = "playing";
    g1overlay.hidden = true;
    g1lastStart();
  }

  function g1lastStart() {
    G1.last = performance.now();
    cancelAnimationFrame(G1.raf);
    G1.raf = requestAnimationFrame(loopG1);
  }

  g1start.addEventListener("click", () => {
    if (G1.state === "paused") resumeG1();
    else startG1();
  });
  g1restart.addEventListener("click", startG1);

  function popBits(x, y, color) {
    for (let i = 0; i < 10; i++) {
      G1.bits.push({
        x, y,
        vx: -40 + Math.random() * 180,
        vy: -130 + Math.random() * 160,
        life: 0.55,
        color
      });
    }
  }

  function drawGoose() {
    const p = G1.player;
    const y = p.y;
    ctx.save();
    ctx.translate(p.x, y);

    // shield
    ctx.fillStyle = "#f6c400";
    ctx.strokeStyle = "#12100e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(-6, 6, 26, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#12100e";
    ctx.beginPath();
    ctx.arc(-6, 6, 9, 0, Math.PI * 2);
    ctx.fill();

    // body
    ctx.fillStyle = "#ffe873";
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 38, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // neck + head
    ctx.beginPath();
    ctx.ellipse(20, -26, 12, 24, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(30, -46, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // beak
    ctx.fillStyle = "#f08a00";
    ctx.beginPath();
    ctx.moveTo(42, -48);
    ctx.lineTo(60, -42);
    ctx.lineTo(42, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // eye
    ctx.fillStyle = "#12100e";
    ctx.beginPath();
    ctx.arc(34, -50, 3, 0, Math.PI * 2);
    ctx.fill();

    // crown
    ctx.fillStyle = "#ffd60a";
    ctx.beginPath();
    ctx.moveTo(18, -62);
    ctx.lineTo(24, -74);
    ctx.lineTo(31, -63);
    ctx.lineTo(38, -74);
    ctx.lineTo(43, -60);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // sword
    const swingT = G1.player.swing > 0 ? 1 - G1.player.swing / 0.24 : 0;
    const angle = -0.8 + Math.sin(swingT * Math.PI) * 1.9;
    ctx.save();
    ctx.translate(14, 8);
    ctx.rotate(angle);
    ctx.fillStyle = "#d7dbe0";
    ctx.beginPath();
    ctx.rect(0, -5, 62, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8a5a00";
    ctx.fillRect(-14, -4, 16, 8);
    ctx.strokeRect(-14, -4, 16, 8);
    ctx.restore();

    ctx.restore();
  }

  function drawGator(g) {
    ctx.save();
    ctx.translate(g.x, g.y + Math.sin(g.x / 40 + g.wob) * 4);
    ctx.strokeStyle = "#12100e";
    ctx.lineWidth = 4;

    ctx.fillStyle = "#69a83c";
    ctx.beginPath();
    ctx.ellipse(0, 0, g.r + 14, g.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // back scutes
    ctx.fillStyle = "#3f7a25";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 12 - 6, -g.r + 2);
      ctx.lineTo(i * 12, -g.r - 10);
      ctx.lineTo(i * 12 + 6, -g.r + 2);
      ctx.closePath();
      ctx.fill();
    }

    // snout to the left
    ctx.fillStyle = "#8bc34a";
    ctx.beginPath();
    ctx.ellipse(-g.r - 16, 2, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // teeth
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-g.r - 26 + i * 7, 6);
      ctx.lineTo(-g.r - 23 + i * 7, 13);
      ctx.lineTo(-g.r - 20 + i * 7, 6);
      ctx.closePath();
      ctx.fill();
    }

    // eye
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(-g.r + 4, -12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#12100e";
    ctx.beginPath();
    ctx.arc(-g.r + 2, -12, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // banana hat
    ctx.fillStyle = "#ffd60a";
    ctx.beginPath();
    ctx.moveTo(-g.r - 6, -g.r - 2);
    ctx.quadraticCurveTo(-g.r + 10, -g.r - 28, -g.r + 30, -g.r - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawG1() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#cdefff");
    sky.addColorStop(0.6, "#e8f9d8");
    sky.addColorStop(1, "#a9ce74");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // river on the left
    ctx.fillStyle = "#6fc3e8";
    ctx.fillRect(0, 0, 26, H);
    ctx.fillStyle = "#4fa9d1";
    for (let y = 0; y < H; y += 26) ctx.fillRect(0, y, 26, 12);

    // banana palms along the back
    ctx.strokeStyle = "#2f5d1a";
    ctx.fillStyle = "#3f7a25";
    for (let x = 60; x < W; x += 140) {
      ctx.fillRect(x, H - 78, 8, 78);
      for (let a = -0.9; a <= 0.9; a += 0.45) {
        ctx.save();
        ctx.translate(x + 4, H - 78);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -26, 10, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.fillStyle = "#8cad4d";
    ctx.fillRect(26, H - 40, W, 40);

    G1.gators.forEach(drawGator);

    G1.slashes.forEach((s) => {
      const p = 1 - s.t / 0.24;
      ctx.strokeStyle = `rgba(255,255,255,${1 - p})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 66, -1.25 + p * 0.4, 0.7 + p * 0.4);
      ctx.stroke();
    });

    G1.bits.forEach((b) => {
      ctx.globalAlpha = clamp(b.life / 0.55, 0, 1);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, 5, 5);
      ctx.globalAlpha = 1;
    });

    drawGoose();

    if (G1.banner > 0) {
      ctx.fillStyle = "rgba(18,16,14,.78)";
      ctx.fillRect(W / 2 - 160, H / 2 - 42, 320, 84);
      ctx.fillStyle = "#ffd60a";
      ctx.font = "bold 30px Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`WAVE ${G1.wave}`, W / 2, H / 2 + 10);
      ctx.textAlign = "start";
    }
  }

  function updateG1(dt) {
    if (G1.state !== "playing") return;
    const p = G1.player;
    p.y += (p.targetY - p.y) * clamp(dt * 12, 0, 1);
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);

    if (G1.banner > 0) G1.banner -= dt;

    if (G1.left > 0) {
      G1.spawnTimer -= dt * 1000;
      if (G1.spawnTimer <= 0) {
        spawnG1();
        G1.left -= 1;
        G1.spawnTimer = G1.spawnGap;
      }
    }

    const reach = p.swing > 0.05;
    G1.gators.forEach((g) => {
      g.x -= g.speed * dt;
      if (reach && !g.dead && g.x > p.x - 10 && g.x < p.x + 132 && Math.abs(g.y - p.y) < 96) {
        g.dead = true;
        G1.score += 10 * G1.wave;
        g1Hud();
        popBits(g.x, g.y, "#ffd60a");
      }
      if (!g.dead && g.x < 34) {
        g.dead = true;
        G1.lives -= 1;
        g1Hud();
        popBits(30, g.y, "#ff5252");
        if (G1.lives <= 0) loseG1();
      }
    });
    G1.gators = G1.gators.filter((g) => !g.dead);

    G1.slashes.forEach((s) => { s.t -= dt; });
    G1.slashes = G1.slashes.filter((s) => s.t > 0);

    G1.bits.forEach((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 320 * dt;
      b.life -= dt;
    });
    G1.bits = G1.bits.filter((b) => b.life > 0);

    if (G1.left === 0 && G1.gators.length === 0 && G1.banner <= 0) {
      if (G1.wave >= MAX_WAVE) {
        winG1();
      } else {
        G1.wave += 1;
        G1.spawnGap = Math.max(900, 1500 - G1.wave * 110);
        G1.left = 2 + G1.wave * 2;
        G1.spawnTimer = 900;
        G1.banner = 1.2;
        g1Hud();
      }
    }
  }

  function endG1(state, title, text, btn) {
    G1.state = state;
    G1.overlayInfo = { title, text, btn };
    const kicker = state === "won" ? "The bank holds" : "Feathers everywhere";
    g1Overlay(kicker, title, text, btn);
  }

  function loseG1() {
    cancelAnimationFrame(G1.raf);
    endG1("lost", "Overrun", `The gators got past you with ${G1.score} points. The general wants a word.`, "Try again");
  }

  function winG1() {
    cancelAnimationFrame(G1.raf);
    endG1("won", "Bank held!", `${G1.score} points across five waves. The bananas are safe. For now.`, "Play again");
  }

  function loopG1(now) {
    const dt = Math.min(0.05, (now - G1.last) / 1000);
    G1.last = now;
    if (!document.hidden) {
      updateG1(dt);
      drawG1();
    }
    if (G1.state === "playing") G1.raf = requestAnimationFrame(loopG1);
  }

  drawG1();
  g1Hud();
  g1Overlay("Wave defence", "Hold the bank", "Five waves of gators. One very brave goose general.", "Start");

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && G1.state === "playing") {
      G1.state = "paused";
      cancelAnimationFrame(G1.raf);
      g1Overlay("Paused", "Still there?", "The gators are waiting. They are not patient.", "Resume");
    }
  });

  /* ---------------- game 2: Monopoly Money ---------------- */

  const board = $("#g2board");
  const rollBtn = $("#g2roll");
  const g2die = $("#g2die");
  const g2coins = $("#g2coins");
  const g2aiEl = $("#g2ai");
  const g2status = $("#g2status");
  const g2restart = $("#g2restart");

  const TILES = [
    { name: "GO · +2", type: "special", value: 2 },
    { name: "Banana Blvd", type: "prop", price: 6 },
    { name: "Peel Plaza", type: "prop", price: 7 },
    { name: "Chance", type: "special", chance: true },
    { name: "Goose Gate", type: "prop", price: 8 },
    { name: "Gator Gulch", type: "prop", price: 9 },
    { name: "Detention", type: "special", value: -3 },
    { name: "Free Bananas", type: "special", value: 4 },
    { name: "Coconut Court", type: "prop", price: 10 },
    { name: "Chance", type: "special", chance: true },
    { name: "Monkey Market", type: "prop", price: 11 },
    { name: "Rent Row", type: "prop", price: 9 },
    { name: "Tax Office", type: "special", value: -5 },
    { name: "Vine Street", type: "prop", price: 12 },
    { name: "Banana Bank · +6", type: "special", value: 6 },
    { name: "BANANA HOUSE · lap +10", type: "special", value: 10 }
  ];

  const CHANCES = [
    { text: "Found a peel in the sofa. +3", delta: 3 },
    { text: "Dropped a coin in the drain. −3", delta: -3 },
    { text: "Sold a very rare banana. +5", delta: 5 },
    { text: "Fined for honking at a gator. −4", delta: -4 }
  ];

  const G2 = {
    state: "idle",
    you: { pos: 0, coins: 20, token: "🪿" },
    ai: { pos: 0, coins: 20, token: "🐊" },
    owners: Array(TILES.length).fill(null),
    turn: "you",
    busy: false,
    tiles: [],
    raf: 0,
    timers: [],
    gen: 0
  };

  function clearG2Timers() {
    G2.timers.forEach((id) => clearTimeout(id));
    G2.timers = [];
    G2.gen += 1;
  }

  function g2Later(fn, ms) {
    const gen = G2.gen;
    const id = setTimeout(() => {
      if (gen !== G2.gen) return;
      G2.timers = G2.timers.filter((t) => t !== id);
      fn();
    }, ms);
    G2.timers.push(id);
    return id;
  }

  function buildBoard() {
    board.replaceChildren();
    G2.tiles = TILES.map((tile, i) => {
      const el = document.createElement("div");
      el.className = "tile" + (tile.type === "special" ? " tile-special" : "");
      el.dataset.index = String(i);
      const name = document.createElement("span");
      name.textContent = tile.name;
      const price = document.createElement("span");
      price.className = "tile-price";
      price.textContent = tile.type === "prop" ? `${tile.price} coins` : "";
      const tokens = document.createElement("span");
      tokens.className = "tile-tokens";
      el.append(name, price, tokens);
      board.append(el);
      return el;
    });
    paintBoard();
  }

  function paintBoard() {
    G2.tiles.forEach((el, i) => {
      el.classList.toggle("tile-owned", G2.owners[i] === "you");
      el.classList.toggle("tile-ai", G2.owners[i] === "ai");
      el.classList.toggle("tile-active", G2.you.pos === i || G2.ai.pos === i);
      el.querySelector(".tile-tokens").textContent =
        (G2.you.pos === i ? G2.you.token : "") + (G2.ai.pos === i ? G2.ai.token : "");
    });
    g2coins.textContent = String(G2.you.coins);
    g2aiEl.textContent = String(G2.ai.coins);
  }

  function say(text) {
    g2status.textContent = text;
  }

  function resetG2() {
    cancelAnimationFrame(G2.raf);
    clearG2Timers();
    G2.state = "playing";
    G2.you = { pos: 0, coins: 20, token: "🪿" };
    G2.ai = { pos: 0, coins: 20, token: "🐊" };
    G2.owners = Array(TILES.length).fill(null);
    G2.turn = "you";
    G2.busy = false;
    g2die.textContent = "?";
    buildBoard();
    say("You go first. Roll, land, buy. 60 coins wins.");
    rollBtn.disabled = false;
  }

  function endG2(won, why) {
    clearG2Timers();
    G2.state = won ? "won" : "lost";
    G2.busy = false;
    rollBtn.disabled = true;
    const title = won ? "You own the block 🍌" : "Cleaned out 🐊";
    say(`${title} — ${why} Press Restart to play again.`);
    g2die.textContent = won ? "🍌" : "💸";
    document.title = won ? "YOU WIN — Banana Goose Empire" : "YOU LOSE — Banana Goose Empire";
    setTimeout(() => { document.title = "JAY B. — Banana Goose Empire"; }, 6000);
  }

  function rollDice() {
    return 1 + Math.floor(Math.random() * 6);
  }

  function movePlayer(who, steps) {
    const p = G2[who];
    p.pos += steps;
    let lapped = false;
    if (p.pos >= TILES.length) {
      p.pos -= TILES.length;
      p.coins += 10;
      lapped = true;
    }
    return lapped;
  }

  function resolveTile(who) {
    const p = G2[who];
    const tile = TILES[p.pos];
    const label = who === "you" ? "You" : "The gator";

    if (tile.type === "special") {
      if (tile.chance) {
        const pick = CHANCES[Math.floor(Math.random() * CHANCES.length)];
        p.coins += pick.delta;
        return `Chance: ${pick.text}`;
      }
      if (tile.value > 0) {
        p.coins += tile.value;
        return `${label} hit ${tile.name.split(" ·")[0]} (+${tile.value}).`;
      }
      p.coins += tile.value;
      return `${label} hit ${tile.name} (${tile.value}).`;
    }

    const owner = G2.owners[p.pos];
    if (owner === who) return `${label} already own ${tile.name}. Nice.`;
    if (owner) {
      const rent = Math.max(2, Math.ceil(tile.price / 2));
      p.coins -= rent;
      G2[owner].coins += rent;
      return `${label} paid ${rent} rent to the ${owner === "you" ? "goose" : "gator"} for ${tile.name}.`;
    }
    if (p.coins >= tile.price) {
      p.coins -= tile.price;
      G2.owners[p.pos] = who;
      return `${label} bought ${tile.name} for ${tile.price}.`;
    }
    return `${label} can’t afford ${tile.name} (${tile.price}).`;
  }

  function spendCheck() {
    if (G2.you.coins <= 0) { endG2(false, "you ran out of banana money."); return true; }
    if (G2.ai.coins <= 0) { endG2(true, "the gator went broke."); return true; }
    if (G2.you.coins >= 60) { endG2(true, "you reached 60 coins."); return true; }
    if (G2.ai.coins >= 60) { endG2(false, "the gator reached 60 coins first."); return true; }
    return false;
  }

  function takeTurn(who) {
    if (G2.state !== "playing" || G2.busy) return;
    G2.busy = true;
    const die = rollDice();
    g2die.textContent = String(die);
    const lapped = movePlayer(who, die);
    paintBoard();
    const rolled = `${who === "you" ? "You" : "The gator"} rolled ${die}.${lapped ? " Passed GO, +10." : ""}`;
    const outcome = resolveTile(who);
    say(`${rolled} ${outcome}`);
    paintBoard();

    g2Later(() => {
      G2.busy = false;
      if (G2.state !== "playing") return;
      if (spendCheck()) return;
      G2.turn = who === "you" ? "ai" : "you";
      paintBoard();
      if (G2.turn === "ai") {
        say(`${rolled} ${outcome} Gator’s turn…`);
        g2Later(() => { if (G2.state === "playing" && G2.turn === "ai") aiTurn(); }, 650);
      } else {
        say(`${rolled} ${outcome} Your turn — roll!`);
      }
    }, 550);
  }

  function aiTurn() {
    takeTurn("ai");
  }

  rollBtn.addEventListener("click", () => {
    if (G2.state !== "playing") resetG2();
    if (G2.turn !== "you" || G2.busy) return;
    takeTurn("you");
  });

  g2restart.addEventListener("click", resetG2);

  window.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.key !== "Spacebar") return;
    const r = board.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (["INPUT", "TEXTAREA", "BUTTON"].includes(tag)) return;
    if (document.activeElement === canvas) return;
    const canRoll = G2.state !== "playing" || (G2.turn === "you" && !G2.busy);
    if (!canRoll) return;
    e.preventDefault();
    if (G2.state !== "playing") resetG2();
    if (G2.turn === "you" && !G2.busy) takeTurn("you");
  });

  buildBoard();
  say("Press roll to start. You are the goose. 🪿");
})();