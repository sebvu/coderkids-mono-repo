/* Claire's Crazy Studio */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function store(k, v) { try { localStorage.setItem(k, v); } catch {} }
  function read(k) { try { return localStorage.getItem(k); } catch { return null; } }

  /* ---------------------------------------------------------- theme */
  var themeBtn = $("#themeToggle");
  var root = document.documentElement;
  function paintTheme() {
    var dark = root.dataset.theme === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeBtn.querySelector(".icon").textContent = dark ? "☀" : "☾";
  }
  paintTheme();
  themeBtn.addEventListener("click", function () {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    store("claire-theme", root.dataset.theme);
    paintTheme();
  });

  /* ---------------------------------------------------------- music */
  var music = $("#music");
  var musicBtn = $("#musicToggle");
  var nowPlaying = $("#nowPlaying");
  function paintMusic() {
    var on = musicBtn.getAttribute("aria-pressed") === "true";
    musicBtn.querySelector(".icon").textContent = on ? "❚❚" : "♪";
    musicBtn.setAttribute("aria-label", on ? "Pause music" : "Play music");
    nowPlaying.textContent = on ? "now playing · Electric Tonight" : "music off";
  }
  paintMusic();
  musicBtn.addEventListener("click", function () {
    var on = musicBtn.getAttribute("aria-pressed") === "true";
    if (on) {
      music.pause();
      musicBtn.setAttribute("aria-pressed", "false");
      store("claire-music", "off");
    } else {
      music.play().catch(function () {});
      musicBtn.setAttribute("aria-pressed", "true");
      store("claire-music", "on");
    }
    paintMusic();
  });
  var playerPlay = $("#playerPlay");
  var playerState = $("#playerState");
  if (playerPlay) {
    playerPlay.addEventListener("click", function () {
      var playing = music.paused;
      if (playing) { music.play().catch(function () {}); } else { music.pause(); }
      playState(!playing);
    });
  }
  function playState(playing) {
    if (!playerState) return;
    playerState.textContent = playing ? "playing ♪" : "paused";
    playerPlay.textContent = playing ? "❚❚ pause" : "▶ play";
  }
  music.addEventListener("play", function () {
    playState(true);
    musicBtn.setAttribute("aria-pressed", "true");
    paintMusic();
  });
  music.addEventListener("pause", function () {
    playState(false);
    musicBtn.setAttribute("aria-pressed", "false");
    paintMusic();
  });
  if (read("claire-music") === "on") {
    music.play().then(function () {
      musicBtn.setAttribute("aria-pressed", "true");
      paintMusic();
    }).catch(function () {});
  }

  /* ---------------------------------------------------------- lightbox */
  var lightbox = $("#lightbox");
  var lightboxImg = $("#lightboxImg");
  var lightboxTitle = $("#lightboxTitle");
  $$("[data-zoom]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      lightboxImg.src = btn.dataset.zoom;
      lightboxImg.alt = btn.dataset.alt || "";
      lightboxTitle.textContent = "The candy board map";
      lightbox.showModal();
    });
  });
  $("#lightboxClose").addEventListener("click", function () { lightbox.close(); });
  lightbox.addEventListener("click", function (e) { if (e.target === lightbox) lightbox.close(); });

  /* ---------------------------------------------------------- drawing */
  var canvas = $("#canvas");
  var ctx = canvas.getContext("2d");
  var stage = $("#stage");
  var stageEmpty = $("#stageEmpty");
  var status = $("#drawStatus");
  var cursor = $("#kbCursor");
  var COLORS = [
    "#000000", "#ffffff", "#ff2d95", "#f4624f", "#ffd60a", "#8cc06d",
    "#22d3ee", "#1e40af", "#8b5cf6", "#c084fc", "#f9a8d4", "#a16207",
    "#7c2d12", "#0f766e", "#94a3b8", "#5b21b6"
  ];
  var STAMPS = ["🐷", "🐱", "🐶", "🐹", "🐍", "🦄", "🐝", "🐸", "🎄", "🎅", "⭐", "❄️", "🍬", "🎁", "🕯️", "🔔"];
  var color = COLORS[0];
  var size = 10;
  var erasing = false;
  var drawing = false;
  var last = null;
  var selectedStamp = null;
  var undoStack = [];
  var swatches = $("#swatches");

  COLORS.forEach(function (c, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "swatch";
    b.style.background = c;
    b.setAttribute("aria-label", "Colour " + (i + 1) + " " + c);
    b.setAttribute("aria-pressed", String(i === 0));
    b.addEventListener("click", function () {
      color = c;
      erasing = false;
      selectedStamp = null;
      $$(".stamp-btn", tray).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      $("#eraser").setAttribute("aria-pressed", "false");
      $$(".swatch", swatches).forEach(function (s) { s.setAttribute("aria-pressed", String(s === b)); });
      status.textContent = "Colour " + (i + 1) + " of 16 · " + size + "px brush";
    });
    swatches.appendChild(b);
  });

  var tray = $("#stampTray");
  STAMPS.forEach(function (s) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "stamp-btn";
    b.textContent = s;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", "Stamp " + s);
    b.addEventListener("click", function () {
      if (selectedStamp === s) {
        selectedStamp = null;
        b.setAttribute("aria-pressed", "false");
        status.textContent = "Stamp off — draw with the brush";
        return;
      }
      selectedStamp = s;
      $$(".stamp-btn", tray).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      status.textContent = "Stamp " + s + " selected — click the drawing to place it";
    });
    tray.appendChild(b);
  });
  $("#surprise").addEventListener("click", function () {
    var pick = tray.children[Math.floor(Math.random() * tray.children.length)];
    pick.click();
  });

  var stampLayer = $("#stampLayer");

  function stampState() {
    return $$(".placed", stampLayer).map(function (s) {
      return { text: s.textContent, left: s.style.left, top: s.style.top };
    });
  }

  function snapshot() {
    undoStack.push({ img: canvas.toDataURL(), stamps: stampState() });
    if (undoStack.length > 25) undoStack.shift();
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  function pos(e) {
    var r = canvas.getBoundingClientRect();
    var p = e.touches ? e.touches[0] : e;
    return {
      x: (p.clientX - r.left) * (canvas.width / r.width),
      y: (p.clientY - r.top) * (canvas.height / r.height)
    };
  }
  function mark() { stageEmpty.hidden = true; }
  function down(e) {
    if (selectedStamp) return;
    e.preventDefault();
    snapshot();
    drawing = true;
    mark();
    last = pos(e);
    stroke(last, last);
  }
  function move(e) {
    if (!drawing) return;
    e.preventDefault();
    var p = pos(e);
    stroke(last, p);
    last = p;
  }
  function up() { drawing = false; last = null; }
  function stroke(a, b) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = erasing ? "#ffffff" : color;
    ctx.lineWidth = erasing ? size * 2.4 : size;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    if (a === b) {
      ctx.fillStyle = erasing ? "#ffffff" : color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointerleave", up);

  $$("[data-size]").forEach(function (b) {
    b.addEventListener("click", function () {
      size = Number(b.dataset.size);
      $$("[data-size]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      b.classList.add("is-on");
      $$("[data-size]").forEach(function (x) { if (x !== b) x.classList.remove("is-on"); });
      status.textContent = "Colour selected · " + size + "px brush";
    });
  });
  var eraser = $("#eraser");
  eraser.addEventListener("click", function () {
    erasing = !erasing;
    selectedStamp = null;
    $$(".stamp-btn", tray).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
    eraser.setAttribute("aria-pressed", String(erasing));
    status.textContent = erasing ? "Eraser on" : "Eraser off";
  });
  $("#undo").addEventListener("click", function () {
    var data = undoStack.pop();
    if (!data) return;
    var img = new Image();
    img.onload = function () { ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(img, 0, 0); };
    img.src = data.img || data;
    stampLayer.innerHTML = "";
    (data.stamps || []).forEach(function (s) { addStamp(s.text, s.left, s.top, false); });
    if (data.stamps && data.stamps.length) mark();
  });
  $("#clear").addEventListener("click", function () {
    snapshot();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    $$(".stamp-layer > *").forEach(function (s) { s.remove(); });
    stageEmpty.hidden = false;
    status.textContent = "Canvas cleared";
  });
  $("#save").addEventListener("click", function () {
    var out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    var octx = out.getContext("2d");
    octx.fillStyle = "#ffffff";
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(canvas, 0, 0);
    $$(".stamp-layer > *").forEach(function (s) {
      octx.font = (canvas.width * 0.08) + "px serif";
      octx.textAlign = "center";
      octx.fillText(s.textContent, (parseFloat(s.style.left) / 100) * canvas.width, (parseFloat(s.style.top) / 100) * canvas.height);
    });
    var a = document.createElement("a");
    a.download = "claire-studio.png";
    a.href = out.toDataURL("image/png");
    a.click();
    status.textContent = "Saved as claire-studio.png";
  });

  /* stamps placed on the layer */
  function addStamp(text, left, top, focus) {
    var el = document.createElement("button");
    el.type = "button";
    el.className = "placed";
    el.textContent = text;
    el.setAttribute("aria-label", "Stamp " + text + ", drag to move, Delete to remove");
    el.style.left = left;
    el.style.top = top;
    el.style.position = "absolute";
    el.style.fontSize = "clamp(1.4rem, 5vw, 2.6rem)";
    el.style.background = "none";
    el.style.border = "0";
    el.style.cursor = "grab";
    el.style.touchAction = "none";
    el.tabIndex = 0;
    var dragging = false;
    el.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      dragging = true;
      el.setPointerCapture(ev.pointerId);
      el.style.zIndex = "5";
    });
    el.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      var box = stage.getBoundingClientRect();
      el.style.left = ((ev.clientX - box.left) / box.width) * 100 + "%";
      el.style.top = ((ev.clientY - box.top) / box.height) * 100 + "%";
    });
    el.addEventListener("pointerup", function () { dragging = false; el.style.zIndex = ""; });
    el.addEventListener("keydown", function (ev) {
      var step = 2;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(ev.key) > -1) {
        ev.preventDefault();
        var x = parseFloat(el.style.left), y = parseFloat(el.style.top);
        if (ev.key === "ArrowLeft") x -= step;
        if (ev.key === "ArrowRight") x += step;
        if (ev.key === "ArrowUp") y -= step;
        if (ev.key === "ArrowDown") y += step;
        el.style.left = Math.max(0, Math.min(100, x)) + "%";
        el.style.top = Math.max(0, Math.min(100, y)) + "%";
      }
      if (ev.key === "Delete" || ev.key === "Backspace") { snapshot(); el.remove(); }
    });
    stampLayer.appendChild(el);
    if (focus) el.focus();
  }

  stage.addEventListener("click", function (e) {
    if (!selectedStamp) return;
    if (e.target.closest && e.target.closest(".placed")) return;
    var r = stage.getBoundingClientRect();
    snapshot();
    addStamp(selectedStamp, ((e.clientX - r.left) / r.width) * 100 + "%", ((e.clientY - r.top) / r.height) * 100 + "%", true);
    mark();
    selectedStamp = null;
    $$(".stamp-btn", tray).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
    status.textContent = "Stamp placed — pick another stamp or draw.";
  });

  /* keyboard pencil */
  var kx = 40, ky = 40, drawn = false;
  canvas.addEventListener("keydown", function (e) {
    var step = e.shiftKey ? 30 : 10;
    var moved = true;
    if (e.key === "ArrowLeft") kx -= step;
    else if (e.key === "ArrowRight") kx += step;
    else if (e.key === "ArrowUp") ky -= step;
    else if (e.key === "ArrowDown") ky += step;
    else if (e.key === " ") { snapshot(); stroke({ x: kx, y: ky }, { x: kx, y: ky }); mark(); }
    else if (e.key === "Enter" && selectedStamp) {
      var r0 = canvas.getBoundingClientRect();
      stage.dispatchEvent(new MouseEvent("click", {
        clientX: r0.left + (kx / canvas.width) * r0.width,
        clientY: r0.top + (ky / canvas.height) * r0.height,
        bubbles: true
      }));
    } else moved = false;
    if (moved) {
      e.preventDefault();
      kx = Math.max(0, Math.min(canvas.width, kx));
      ky = Math.max(0, Math.min(canvas.height, ky));
      var r = canvas.getBoundingClientRect();
      var stageBox = stage.getBoundingClientRect();
      cursor.hidden = false;
      cursor.style.left = (r.left - stageBox.left + (kx / canvas.width) * r.width) + "px";
      cursor.style.top = (r.top - stageBox.top + (ky / canvas.height) * r.height) + "px";
      if (!drawn) { drawn = true; }
    }
  });
  canvas.addEventListener("focus", function () {
    var r = canvas.getBoundingClientRect();
    var stageBox = stage.getBoundingClientRect();
    cursor.hidden = false;
    cursor.style.left = (r.left - stageBox.left + (kx / canvas.width) * r.width) + "px";
    cursor.style.top = (r.top - stageBox.top + (ky / canvas.height) * r.height) + "px";
  });
  canvas.addEventListener("blur", function () { cursor.hidden = true; });

  /* ---------------------------------------------------------- battle */
  var FIGHTERS = [
    { name: "Sir Snort", emoji: "🐷", hp: 40 },
    { name: "Count Chomp", emoji: "🐊", hp: 44 },
    { name: "Beans the Bold", emoji: "🐔", hp: 38 },
    { name: "Mildred", emoji: "🐌", hp: 46 }
  ];
  var WEAPONS = [
    { name: "spoon sword", dmg: 5 },
    { name: "rubber-chicken mace", dmg: 7 },
    { name: "glitter bomb", dmg: 6 },
    { name: "cardboard shield", dmg: 4 }
  ];
  var FOES = [
    { name: "a very small ghost", emoji: "👻", hp: 20, dmg: 4 },
    { name: "Grumble the Mud Goblin", emoji: "👺", hp: 26, dmg: 6 },
    { name: "THE SOCK KING", emoji: "🧦", hp: 34, dmg: 8 }
  ];
  var battle = { you: null, weapon: null, foe: 0, hp: 0, foeHp: 0, potions: 3, defending: false, over: false, busy: false, timer: 0 };
  function battleButtons(disabled) {
    ["#attackBtn", "#defendBtn", "#healBtn"].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = disabled;
    });
  }
  function setBattleBusy(on) {
    battle.busy = on;
    battleButtons(on);
  }
  function clearBattleTimer() {
    clearTimeout(battle.timer);
    battle.timer = 0;
  }
  function battleLater(fn, ms) {
    clearBattleTimer();
    battle.timer = setTimeout(function () {
      battle.timer = 0;
      setBattleBusy(false);
      fn();
    }, ms);
  }
  var fighterList = $("#fighterList");
  var weaponList = $("#weaponList");
  FIGHTERS.forEach(function (f) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pick";
    var emoji = document.createElement("span");
    emoji.setAttribute("aria-hidden", "true");
    emoji.textContent = f.emoji;
    var fname = document.createElement("strong");
    fname.textContent = f.name;
    var fhp = document.createElement("small");
    fhp.textContent = f.hp + " HP";
    b.append(emoji, fname, fhp);
    b.addEventListener("click", function () {
      battle.you = f;
      $$(".pick", fighterList).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      ready();
    });
    fighterList.appendChild(b);
  });
  WEAPONS.forEach(function (w) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pick";
    var wname = document.createElement("strong");
    wname.textContent = w.name;
    var wdmg = document.createElement("small");
    wdmg.textContent = w.dmg + " dmg";
    b.append(wname, wdmg);
    b.addEventListener("click", function () {
      battle.weapon = w;
      $$(".pick", weaponList).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      ready();
    });
    weaponList.appendChild(b);
  });
  function ready() {
    if (!battle.you || !battle.weapon) return;
    clearBattleTimer();
    setBattleBusy(false);
    battle.foe = 0;
    battle.potions = 3;
    battle.over = false;
    battle.defending = false;
    $("#picker").hidden = true;
    $("#fight").hidden = false;
    $("#battleActions").hidden = false;
    $("#battleRestart").hidden = true;
    startFoe();
    log("Round 1. " + battle.you.name + " raises the " + battle.weapon.name + ".");
  }
  function startFoe() {
    var f = FOES[battle.foe];
    battle.hp = battle.you.hp;
    battle.foeHp = f.hp;
    $("#youName").textContent = battle.you.emoji + " " + battle.you.name;
    $("#foeName").textContent = f.emoji + " " + f.name;
    $("#weaponLine").textContent = "weapon: " + battle.weapon.name;
    $("#foeLine").textContent = "tiny and rude";
    $("#roundTag").textContent = "round " + (battle.foe + 1) + " of 3";
    paintHp();
  }
  function paintHp() {
    $("#youHp").style.width = Math.max(0, (battle.hp / battle.you.hp) * 100) + "%";
    $("#foeHp").style.width = Math.max(0, (battle.foeHp / FOES[battle.foe].hp) * 100) + "%";
    $("#youHpText").textContent = "HP " + Math.max(0, battle.hp) + " / " + battle.you.hp;
    $("#foeHpText").textContent = "HP " + Math.max(0, battle.foeHp) + " / " + FOES[battle.foe].hp;
    $("#potions").textContent = "🧃".repeat(battle.potions) || "no potions";
  }
  function log(t) { $("#battleLog").textContent = t; }
  function foeTurn() {
    if (battle.over) return;
    setBattleBusy(false);
    var f = FOES[battle.foe];
    var dmg = f.dmg + Math.floor(Math.random() * 4);
    if (battle.defending) { dmg = Math.max(1, Math.round(dmg / 2)); battle.defending = false; }
    battle.hp -= dmg;
    paintHp();
    if (battle.hp <= 0) return lose();
    log(f.name + " hits back for " + dmg + ". Your move.");
  }
  function attack() {
    if (battle.over || !battle.you || battle.busy) return;
    var dmg = battle.weapon.dmg + Math.floor(Math.random() * 4);
    battle.foeHp -= dmg;
    paintHp();
    if (battle.foeHp <= 0) {
      if (battle.foe < FOES.length - 1) {
        battle.foe += 1;
        setBattleBusy(false);
        startFoe();
        log("Down! Next: " + FOES[battle.foe].name + ". It gets worse from here.");
      } else {
        return win();
      }
    } else {
      log("You swing the " + battle.weapon.name + " for " + dmg + " damage.");
      setBattleBusy(true);
      battleLater(foeTurn, 420);
    }
  }
  function defend() {
    if (battle.over || !battle.you || battle.busy) return;
    battle.defending = true;
    log("Cardboard shield up. That should take the edge off.");
    setBattleBusy(true);
    battleLater(foeTurn, 380);
  }
  function heal() {
    if (battle.over || !battle.you || battle.busy) return;
    if (!battle.potions) { log("No potions left. Cardboard only."); return; }
    battle.potions -= 1;
    battle.hp = Math.min(battle.you.hp, battle.hp + 12);
    paintHp();
    log("You drink a potion. +12 HP.");
    setBattleBusy(true);
    battleLater(foeTurn, 380);
  }
  function win() {
    clearBattleTimer();
    setBattleBusy(false);
    battle.over = true;
    paintHp();
    $("#battleRestart").hidden = false;
    $("#battleActions").hidden = true;
    log("🏆 " + battle.you.name + " beats the Sock King. Three monsters down. The spoon sword stays undefeated.");
    confetti(24);
  }
  function lose() {
    clearBattleTimer();
    setBattleBusy(false);
    battle.over = true;
    paintHp();
    $("#battleRestart").hidden = false;
    $("#battleActions").hidden = true;
    log("💥 " + FOES[battle.foe].name + " wins this round. Shake it off and restart.");
  }
  $("#attackBtn").addEventListener("click", attack);
  $("#defendBtn").addEventListener("click", defend);
  $("#healBtn").addEventListener("click", heal);
  $("#battleRestart").addEventListener("click", function () {
    clearBattleTimer();
    setBattleBusy(false);
    $("#picker").hidden = false;
    $("#fight").hidden = true;
    $("#battleActions").hidden = true;
    $("#battleRestart").hidden = true;
    battle.you = null;
    battle.weapon = null;
    $$(".pick").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
    $("#roundTag").textContent = "choose your fighter";
    log("Choose a monster and a weapon. The spoon sword is waiting.");
  });
  document.addEventListener("keydown", function (e) {
    if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key !== "1" && e.key !== "2" && e.key !== "3") return;
    if (!battle.you || battle.over || battle.busy) return;
    var br = $("#battle").getBoundingClientRect();
    if (br.bottom < 0 || br.top > window.innerHeight) return;
    if (e.key === "1") attack();
    if (e.key === "2") defend();
    if (e.key === "3") heal();
  });

  function confetti(n) {
    for (var i = 0; i < n; i++) {
      var b = document.createElement("i");
      b.style.cssText = "position:fixed;z-index:99;top:-10px;font-size:1.2rem;pointer-events:none;left:" +
        Math.random() * 100 + "vw;transition:transform 1.6s linear,opacity 1.6s";
      b.textContent = ["🍬", "⭐", "🎉", "🐷"][i % 4];
      document.body.appendChild(b);
      (function (el) {
        requestAnimationFrame(function () {
          el.style.transform = "translateY(" + (window.innerHeight + 40) + "px) rotate(" + Math.random() * 360 + "deg)";
          el.style.opacity = "0";
        });
        setTimeout(function () { el.remove(); }, 1800);
      })(b);
    }
  }

  /* ---------------------------------------------------------- arcade: memory */
  var memoryBoard = $("#memoryBoard");
  var memoryStatus = $("#memoryStatus");
  var deck = [], flipped = [], moves = 0, lock = false;
  function shufflecture() {
    var pairs = ["🍬", "🍭", "🍫", "🍩", "🧁", "🍯", "🍪", "🍓"];
    deck = pairs.concat(pairs).sort(function () { return Math.random() - 0.5; });
  }
  function newMemory() {
    moves = 0;
    flipped = [];
    lock = false;
    shufflecture();
    memoryBoard.innerHTML = "";
    deck.forEach(function (sym, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mem-card";
      b.textContent = sym;
      b.setAttribute("aria-label", "Card " + (i + 1));
      b.addEventListener("click", function () { flip(b, sym); });
      memoryBoard.appendChild(b);
    });
    memoryStatus.textContent = "Moves: 0 · best " + (read("claire-mem") || "—");
  }
  function flip(btn, sym) {
    if (lock || btn.disabled || btn.classList.contains("is-flipped")) return;
    btn.classList.add("is-flipped");
    flipped.push({ btn: btn, sym: sym });
    if (flipped.length === 2) {
      moves += 1;
      memoryStatus.textContent = "Moves: " + moves + " · best " + (read("claire-mem") || "—");
      if (flipped[0].sym === flipped[1].sym) {
        flipped.forEach(function (f) { f.btn.classList.add("is-matched"); f.btn.disabled = true; });
        flipped = [];
        if ($$(".mem-card.is-matched").length === deck.length) {
          memoryStatus.textContent = "All matched in " + moves + " moves! Saved to the board.";
          var best = Number(read("claire-mem") || 999);
          if (moves < best) store("claire-mem", String(moves));
          memoryStatus.textContent += " · best " + read("claire-mem");
        }
      } else {
        lock = true;
        setTimeout(function () {
          flipped.forEach(function (f) { f.btn.classList.remove("is-flipped"); });
          flipped = [];
          lock = false;
        }, 650);
      }
    }
  }
  $("#memoryReset").addEventListener("click", newMemory);
  newMemory();

  /* ---------------------------------------------------------- arcade: tap */
  var tapPad = $("#tapPad");
  var tapCount = $("#tapCount");
  var tapLabel = $("#tapLabel");
  var tapStatus = $("#tapStatus");
  var taps = 0, tapTime = 10, tapTimer = null, tapping = false;
  tapStatus.textContent = "Best: " + (read("claire-tap") || "0");
  tapPad.addEventListener("click", function () {
    if (!tapping) {
      tapping = true;
      taps = 0;
      tapTime = 10;
      tapPad.disabled = false;
      tapLabel.textContent = "GO GO GO";
      tapCount.textContent = "0";
      tapTimer = setInterval(function () {
        tapTime -= 1;
        tapLabel.textContent = tapTime + "s left";
        if (tapTime <= 0) {
          clearInterval(tapTimer);
          tapping = false;
          tapLabel.textContent = "tap to start";
          var best = Number(read("claire-tap") || 0);
          if (taps > best) { store("claire-tap", String(taps)); }
          tapStatus.textContent = "Best: " + read("claire-tap") + " (you just did " + taps + ")";
        }
      }, 1000);
      return;
    }
    taps += 1;
    tapCount.textContent = String(taps);
  });
  $("#tapReset").addEventListener("click", function () {
    clearInterval(tapTimer);
    tapping = false;
    taps = 0;
    tapCount.textContent = "0";
    tapLabel.textContent = "tap to start";
    tapStatus.textContent = "Best: " + (read("claire-tap") || "0");
  });

  /* ---------------------------------------------------------- arcade: catch */
  var catchC = $("#catchCanvas");
  var cctx = catchC.getContext("2d");
  var catchStatus = $("#catchStatus");
  var catchRun = { on: false, t: 0, score: 0, x: 180, drops: [], timer: null, raf: null };
  catchStatus.textContent = "Best: " + (read("claire-catch") || "0") + " · press start";
  var CANDY = ["🍬", "🍭", "🍫", "🍩", "🧁"];
  function catchLoop() {
    if (!catchRun.on) return;
    cctx.clearRect(0, 0, catchC.width, catchC.height);
    cctx.fillStyle = "#1b1026";
    cctx.fillRect(0, 0, catchC.width, catchC.height);
    cctx.font = "34px serif";
    cctx.textAlign = "center";
    cctx.fillText("🧺", catchRun.x, catchC.height - 22);
    catchRun.drops.forEach(function (d) {
      cctx.font = "26px serif";
      cctx.fillText(d.e, d.x, d.y);
    });
    cctx.fillStyle = "#fff";
    cctx.font = "bold 18px system-ui";
    cctx.textAlign = "left";
    cctx.fillText("🍬 " + catchRun.score, 12, 28);
    cctx.textAlign = "right";
    cctx.fillText(Math.ceil(catchRun.t) + "s", catchC.width - 12, 28);
    catchRun.raf = requestAnimationFrame(catchLoop);
  }
  function startCatch() {
    catchRun = { on: true, t: 30, score: 0, x: catchC.width / 2, drops: [], timer: null, raf: null };
    catchLoop();
    catchRun.timer = setInterval(function () {
      catchRun.t -= 0.45;
      catchRun.drops.push({ x: 20 + Math.random() * (catchC.width - 40), y: 0, v: 2 + Math.random() * 2, e: CANDY[Math.floor(Math.random() * CANDY.length)] });
      if (catchRun.t <= 0) endCatch();
    }, 450);
    stepCatch();
  }
  function stepCatch() {
    if (!catchRun.on) return;
    catchRun.drops.forEach(function (d) { d.y += d.v; });
    catchRun.drops = catchRun.drops.filter(function (d) {
      if (d.y > catchC.height - 30 && Math.abs(d.x - catchRun.x) < 34) { catchRun.score += 1; return false; }
      return d.y < catchC.height + 20;
    });
    setTimeout(stepCatch, 16);
  }
  function endCatch() {
    catchRun.on = false;
    clearInterval(catchRun.timer);
    cancelAnimationFrame(catchRun.raf);
    var best = Number(read("claire-catch") || 0);
    if (catchRun.score > best) store("claire-catch", String(catchRun.score));
    catchStatus.textContent = "Caught " + catchRun.score + " · best " + read("claire-catch") + " · press start";
    $("#catchStart").textContent = "▶ start";
  }
  $("#catchStart").addEventListener("click", function () {
    if (catchRun.on) { endCatch(); return; }
    $("#catchStart").textContent = "❚❚ stop";
    startCatch();
  });
  document.addEventListener("keydown", function (e) {
    if (!catchRun.on) return;
    if (e.key === "ArrowLeft") { catchRun.x = Math.max(24, catchRun.x - 32); e.preventDefault(); }
    if (e.key === "ArrowRight") { catchRun.x = Math.min(catchC.width - 24, catchRun.x + 32); e.preventDefault(); }
  });
  catchC.addEventListener("pointermove", function (e) {
    var r = catchC.getBoundingClientRect();
    catchRun.x = Math.max(24, Math.min(catchC.width - 24, ((e.clientX - r.left) / r.width) * catchC.width));
  });

  /* ---------------------------------------------------------- board print */
  $("#printBoard").addEventListener("click", function () { window.print(); });

  if (reduced) { document.body.classList.add("reduced"); }
})();