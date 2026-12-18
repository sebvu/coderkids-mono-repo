/* ============================================================
   HENRIK'S BLOCK BASE
   ============================================================ */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  /* ---------------- theme ---------------- */
  const root = document.documentElement;
  const themeBtn = $('#theme-toggle');
  const schemeMeta = $('meta[name="color-scheme"]');

  function paintTheme(theme) {
    root.dataset.theme = theme;
    if (schemeMeta) schemeMeta.content = theme;
    const dark = theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'Switch to daylight theme' : 'Switch to night op theme');
    themeBtn.textContent = dark ? '☾' : '☀';
  }

  let storedTheme = null;
  try { storedTheme = localStorage.getItem('henrik-theme'); } catch { /* ignore */ }
  if (storedTheme === 'light' || storedTheme === 'dark') {
    paintTheme(storedTheme);
  } else {
    paintTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  themeBtn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    paintTheme(next);
    try { localStorage.setItem('henrik-theme', next); } catch { /* ignore */ }
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (ev) => {
    let saved = null;
    try { saved = localStorage.getItem('henrik-theme'); } catch { /* ignore */ }
    if (!saved) paintTheme(ev.matches ? 'dark' : 'light');
  });

  /* ---------------- music ---------------- */
  const audio = $('#music');
  const musicBtn = $('#music-toggle');
  const nowPlaying = $('#now-playing');

  function syncMusic() {
    const playing = !audio.paused;
    musicBtn.setAttribute('aria-pressed', String(playing));
    musicBtn.setAttribute('aria-label', playing ? 'Pause Laser Heart' : 'Play Laser Heart');
    musicBtn.textContent = playing ? '❚❚' : '♪';
    nowPlaying.textContent = playing ? 'Laser Heart' : 'music off';
  }

  musicBtn.addEventListener('click', () => {
    if (audio.paused) {
      audio.play().then(() => {
        try { localStorage.setItem('henrik-music', 'on'); } catch { /* ignore */ }
      }).catch(() => { nowPlaying.textContent = 'tap again to play'; });
    } else {
      audio.pause();
      try { localStorage.setItem('henrik-music', 'off'); } catch { /* ignore */ }
    }
  });
  audio.addEventListener('play', syncMusic);
  audio.addEventListener('pause', syncMusic);
  syncMusic();
  try {
    if (localStorage.getItem('henrik-music') === 'on') {
      audio.play().catch(() => { nowPlaying.textContent = 'press ♪ to play'; });
    }
  } catch { /* ignore */ }

  /* ---------------- lightbox ---------------- */
  const lightbox = $('#lightbox');
  const lightboxImg = $('#lightbox-img');
  const lightboxCap = $('#lightbox-cap');
  const lightboxTitle = $('#lightbox-title');

  $$('.lightbox-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const img = $('img', btn);
      lightboxImg.src = btn.dataset.full;
      lightboxImg.alt = img ? img.alt : '';
      lightboxCap.textContent = btn.dataset.caption || '';
      lightboxTitle.textContent = btn.dataset.caption || 'Picture';
      lightbox.showModal();
    });
  });
  $('#lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.close();
  });

  /* ---------------- tiny audio blips ---------------- */
  let actx = null;
  function blip(freq = 220, dur = 0.07, type = 'square', gain = 0.05) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = actx.createOscillator();
      const g = actx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.value = gain;
      osc.connect(g).connect(actx.destination);
      osc.start();
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      osc.stop(actx.currentTime + dur);
    } catch { /* audio is a bonus */ }
  }

  /* ============================================================
     COLOUR BOOK
     ============================================================ */
  const SVG_HEAD = 'viewBox="0 0 900 620" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"';

  const SHEETS = [
    {
      name: 'Tank',
      note: 'Tank. Big wheels, big barrel, colour it however you want.',
      svg: `<svg ${SVG_HEAD}>
        <rect x="140" y="330" width="560" height="150" rx="10"/>
        <path d="M160 330 L160 290 L600 290 L630 330"/>
        <rect x="255" y="222" width="255" height="78" rx="8"/>
        <rect x="505" y="245" width="205" height="26" rx="8"/>
        <rect x="700" y="238" width="42" height="40" rx="5"/>
        <circle cx="225" cy="490" r="48"/><circle cx="225" cy="490" r="20"/>
        <circle cx="345" cy="490" r="48"/><circle cx="345" cy="490" r="20"/>
        <circle cx="465" cy="490" r="48"/><circle cx="465" cy="490" r="20"/>
        <circle cx="585" cy="490" r="48"/><circle cx="585" cy="490" r="20"/>
        <circle cx="690" cy="452" r="34"/><circle cx="690" cy="452" r="14"/>
        <path d="M120 348 L120 462 M760 348 L760 462"/>
        <path class="thin" d="M300 250 L300 290 M330 250 L330 290 M360 250 L360 290"/>
        <path class="thin" d="M170 355 L640 355 M170 420 L640 420"/>
        <path class="thin" d="M180 300 L230 300 M180 312 L230 312"/>
        <path d="M330 180 L330 222 M400 170 L400 222 M470 180 L470 222"/>
        <path class="thin" d="M284 236 L284 250 M284 264 L284 278"/>
        <path class="thin" d="M120 380 L140 380 M120 430 L140 430 M740 380 L760 380 M740 430 L760 430"/>
      </svg>`
    },
    {
      name: 'Jet',
      note: 'Jet. Pointy nose, swept wings. Give it a shark mouth if you like.',
      svg: `<svg ${SVG_HEAD}>
        <path d="M120 310 L580 290 Q690 286 770 310 Q690 334 580 330 L120 310 Z"/>
        <path d="M380 300 L250 160 L340 160 L470 290 Z"/>
        <path d="M380 320 L250 460 L340 460 L470 330 Z"/>
        <path d="M150 300 L120 250 L200 250 L235 290"/>
        <path d="M150 320 L120 370 L200 370 L235 330"/>
        <path d="M560 292 L610 210 L680 210 L650 296"/>
        <path d="M560 328 L610 410 L680 410 L650 324"/>
        <ellipse cx="430" cy="310" rx="52" ry="24"/>
        <path class="thin" d="M250 250 L330 274 M250 370 L330 346"/>
        <path class="thin" d="M140 310 L560 310"/>
        <path d="M120 300 L90 292 M120 320 L90 328"/>
        <circle cx="640" cy="310" r="12"/>
      </svg>`
    },
    {
      name: 'Jeep',
      note: 'Jeep. Open top, chunky tyres, spare wheel on the back.',
      svg: `<svg ${SVG_HEAD}>
        <path d="M180 410 L180 318 L300 318 L350 250 L560 250 L620 318 L720 318 L740 410 Z"/>
        <path d="M315 318 L360 268 L540 268 L590 318"/>
        <path d="M360 268 L360 318 M450 268 L450 318 M540 268 L540 318"/>
        <circle cx="260" cy="430" r="52"/><circle cx="260" cy="430" r="22"/>
        <circle cx="655" cy="430" r="52"/><circle cx="655" cy="430" r="22"/>
        <path d="M180 355 L740 355"/>
        <rect x="700" y="360" width="60" height="40" rx="6"/>
        <circle cx="730" cy="380" r="16"/>
        <path d="M190 300 L250 300 M190 286 L250 286"/>
        <path class="thin" d="M330 355 L330 410 M390 355 L390 410 M450 355 L450 410"/>
        <path class="thin" d="M240 395 L680 395"/>
        <path d="M600 250 L600 210 M620 250 L620 210"/>
      </svg>`
    },
    {
      name: 'Helmet',
      note: 'Helmet. Add your own name stripe across the front.',
      svg: `<svg ${SVG_HEAD}>
        <path d="M290 340 Q290 160 450 160 Q610 160 610 340 L610 400 Q610 440 560 440 L340 440 Q290 440 290 400 Z"/>
        <path d="M290 340 Q230 350 230 392 Q230 430 290 430"/>
        <path d="M610 340 Q670 350 670 392 Q670 430 610 430"/>
        <path d="M300 412 Q450 462 600 412"/>
        <path d="M330 370 Q450 404 570 370"/>
        <path class="thin" d="M380 440 L370 500 Q370 530 400 530"/>
        <path class="thin" d="M520 440 L530 500 Q530 530 500 530"/>
        <rect x="415" y="500" width="70" height="46" rx="8"/>
        <path class="thin" d="M380 210 Q450 190 520 210"/>
        <path class="thin" d="M330 260 Q450 232 570 260"/>
        <path class="thin" d="M305 310 Q450 278 595 310"/>
        <circle cx="450" cy="330" r="30"/>
        <path d="M450 312 L458 330 L450 348 L442 330 Z"/>
      </svg>`
    },
    {
      name: 'Dog tags',
      note: 'Dog tags. Name and base number are ready for you to fill in.',
      svg: `<svg ${SVG_HEAD}>
        <path d="M300 90 Q450 220 600 90"/>
        <path d="M300 90 Q450 240 600 90" class="thin"/>
        <circle cx="300" cy="90" r="12"/><circle cx="600" cy="90" r="12"/>
        <path d="M450 205 L450 250"/>
        <path d="M450 250 L380 330 Q370 380 405 400 L500 400 Q535 380 525 330 L455 250"/>
        <rect x="392" y="360" width="140" height="60" rx="8"/>
        <path d="M462 400 L500 470 Q520 520 480 528 L420 528 Q390 510 410 478 L448 408" transform="translate(0 0)"/>
        <rect x="420" y="492" width="96" height="42" rx="6"/>
        <path class="thin" d="M405 380 L520 380 M405 396 L500 396"/>
        <path class="thin" d="M380 420 Q450 442 525 420"/>
        <path class="thin" d="M430 500 L505 500 M430 512 L480 512"/>
        <path class="thin" d="M470 268 L570 300 Q610 330 585 372"/>
        <path class="thin" d="M570 300 L640 300"/>
      </svg>`
    },
    {
      name: 'Sandbags',
      note: 'Sandbag wall. Stack, angle and colour the bags to make it real.',
      svg: `<svg ${SVG_HEAD}>
        <path d="M120 540 L790 540"/>
        <rect x="150" y="430" width="180" height="90" rx="38"/>
        <rect x="340" y="430" width="180" height="90" rx="38"/>
        <rect x="530" y="430" width="180" height="90" rx="38"/>
        <rect x="240" y="345" width="180" height="90" rx="38"/>
        <rect x="430" y="345" width="180" height="90" rx="38"/>
        <rect x="340" y="260" width="180" height="90" rx="38"/>
        <path class="thin" d="M150 475 L330 475 M340 475 L520 475 M530 475 L710 475"/>
        <path class="thin" d="M240 390 L420 390 M430 390 L610 390"/>
        <path class="thin" d="M340 305 L520 305"/>
        <path class="thin" d="M190 448 Q205 455 200 470 M420 448 Q435 455 430 470 M610 448 Q625 455 620 470"/>
        <path class="thin" d="M280 363 Q295 370 290 385 M510 363 Q525 370 520 385"/>
        <path class="thin" d="M380 278 Q395 285 390 300"/>
        <path d="M120 540 L120 470 L150 470"/>
        <path d="M790 540 L790 470 L760 470"/>
        <path class="thin" d="M160 120 L160 200 M740 120 L740 200"/>
        <path class="thin" d="M160 140 L240 140 M660 140 L740 140"/>
      </svg>`
    },
    {
      name: 'Skeleton',
      note: 'Skeleton. The enemy. Give it a rusty sword and glow-in-the-dark eyes.',
      svg: `<svg ${SVG_HEAD}>
        <path d="M420 150 Q420 90 500 90 Q580 90 580 150 Q580 190 555 210 L555 250 L445 250 L445 210 Q420 190 420 150 Z"/>
        <circle cx="470" cy="165" r="20"/><circle cx="530" cy="165" r="20"/>
        <path d="M490 200 L480 220 L500 220 L490 240"/>
        <path class="thin" d="M445 195 L455 195 M455 195 L455 205 M445 175 L455 175"/>
        <path d="M500 250 L500 360"/>
        <path d="M440 285 L560 285 M440 320 L560 320 M450 355 L550 355"/>
        <path d="M500 300 L440 300 L410 340 M500 330 L560 330 L590 370"/>
        <path d="M410 340 L390 380 M590 370 L610 410"/>
        <path d="M500 360 L450 420 L445 490 M500 360 L550 420 L555 490"/>
        <path d="M445 490 L420 540 M445 490 L470 540 M555 490 L530 540 M555 490 L580 540"/>
        <path d="M590 370 L640 320 L700 320"/>
        <path d="M700 320 L720 260 L748 262 L730 324"/>
        <rect x="690" y="310" width="16" height="70" rx="4"/>
        <path d="M420 150 L420 120 M580 150 L580 120"/>
        <path class="thin" d="M420 130 L380 100 M580 130 L620 100"/>
        <path class="thin" d="M500 250 L500 260 M470 375 L470 385 M530 375 L530 385"/>
      </svg>`
    },
    {
      name: 'T-Rex sheet',
      note: 'T-Rex sheet. Paint straight over the boss and keep the detail.',
      bg: './media/img/sprites.png',
      svg: `<svg ${SVG_HEAD}></svg>`
    }
  ];

  const colourCanvas = $('#colour-canvas');
  const cctx = colourCanvas.getContext('2d', { willReadFrequently: true });
  const sheetBg = $('#sheet-bg');
  const sheetLines = $('#sheet-lines');
  const sheetNote = $('#sheet-note');
  const palette = $('#palette');
  const brushInput = $('#brush-size');
  const brushOut = $('#brush-out');
  const eraserBtn = $('#eraser');

  let currentSheet = 0;
  let colour = '#5aa832';
  let brush = 18;
  let drawing = false;
  let erasing = false;
  let lastPt = null;

  function clearPaint() {
    cctx.save();
    cctx.setTransform(1, 0, 0, 1, 0, 0);
    cctx.clearRect(0, 0, colourCanvas.width, colourCanvas.height);
    cctx.restore();
  }

  function loadSheet(index) {
    currentSheet = index;
    const sheet = SHEETS[index];
    clearPaint();
    const parsed = new DOMParser().parseFromString(sheet.svg, 'image/svg+xml');
    sheetLines.replaceChildren(document.importNode(parsed.documentElement, true));
    sheetNote.textContent = sheet.note;
    $$('.sheet-chip').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.sheet) === index));
    });
    if (sheet.bg) {
      sheetBg.hidden = false;
      sheetBg.src = sheet.bg;
      sheetBg.alt = 'T-Rex character sheet with front, side and back views, expressions and animation poses';
    } else {
      sheetBg.hidden = true;
      sheetBg.removeAttribute('src');
      sheetBg.alt = '';
    }
  }

  $$('.sheet-chip').forEach((chip) => {
    chip.addEventListener('click', () => loadSheet(Number(chip.dataset.sheet)));
  });

  palette.addEventListener('click', (e) => {
    const sw = e.target.closest('.swatch');
    if (!sw) return;
    colour = sw.dataset.colour;
    erasing = false;
    eraserBtn.setAttribute('aria-pressed', 'false');
    $$('.swatch').forEach((s) => s.setAttribute('aria-pressed', String(s === sw)));
  });

  brushInput.addEventListener('input', () => {
    brush = Number(brushInput.value);
    brushOut.textContent = String(brush);
  });

  eraserBtn.addEventListener('click', () => {
    erasing = !erasing;
    eraserBtn.setAttribute('aria-pressed', String(erasing));
  });

  function canvasPoint(ev) {
    const r = colourCanvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * colourCanvas.width,
      y: ((ev.clientY - r.top) / r.height) * colourCanvas.height
    };
  }

  function paintAt(p) {
    cctx.save();
    cctx.lineCap = 'round';
    cctx.lineJoin = 'round';
    cctx.globalCompositeOperation = erasing ? 'destination-out' : 'source-over';
    cctx.strokeStyle = colour;
    cctx.fillStyle = colour;
    cctx.lineWidth = brush;
    if (lastPt) {
      cctx.beginPath();
      cctx.moveTo(lastPt.x, lastPt.y);
      cctx.lineTo(p.x, p.y);
      cctx.stroke();
    }
    cctx.beginPath();
    cctx.arc(p.x, p.y, brush / 2, 0, Math.PI * 2);
    cctx.fill();
    cctx.restore();
    lastPt = p;
  }

  colourCanvas.addEventListener('pointerdown', (e) => {
    drawing = true;
    lastPt = null;
    paintAt(canvasPoint(e));
    try { colourCanvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
  });
  colourCanvas.addEventListener('pointermove', (e) => {
    if (drawing) paintAt(canvasPoint(e));
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => {
    colourCanvas.addEventListener(t, () => { drawing = false; lastPt = null; });
  });

  $('#clear-sheet').addEventListener('click', clearPaint);

  function compositeSheet(withLines) {
    const out = document.createElement('canvas');
    out.width = colourCanvas.width;
    out.height = colourCanvas.height;
    const octx = out.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, out.width, out.height);
    if (!sheetBg.hidden && sheetBg.complete && sheetBg.naturalWidth) {
      const scale = Math.max(out.width / sheetBg.naturalWidth, out.height / sheetBg.naturalHeight);
      const bw = sheetBg.naturalWidth * scale;
      const bh = sheetBg.naturalHeight * scale;
      octx.drawImage(sheetBg, (out.width - bw) / 2, (out.height - bh) / 2, bw, bh);
    }

    const finish = () => {
      octx.globalCompositeOperation = 'multiply';
      octx.drawImage(colourCanvas, 0, 0);
      octx.globalCompositeOperation = 'source-over';
      if (!withLines || !sheetLines.querySelector('svg')) return out.toDataURL('image/png');
      const svg = sheetLines.querySelector('svg');
      if (!svg) return out.toDataURL('image/png');
      const clone = svg.cloneNode(true);
      clone.setAttribute('width', String(out.width));
      clone.setAttribute('height', String(out.height));
      const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        octx.drawImage(img, 0, 0, out.width, out.height);
        URL.revokeObjectURL(url);
        sheetNote.dataset.ready = out.toDataURL('image/png');
        sheetNote.dispatchEvent(new CustomEvent('composited', { detail: sheetNote.dataset.ready }));
      };
      img.src = url;
    };

    finish();
    return out;
  }

  function currentComposite(callback) {
    delete sheetNote.dataset.ready;
    let done = false;
    let timer = 0;
    const out = compositeSheet(true);
    // If line-art is still rasterising, wait for the composited event.
    if (!sheetLines.querySelector('svg')) { callback(out.toDataURL('image/png')); return; }
    const finishOnce = (data) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sheetNote.removeEventListener('composited', handler);
      delete sheetNote.dataset.ready;
      callback(data);
    };
    const handler = (e) => finishOnce(e.detail);
    sheetNote.addEventListener('composited', handler);
    // Safety net for browsers that never fire the image onload.
    timer = setTimeout(() => {
      if (!done && sheetNote.dataset.ready) finishOnce(sheetNote.dataset.ready);
    }, 1500);
  }

  $('#save-sheet').addEventListener('click', () => {
    currentComposite((data) => {
      const a = document.createElement('a');
      const name = SHEETS[currentSheet].name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.href = data;
      a.download = `henrik-colouring-${name}.png`;
      a.click();
    });
  });

  $('#print-sheet').addEventListener('click', () => {
    currentComposite((data) => {
      let area = $('.print-area');
      if (!area) {
        area = document.createElement('div');
        area.className = 'print-area';
        document.body.append(area);
      }
      area.innerHTML = '';
      const img = document.createElement('img');
      img.src = data;
      img.alt = `Coloured ${SHEETS[currentSheet].name}`;
      area.append(img);
      document.body.classList.add('printing');
      const cleanup = () => {
        document.body.classList.remove('printing');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.print();
      setTimeout(cleanup, 1500);
    });
  });

  loadSheet(0);

  /* ============================================================
     SURVIVE — top-down blocky defence
     ============================================================ */
  const sCanvas = $('#survive-canvas');
  const sctx = sCanvas.getContext('2d');
  const W = sCanvas.width;
  const H = sCanvas.height;
  const sOverlay = $('#game-overlay');
  const sOverlayTitle = $('#overlay-title');
  const sOverlayText = $('#overlay-text');
  const sStart = $('#game-start');
  const waveFlash = $('#wave-flash');
  const healthBar = $('#health-bar');
  const healthWrap = $('#health-wrap');
  const healthNum = $('#health-num');
  const waveNum = $('#wave-num');
  const scoreNum = $('#score-num');
  const gearNum = $('#gear-num');
  const bestScoreEl = $('#best-score');

  const SAFE = { x: 0, y: 150, w: 210, h: 300 };
  const TOTAL_WAVES = 10;
  const keys = Object.create(null);
  const touchMove = { up: false, down: false, left: false, right: false };

  const sprite = new Image();
  sprite.src = './media/img/sprites.png';
  let spriteReady = false;
  sprite.addEventListener('load', () => { spriteReady = true; });

  const game = {
    running: false,
    over: false,
    paused: false,
    health: 100,
    maxHealth: 100,
    score: 0,
    wave: 0,
    waveActive: false,
    spawnQueue: 0,
    spawnTimer: 0,
    spawnGap: 1.2,
    breakTimer: 0,
    elapsed: 0,
    player: { x: 150, y: 300, r: 15, speed: 190, faceX: 1, faceY: 0, swordCd: 0, swordT: 0, bowCd: 0, hurt: 0, inBase: true },
    vehicle: null,
    vehicleTimer: 0,
    enemies: [],
    arrows: [],
    shells: [],
    pickups: [],
    particles: [],
    floaters: [],
    boss: null,
    lastTime: 0,
    best: Number(localStorage.getItem('henrik-best') || 0)
  };

  bestScoreEl.textContent = String(game.best);

  function baseBackdrop() {
    const bg = document.createElement('canvas');
    bg.width = W;
    bg.height = H;
    const g = bg.getContext('2d');
    const tiles = ['#5d7a3c', '#587436', '#668443', '#4e6a31', '#6b7f45'];
    const cell = 40;
    for (let y = 0; y < H; y += cell) {
      for (let x = 0; x < W; x += cell) {
        g.fillStyle = pick(tiles);
        g.fillRect(x, y, cell, cell);
        if (Math.random() < 0.32) {
          g.fillStyle = 'rgba(30,40,20,.28)';
          g.fillRect(x + (Math.random() * 26 | 0), y + (Math.random() * 26 | 0), 8, 6);
        }
        if (Math.random() < 0.1) {
          g.fillStyle = 'rgba(240,240,200,.18)';
          g.fillRect(x + 6, y + 6, 4, 4);
        }
      }
    }
    // dirt path
    g.fillStyle = '#8a6a3e';
    g.fillRect(210, 250, W - 210, 110);
    g.fillStyle = 'rgba(0,0,0,.12)';
    for (let i = 0; i < 90; i++) g.fillRect(rand(220, W), rand(255, 350), 6, 4);
    // gravel scatter
    for (let i = 0; i < 130; i++) {
      g.fillStyle = Math.random() < 0.5 ? '#9b9b8a' : '#6f6f5e';
      g.fillRect(rand(0, W), rand(0, H), 5, 4);
    }
    return bg;
  }
  const worldBg = baseBackdrop();

  function resetGame() {
    Object.assign(game, {
      health: 100, score: 0, wave: 0, waveActive: false, spawnQueue: 0, spawnTimer: 0,
      breakTimer: 1.5, elapsed: 0, paused: false, over: false, vehicle: null, vehicleTimer: 0,
      boss: null, enemies: [], arrows: [], shells: [], pickups: [], particles: [], floaters: []
    });
    game.player = { x: 150, y: 300, r: 15, speed: 190, faceX: 1, faceY: 0, swordCd: 0, swordT: 0, bowCd: 0, hurt: 0, inBase: true };
    sOverlay.hidden = false;
    sOverlayTitle.textContent = 'Base under attack';
    sOverlayText.textContent = 'WASD to move. Space or click = sword. F = bow. E = ride a vehicle. Survive 10 waves.';
    sStart.textContent = 'Start wave 1';
    syncHud();
    drawSurvive();
  }

  function syncHud() {
    const pct = clamp(game.health / game.maxHealth, 0, 1) * 100;
    healthBar.style.width = `${pct}%`;
    healthWrap.classList.toggle('warn', pct <= 55 && pct > 28);
    healthWrap.classList.toggle('crit', pct <= 28);
    healthNum.textContent = String(Math.max(0, Math.round(game.health)));
    waveNum.textContent = `${game.wave} / ${TOTAL_WAVES}`;
    scoreNum.textContent = String(game.score);
    gearNum.textContent = game.vehicle ? game.vehicle.type.toUpperCase() : 'Sword + bow';
  }

  function flashWave(text) {
    waveFlash.textContent = text;
    waveFlash.classList.add('show');
    clearTimeout(flashWave.t);
    flashWave.t = setTimeout(() => waveFlash.classList.remove('show'), 1300);
  }

  function startWave() {
    if (game.wave >= TOTAL_WAVES) return;
    game.wave++;
    game.waveActive = true;
    game.spawnQueue = 4 + game.wave * 3;
    game.spawnGap = Math.max(0.35, 1.2 - game.wave * 0.08);
    game.spawnTimer = 0.4;
    game.breakTimer = 0;
    game.boss = null;
    if (game.wave % 5 === 0) {
      spawnBoss();
      flashWave(`Wave ${game.wave} — BOSS`);
      blip(90, 0.4, 'sawtooth', 0.08);
    } else {
      flashWave(`Wave ${game.wave}`);
      blip(440, 0.12, 'square', 0.05);
    }
    // wave supply drop
    if (game.wave > 1) spawnPickup();
    syncHud();
  }

  function spawnPoint() {
    const edge = Math.random();
    if (edge < 0.55) return { x: rand(260, W - 30), y: H + 30 };
    if (edge < 0.8) return { x: W + 30, y: rand(60, H - 40) };
    return { x: rand(260, W - 30), y: -30 };
  }

  function spawnEnemy(type) {
    const p = spawnPoint();
    const stats = type === 'skeleton'
      ? { hp: 42, speed: 52, dmg: 8, r: 15, score: 10 }
      : { hp: 74, speed: 33, dmg: 12, r: 18, score: 15 };
    game.enemies.push({ type, x: p.x, y: p.y, ...stats, maxHp: stats.hp, hitT: 0, atkT: 0, wob: Math.random() * 6.28 });
  }

  function spawnBoss() {
    game.boss = {
      type: 'trex', x: W + 140, y: H / 2, r: 54, hp: 620, maxHp: 620,
      speed: 30, dmg: 22, atkT: 0, hitT: 0, score: 250, wob: 0
    };
  }

  function spawnPickup() {
    const types = ['tank', 'jeep', 'jet'];
    const type = types[(game.wave + game.score) % types.length];
    const x = rand(300, W - 120);
    const y = rand(120, H - 80);
    game.pickups.push({ type, x, y, life: 26, bob: Math.random() * 6.28 });
  }

  function spawnParticles(x, y, colour, count = 8) {
    for (let i = 0; i < count; i++) {
      game.particles.push({
        x, y, vx: rand(-2.6, 2.6), vy: rand(-2.6, 2.6),
        life: rand(0.25, 0.7), colour, size: rand(2, 5)
      });
    }
  }

  function addFloater(x, y, text, colour = '#fff') {
    game.floaters.push({ x, y, text, life: 0.9, colour });
  }

  function hurtPlayer(amount) {
    if (game.player.hurt > 0) return;
    game.health -= amount;
    game.player.hurt = 0.55;
    spawnParticles(game.player.x, game.player.y, '#c0392b', 6);
    blip(140, 0.1, 'sawtooth', 0.06);
    syncHud();
    if (game.health <= 0) endGame(false);
  }

  function damageEnemy(e, amount, kx = 0, ky = 0) {
    e.hp -= amount;
    e.hitT = 0.16;
    e.x += kx;
    e.y += ky;
    addFloater(e.x, e.y - e.r, `-${amount}`, '#ffe9a8');
    if (e === game.boss) {
      if (e.hp <= 0) {
        game.score += e.score;
        spawnParticles(e.x, e.y, '#e0b53c', 34);
        addFloater(e.x, e.y, 'BOSS DOWN', '#e0b53c');
        game.boss = null;
        blip(70, 0.5, 'sawtooth', 0.09);
        syncHud();
      }
      return;
    }
    if (e.hp <= 0) {
      game.score += e.score;
      spawnParticles(e.x, e.y, e.type === 'skeleton' ? '#e8e4d2' : '#7f9a52', 10);
      game.enemies.splice(game.enemies.indexOf(e), 1);
      blip(180, 0.05, 'triangle', 0.03);
      syncHud();
    }
  }

  function swordSwing() {
    const p = game.player;
    if (p.swordCd > 0) return;
    p.swordCd = game.vehicle ? 0.4 : 0.34;
    p.swordT = 0.24;
    blip(520, 0.07, 'triangle', 0.045);
    const reach = game.vehicle ? 70 : 66;
    const targets = game.boss ? game.enemies.concat(game.boss) : game.enemies;
    targets.forEach((e) => {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + e.r) return;
      const dot = (dx / (dist || 1)) * p.faceX + (dy / (dist || 1)) * p.faceY;
      if (dist > 40 && dot < 0.15) return;
      damageEnemy(e, game.vehicle ? 38 : 26, (dx / (dist || 1)) * 14, (dy / (dist || 1)) * 14);
    });
  }

  function shootBow() {
    const p = game.player;
    if (p.bowCd > 0) return;
    if (game.vehicle) { vehicleFire(); return; }
    p.bowCd = 0.5;
    game.arrows.push({ x: p.x + p.faceX * 20, y: p.y + p.faceY * 20, vx: p.faceX * 560, vy: p.faceY * 560, life: 1.4 });
    blip(760, 0.06, 'triangle', 0.03);
  }

  function vehicleFire() {
    const p = game.player;
    if (!game.vehicle || p.bowCd > 0) return;
    const vehicle = game.vehicle;
    p.bowCd = vehicle.type === 'jeep' ? 0.12 : 0.5;
    const spread = vehicle.type === 'jeep' ? 0.05 : 0;
    const angle = Math.atan2(p.faceY, p.faceX) + rand(-spread, spread);
    if (vehicle.type === 'tank') {
      game.shells.push({ x: p.x, y: p.y, vx: Math.cos(angle) * 420, vy: Math.sin(angle) * 420, life: 1.1, dmg: 34, radius: 52 });
      blip(110, 0.14, 'square', 0.06);
    } else if (vehicle.type === 'jet') {
      game.shells.push({ x: p.x, y: p.y, vx: Math.cos(angle) * 620, vy: Math.sin(angle) * 620, life: 0.9, dmg: 24, radius: 34 });
      blip(340, 0.05, 'sawtooth', 0.04);
    } else {
      game.shells.push({ x: p.x, y: p.y, vx: Math.cos(angle) * 700, vy: Math.sin(angle) * 700, life: 0.7, dmg: 11, radius: 20 });
      blip(620, 0.04, 'square', 0.03);
    }
  }

  function ride() {
    const p = game.player;
    if (game.vehicle) {
      game.vehicle = null;
      game.vehicleTimer = 0;
      p.speed = 190;
      addFloater(p.x, p.y - 30, 'DISMOUNT', '#fff');
      syncHud();
      return;
    }
    let nearest = null;
    let nd = 70;
    game.pickups.forEach((pu) => {
      const d = Math.hypot(pu.x - p.x, pu.y - p.y);
      if (d < nd) { nd = d; nearest = pu; }
    });
    if (!nearest) { addFloater(p.x, p.y - 30, 'NO RIDE NEAR', '#fff'); return; }
    game.pickups.splice(game.pickups.indexOf(nearest), 1);
    equipVehicle(nearest.type);
  }

  function equipVehicle(type) {
    const stats = {
      tank: { speed: 125, timer: 22 },
      jeep: { speed: 290, timer: 18 },
      jet: { speed: 330, timer: 16 }
    }[type];
    const p = game.player;
    game.vehicle = { type };
    game.vehicleTimer = stats.timer;
    p.speed = stats.speed;
    addFloater(p.x, p.y - 34, type.toUpperCase(), '#ffe9a8');
    blip(300, 0.16, 'square', 0.06);
    syncHud();
  }

  function endGame(won) {
    game.running = false;
    game.over = true;
    if (game.score > game.best) {
      game.best = game.score;
      bestScoreEl.textContent = String(game.best);
      try { localStorage.setItem('henrik-best', String(game.best)); } catch { /* ignore */ }
    }
    sOverlay.hidden = false;
    sOverlayTitle.textContent = won ? 'BASE HELD!' : 'BASE OVERRUN';
    sOverlayText.textContent = won
      ? `Ten waves. The wall is still up. Final score ${game.score}. You are the commander.`
      : `The monsters got through. Score ${game.score}, wave ${game.wave}. Rebuild and try again.`;
    sStart.textContent = won ? 'Defend again' : 'Restart the base';
    blip(won ? 660 : 90, won ? 0.5 : 0.6, won ? 'triangle' : 'sawtooth', 0.08);
  }

  function pauseGame() {
    if (!game.running) return;
    game.paused = !game.paused;
    if (game.paused) {
      sOverlay.hidden = false;
      sOverlayTitle.textContent = 'Paused';
      sOverlayText.textContent = 'The base waits. Press P or the button to keep going.';
      sStart.textContent = 'Resume';
    } else {
      sOverlay.hidden = true;
      sCanvas.focus({ preventScroll: true });
    }
  }

  function focusSurvive() {
    try { sCanvas.focus({ preventScroll: true }); } catch { sCanvas.focus(); }
  }

  sStart.addEventListener('click', () => {
    if (game.over) {
      resetGame();
      game.running = true;
      game.over = false;
      sOverlay.hidden = true;
      focusSurvive();
      startWave();
      runSurviveLoop();
      return;
    }
    if (game.paused) {
      game.paused = false;
      sOverlay.hidden = true;
      focusSurvive();
      runSurviveLoop();
      return;
    }
    if (!game.running) {
      resetGame();
      game.running = true;
      sOverlay.hidden = true;
      focusSurvive();
      startWave();
      runSurviveLoop();
    }
  });

  // input
  window.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'audio') return;
    const key = e.key.toLowerCase();
    const onCanvas = document.activeElement === sCanvas;
    if (onCanvas && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }
    if (onCanvas && game.running) {
      if (key === 'p') { pauseGame(); return; }
      if (game.paused) return;
      if (key === ' ') { swordSwing(); return; }
      if (key === 'f') { shootBow(); return; }
      if (key === 'e') { ride(); return; }
    }
    if (!game.paused) keys[key] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    for (const k in touchMove) touchMove[k] = false;
  });

  sCanvas.addEventListener('pointerdown', (e) => {
    if (!game.running || game.paused) return;
    sCanvas.focus();
    const r = sCanvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const p = game.player;
    const d = Math.hypot(x - p.x, y - p.y) || 1;
    p.faceX = (x - p.x) / d;
    p.faceY = (y - p.y) / d;
    if (game.vehicle) { vehicleFire(); swordSwing(); } else { swordSwing(); }
  });
  sCanvas.addEventListener('pointermove', (e) => {
    if (!game.running || game.paused || e.pointerType !== 'mouse') return;
    const r = sCanvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const p = game.player;
    const d = Math.hypot(x - p.x, y - p.y) || 1;
    p.faceX = (x - p.x) / d;
    p.faceY = (y - p.y) / d;
  });

  function bindHold(btn, prop) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!game.running || game.paused) return;
      touchMove[prop] = true;
      btn.classList.add('held');
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => {
      btn.addEventListener(t, () => { touchMove[prop] = false; btn.classList.remove('held'); });
    });
  }
  bindHold($('.dpad-u'), 'up');
  bindHold($('.dpad-d'), 'down');
  bindHold($('.dpad-l'), 'left');
  bindHold($('.dpad-r'), 'right');
  $('#touch-sword').addEventListener('click', () => { if (game.running && !game.paused) swordSwing(); });
  $('#touch-bow').addEventListener('click', () => { if (game.running && !game.paused) shootBow(); });
  $('#touch-ride').addEventListener('click', () => { if (game.running && !game.paused) ride(); });

  function updateSurvive(dt) {
    const p = game.player;
    if (p.swordCd > 0) p.swordCd -= dt;
    if (p.swordT > 0) p.swordT -= dt;
    if (p.bowCd > 0) p.bowCd -= dt;
    if (p.hurt > 0) p.hurt -= dt;

    let dx = 0;
    let dy = 0;
    if (keys.a || keys.arrowleft || touchMove.left) dx -= 1;
    if (keys.d || keys.arrowright || touchMove.right) dx += 1;
    if (keys.w || keys.arrowup || touchMove.up) dy -= 1;
    if (keys.s || keys.arrowdown || touchMove.down) dy += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy) || 1;
      p.x = clamp(p.x + (dx / len) * p.speed * dt, 18, W - 18);
      p.y = clamp(p.y + (dy / len) * p.speed * dt, 18, H - 18);
      if (!game.vehicle) { p.faceX = dx / len; p.faceY = dy / len; }
    }
    p.inBase = p.x < SAFE.x + SAFE.w && p.y > SAFE.y && p.y < SAFE.y + SAFE.h;
    if (p.inBase) {
      const before = game.health;
      game.health = Math.min(game.maxHealth, game.health + 96 * dt / 10);
      if (game.health !== before) syncHud();
    }

    if (game.vehicleTimer > 0) {
      game.vehicleTimer -= dt;
      if (game.vehicleTimer <= 0) {
        game.vehicle = null;
        p.speed = 190;
        addFloater(p.x, p.y - 30, 'OUT OF FUEL', '#fff');
        syncHud();
      }
    }

    game.elapsed += dt;

    if (game.waveActive) {
      if (game.spawnQueue > 0) {
        game.spawnTimer -= dt;
        if (game.spawnTimer <= 0) {
          game.spawnTimer = game.spawnGap;
          if (game.wave % 5 === 0 && game.spawnQueue % 5 === 0) spawnEnemy('zombie');
          else spawnEnemy(Math.random() < 0.45 ? 'skeleton' : 'zombie');
          game.spawnQueue--;
        }
      }
      const alive = game.enemies.length + (game.boss ? 1 : 0);
      if (game.spawnQueue === 0 && alive === 0) {
        game.waveActive = false;
        if (game.wave >= TOTAL_WAVES) {
          endGame(true);
        } else {
          flashWave('WAVE CLEAR — heal up');
          game.breakTimer = 4.5;
          game.health = Math.min(game.maxHealth, game.health + 18);
          syncHud();
        }
      }
    } else if (game.running && !game.over) {
      game.breakTimer -= dt;
      if (game.breakTimer <= 0) startWave();
    }

    const targets = game.boss ? game.enemies.concat(game.boss) : game.enemies;
    targets.forEach((e) => {
      if (e.hitT > 0) e.hitT -= dt;
      e.wob += dt * 4;
      let ex = p.x - e.x;
      let ey = p.y - e.y;
      const d = Math.hypot(ex, ey) || 1;
      ex /= d; ey /= d;
      const slow = game.vehicle ? 0.72 : 1;
      e.x += ex * e.speed * slow * dt;
      e.y += ey * e.speed * slow * dt;
      e.atkT -= dt;
      if (d < e.r + p.r + 4 && e.atkT <= 0) {
        e.atkT = 1;
        hurtPlayer(e.dmg);
      }
    });

    // arrows
    for (let i = game.arrows.length - 1; i >= 0; i--) {
      const a = game.arrows[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.life -= dt;
      const list = (game.boss ? game.enemies.concat(game.boss) : game.enemies).slice();
      let hit = false;
      for (const e of list) {
        if (Math.hypot(e.x - a.x, e.y - a.y) < e.r + 6) {
          damageEnemy(e, 20, a.vx * 0.03, a.vy * 0.03);
          hit = true;
          break;
        }
      }
      if (hit || a.life <= 0 || a.x < -30 || a.x > W + 30 || a.y < -30 || a.y > H + 30) game.arrows.splice(i, 1);
    }

    // shells
    for (let i = game.shells.length - 1; i >= 0; i--) {
      const sh = game.shells[i];
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.life -= dt;
      let hit = false;
      const list = (game.boss ? game.enemies.concat(game.boss) : game.enemies).slice();
      for (const e of list) {
        if (Math.hypot(e.x - sh.x, e.y - sh.y) < e.r + 7) { hit = true; break; }
      }
      if (hit || sh.life <= 0) {
        const list2 = (game.boss ? game.enemies.concat(game.boss) : game.enemies).slice();
        list2.forEach((e) => {
          if (Math.hypot(e.x - sh.x, e.y - sh.y) < sh.radius + e.r) damageEnemy(e, sh.dmg, 6, 6);
        });
        spawnParticles(sh.x, sh.y, '#ffb347', 12);
        game.shells.splice(i, 1);
      }
    }

    // pickups
    for (let i = game.pickups.length - 1; i >= 0; i--) {
      const pu = game.pickups[i];
      pu.life -= dt;
      pu.bob += dt * 3;
      if (Math.hypot(pu.x - p.x, pu.y - p.y) < 32) {
        game.pickups.splice(i, 1);
        equipVehicle(pu.type);
        continue;
      }
      if (pu.life <= 0) game.pickups.splice(i, 1);
    }

    // particles & floaters
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
    for (let i = game.floaters.length - 1; i >= 0; i--) {
      const f = game.floaters[i];
      f.y -= 24 * dt;
      f.life -= dt;
      if (f.life <= 0) game.floaters.splice(i, 1);
    }
  }

  /* drawing */
  function drawTent(x, y) {
    sctx.fillStyle = 'rgba(0,0,0,.18)';
    sctx.fillRect(x + 4, y + 34, 56, 10);
    sctx.fillStyle = '#6d7f45';
    sctx.beginPath();
    sctx.moveTo(x, y + 30);
    sctx.lineTo(x + 30, y);
    sctx.lineTo(x + 60, y + 30);
    sctx.closePath();
    sctx.fill();
    sctx.fillStyle = '#485a2e';
    sctx.fillRect(x + 8, y + 30, 44, 26);
    sctx.fillStyle = '#2d3a1c';
    sctx.beginPath();
    sctx.moveTo(x + 24, y + 30);
    sctx.lineTo(x + 30, y + 44);
    sctx.lineTo(x + 36, y + 30);
    sctx.fill();
  }

  function drawBase() {
    // dirt floor + planks
    sctx.fillStyle = '#7a5c36';
    sctx.fillRect(SAFE.x, SAFE.y, SAFE.w, SAFE.h);
    sctx.fillStyle = 'rgba(0,0,0,.12)';
    for (let y = SAFE.y; y < SAFE.y + SAFE.h; y += 20) sctx.fillRect(SAFE.x, y, SAFE.w, 3);
    // wall
    for (let y = SAFE.y - 20; y < SAFE.y + SAFE.h + 20; y += 24) {
      sctx.fillStyle = '#8b8b78';
      sctx.fillRect(SAFE.x + SAFE.w - 14, y, 14, 22);
      sctx.fillStyle = '#6d6d5c';
      sctx.fillRect(SAFE.x + SAFE.w - 14, y + 16, 14, 6);
    }
    // gate gap marker
    sctx.fillStyle = 'rgba(255,255,255,.16)';
    sctx.fillRect(SAFE.x + SAFE.w - 18, 290, 22, 76);
    // sandbags corners
    sctx.fillStyle = '#a89463';
    [[18, 180], [18, 400], [160, 180], [160, 400]].forEach(([x, y]) => {
      for (let i = 0; i < 3; i++) {
        sctx.fillStyle = i % 2 ? '#b7a273' : '#9c8757';
        sctx.fillRect(x, y + i * 9, 28, 8);
      }
    });
    drawTent(30, 200);
    drawTent(110, 210);
    drawTent(60, 330);
    // radio mast
    sctx.strokeStyle = '#d9d2bd';
    sctx.lineWidth = 3;
    sctx.beginPath();
    sctx.moveTo(180, 180);
    sctx.lineTo(180, 130);
    sctx.moveTo(170, 142);
    sctx.lineTo(190, 142);
    sctx.stroke();
    sctx.fillStyle = '#e0b53c';
    sctx.beginPath();
    sctx.arc(180, 128, 4, 0, 7);
    sctx.fill();
    // flag
    sctx.fillStyle = '#e8e2ce';
    sctx.fillRect(30, 158, 4, 40);
    sctx.fillStyle = '#4a6d2b';
    sctx.fillRect(34, 158, 30, 20);
    sctx.fillStyle = '#e8e2ce';
    sctx.font = 'bold 14px monospace';
    sctx.fillText('H', 44, 173);
    sctx.fillStyle = 'rgba(255,255,255,.55)';
    sctx.font = '11px monospace';
    sctx.fillText('SAFE', 26, SAFE.y + SAFE.h + 16);
  }

  function drawPlayer() {
    const p = game.player;
    sctx.save();
    sctx.translate(p.x, p.y);
    if (p.hurt > 0 && Math.floor(p.hurt * 20) % 2) sctx.globalAlpha = 0.55;

    if (game.vehicle) {
      const v = game.vehicle.type;
      if (v === 'tank') {
        sctx.fillStyle = '#4f5b3a';
        sctx.fillRect(-26, -18, 52, 36);
        sctx.fillStyle = '#3c452c';
        sctx.fillRect(-30, -24, 12, 48);
        sctx.fillRect(18, -24, 12, 48);
        sctx.fillStyle = '#6b7a4c';
        sctx.beginPath();
        sctx.arc(0, 0, 14, 0, 7);
        sctx.fill();
        sctx.fillStyle = '#2b331e';
        sctx.fillRect(0, -4, 30, 8);
      } else if (v === 'jeep') {
        sctx.fillStyle = '#8a6a2f';
        sctx.fillRect(-22, -14, 44, 28);
        sctx.fillStyle = '#2f3a20';
        sctx.fillRect(-26, -20, 12, 40);
        sctx.fillRect(14, -20, 12, 40);
        sctx.fillStyle = '#c9b98a';
        sctx.fillRect(-8, -8, 16, 8);
      } else {
        sctx.fillStyle = '#9a9a90';
        sctx.beginPath();
        sctx.moveTo(30, 0);
        sctx.lineTo(-18, -20);
        sctx.lineTo(-10, 0);
        sctx.lineTo(-18, 20);
        sctx.closePath();
        sctx.fill();
        sctx.fillStyle = '#c96e2e';
        sctx.fillRect(-6, -4, 12, 8);
      }
      sctx.fillStyle = '#f0d9a0';
      sctx.fillRect(-4, -4, 8, 8);
    } else {
      // helmet
      sctx.fillStyle = '#3e5226';
      sctx.fillRect(-11, -18, 22, 10);
      sctx.fillRect(-13, -10, 26, 4);
      // face
      sctx.fillStyle = '#f0c99a';
      sctx.fillRect(-9, -8, 18, 16);
      sctx.fillStyle = '#241a10';
      sctx.fillRect(-5, -3, 3, 3);
      sctx.fillRect(3, -3, 3, 3);
      // body
      sctx.fillStyle = '#4d6a2d';
      sctx.fillRect(-10, 8, 20, 16);
      sctx.fillStyle = '#2e3d1b';
      sctx.fillRect(-10, 20, 20, 4);
      // arms
      sctx.fillStyle = '#d9b184';
      sctx.fillRect(-15, 9, 5, 12);
      sctx.fillRect(10, 9, 5, 12);
    }
    sctx.restore();

    // sword
    const swing = p.swordT > 0;
    const angle = Math.atan2(p.faceY, p.faceX) + (swing ? -0.9 + (1 - p.swordT / 0.24) * 1.9 : 0.35);
    sctx.save();
    sctx.translate(p.x, p.y);
    sctx.rotate(angle);
    sctx.strokeStyle = swing ? '#fff2b0' : '#cfd6d8';
    sctx.lineWidth = 5;
    sctx.beginPath();
    sctx.moveTo(14, 4);
    sctx.lineTo(38, 4);
    sctx.stroke();
    sctx.strokeStyle = '#7a5a2e';
    sctx.lineWidth = 5;
    sctx.beginPath();
    sctx.moveTo(12, 4);
    sctx.lineTo(16, 4);
    sctx.stroke();
    if (swing) {
      sctx.strokeStyle = 'rgba(255,245,190,.85)';
      sctx.lineWidth = 4;
      sctx.beginPath();
      sctx.arc(0, 0, 48, -0.9, 0.9);
      sctx.stroke();
    }
    sctx.restore();
  }

  function drawEnemy(e) {
    sctx.save();
    sctx.translate(e.x, e.y + Math.sin(e.wob) * 2);
    if (e.hitT > 0) sctx.globalAlpha = 0.7;
    if (e.type === 'skeleton') {
      sctx.fillStyle = '#e8e4d2';
      sctx.fillRect(-9, -14, 18, 14);
      sctx.fillStyle = '#241a10';
      sctx.fillRect(-6, -9, 4, 4);
      sctx.fillRect(2, -9, 4, 4);
      sctx.fillRect(-2, -3, 4, 4);
      sctx.fillStyle = '#cfcbb8';
      sctx.fillRect(-7, 0, 14, 20);
      sctx.fillStyle = '#241a10';
      for (let i = 0; i < 3; i++) sctx.fillRect(-7, 4 + i * 5, 14, 2);
      sctx.fillStyle = '#f0e9d0';
      sctx.fillRect(-13, 2, 5, 12);
      sctx.fillRect(8, 2, 5, 12);
      sctx.fillStyle = '#9aa0a6';
      sctx.fillRect(13, 4, 3, 14);
    } else {
      sctx.fillStyle = '#5b7d37';
      sctx.fillRect(-11, -16, 22, 18);
      sctx.fillStyle = '#cde3a2';
      sctx.fillRect(-7, -10, 5, 4);
      sctx.fillRect(2, -10, 5, 4);
      sctx.fillStyle = '#243d16';
      sctx.fillRect(-4, -2, 8, 3);
      sctx.fillStyle = '#7f9a52';
      sctx.fillRect(-9, 2, 18, 16);
      sctx.fillStyle = '#4f6b2f';
      sctx.fillRect(-13, 0, 5, 14);
      sctx.fillRect(8, 0, 5, 14);
      sctx.fillStyle = '#3b2c22';
      sctx.fillRect(-7, 18, 5, 3);
      sctx.fillRect(2, 18, 5, 3);
    }
    sctx.restore();
    // hp
    if (e.hp < e.maxHp) {
      sctx.fillStyle = 'rgba(0,0,0,.6)';
      sctx.fillRect(e.x - 16, e.y - e.r - 12, 32, 5);
      sctx.fillStyle = '#c0392b';
      sctx.fillRect(e.x - 16, e.y - e.r - 12, 32 * clamp(e.hp / e.maxHp, 0, 1), 5);
    }
  }

  function drawBoss() {
    const b = game.boss;
    if (!b) return;
    sctx.save();
    sctx.translate(b.x, b.y + Math.sin(b.wob) * 3);
    if (b.hitT > 0) sctx.globalAlpha = 0.75;
    if (spriteReady) {
      sctx.drawImage(sprite, 30, 100, 470, 580, -62, -78, 124, 152);
    } else {
      sctx.fillStyle = '#4d7a2a';
      sctx.fillRect(-52, -60, 104, 120);
      sctx.fillStyle = '#f0e9d0';
      sctx.fillRect(-30, -20, 60, 14);
    }
    sctx.restore();
    sctx.fillStyle = 'rgba(0,0,0,.65)';
    sctx.fillRect(b.x - 60, b.y - 92, 120, 9);
    sctx.fillStyle = '#e0b53c';
    sctx.fillRect(b.x - 60, b.y - 92, 120 * clamp(b.hp / b.maxHp, 0, 1), 9);
    sctx.fillStyle = '#ffe9a8';
    sctx.font = 'bold 13px monospace';
    sctx.fillText('KING T-REX', b.x - 44, b.y - 100);
  }

  function drawPickup(pu) {
    const y = pu.y + Math.sin(pu.bob) * 4;
    const blink = pu.life < 5 && Math.floor(pu.life * 6) % 2 === 0;
    if (blink) return;
    sctx.fillStyle = 'rgba(0,0,0,.3)';
    sctx.fillRect(pu.x - 20, pu.y + 16, 40, 6);
    sctx.fillStyle = '#8a6539';
    sctx.fillRect(pu.x - 20, y - 18, 40, 36);
    sctx.fillStyle = '#a97c45';
    sctx.fillRect(pu.x - 16, y - 14, 32, 28);
    sctx.strokeStyle = '#5b3f21';
    sctx.lineWidth = 3;
    sctx.beginPath();
    sctx.moveTo(pu.x - 20, y - 4);
    sctx.lineTo(pu.x + 20, y - 4);
    sctx.stroke();
    sctx.fillStyle = '#2f2416';
    sctx.font = 'bold 15px monospace';
    sctx.textAlign = 'center';
    sctx.fillText({ tank: 'T', jeep: 'J', jet: '✈' }[pu.type] || '?', pu.x, y + 9);
    sctx.textAlign = 'left';
    sctx.fillStyle = '#fff';
    sctx.font = '9px monospace';
    sctx.fillText(pu.type.toUpperCase(), pu.x - 18, y - 22);
  }

  function drawSurvive() {
    sctx.drawImage(worldBg, 0, 0);
    drawBase();

    game.pickups.forEach(drawPickup);
    game.particles.forEach((pt) => {
      sctx.globalAlpha = clamp(pt.life * 2, 0, 1);
      sctx.fillStyle = pt.colour;
      sctx.fillRect(pt.x, pt.y, pt.size, pt.size);
      sctx.globalAlpha = 1;
    });

    game.enemies.forEach(drawEnemy);
    drawBoss();

    if (game.running && !game.over) drawPlayer();

    game.arrows.forEach((a) => {
      sctx.strokeStyle = '#e8dcc0';
      sctx.lineWidth = 3;
      sctx.beginPath();
      sctx.moveTo(a.x - a.vx * 0.02, a.y - a.vy * 0.02);
      sctx.lineTo(a.x, a.y);
      sctx.stroke();
    });
    game.shells.forEach((sh) => {
      sctx.fillStyle = sh.dmg > 30 ? '#ffcf6b' : '#f0e0a0';
      sctx.beginPath();
      sctx.arc(sh.x, sh.y, sh.dmg > 30 ? 6 : 4, 0, 7);
      sctx.fill();
    });

    game.floaters.forEach((f) => {
      sctx.globalAlpha = clamp(f.life * 1.6, 0, 1);
      sctx.fillStyle = f.colour;
      sctx.font = 'bold 13px monospace';
      sctx.fillText(f.text, f.x, f.y);
      sctx.globalAlpha = 1;
    });

    if (game.running && !game.over) {
      // wave countdown
      if (!game.waveActive && game.breakTimer > 0) {
        sctx.fillStyle = 'rgba(10,16,8,.55)';
        sctx.fillRect(W / 2 - 120, 16, 240, 30);
        sctx.fillStyle = '#e8f1d8';
        sctx.font = 'bold 15px monospace';
        sctx.textAlign = 'center';
        sctx.fillText(`NEXT WAVE IN ${Math.ceil(game.breakTimer)}`, W / 2, 37);
        sctx.textAlign = 'left';
      }
      if (game.vehicle) {
        sctx.fillStyle = 'rgba(10,16,8,.55)';
        sctx.fillRect(16, 16, 190, 24);
        sctx.fillStyle = '#e8f1d8';
        sctx.font = 'bold 12px monospace';
        sctx.fillText(`${game.vehicle.type.toUpperCase()} FUEL ${Math.ceil(game.vehicleTimer)}s`, 26, 33);
      }
    }
  }

  function surviveLoop(t) {
    if (!game.running) { game.looping = false; return; }
    if (!game.lastTime) game.lastTime = t;
    const dt = Math.min(0.05, (t - game.lastTime) / 1000);
    game.lastTime = t;
    if (!game.paused) updateSurvive(dt);
    drawSurvive();
    requestAnimationFrame(surviveLoop);
  }

  resetGame();
  drawSurvive();

  function runSurviveLoop() {
    if (game.looping) { game.lastTime = 0; return; }
    game.looping = true;
    game.lastTime = 0;
    requestAnimationFrame(surviveLoop);
  }

  /* ============================================================
     DINO WAR — banana castle defence
     ============================================================ */
  const wCanvas = $('#war-canvas');
  const wctx = wCanvas.getContext('2d');
  const WW = wCanvas.width;
  const WH = wCanvas.height;
  const wOverlay = $('#war-overlay');
  const wTitle = $('#war-title-card');
  const wText = $('#war-text');
  const wStart = $('#war-start');
  const warWaveEl = $('#war-wave');
  const warScoreEl = $('#war-score');
  const warReloadEl = $('#war-reload');
  const gateBar = $('#gate-bar');

  const war = {
    running: false,
    over: false,
    gate: 100,
    score: 0,
    wave: 0,
    aim: 52,
    reload: 0,
    enemies: [],
    shots: [],
    clouds: [],
    queue: 0,
    spawnT: 0,
    breakT: 1.2,
    last: 0,
    shake: 0,
    bannerT: 0
  };
  const WAR_WAVES = 6;

  function resetWar() {
    Object.assign(war, {
      running: true, over: false, gate: 100, score: 0, wave: 0, aim: 52,
      reload: 0, enemies: [], shots: [], queue: 0, spawnT: 0, breakT: 1.2, last: 0, shake: 0, bannerT: 0, clearing: false
    });
    war.clouds = Array.from({ length: 5 }, () => ({
      x: rand(0, WW), y: rand(30, 180), r: rand(24, 60), v: rand(4, 12)
    }));
    wOverlay.hidden = true;
    syncWarHud();
  }

  let warHudKey = '';
  function syncWarHud(force) {
    const key = [Math.round(war.gate), war.wave, war.score, war.reload > 0].join('|');
    if (!force && key === warHudKey) return;
    warHudKey = key;
    gateBar.style.width = `${clamp(war.gate, 0, 100)}%`;
    gateBar.parentElement.classList.toggle('crit', war.gate <= 30);
    warWaveEl.textContent = `${war.wave} / ${WAR_WAVES}`;
    warScoreEl.textContent = String(war.score);
    warReloadEl.textContent = war.reload > 0 ? 'Loading…' : 'Ready';
  }

  function warSpawn() {
    const trex = Math.random() < 0.16 || (war.wave === WAR_WAVES && war.queue === 1);
    war.enemies.push({
      type: trex ? 'trex' : 'gator',
      x: -40 - rand(0, 90),
      y: rand(330, 420),
      hp: trex ? 130 : 34,
      maxHp: trex ? 130 : 34,
      speed: trex ? rand(18, 26) : rand(26, 44),
      r: trex ? 30 : 17,
      hitT: 0,
      wob: Math.random() * 6
    });
  }

  function startWarWave() {
    if (war.wave >= WAR_WAVES) { endWar(true); return; }
    war.wave++;
    war.clearing = false;
    war.queue = 4 + war.wave * 2;
    war.spawnT = 0.5;
    war.breakT = 0;
    war.bannerT = 1.4;
    syncWarHud();
  }

  function endWar(won) {
    if (!war.running) return;
    war.running = false;
    war.over = true;
    wOverlay.hidden = false;
    wTitle.textContent = won ? 'CASTLE HELD!' : 'THE GATE IS DOWN';
    wText.textContent = won
      ? `Six waves and the banana flag still flies. Bananas saved: ${war.score}.`
      : `The alligators got in. You still saved ${war.score} bananas. Reload and hold longer.`;
    wStart.textContent = won ? 'Defend again' : 'Load the cannon again';
    blip(won ? 620 : 100, won ? 0.4 : 0.5, 'triangle', 0.07);
  }

  function fireCannon() {
    if (!war.running || war.reload > 0 || war.over) return;
    const rad = (war.aim * Math.PI) / 180;
    const sx = 772;
    const sy = 388;
    war.shots.push({
      x: sx, y: sy,
      vx: -Math.cos(rad) * 560,
      vy: -Math.sin(rad) * 560,
      life: 3
    });
    war.reload = 0.7;
    war.shake = 0.18;
    blip(120, 0.16, 'square', 0.07);
    syncWarHud();
  }

  function aimAt(clientX, clientY) {
    const r = wCanvas.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * WW;
    const y = ((clientY - r.top) / r.height) * WH;
    const deg = (Math.atan2(388 - y, 772 - x) * 180) / Math.PI;
    war.aim = clamp(deg, 8, 86);
  }

  wCanvas.addEventListener('pointerdown', (e) => {
    if (!war.running) return;
    wCanvas.focus();
    aimAt(e.clientX, e.clientY);
    fireCannon();
  });
  wCanvas.addEventListener('pointermove', (e) => {
    if (war.running && e.pointerType === 'mouse') aimAt(e.clientX, e.clientY);
  });

  window.addEventListener('keydown', (e) => {
    if (!war.running) return;
    if (document.activeElement !== wCanvas && !['arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { war.aim = clamp(war.aim + 3, 8, 86); e.preventDefault(); }
    if (k === 'arrowright' || k === 'd') { war.aim = clamp(war.aim - 3, 8, 86); e.preventDefault(); }
    if (k === ' ') { fireCannon(); e.preventDefault(); }
  });

  $('#war-fire').addEventListener('click', fireCannon);
  const aimHold = (dir) => {
    war.aim = clamp(war.aim + dir * 4, 8, 86);
  };
  $('#war-left').addEventListener('pointerdown', (e) => { e.preventDefault(); aimHold(1); });
  $('#war-right').addEventListener('pointerdown', (e) => { e.preventDefault(); aimHold(-1); });

  wStart.addEventListener('click', () => {
    resetWar();
    wStart.textContent = 'Load the cannon';
  });

  function updateWar(dt) {
    if (war.reload > 0) war.reload -= dt;
    if (war.shake > 0) war.shake -= dt;
    if (war.bannerT > 0) war.bannerT -= dt;

    war.clouds.forEach((c) => {
      c.x += c.v * dt;
      if (c.x > WW + 80) { c.x = -80; c.y = rand(20, 170); }
    });

    if (war.wave === 0) {
      war.breakT -= dt;
      if (war.breakT <= 0) startWarWave();
    } else if (war.wave <= WAR_WAVES) {
      if (war.queue > 0) {
        war.spawnT -= dt;
        if (war.spawnT <= 0) {
          war.spawnT = rand(0.55, 1.1);
          warSpawn();
          war.queue--;
        }
      } else if (war.enemies.length === 0) {
        if (war.wave >= WAR_WAVES) {
          endWar(true);
        } else {
          if (!war.clearing) {
            war.clearing = true;
            war.breakT = 2.6;
            war.gate = Math.min(100, war.gate + 8);
            syncWarHud();
          }
          war.breakT -= dt;
          if (war.breakT <= 0) startWarWave();
        }
      }
    }

    war.enemies.forEach((en) => {
      en.x += en.speed * dt;
      en.wob += dt * 5;
      if (en.hitT > 0) en.hitT -= dt;
      if (en.x > 750) {
        war.gate -= en.type === 'trex' ? 10 : 4;
        en.dead = true;
        war.shake = 0.2;
        blip(90, 0.2, 'sawtooth', 0.06);
        syncWarHud();
        if (war.gate <= 0) { war.gate = 0; endWar(false); }
      }
    });
    war.enemies = war.enemies.filter((en) => !en.dead);

    for (let i = war.shots.length - 1; i >= 0; i--) {
      const s = war.shots[i];
      s.vy += 320 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      let hit = false;
      for (const en of war.enemies) {
        if (Math.hypot(en.x - s.x, en.y - s.y) < en.r + 14) {
          en.hp -= 40;
          en.hitT = 0.18;
          hit = true;
          if (en.hp <= 0) {
            en.dead = true;
            war.score++;
            spawnParticles(en.x, en.y, '#e8d455', 12);
            blip(300, 0.06, 'square', 0.03);
          }
          break;
        }
      }
      if (hit || s.life <= 0 || s.y > WH + 40 || s.x < -40) {
        if (!hit) spawnParticles(s.x, s.y, '#c8b98a', 4);
        war.shots.splice(i, 1);
      }
    }
    war.enemies = war.enemies.filter((en) => !en.dead);

    for (let i = war.shots.length - 1; i >= 0; i--) {
      if (war.shots[i].life <= 0) war.shots.splice(i, 1);
    }
    syncWarHud();
  }

  function drawWar() {
    const off = war.shake > 0 ? rand(-3, 3) : 0;
    wctx.save();
    wctx.translate(off, off);
    // sky
    const sky = wctx.createLinearGradient(0, 0, 0, WH);
    sky.addColorStop(0, '#8ec7e8');
    sky.addColorStop(0.65, '#cfe6c6');
    sky.addColorStop(1, '#e8d9a8');
    wctx.fillStyle = sky;
    wctx.fillRect(-10, -10, WW + 20, WH + 20);
    // sun
    wctx.fillStyle = '#ffe79a';
    wctx.beginPath();
    wctx.arc(120, 80, 40, 0, 7);
    wctx.fill();
    war.clouds.forEach((c) => {
      wctx.fillStyle = 'rgba(255,255,255,.72)';
      wctx.beginPath();
      wctx.arc(c.x, c.y, c.r, 0, 7);
      wctx.arc(c.x + c.r, c.y + 6, c.r * 0.7, 0, 7);
      wctx.arc(c.x - c.r, c.y + 8, c.r * 0.6, 0, 7);
      wctx.fill();
    });
    // hills
    wctx.fillStyle = '#6a8f4d';
    wctx.beginPath();
    wctx.moveTo(0, 350);
    wctx.quadraticCurveTo(150, 250, 320, 350);
    wctx.quadraticCurveTo(480, 260, 640, 350);
    wctx.quadraticCurveTo(720, 300, 900, 360);
    wctx.lineTo(900, 480);
    wctx.lineTo(0, 480);
    wctx.fill();
    // ground
    wctx.fillStyle = '#c2a469';
    wctx.fillRect(0, 356, WW, WH - 356);
    wctx.fillStyle = 'rgba(0,0,0,.12)';
    for (let i = 0; i < 70; i++) wctx.fillRect(rand(0, WW), rand(370, WH), 7, 4);

    // castle on right
    wctx.fillStyle = '#9d9483';
    wctx.fillRect(748, 150, 152, 260);
    wctx.fillStyle = '#7d7566';
    for (let y = 160; y < 400; y += 26) {
      wctx.fillRect(748, y, 152, 4);
    }
    wctx.fillStyle = '#8b8271';
    wctx.fillRect(730, 130, 34, 60);
    wctx.fillRect(848, 120, 34, 70);
    wctx.fillStyle = '#6d6557';
    for (let x = 748; x < 900; x += 26) wctx.fillRect(x, 132, 16, 20);
    // banner
    wctx.fillStyle = '#b23a2e';
    wctx.fillRect(800, 168, 58, 46);
    wctx.fillStyle = '#e0b53c';
    wctx.beginPath();
    wctx.ellipse(829, 191, 16, 9, -0.4, 0, 7);
    wctx.fill();
    // gate
    wctx.fillStyle = '#4a3a24';
    wctx.fillRect(788, 330, 64, 80);
    wctx.fillStyle = '#6d5333';
    for (let x = 794; x < 850; x += 12) wctx.fillRect(x, 334, 4, 72);
    // cannon
    const rad = (war.aim * Math.PI) / 180;
    wctx.save();
    wctx.translate(772, 388);
    wctx.rotate(-rad);
    wctx.fillStyle = '#4a4a42';
    wctx.fillRect(0, -11, 74, 22);
    wctx.fillStyle = '#33332d';
    wctx.fillRect(66, -14, 12, 28);
    wctx.restore();
    wctx.fillStyle = '#6b4f2a';
    wctx.beginPath();
    wctx.arc(772, 388, 22, 0, 7);
    wctx.fill();
    wctx.fillStyle = '#8f6c3c';
    wctx.beginPath();
    wctx.arc(772, 388, 12, 0, 7);
    wctx.fill();
    // banana gunner
    wctx.fillStyle = '#e8c93a';
    wctx.beginPath();
    wctx.ellipse(726, 400, 13, 26, 0.2, 0, 7);
    wctx.fill();
    wctx.fillStyle = '#241a10';
    wctx.fillRect(720, 390, 4, 4);
    wctx.fillRect(727, 390, 4, 4);
    wctx.fillStyle = '#4b6b2d';
    wctx.fillRect(716, 410, 24, 6);

    // enemies
    war.enemies.forEach((en) => {
      wctx.save();
      wctx.translate(en.x, en.y + Math.sin(en.wob) * 2);
      if (en.hitT > 0) wctx.globalAlpha = 0.7;
      if (en.type === 'trex') {
        if (spriteReady) wctx.drawImage(sprite, 30, 100, 470, 580, -40, -54, 80, 100);
        else { wctx.fillStyle = '#4d7a2a'; wctx.fillRect(-26, -40, 52, 70); }
      } else {
        wctx.fillStyle = '#7aa73a';
        wctx.fillRect(-14, -10, 28, 26);
        wctx.fillStyle = '#5f8a2c';
        wctx.fillRect(-20, 12, 12, 8);
        wctx.fillRect(8, 12, 12, 8);
        wctx.fillStyle = '#e8e2ce';
        wctx.fillRect(-8, -4, 4, 4);
        wctx.fillRect(4, -4, 4, 4);
        wctx.fillStyle = '#8f6b00';
        wctx.beginPath();
        wctx.ellipse(0, 16, 15, 6, 0, 0, 7);
        wctx.fill();
        wctx.fillStyle = '#3b2c22';
        wctx.fillRect(-8, 20, 16, 3);
      }
      wctx.restore();
      if (en.hp < en.maxHp) {
        wctx.fillStyle = 'rgba(0,0,0,.5)';
        wctx.fillRect(en.x - 18, en.y - en.r - 14, 36, 5);
        wctx.fillStyle = '#d4553a';
        wctx.fillRect(en.x - 18, en.y - en.r - 14, 36 * (en.hp / en.maxHp), 5);
      }
    });

    // shots
    war.shots.forEach((s) => {
      wctx.fillStyle = '#3b2c22';
      wctx.beginPath();
      wctx.arc(s.x, s.y, 6, 0, 7);
      wctx.fill();
      wctx.fillStyle = 'rgba(255,255,255,.4)';
      wctx.beginPath();
      wctx.arc(s.x - 2, s.y - 2, 2, 0, 7);
      wctx.fill();
    });

    war.enemies.forEach(() => {});
    war.particles = war.particles || [];
    wctx.restore();

    if (war.bannerT > 0) {
      wctx.fillStyle = 'rgba(10,16,8,.6)';
      wctx.fillRect(WW / 2 - 120, 24, 240, 38);
      wctx.fillStyle = '#ffe9a8';
      wctx.font = 'bold 20px monospace';
      wctx.textAlign = 'center';
      wctx.fillText(`WAVE ${war.wave}`, WW / 2, 51);
      wctx.textAlign = 'left';
    }
  }

  // war particle buffer shared helper
  war.particles = [];

  function warLoop(t) {
    if (!war.running) return;
    if (!war.last) war.last = t;
    const dt = Math.min(0.05, (t - war.last) / 1000);
    war.last = t;
    updateWar(dt);
    drawWar();
    requestAnimationFrame(warLoop);
  }

  // route combat particles to the buffer of whichever game is running
  const warSpawnBase = spawnParticles;
  spawnParticles = function warAware(x, y, colour, count) {
    if (war.running) {
      for (let i = 0; i < count; i++) {
        war.particles.push({ x, y, vx: rand(-2, 2), vy: rand(-2.4, 1.2), life: rand(.2, .6), colour, size: rand(2, 5) });
      }
      return;
    }
    warSpawnBase(x, y, colour, count);
  };
  // particles draw in war
  const origDrawWar = drawWar;
  drawWar = function patchedDrawWar() {
    origDrawWar();
    wctx.save();
    war.particles.forEach((pt) => {
      wctx.globalAlpha = clamp(pt.life * 2, 0, 1);
      wctx.fillStyle = pt.colour;
      wctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    });
    wctx.globalAlpha = 1;
    wctx.restore();
    war.particles.forEach((pt) => { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.07; });
    war.particles = war.particles.filter((pt) => (pt.life -= 0.016) > 0);
  };

  function drawWarInitial() {
    // seed clouds and draw a still frame before start
    war.clouds = Array.from({ length: 5 }, () => ({ x: rand(0, WW), y: rand(30, 180), r: rand(24, 60), v: rand(4, 12) }));
    drawWar();
  }
  drawWarInitial();
  syncWarHud();

  wStart.addEventListener('click', () => {
    war.last = 0;
    requestAnimationFrame(warLoop);
  });

  // expose for quick manual testing
  window.__henrik = { game, war };
})();