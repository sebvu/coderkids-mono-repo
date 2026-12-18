/* ============================================================
   JAY B. — Future Field
   Theme, walk-up music, lightbox, print, sports games,
   first-year wizard wing, rat lab, and classic arcade.
   ============================================================ */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);

  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, val) { try { localStorage.setItem(key, val); } catch { /* ignore */ } }
  };

  const isInteractive = () => {
    const el = document.activeElement;
    if (!el) return false;
    return ["INPUT", "TEXTAREA", "BUTTON", "A", "SUMMARY", "SELECT"].includes(el.tagName);
  };

  const onScreen = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };

  function bindHold(btn, setHeld, step) {
    if (!btn) return;
    btn.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      setHeld(true);
      step();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) =>
      btn.addEventListener(type, () => setHeld(false))
    );
    btn.addEventListener("click", (event) => {
      if (event.detail === 0) step();
    });
  }

  function overlayApi(overlay, startBtn) {
    const kicker = overlay?.querySelector(".ov-kicker");
    const title = overlay?.querySelector(".ov-title");
    const text = overlay?.querySelector(".ov-text");
    return {
      show(k, t, x, btnText) {
        if (!overlay) return;
        overlay.hidden = false;
        if (kicker) kicker.textContent = k;
        if (title) title.textContent = t;
        if (text) text.textContent = x;
        if (startBtn && btnText) startBtn.textContent = btnText;
      },
      hide() { if (overlay) overlay.hidden = true; }
    };
  }

  /* ---------------- theme ---------------- */

  const themeBtn = $("#themeBtn");
  const themeIcon = $("#themeIcon");
  const mqDark = window.matchMedia("(prefers-color-scheme: dark)");

  const resolvedTheme = () =>
    document.documentElement.dataset.theme || (mqDark.matches ? "dark" : "light");

  function paintTheme() {
    const dark = resolvedTheme() === "dark";
    if (themeIcon) themeIcon.textContent = dark ? "☾" : "☀";
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", String(dark));
      themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    }
  }

  paintTheme();

  themeBtn?.addEventListener("click", () => {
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
  const musicToggles = $$("[data-music-toggle]");

  function musicLabel() {
    if (!track) return;
    const playing = !track.paused;
    if (musicBtn) {
      musicBtn.setAttribute("aria-pressed", String(playing));
      musicBtn.setAttribute("aria-label", playing ? "Pause Enter the Thunder" : "Play Enter the Thunder");
    }
    if (musicIcon) musicIcon.textContent = playing ? "❚❚" : "♪";
    if (nowPlaying) nowPlaying.textContent = playing ? "♪ Enter the Thunder" : "music off";
    musicToggles.forEach((btn) => {
      if (btn === musicBtn) return;
      const playLabel = btn.dataset.labelPlay || "▶ Play “Enter the Thunder”";
      const pauseLabel = btn.dataset.labelPause || "❚❚ Pause “Enter the Thunder”";
      btn.setAttribute("aria-pressed", String(playing));
      btn.textContent = playing ? pauseLabel : playLabel;
    });
  }

  async function playMusic() {
    if (!track) return;
    let blocked = false;
    try {
      await track.play();
      store.set("jb-music", "on");
    } catch {
      blocked = true;
    }
    musicLabel();
    if (blocked && nowPlaying) nowPlaying.textContent = "press play";
  }

  function pauseMusic() {
    if (!track) return;
    track.pause();
    store.set("jb-music", "off");
    musicLabel();
  }

  function toggleMusic() {
    if (!track) return;
    if (track.paused) playMusic(); else pauseMusic();
  }

  musicBtn?.addEventListener("click", toggleMusic);
  musicToggles.forEach((btn) => {
    if (btn === musicBtn) return;
    btn.addEventListener("click", toggleMusic);
  });
  track?.addEventListener("play", musicLabel);
  track?.addEventListener("pause", musicLabel);
  track?.addEventListener("ended", () => { if (track) playMusic(); });
  if (track && store.get("jb-music") === "on") playMusic();
  musicLabel();

  /* ---------------- lightbox ---------------- */

  const lightbox = $("#lightbox");
  const lbImg = $("#lbImg");
  const lbCap = $("#lbCap");
  const lbTitle = $("#lbTitle");
  const lbClose = $("#lbClose");
  let lbInvoker = null;

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-lightbox]");
    if (!trigger || !lightbox || !lbImg) return;
    const img = trigger.querySelector("img");
    lbImg.src = trigger.dataset.lightbox;
    lbImg.alt = img ? img.alt : "";
    if (lbCap) lbCap.textContent = trigger.dataset.caption || "";
    if (lbTitle) lbTitle.textContent = trigger.dataset.title || "Full picture";
    lbInvoker = trigger;
    if (typeof lightbox.showModal === "function") lightbox.showModal();
    else lightbox.setAttribute("open", "");
  });

  lbClose?.addEventListener("click", () => {
    if (!lightbox) return;
    if (typeof lightbox.close === "function") lightbox.close();
    else lightbox.removeAttribute("open");
  });

  lightbox?.addEventListener("click", (event) => {
    if (event.target !== lightbox) return;
    const r = lightbox.getBoundingClientRect();
    const outside = event.clientX < r.left || event.clientX > r.right ||
      event.clientY < r.top || event.clientY > r.bottom;
    if (outside) {
      if (typeof lightbox.close === "function") lightbox.close();
      else lightbox.removeAttribute("open");
    }
  });

  lightbox?.addEventListener("close", () => {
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
      `<body><div><h1>Rat coloring page — Jay B.</h1><img alt="Printable rat coloring page" src="${imageUrl}"></div>` +
      `<script>addEventListener('load',()=>setTimeout(()=>print(),350))<\/script></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    if (!/^blob:/.test(url)) return;
    // pi-lens-ignore: no-open-redirect-js -- blob: URL built locally from a fixed template
    const win = window.open(url, "_blank", "width=900,height=1000");
    if (!win) { URL.revokeObjectURL(url); return; }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });

  /* ---------------- soccer: Niam & Henrick ---------------- */

  const goalsEl = $("#goals");
  const pitch = $("#pitch");
  const soccerScore = $(".soccer-score");
  let goals = 0;
  let passTo = null;

  function soccerMsg(text) {
    if (!soccerScore || !goalsEl) return;
    soccerScore.replaceChildren(
      document.createTextNode("Goals: "),
      goalsEl,
      document.createTextNode(`. ${text}`)
    );
  }

  let ball = null;
  if (pitch) {
    ball = document.createElement("div");
    ball.className = "ball";
    ball.setAttribute("aria-hidden", "true");
    ball.textContent = "⚽";
    pitch.append(ball);
  }

  function placeBall(kid) {
    if (!ball || !pitch || !kid) return;
    const x = kid.offsetLeft + kid.offsetWidth / 2;
    const y = pitch.clientHeight - (kid.offsetTop + kid.offsetHeight / 2);
    ball.style.left = `${x}px`;
    ball.style.bottom = `${clamp(y, 24, pitch.clientHeight - 24)}px`;
  }

  function resetBall() {
    if (!ball) return;
    ball.style.left = "50%";
    ball.style.bottom = "22px";
  }

  $$(".kid").forEach((kid) => {
    kid.addEventListener("click", () => {
      const name = kid.id === "niam" ? "Niam" : "Henrick";
      if (passTo === kid.id) {
        kid.classList.remove("is-ready");
        placeBall(kid);
        if (Math.random() < 0.72) {
          goals += 1;
          if (goalsEl) goalsEl.textContent = String(goals);
          soccerMsg(Math.random() < 0.5
            ? `GOAL! ${name} buries it in the top corner. 🥅`
            : `GOAL! ${name} slots it past the keeper. ⚽`);
          if (ball) {
            ball.style.left = "50%";
            ball.style.bottom = "28px";
          }
          setTimeout(resetBall, 650);
        } else {
          soccerMsg(`Saved! ${name} hit it straight at the keeper. Tap a friend to try again.`);
          setTimeout(resetBall, 450);
        }
        passTo = null;
      } else {
        passTo = kid.id;
        $$(".kid").forEach((k) => k.classList.toggle("is-ready", k === kid));
        placeBall(kid);
        soccerMsg(`Passed to ${name}. Tap ${name} again to shoot.`);
        kid.focus({ preventScroll: true });
      }
    });
  });

  pitch?.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".kid")) return;
    soccerMsg("Out of play. Tap Niam or Henrick.");
    passTo = null;
    $$(".kid").forEach((k) => k.classList.remove("is-ready"));
    resetBall();
  });

  /* ---------------- Platform 9¾ ---------------- */

  const platformCard = $("#platformCard");
  const platformRun = $("#platformRun");
  const platformStatus = $("#platformStatus");
  let barrierRuns = 0;

  platformRun?.addEventListener("click", () => {
    barrierRuns += 1;
    if (barrierRuns === 1) {
      platformCard?.classList.add("is-through");
      if (platformStatus) {
        platformStatus.textContent = "You run at the barrier — the wall ripples like a mint river and lets you through. Platform 9¾ unlocked!";
      }
      platformRun.textContent = "Run back through";
    } else {
      const messages = [
        "The barrier shimmers and lets you through again. The train is waiting.",
        "Mint sparks ripple across the wall. You are officially a Platform 9¾ regular.",
        "The barrier recognizes you now. Through you go, thunder and all."
      ];
      if (platformStatus) platformStatus.textContent = messages[(barrierRuns - 2) % messages.length];
    }
  });

  /* ---------------- Thunder Tennis ---------------- */

  const tennisCard = $("#tennisCard");
  const tennisCanvas = $("#tennisCanvas");
  const tctx = tennisCanvas ? tennisCanvas.getContext("2d") : null;
  const tennisOverlay = overlayApi($("#tennisOverlay"), $("#tennisStart"));
  const tennisHud = {
    rally: $("#tennisRally"), points: $("#tennisPoints"), opp: $("#tennisOpp")
  };
  const tennisStatus = $("#tennisStatus");

  const TW = tennisCanvas?.width || 900;
  const TH = tennisCanvas?.height || 480;

  const T = {
    state: "idle", points: 0, oppScore: 0, rally: 0,
    player: { y: TH / 2, target: TH / 2, swing: 0 },
    oppRacket: { y: TH / 2 },
    ball: { x: TW - 80, y: TH / 2, vx: 0, vy: 0, active: false },
    keys: { up: false, down: false },
    serveDelay: 0, swingCooldown: 0, last: 0, raf: 0
  };

  function tennisHudUpdate() {
    if (tennisHud.rally) tennisHud.rally.textContent = String(T.rally);
    if (tennisHud.points) tennisHud.points.textContent = String(T.points);
    if (tennisHud.opp) tennisHud.opp.textContent = String(T.oppScore);
  }

  function tennisSay(text) { if (tennisStatus) tennisStatus.textContent = text; }

  function tennisServe() {
    T.ball.x = TW - 80;
    T.ball.y = rand(70, TH - 70);
    const speed = 230 + T.points * 22 + T.rally * 8;
    T.ball.vx = -speed;
    T.ball.vy = rand(-130, 130);
    T.ball.active = true;
  }

  function resetTennis() {
    cancelAnimationFrame(T.raf);
    T.points = 0;
    T.oppScore = 0;
    T.rally = 0;
    T.player.y = TH / 2;
    T.player.target = TH / 2;
    T.player.swing = 0;
    T.oppRacket.y = TH / 2;
    T.ball.active = false;
    T.ball.x = TW - 80;
    T.ball.y = TH / 2;
    T.ball.vx = 0;
    T.ball.vy = 0;
    T.serveDelay = 0.35;
    T.swingCooldown = 0;
    T.keys.up = false;
    T.keys.down = false;
    tennisHudUpdate();
  }

  function tennisLoop(now) {
    const dt = Math.min(0.05, (now - T.last) / 1000);
    T.last = now;
    if (T.state === "playing") {
      updateTennis(dt);
      drawTennis();
      T.raf = requestAnimationFrame(tennisLoop);
    }
  }

  function startTennis() {
    resetTennis();
    T.state = "playing";
    if (tennisCard) tennisCard.dataset.state = "playing";
    tennisOverlay.hide();
    tennisSay("Serve incoming — move with ↑ ↓ or W S, and swing when the ball reaches your racket.");
    tennisCanvas?.focus({ preventScroll: true });
    T.last = performance.now();
    cancelAnimationFrame(T.raf);
    tennisServe();
    T.raf = requestAnimationFrame(tennisLoop);
    drawTennis();
  }

  function pauseTennis() {
    if (T.state !== "playing") return;
    T.state = "paused";
    if (tennisCard) tennisCard.dataset.state = "paused";
    cancelAnimationFrame(T.raf);
    tennisOverlay.show("Paused", "Take a breather", "The storm will wait. Resume when you're ready.", "Resume");
  }

  function endTennis(won, why) {
    cancelAnimationFrame(T.raf);
    T.state = won ? "won" : "lost";
    if (tennisCard) tennisCard.dataset.state = T.state;
    T.ball.active = false;
    tennisSay(`${won ? "Game!" : "Game over."} ${why}`);
    tennisOverlay.show(won ? "Match won" : "Match lost", won ? "Thunder tennis champion!" : "So close!", why, won ? "Play again" : "Try again");
    drawTennis();
  }

  function swingTennis() {
    if (T.state !== "playing") return;
    if (T.swingCooldown > 0) return;
    T.player.swing = 0.24;
    T.swingCooldown = 0.24;
    if (!T.ball.active) {
      tennisSay("Wait for the serve — stay ready.");
      return;
    }
    const dx = Math.abs(T.ball.x - 118);
    const dy = Math.abs(T.ball.y - T.player.y);
    if (dx < 82 && dy < 86) {
      T.points += 1;
      T.rally += 1;
      T.ball.vx = Math.abs(T.ball.vx) * 1.06 + 30;
      T.ball.vy = clamp((T.ball.y - T.player.y) * 2 + rand(-110, 110), -230, 230);
      T.ball.x = 140;
      tennisHudUpdate();
      if (T.points >= 5) {
        endTennis(true, "You returned five thunderbolts and took the court.");
        return;
      }
      tennisSay(`Returned! ${T.points}/5 points. Rally ${T.rally}.`);
    } else {
      tennisSay("Swing! Wait for the ball to reach your racket.");
    }
  }

  function updateTennis(dt) {
    const p = T.player;
    if (T.keys.up) p.target -= 320 * dt;
    if (T.keys.down) p.target += 320 * dt;
    p.target = clamp(p.target, 42, TH - 42);
    p.y += (p.target - p.y) * clamp(dt * 14, 0, 1);
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
    if (T.swingCooldown > 0) T.swingCooldown = Math.max(0, T.swingCooldown - dt);

    T.oppRacket.y += (T.ball.y - T.oppRacket.y) * clamp(dt * 4, 0, 1);
    T.oppRacket.y = clamp(T.oppRacket.y, 42, TH - 42);

    if (T.ball.active) {
      T.ball.x += T.ball.vx * dt;
      T.ball.y += T.ball.vy * dt;
      if (T.ball.y < 38) { T.ball.y = 38; T.ball.vy = Math.abs(T.ball.vy); }
      if (T.ball.y > TH - 38) { T.ball.y = TH - 38; T.ball.vy = -Math.abs(T.ball.vy); }

      if (T.ball.vx < 0 && T.ball.x < 58) {
        T.ball.active = false;
        T.oppScore += 1;
        T.rally = 0;
        tennisHudUpdate();
        if (T.oppScore >= 5) {
          endTennis(false, "The opponent slipped five past you. Next time, swing earlier.");
          return;
        }
        tennisSay(`Missed! Opponent ${T.oppScore}/5. Get ready for the next serve.`);
        T.serveDelay = 0.8;
      } else if (T.ball.vx > 0 && T.ball.x > TW - 44) {
        T.ball.active = false;
        T.serveDelay = 0.55;
      }
    } else if (T.serveDelay > 0) {
      T.serveDelay -= dt;
      if (T.serveDelay <= 0) tennisServe();
    }
  }

  function drawRacket(ctx, x, y, swing, color, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((swing > 0 ? Math.sin((1 - swing / 0.24) * Math.PI) * 0.5 : 0) * (flip ? -1 : 1));
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(94,234,212,0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-16, i * 10);
      ctx.lineTo(16, i * 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 8, -28);
      ctx.lineTo(i * 8, 28);
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(flip ? 14 : -14, 28);
    ctx.lineTo(flip ? 30 : -30, 50);
    ctx.stroke();
    ctx.restore();
  }

  function drawTennis() {
    if (!tctx) return;
    const ctx = tctx;
    const g = ctx.createLinearGradient(0, 0, 0, TH);
    g.addColorStop(0, "#062d28");
    g.addColorStop(0.55, "#0b4a41");
    g.addColorStop(1, "#0f766e");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TW, TH);

    // court glow
    const glow = ctx.createRadialGradient(TW / 2, TH / 2, 20, TW / 2, TH / 2, TW / 2);
    glow.addColorStop(0, "rgba(94,234,212,0.18)");
    glow.addColorStop(1, "rgba(94,234,212,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, TW, TH);

    // court lines
    ctx.strokeStyle = "rgba(232,255,250,0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 30, TW - 60, TH - 60);
    ctx.beginPath();
    ctx.moveTo(30, TH / 2);
    ctx.lineTo(TW - 30, TH / 2);
    ctx.stroke();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = "rgba(94,234,212,0.55)";
    ctx.beginPath();
    ctx.moveTo(TW / 2, 30);
    ctx.lineTo(TW / 2, TH - 30);
    ctx.stroke();
    ctx.setLineDash([]);

    // net posts
    ctx.fillStyle = "#fdba74";
    ctx.fillRect(TW / 2 - 4, 24, 8, 22);
    ctx.fillRect(TW / 2 - 4, TH - 46, 8, 22);

    drawRacket(ctx, 100, T.player.y, T.player.swing, "#5eead4", false);
    drawRacket(ctx, TW - 100, T.oppRacket.y, 0, "#fb7185", true);

    if (T.ball.active) {
      const bx = T.ball.x;
      const by = T.ball.y;
      const trail = ctx.createRadialGradient(bx, by, 2, bx, by, 34);
      trail.addColorStop(0, "rgba(254,240,138,0.95)");
      trail.addColorStop(0.4, "rgba(94,234,212,0.45)");
      trail.addColorStop(1, "rgba(94,234,212,0)");
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.arc(bx, by, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#062e2a";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(232,255,250,0.8)";
    ctx.font = "700 16px ui-monospace, monospace";
    ctx.fillText(`YOU ${T.points}`, 46, TH - 16);
    ctx.textAlign = "right";
    ctx.fillText(`${T.oppScore} OPP`, TW - 46, TH - 16);
    ctx.textAlign = "start";
  }

  $("#tennisStart")?.addEventListener("click", () => {
    if (T.state === "paused") {
      T.state = "playing";
      if (tennisCard) tennisCard.dataset.state = "playing";
      tennisOverlay.hide();
      T.last = performance.now();
      cancelAnimationFrame(T.raf);
      T.raf = requestAnimationFrame(tennisLoop);
    } else {
      startTennis();
    }
  });
  $("#tennisRestart")?.addEventListener("click", startTennis);
  $("#tennisSwing")?.addEventListener("click", swingTennis);
  bindHold($("#tennisUp"), (v) => { T.keys.up = v; }, () => { T.player.target = clamp(T.player.target - 42, 42, TH - 42); });
  bindHold($("#tennisDown"), (v) => { T.keys.down = v; }, () => { T.player.target = clamp(T.player.target + 42, 42, TH - 42); });

  tennisCanvas?.addEventListener("pointerdown", (event) => {
    if (T.state !== "playing") return;
    const rect = tennisCanvas.getBoundingClientRect();
    T.player.target = clamp(((event.clientY - rect.top) / rect.height) * TH, 42, TH - 42);
    swingTennis();
  });

  tennisCanvas?.addEventListener("pointermove", (event) => {
    if (T.state !== "playing" || event.pointerType === "mouse" && event.buttons === 0) return;
    const rect = tennisCanvas.getBoundingClientRect();
    T.player.target = clamp(((event.clientY - rect.top) / rect.height) * TH, 42, TH - 42);
  });

  window.addEventListener("keydown", (event) => {
    if (T.state !== "playing" || !onScreen(tennisCanvas) || isInteractive()) return;
    const k = event.key;
    if (["ArrowUp", "w", "W"].includes(k)) { event.preventDefault(); T.keys.up = true; return; }
    if (["ArrowDown", "s", "S"].includes(k)) { event.preventDefault(); T.keys.down = true; return; }
    if (k === " " || k === "Spacebar" || k === "Enter") { event.preventDefault(); swingTennis(); }
  });
  window.addEventListener("keyup", (event) => {
    const k = event.key;
    if (["ArrowUp", "w", "W"].includes(k)) T.keys.up = false;
    if (["ArrowDown", "s", "S"].includes(k)) T.keys.down = false;
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pauseTennis(); });

  drawTennis();

  /* ---------------- Rocket Baseball ---------------- */

  const baseballCard = $("#baseballCard");
  const baseballCanvas = $("#baseballCanvas");
  const bctx = baseballCanvas ? baseballCanvas.getContext("2d") : null;
  const baseballOverlay = overlayApi($("#baseballOverlay"), $("#baseballStart"));
  const baseballHud = {
    hits: $("#baseballHits"), strikes: $("#baseballStrikes"), homers: $("#baseballHomers")
  };
  const baseballStatus = $("#baseballStatus");
  const BW = baseballCanvas?.width || 900;
  const BH = baseballCanvas?.height || 480;

  const B = {
    state: "idle", hits: 0, strikes: 0, homers: 0,
    pitch: { active: false, t: 0, dur: 1.3, startX: 0, startY: 0, targetX: 0, targetY: 0, swung: false },
    swing: 0, ballFlight: 0, delay: 0, last: 0, raf: 0, stars: []
  };

  for (let i = 0; i < 46; i++) {
    B.stars.push({ x: rand(0, BW), y: rand(0, BH * 0.55), r: rand(0.8, 2.2), a: rand(0.3, 0.9) });
  }

  function baseballHudUpdate() {
    if (baseballHud.hits) baseballHud.hits.textContent = String(B.hits);
    if (baseballHud.strikes) baseballHud.strikes.textContent = String(B.strikes);
    if (baseballHud.homers) baseballHud.homers.textContent = String(B.homers);
  }

  function baseballSay(text) { if (baseballStatus) baseballStatus.textContent = text; }

  function baseballPitchPos() {
    const t = clamp(B.pitch.t, 0, 1);
    const x = lerp(B.pitch.startX, B.pitch.targetX, t);
    const y = lerp(B.pitch.startY, B.pitch.targetY, t) - Math.sin(t * Math.PI) * 34;
    return { x, y };
  }

  function startPitch() {
    B.pitch.active = true;
    B.pitch.t = 0;
    B.pitch.dur = rand(1.15, 1.5);
    B.pitch.startX = 820;
    B.pitch.startY = rand(110, 190);
    B.pitch.targetX = rand(330, 372);
    B.pitch.targetY = rand(245, 330);
    B.pitch.swung = false;
    B.swing = 0;
    B.ballFlight = 0;
  }

  function resetBaseball() {
    cancelAnimationFrame(B.raf);
    B.hits = 0;
    B.strikes = 0;
    B.homers = 0;
    B.pitch.active = false;
    B.pitch.t = 0;
    B.pitch.swung = false;
    B.swing = 0;
    B.ballFlight = 0;
    B.delay = 0.35;
    baseballHudUpdate();
  }

  function startBaseball() {
    resetBaseball();
    B.state = "playing";
    if (baseballCard) baseballCard.dataset.state = "playing";
    baseballOverlay.hide();
    baseballSay("Pitch incoming — wait for the ball to reach the glowing zone, then swing.");
    baseballCanvas?.focus({ preventScroll: true });
    B.last = performance.now();
    cancelAnimationFrame(B.raf);
    startPitch();
    B.raf = requestAnimationFrame(baseballLoop);
    drawBaseball();
  }

  function pauseBaseball() {
    if (B.state !== "playing") return;
    B.state = "paused";
    if (baseballCard) baseballCard.dataset.state = "paused";
    cancelAnimationFrame(B.raf);
    baseballOverlay.show("Paused", "Batter's box timeout", "The pitcher will wait. Resume when you're ready.", "Resume");
  }

  function endBaseball(won, why) {
    cancelAnimationFrame(B.raf);
    B.state = won ? "won" : "lost";
    if (baseballCard) baseballCard.dataset.state = B.state;
    B.pitch.active = false;
    baseballSay(`${won ? "Win!" : "Strike three."} ${why}`);
    baseballOverlay.show(won ? "Game won" : "Game over", won ? "Rocket Baseball hero!" : "Struck out", why, won ? "Play again" : "Try again");
    drawBaseball();
  }

  function baseballStrike(text) {
    B.strikes += 1;
    baseballHudUpdate();
    if (B.strikes >= 3) {
      endBaseball(false, "Three strikes and the inning is over. Keep your eye on the glowing zone.");
      return;
    }
    baseballSay(`${text} Strikes ${B.strikes}/3. Next pitch coming up.`);
    B.delay = 0.95;
  }

  function swingBaseball() {
    if (B.state !== "playing") return;
    if (B.swing > 0) return;
    B.swing = 0.26;
    if (!B.pitch.active) {
      baseballSay("Hold steady — wait for the next pitch.");
      return;
    }
    if (B.pitch.swung) return;
    B.pitch.swung = true;
    const t = B.pitch.t;
    const pos = baseballPitchPos();
    const inZone = pos.x >= 260 && pos.x <= 430 && pos.y >= 200 && pos.y <= 380;
    if (t >= 0.6 && t <= 1.02 && inZone) {
      B.hits += 1;
      const homer = t >= 0.82 && t <= 0.98;
      if (homer) B.homers += 1;
      B.pitch.active = false;
      B.ballFlight = 0.85;
      baseballHudUpdate();
      if (B.hits >= 5) {
        endBaseball(true, `You launched ${B.hits} hits, including ${B.homers} home run${B.homers === 1 ? "" : "s"}. The future league is yours.`);
        return;
      }
      baseballSay(homer
        ? `HOME RUN! That one needs a flight number. ${B.hits}/5 hits.`
        : `CRACK! Base hit. ${B.hits}/5 hits.`);
      B.delay = 0.95;
    } else {
      B.pitch.active = false;
      baseballStrike(t < 0.6 ? "Too early!" : "Swing and a miss!");
    }
  }

  function updateBaseball(dt) {
    if (B.swing > 0) B.swing = Math.max(0, B.swing - dt);
    if (B.ballFlight > 0) B.ballFlight = Math.max(0, B.ballFlight - dt);

    if (B.pitch.active) {
      B.pitch.t += dt / B.pitch.dur;
      if (B.pitch.t >= 1) {
        B.pitch.t = 1;
        if (!B.pitch.swung) {
          B.pitch.active = false;
          baseballStrike("Strike — the pitch crossed the plate.");
        }
      }
    } else if (B.delay > 0) {
      B.delay -= dt;
      if (B.delay <= 0 && B.state === "playing") startPitch();
    } else if (B.state === "playing" && !B.pitch.active && B.ballFlight <= 0) {
      startPitch();
    }
  }

  function drawBaseball() {
    if (!bctx) return;
    const ctx = bctx;
    const sky = ctx.createLinearGradient(0, 0, 0, BH);
    sky.addColorStop(0, "#031a18");
    sky.addColorStop(0.55, "#0b4a41");
    sky.addColorStop(1, "#0f766e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, BW, BH);

    B.stars.forEach((s) => {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#e8fffa";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // stadium lights
    ctx.fillStyle = "rgba(253,186,116,0.85)";
    for (let i = 0; i < 5; i++) {
      const x = 120 + i * 165;
      ctx.fillRect(x - 3, 34, 6, 44);
      ctx.beginPath();
      ctx.arc(x, 32, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // field
    const field = ctx.createLinearGradient(0, 250, 0, BH);
    field.addColorStop(0, "#0f766e");
    field.addColorStop(1, "#062e2a");
    ctx.fillStyle = field;
    ctx.beginPath();
    ctx.moveTo(0, BH);
    ctx.lineTo(0, 300);
    ctx.lineTo(BW, 300);
    ctx.lineTo(BW, BH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(232,255,250,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 300);
    ctx.lineTo(BW - 40, 300);
    ctx.stroke();

    // strike zone
    ctx.save();
    ctx.shadowColor = "rgba(94,234,212,0.9)";
    ctx.shadowBlur = 24;
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 4;
    ctx.strokeRect(280, 200, 150, 190);
    ctx.restore();
    ctx.fillStyle = "rgba(94,234,212,0.08)";
    ctx.fillRect(280, 200, 150, 190);
    ctx.fillStyle = "rgba(232,255,250,0.8)";
    ctx.font = "700 14px ui-monospace, monospace";
    ctx.fillText("STRIKE ZONE", 286, 192);

    // batter
    ctx.save();
    ctx.translate(236, 344);
    ctx.fillStyle = "#fdba74";
    ctx.beginPath();
    ctx.arc(0, -46, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5eead4";
    ctx.fillRect(-18, -26, 36, 56);
    ctx.fillStyle = "#062e2a";
    ctx.fillRect(-22, 26, 18, 46);
    ctx.fillRect(6, 26, 18, 46);
    ctx.save();
    ctx.translate(10, -10);
    ctx.rotate(B.swing > 0 ? -1.1 + Math.sin((1 - B.swing / 0.26) * Math.PI) * 2.2 : 0.45);
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(0, -6, 86, 12);
    ctx.restore();
    ctx.restore();

    // ball
    if (B.pitch.active) {
      const pos = baseballPitchPos();
      const glow = ctx.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, 28);
      glow.addColorStop(0, "rgba(254,240,138,0.95)");
      glow.addColorStop(1, "rgba(254,240,138,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#062e2a";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (B.ballFlight > 0) {
      const p = 1 - B.ballFlight / 0.85;
      const x = 360 + p * 320;
      const y = 300 - Math.sin(p * Math.PI) * 210 - p * 40;
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(x, y, 10 + p * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(254,240,138,0.35)";
      ctx.beginPath();
      ctx.arc(x - 12, y + 8, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(232,255,250,0.85)";
    ctx.font = "700 16px ui-monospace, monospace";
    ctx.fillText(`HITS ${B.hits}/5`, 34, BH - 18);
    ctx.textAlign = "right";
    ctx.fillText(`STRIKES ${B.strikes}/3`, BW - 34, BH - 18);
    ctx.textAlign = "start";
  }

  function baseballLoop(now) {
    const dt = Math.min(0.05, (now - B.last) / 1000);
    B.last = now;
    if (B.state === "playing") {
      updateBaseball(dt);
      drawBaseball();
      B.raf = requestAnimationFrame(baseballLoop);
    }
  }

  $("#baseballStart")?.addEventListener("click", () => {
    if (B.state === "paused") {
      B.state = "playing";
      if (baseballCard) baseballCard.dataset.state = "playing";
      baseballOverlay.hide();
      B.last = performance.now();
      cancelAnimationFrame(B.raf);
      B.raf = requestAnimationFrame(baseballLoop);
    } else {
      startBaseball();
    }
  });
  $("#baseballRestart")?.addEventListener("click", startBaseball);
  $("#baseballSwing")?.addEventListener("click", swingBaseball);
  baseballCanvas?.addEventListener("pointerdown", (event) => {
    if (B.state !== "playing") return;
    event.preventDefault();
    swingBaseball();
  });
  window.addEventListener("keydown", (event) => {
    if (B.state !== "playing" || !onScreen(baseballCanvas) || isInteractive()) return;
    if (event.key === " " || event.key === "Spacebar" || event.key === "Enter") {
      event.preventDefault();
      swingBaseball();
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pauseBaseball(); });

  drawBaseball();

  /* ---------------- Gridiron Blitz ---------------- */

  const footballCard = $("#footballCard");
  const footballCanvas = $("#footballCanvas");
  const fctx = footballCanvas ? footballCanvas.getContext("2d") : null;
  const footballOverlay = overlayApi($("#footballOverlay"), $("#footballStart"));
  const footballHud = { points: $("#footballPoints"), kicks: $("#footballKicks") };
  const footballStatus = $("#footballStatus");
  const FW = footballCanvas?.width || 900;
  const FH = footballCanvas?.height || 480;

  const F = {
    state: "idle", points: 0, kicks: 0, meter: 0, dir: 1, speed: 1,
    targetStart: 0.35, targetWidth: 0.17, kicking: false, pendingEnd: false,
    ballAnim: 0, last: 0, raf: 0, stars: []
  };

  for (let i = 0; i < 36; i++) {
    F.stars.push({ x: rand(0, FW), y: rand(0, FH * 0.42), r: rand(0.8, 2), a: rand(0.25, 0.8) });
  }

  function footballHudUpdate() {
    if (footballHud.points) footballHud.points.textContent = String(F.points);
    if (footballHud.kicks) footballHud.kicks.textContent = String(F.kicks);
  }

  function footballSay(text) { if (footballStatus) footballStatus.textContent = text; }

  function newKick() {
    F.meter = 0;
    F.dir = 1;
    F.speed = 1.0 + F.kicks * 0.08;
    F.targetStart = rand(0.18, 0.67);
    F.targetWidth = 0.17;
    F.kicking = false;
    F.pendingEnd = false;
    F.ballAnim = 0;
  }

  function resetFootball() {
    cancelAnimationFrame(F.raf);
    F.points = 0;
    F.kicks = 0;
    F.meter = 0;
    F.dir = 1;
    F.kicking = false;
    F.pendingEnd = false;
    F.ballAnim = 0;
    footballHudUpdate();
  }

  function startFootball() {
    resetFootball();
    F.state = "playing";
    if (footballCard) footballCard.dataset.state = "playing";
    footballOverlay.hide();
    footballSay("Power meter moving — kick when it is inside the glowing zone.");
    newKick();
    footballCanvas?.focus({ preventScroll: true });
    F.last = performance.now();
    cancelAnimationFrame(F.raf);
    F.raf = requestAnimationFrame(footballLoop);
    drawFootball();
  }

  function pauseFootball() {
    if (F.state !== "playing") return;
    F.state = "paused";
    if (footballCard) footballCard.dataset.state = "paused";
    cancelAnimationFrame(F.raf);
    footballOverlay.show("Paused", "Timeout on the field", "The stadium will wait. Resume when you're ready.", "Resume");
  }

  function endFootball(won, why) {
    cancelAnimationFrame(F.raf);
    F.state = won ? "won" : "lost";
    if (footballCard) footballCard.dataset.state = F.state;
    F.kicking = false;
    footballSay(`${won ? "Field goal!" : "Final whistle."} ${why}`);
    footballOverlay.show(won ? "Game won" : "Game over", won ? "Clutch kicker!" : "Just short", why, won ? "Play again" : "Try again");
    drawFootball();
  }

  function kickFootball() {
    if (F.state !== "playing" || F.kicking) return;
    F.kicking = true;
    F.kicks += 1;
    const inZone = F.meter >= F.targetStart && F.meter <= F.targetStart + F.targetWidth;
    if (inZone) {
      F.points += 3;
      footballSay(`It's good! +3 points. ${F.points} points with ${5 - F.kicks} kick${5 - F.kicks === 1 ? "" : "s"} left.`);
    } else {
      footballSay(`Wide! The kick missed the zone. ${F.points} points with ${5 - F.kicks} kick${5 - F.kicks === 1 ? "" : "s"} left.`);
    }
    footballHudUpdate();
    F.pendingEnd = F.kicks >= 5;
    F.ballAnim = 0;
  }

  function updateFootball(dt) {
    if (F.kicking) {
      F.ballAnim += dt;
      if (F.ballAnim >= 0.85) {
        if (F.pendingEnd) {
          if (F.points >= 9) endFootball(true, `You scored ${F.points} points on five kicks. The future league crowd goes wild.`);
          else endFootball(false, `You scored ${F.points} points. You needed 9. So close!`);
        } else {
          newKick();
        }
      }
      return;
    }
    F.meter += F.dir * F.speed * dt;
    if (F.meter > 1) { F.meter = 1; F.dir = -1; }
    if (F.meter < 0) { F.meter = 0; F.dir = 1; }
  }

  function drawFootball() {
    if (!fctx) return;
    const ctx = fctx;
    const sky = ctx.createLinearGradient(0, 0, 0, FH);
    sky.addColorStop(0, "#031a18");
    sky.addColorStop(0.45, "#083a33");
    sky.addColorStop(1, "#0f766e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FW, FH);

    F.stars.forEach((s) => {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#e8fffa";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // field
    ctx.fillStyle = "#0b4a41";
    ctx.fillRect(0, 260, FW, FH - 260);
    ctx.strokeStyle = "rgba(232,255,250,0.28)";
    ctx.lineWidth = 2;
    for (let x = 80; x < FW; x += 110) {
      ctx.beginPath();
      ctx.moveTo(x, 260);
      ctx.lineTo(x - 60, FH);
      ctx.stroke();
    }

    // goalposts
    ctx.save();
    ctx.strokeStyle = "#fdba74";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(360, 110);
    ctx.lineTo(360, 250);
    ctx.moveTo(540, 110);
    ctx.lineTo(540, 250);
    ctx.moveTo(360, 250);
    ctx.lineTo(540, 250);
    ctx.stroke();
    ctx.restore();

    // football
    let bx = 450;
    let by = 330;
    let rot = 0;
    if (F.kicking) {
      const p = clamp(F.ballAnim / 0.85, 0, 1);
      bx = lerp(450, 450, p);
      by = lerp(330, 130, p);
      rot = p * 8;
    }
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    ctx.restore();

    // power meter
    const barX = 190;
    const barY = 402;
    const barW = 520;
    const barH = 22;
    ctx.fillStyle = "rgba(232,255,250,0.12)";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = "rgba(232,255,250,0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barW, barH);
    ctx.fillStyle = "rgba(94,234,212,0.35)";
    ctx.fillRect(barX + F.targetStart * barW, barY, F.targetWidth * barW, barH);
    ctx.strokeStyle = "#5eead4";
    ctx.strokeRect(barX + F.targetStart * barW, barY, F.targetWidth * barW, barH);
    const markerX = barX + clamp(F.meter, 0, 1) * barW;
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(markerX - 4, barY - 8, 8, barH + 16);
    ctx.fillStyle = "rgba(232,255,250,0.85)";
    ctx.font = "700 14px ui-monospace, monospace";
    ctx.fillText("POWER", barX, barY - 12);
    ctx.textAlign = "right";
    ctx.fillText("TARGET ZONE", barX + barW, barY - 12);
    ctx.textAlign = "start";

    ctx.fillStyle = "rgba(232,255,250,0.85)";
    ctx.font = "700 16px ui-monospace, monospace";
    ctx.fillText(`POINTS ${F.points}`, 34, FH - 18);
    ctx.textAlign = "right";
    ctx.fillText(`KICKS ${F.kicks}/5`, FW - 34, FH - 18);
    ctx.textAlign = "start";
  }

  function footballLoop(now) {
    const dt = Math.min(0.05, (now - F.last) / 1000);
    F.last = now;
    if (F.state === "playing") {
      updateFootball(dt);
      drawFootball();
      F.raf = requestAnimationFrame(footballLoop);
    }
  }

  $("#footballStart")?.addEventListener("click", () => {
    if (F.state === "paused") {
      F.state = "playing";
      if (footballCard) footballCard.dataset.state = "playing";
      footballOverlay.hide();
      F.last = performance.now();
      cancelAnimationFrame(F.raf);
      F.raf = requestAnimationFrame(footballLoop);
    } else {
      startFootball();
    }
  });
  $("#footballRestart")?.addEventListener("click", startFootball);
  $("#footballKick")?.addEventListener("click", kickFootball);
  footballCanvas?.addEventListener("pointerdown", (event) => {
    if (F.state !== "playing") return;
    event.preventDefault();
    kickFootball();
  });
  window.addEventListener("keydown", (event) => {
    if (F.state !== "playing" || !onScreen(footballCanvas) || isInteractive()) return;
    if (event.key === " " || event.key === "Spacebar" || event.key === "Enter") {
      event.preventDefault();
      kickFootball();
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pauseFootball(); });

  drawFootball();

  /* ---------------- Quidditch Catch ---------------- */

  const quidditchCard = $("#quidditchCard");
  const quidditchCanvas = $("#quidditchCanvas");
  const qctx = quidditchCanvas ? quidditchCanvas.getContext("2d") : null;
  const quidditchOverlay = overlayApi($("#quidditchOverlay"), $("#quidditchStart"));
  const quidditchHud = { snitches: $("#quidditchSnitches"), lives: $("#quidditchLives") };
  const quidditchStatus = $("#quidditchStatus");
  const QW = quidditchCanvas?.width || 900;
  const QH = quidditchCanvas?.height || 480;

  const Q = {
    state: "idle", snitches: 0, lives: 3,
    player: { x: QW / 2, target: QW / 2 },
    items: [], spawnTimer: 0.15, keys: { left: false, right: false },
    pointer: false, last: 0, raf: 0, stars: []
  };

  for (let i = 0; i < 48; i++) {
    Q.stars.push({ x: rand(0, QW), y: rand(0, QH), r: rand(0.7, 2), a: rand(0.25, 0.85) });
  }

  function quidditchHudUpdate() {
    if (quidditchHud.snitches) quidditchHud.snitches.textContent = String(Q.snitches);
    if (quidditchHud.lives) quidditchHud.lives.textContent = "♥".repeat(Math.max(0, Q.lives)) || "—";
  }

  function quidditchSay(text) { if (quidditchStatus) quidditchStatus.textContent = text; }

  function resetQuidditch() {
    cancelAnimationFrame(Q.raf);
    Q.snitches = 0;
    Q.lives = 3;
    Q.player.x = QW / 2;
    Q.player.target = QW / 2;
    Q.items = [];
    Q.spawnTimer = 0.15;
    Q.keys.left = false;
    Q.keys.right = false;
    quidditchHudUpdate();
  }

  function startQuidditch() {
    resetQuidditch();
    Q.state = "playing";
    if (quidditchCard) quidditchCard.dataset.state = "playing";
    quidditchOverlay.hide();
    quidditchSay("Catch 3 golden snitches and dodge the bludgers. Move with ← → or A D.");
    quidditchCanvas?.focus({ preventScroll: true });
    Q.last = performance.now();
    cancelAnimationFrame(Q.raf);
    Q.raf = requestAnimationFrame(quidditchLoop);
    drawQuidditch();
  }

  function pauseQuidditch() {
    if (Q.state !== "playing") return;
    Q.state = "paused";
    if (quidditchCard) quidditchCard.dataset.state = "paused";
    cancelAnimationFrame(Q.raf);
    quidditchOverlay.show("Paused", "Hovering in place", "The snitch will wait. Resume when you're ready.", "Resume");
  }

  function endQuidditch(won, why) {
    cancelAnimationFrame(Q.raf);
    Q.state = won ? "won" : "lost";
    if (quidditchCard) quidditchCard.dataset.state = Q.state;
    quidditchSay(`${won ? "Snitch caught!" : "Knocked off course."} ${why}`);
    quidditchOverlay.show(won ? "Match won" : "Match over", won ? "Future Field seeker!" : "Bludger trouble", why, won ? "Play again" : "Try again");
    drawQuidditch();
  }

  function spawnQuidditchItem() {
    const type = Math.random() < 0.28 ? "bludger" : "snitch";
    Q.items.push({
      type,
      x: rand(70, QW - 70),
      y: -34,
      vy: rand(135, 195) + Q.snitches * 22,
      wob: rand(0, Math.PI * 2),
      r: type === "snitch" ? 16 : 19
    });
  }

  function updateQuidditch(dt) {
    if (Q.keys.left) Q.player.target -= 460 * dt;
    if (Q.keys.right) Q.player.target += 460 * dt;
    Q.player.target = clamp(Q.player.target, 52, QW - 52);
    Q.player.x += (Q.player.target - Q.player.x) * clamp(dt * 14, 0, 1);

    Q.spawnTimer -= dt;
    if (Q.spawnTimer <= 0) {
      spawnQuidditchItem();
      Q.spawnTimer = Math.max(0.42, 0.72 - Q.snitches * 0.05);
    }

    for (const item of Q.items) {
      item.y += item.vy * dt;
      item.x += Math.sin(item.y / 55 + item.wob) * 40 * dt;
    }

    const playerY = 402;
    const hit = Q.items.find((item) => Math.abs(item.x - Q.player.x) < 48 && Math.abs(item.y - playerY) < 44);
    if (hit) {
      Q.items = Q.items.filter((item) => item !== hit);
      if (hit.type === "snitch") {
        Q.snitches += 1;
        quidditchHudUpdate();
        if (Q.snitches >= 3) {
          endQuidditch(true, "Three golden snitches caught. The sky belongs to you.");
          return;
        }
        quidditchSay(`Snitch caught! ${Q.snitches}/3. Keep dodging those bludgers.`);
      } else {
        Q.lives -= 1;
        quidditchHudUpdate();
        if (Q.lives <= 0) {
          endQuidditch(false, "Three bludger hits. Shake it off and fly again.");
          return;
        }
        quidditchSay(`Bludger hit! ${Q.lives} ${Q.lives === 1 ? "life" : "lives"} left.`);
      }
    }
    Q.items = Q.items.filter((item) => item.y < QH + 40);
  }

  function drawQuidditch() {
    if (!qctx) return;
    const ctx = qctx;
    const sky = ctx.createLinearGradient(0, 0, 0, QH);
    sky.addColorStop(0, "#031a18");
    sky.addColorStop(0.55, "#0b4a41");
    sky.addColorStop(1, "#0f766e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, QW, QH);

    Q.stars.forEach((s) => {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#e8fffa";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // hoops
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 6;
    [170, 450, 730].forEach((hx) => {
      ctx.beginPath();
      ctx.arc(hx, 96, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(94,234,212,0.08)";
      ctx.fill();
    });

    // items
    Q.items.forEach((item) => {
      if (item.type === "snitch") {
        const glow = ctx.createRadialGradient(item.x, item.y, 2, item.x, item.y, 32);
        glow.addColorStop(0, "rgba(254,240,138,0.95)");
        glow.addColorStop(1, "rgba(254,240,138,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(item.x, item.y, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(item.x, item.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(item.x - 8, item.y);
        ctx.quadraticCurveTo(item.x - 26, item.y - 14, item.x - 30, item.y + 4);
        ctx.moveTo(item.x + 8, item.y);
        ctx.quadraticCurveTo(item.x + 26, item.y - 14, item.x + 30, item.y + 4);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#4a1220";
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          ctx.beginPath();
          ctx.moveTo(item.x + Math.cos(a) * item.r, item.y + Math.sin(a) * item.r);
          ctx.lineTo(item.x + Math.cos(a) * (item.r + 10), item.y + Math.sin(a) * (item.r + 10));
          ctx.stroke();
        }
      }
    });

    // player broom
    ctx.save();
    ctx.translate(Q.player.x, 402);
    ctx.fillStyle = "#fdba74";
    ctx.beginPath();
    ctx.roundRect(-54, -4, 108, 12, 6);
    ctx.fill();
    ctx.fillStyle = "#5eead4";
    ctx.beginPath();
    ctx.arc(0, -32, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#062e2a";
    ctx.beginPath();
    ctx.arc(-6, -36, 3, 0, Math.PI * 2);
    ctx.arc(6, -36, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fdba74";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-38, 0);
    ctx.lineTo(-64, 10);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(232,255,250,0.85)";
    ctx.font = "700 16px ui-monospace, monospace";
    ctx.fillText(`SNITCHES ${Q.snitches}/3`, 34, QH - 18);
    ctx.textAlign = "right";
    ctx.fillText(`LIVES ${Q.lives}`, QW - 34, QH - 18);
    ctx.textAlign = "start";
  }

  function quidditchLoop(now) {
    const dt = Math.min(0.05, (now - Q.last) / 1000);
    Q.last = now;
    if (Q.state === "playing") {
      updateQuidditch(dt);
      drawQuidditch();
      Q.raf = requestAnimationFrame(quidditchLoop);
    }
  }

  $("#quidditchStart")?.addEventListener("click", () => {
    if (Q.state === "paused") {
      Q.state = "playing";
      if (quidditchCard) quidditchCard.dataset.state = "playing";
      quidditchOverlay.hide();
      Q.last = performance.now();
      cancelAnimationFrame(Q.raf);
      Q.raf = requestAnimationFrame(quidditchLoop);
    } else {
      startQuidditch();
    }
  });
  $("#quidditchRestart")?.addEventListener("click", startQuidditch);
  bindHold($("#quidditchLeft"), (v) => { Q.keys.left = v; }, () => { Q.player.target = clamp(Q.player.target - 44, 52, QW - 52); });
  bindHold($("#quidditchRight"), (v) => { Q.keys.right = v; }, () => { Q.player.target = clamp(Q.player.target + 44, 52, QW - 52); });

  quidditchCanvas?.addEventListener("pointerdown", (event) => {
    if (Q.state !== "playing") return;
    Q.pointer = true;
    const rect = quidditchCanvas.getBoundingClientRect();
    Q.player.target = clamp(((event.clientX - rect.left) / rect.width) * QW, 52, QW - 52);
  });
  quidditchCanvas?.addEventListener("pointermove", (event) => {
    if (!Q.pointer || Q.state !== "playing") return;
    const rect = quidditchCanvas.getBoundingClientRect();
    Q.player.target = clamp(((event.clientX - rect.left) / rect.width) * QW, 52, QW - 52);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((type) =>
    quidditchCanvas?.addEventListener(type, () => { Q.pointer = false; })
  );

  window.addEventListener("keydown", (event) => {
    if (Q.state !== "playing" || !onScreen(quidditchCanvas) || isInteractive()) return;
    const k = event.key;
    if (["ArrowLeft", "a", "A"].includes(k)) { event.preventDefault(); Q.keys.left = true; }
    else if (["ArrowRight", "d", "D"].includes(k)) { event.preventDefault(); Q.keys.right = true; }
  });
  window.addEventListener("keyup", (event) => {
    const k = event.key;
    if (["ArrowLeft", "a", "A"].includes(k)) Q.keys.left = false;
    if (["ArrowRight", "d", "D"].includes(k)) Q.keys.right = false;
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pauseQuidditch(); });

  drawQuidditch();

  /* ---------------- classic arcade: Goose vs Gator ---------------- */

  const g1Canvas = $("#g1canvas");
  const g1ctx = g1Canvas ? g1Canvas.getContext("2d") : null;
  const g1overlay = $("#g1overlay");
  const g1start = $("#g1start");
  const g1restart = $("#g1restart");
  const g1scoreEl = $("#g1score");
  const g1waveEl = $("#g1wave");
  const g1livesEl = $("#g1lives");
  const g1OverlayApi = overlayApi(g1overlay, g1start);

  const G1W = g1Canvas?.width || 900;
  const G1H = g1Canvas?.height || 480;

  const G1 = {
    state: "idle", score: 0, wave: 1, lives: 5, left: 0,
    spawnTimer: 0, spawnGap: 900, gators: [], slashes: [], bits: [],
    player: { x: 92, y: G1H / 2, targetY: G1H / 2, swing: 0 },
    keys: { up: false, down: false },
    last: 0, raf: 0, banner: 0, pointer: false
  };
  const G1_MAX_WAVE = 5;

  function g1Hud() {
    if (g1scoreEl) g1scoreEl.textContent = String(G1.score);
    if (g1waveEl) g1waveEl.textContent = String(G1.wave);
    if (g1livesEl) g1livesEl.textContent = "♥".repeat(Math.max(0, G1.lives)) || "—";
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
    G1.player.y = G1H / 2;
    G1.player.targetY = G1H / 2;
    G1.player.swing = 0;
    G1.banner = 0;
    g1Hud();
  }

  function startG1() {
    resetG1();
    G1.state = "playing";
    G1.spawnGap = 1000;
    G1.left = 3;
    g1OverlayApi.hide();
    g1Canvas?.focus({ preventScroll: true });
    g1LastStart();
  }

  function spawnG1() {
    const speed = 62 + G1.wave * 10;
    G1.gators.push({
      x: G1W + 40 + Math.random() * 120,
      y: 40 + Math.random() * (G1H - 90),
      r: 20 + Math.random() * 8,
      speed: speed + Math.random() * 22,
      wob: Math.random() * 6,
      dead: false
    });
  }

  function swingG1() {
    if (G1.state !== "playing" || G1.player.swing > 0) return;
    G1.player.swing = 0.24;
    G1.slashes.push({ x: G1.player.x + 40, y: G1.player.y, t: 0.24 });
  }

  function moveG1By(dy) {
    G1.player.targetY = clamp(G1.player.targetY + dy, 42, G1H - 42);
  }

  function onG1Key(event) {
    if (G1.state !== "playing") return;
    const k = event.key;
    if (k === " " || k === "Spacebar" || k === "Enter") { event.preventDefault(); swingG1(); return; }
    if (["ArrowUp", "w", "W"].includes(k)) { event.preventDefault(); moveG1By(-52); return; }
    if (["ArrowDown", "s", "S"].includes(k)) { event.preventDefault(); moveG1By(52); }
  }

  window.addEventListener("keydown", (event) => {
    if (!onScreen(g1Canvas) || isInteractive()) return;
    onG1Key(event);
  });

  g1Canvas?.addEventListener("pointerdown", (event) => {
    if (G1.state !== "playing") return;
    try { g1Canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    G1.pointer = true;
    const rect = g1Canvas.getBoundingClientRect();
    G1.player.targetY = clamp(((event.clientY - rect.top) / rect.height) * G1H, 42, G1H - 42);
    swingG1();
  });

  g1Canvas?.addEventListener("pointermove", (event) => {
    if (!G1.pointer || G1.state !== "playing") return;
    const rect = g1Canvas.getBoundingClientRect();
    G1.player.targetY = clamp(((event.clientY - rect.top) / rect.height) * G1H, 42, G1H - 42);
  });

  ["pointerup", "pointercancel", "pointerleave"].forEach((type) =>
    g1Canvas?.addEventListener(type, () => { G1.pointer = false; })
  );

  function resumeG1() {
    if (G1.state !== "paused") return;
    G1.state = "playing";
    g1OverlayApi.hide();
    g1LastStart();
  }

  function g1LastStart() {
    G1.last = performance.now();
    cancelAnimationFrame(G1.raf);
    G1.raf = requestAnimationFrame(loopG1);
  }

  g1start?.addEventListener("click", () => {
    if (G1.state === "paused") resumeG1();
    else startG1();
  });
  g1restart?.addEventListener("click", startG1);

  function popG1Bits(x, y, color) {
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
    if (!g1ctx) return;
    const ctx = g1ctx;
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
    if (!g1ctx) return;
    const ctx = g1ctx;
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
    if (!g1ctx) return;
    const ctx = g1ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, G1H);
    sky.addColorStop(0, "#cdefff");
    sky.addColorStop(0.6, "#e8f9d8");
    sky.addColorStop(1, "#a9ce74");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, G1W, G1H);

    // river on the left
    ctx.fillStyle = "#6fc3e8";
    ctx.fillRect(0, 0, 26, G1H);
    ctx.fillStyle = "#4fa9d1";
    for (let y = 0; y < G1H; y += 26) ctx.fillRect(0, y, 26, 12);

    // banana palms along the back
    ctx.strokeStyle = "#2f5d1a";
    ctx.fillStyle = "#3f7a25";
    for (let x = 60; x < G1W; x += 140) {
      ctx.fillRect(x, G1H - 78, 8, 78);
      for (let a = -0.9; a <= 0.9; a += 0.45) {
        ctx.save();
        ctx.translate(x + 4, G1H - 78);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -26, 10, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.fillStyle = "#8cad4d";
    ctx.fillRect(26, G1H - 40, G1W, 40);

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
      ctx.fillRect(G1W / 2 - 160, G1H / 2 - 42, 320, 84);
      ctx.fillStyle = "#ffd60a";
      ctx.font = "bold 30px Impact, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`WAVE ${G1.wave}`, G1W / 2, G1H / 2 + 10);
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
        popG1Bits(g.x, g.y, "#ffd60a");
      }
      if (!g.dead && g.x < 34) {
        g.dead = true;
        G1.lives -= 1;
        g1Hud();
        popG1Bits(30, g.y, "#ff5252");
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
      if (G1.wave >= G1_MAX_WAVE) {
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

  function loseG1() {
    cancelAnimationFrame(G1.raf);
    G1.state = "lost";
    g1OverlayApi.show("Feathers everywhere", "Overrun", `The gators got past you with ${G1.score} points. The general wants a word.`, "Try again");
  }

  function winG1() {
    cancelAnimationFrame(G1.raf);
    G1.state = "won";
    g1OverlayApi.show("The bank holds", "Bank held!", `${G1.score} points across five waves. The bananas are safe. For now.`, "Play again");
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
  g1OverlayApi.show("Wave defence", "Hold the bank", "Five waves of gators. One very brave goose general.", "Start");

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && G1.state === "playing") {
      G1.state = "paused";
      cancelAnimationFrame(G1.raf);
      g1OverlayApi.show("Paused", "Still there?", "The gators are waiting. They are not patient.", "Resume");
    }
  });

  /* ---------------- classic arcade: Monopoly Money ---------------- */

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
    turn: "you", busy: false, tiles: [], timers: [], gen: 0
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
    if (!board) return;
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
    if (g2coins) g2coins.textContent = String(G2.you.coins);
    if (g2aiEl) g2aiEl.textContent = String(G2.ai.coins);
  }

  function say(text) { if (g2status) g2status.textContent = text; }

  function resetG2() {
    cancelAnimationFrame(G2.raf);
    clearG2Timers();
    G2.state = "playing";
    G2.you = { pos: 0, coins: 20, token: "🪿" };
    G2.ai = { pos: 0, coins: 20, token: "🐊" };
    G2.owners = Array(TILES.length).fill(null);
    G2.turn = "you";
    G2.busy = false;
    if (g2die) g2die.textContent = "?";
    document.title = "JAY B. — Future Field";
    buildBoard();
    say("You go first. Roll, land, buy. 60 coins wins.");
    if (rollBtn) rollBtn.disabled = false;
  }

  function endG2(won, why) {
    clearG2Timers();
    G2.state = won ? "won" : "lost";
    G2.busy = false;
    if (rollBtn) rollBtn.disabled = true;
    const title = won ? "You own the block 🍌" : "Cleaned out 🐊";
    say(`${title} — ${why} Press Restart to play again.`);
    if (g2die) g2die.textContent = won ? "🍌" : "💸";
    document.title = won ? "YOU WIN — Future Field" : "YOU LOSE — Future Field";
    setTimeout(() => { document.title = "JAY B. — Future Field"; }, 6000);
  }

  function rollDice() { return 1 + Math.floor(Math.random() * 6); }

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
    if (g2die) g2die.textContent = String(die);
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

  function aiTurn() { takeTurn("ai"); }

  rollBtn?.addEventListener("click", () => {
    if (G2.state !== "playing") resetG2();
    if (G2.turn !== "you" || G2.busy) return;
    takeTurn("you");
  });
  g2restart?.addEventListener("click", resetG2);

  window.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Spacebar") return;
    if (!onScreen(board)) return;
    if (isInteractive()) return;
    if (document.activeElement === g1Canvas) return;
    const canRoll = G2.state !== "playing" || (G2.turn === "you" && !G2.busy);
    if (!canRoll) return;
    event.preventDefault();
    if (G2.state !== "playing") resetG2();
    if (G2.turn === "you" && !G2.busy) takeTurn("you");
  });

  buildBoard();
  say("Press roll to start. You are the goose. 🪿");

})();
