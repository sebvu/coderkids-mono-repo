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
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var audio = null;
  function ensureAudio() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { audio = new AC(); } catch (e) { audio = null; } }
    }
    if (audio && audio.state === "suspended") { audio.resume(); }
    return audio;
  }
  function blip(freq, dur, type, gain, when) {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime + (when || 0);
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.05, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.14));
    osc.connect(g); g.connect(ac.destination);
    osc.start(t); osc.stop(t + (dur || 0.14) + 0.03);
  }
  function noise(dur, vol, freq, q, when) {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime + (when || 0);
    var len = Math.max(1, Math.floor(ac.sampleRate * dur));
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = ac.createBufferSource();
    src.buffer = buf;
    var filter = ac.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq || 1200, t);
    filter.Q.setValueAtTime(q || 1, t);
    var g = ac.createGain();
    g.gain.setValueAtTime(vol || 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(t);
  }
  function sweep(f0, f1, dur, type, gain, when, vibRate, vibDepth) {
    var ac = ensureAudio();
    if (!ac) return;
    var t = ac.currentTime + (when || 0);
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.05, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (vibRate) {
      var lfo = ac.createOscillator();
      var lfoGain = ac.createGain();
      lfo.frequency.setValueAtTime(vibRate, t);
      lfoGain.gain.setValueAtTime(vibDepth || 20, t);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
    }
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  function confetti(n) {
    var colors = ["#f4624f", "#ffcf5c", "#1f8a83", "#ff9bb5", "#5b2a6e", "#8cc06d"];
    for (var i = 0; i < (n || 30); i++) {
      var bit = document.createElement("i");
      bit.className = "confetti";
      bit.style.left = Math.random() * 100 + "vw";
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = Math.random() * 0.5 + "s";
      bit.style.transform = "rotate(" + Math.random() * 360 + "deg)";
      document.body.appendChild(bit);
      (function (el) { setTimeout(function () { el.remove(); }, 2400); })(bit);
    }
  }
  var speechToken = 0;
  function speak(text, btn, done) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
    window.speechSynthesis.cancel();
    var my = ++speechToken;
    if (btn && !btn.dataset.label) btn.dataset.label = btn.textContent;
    speakLong(text, 0.92, 1.06, function () { return my === speechToken; }, function () {
      if (my !== speechToken) return;
      if (btn) { btn.setAttribute("aria-pressed", "false"); btn.textContent = btn.dataset.label || "🔊 Read"; }
      if (done) done();
    });
    return true;
  }
  function printHTML(html) {
    var area = $("#printArea");
    area.innerHTML = html;
    var imgs = Array.prototype.slice.call(area.querySelectorAll("img"));
    var pending = imgs.filter(function (img) { return !img.complete || !img.naturalWidth; });
    var printed = false;
    function go() {
      if (printed) return;
      printed = true;
      window.print();
    }
    if (!pending.length) { setTimeout(go, 30); return; }
    var left = pending.length;
    pending.forEach(function (img) {
      function done() { if (--left === 0) setTimeout(go, 30); }
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    });
    setTimeout(go, 1200);
  }
  function reduceMotion() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }

  /* sound toggle */
  var soundOn = store.get("sarah.sound") !== "off";
  var soundBtn = $("#soundBtn");
  function paintSound() {
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.innerHTML = '<span class="sound-dot" style="background:' + (soundOn ? "#6fae5c" : "#c93f36") + '"></span> ' + (soundOn ? "Sound" : "Muted");
  }
  paintSound();
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    store.set("sarah.sound", soundOn ? "on" : "off");
    paintSound();
    if (soundOn) blip(660, 0.1, "sine", 0.04);
  });
  function sfx(freq, dur, type, gain) { if (!soundOn) return; blip(freq, dur, type, gain); }
  window.__sarahSfx = sfx;
  window.__sarahConfetti = confetti;

  /* pet hellos */
  var petLine = $("#petLine");
  $$(".pet-tell").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var card = btn.closest(".pet-card");
      petLine.textContent = card.dataset.say;
      var pet = card.dataset.pet;
      if (soundOn) {
        if (pet === "cat") { blip(520, 0.22, "sawtooth", 0.03); blip(700, 0.3, "sine", 0.025, 0.08); }
        else if (pet === "dog") { blip(240, 0.1, "square", 0.04); blip(190, 0.16, "square", 0.035, 0.11); }
        else if (pet === "duck") { blip(880, 0.09, "square", 0.03); blip(760, 0.12, "square", 0.025, 0.1); }
        else if (pet === "bunny") { blip(300, 0.06, "triangle", 0.05); }
        else if (pet === "pig") { blip(140, 0.2, "sawtooth", 0.04); }
        else if (pet === "goat") { blip(420, 0.25, "sawtooth", 0.03); }
        else if (pet === "pony") { blip(330, 0.35, "triangle", 0.04); }
        else { blip(220, 0.18, "sine", 0.04); }
      }
      sfx(880, 0.08, "sine", 0.02);
    });
  });

  /* ---------- story ---------- */
  var ART = {
    dusk: function () {
      return '<svg viewBox="0 0 760 300" role="img" aria-label="Mama Vixen and little Juniper by their den under the far tree at dusk."><defs><linearGradient id="st1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9c9a8"/><stop offset="0.55" stop-color="#c98bb0"/><stop offset="1" stop-color="#6c5a8e"/></linearGradient></defs><rect width="760" height="300" fill="url(#st1)"/><circle cx="610" cy="74" r="34" fill="#ffe9b0" opacity="0.9"/><path d="M0 226q140-26 300-8t460 4v78H0z" fill="#4d7455"/><path d="M0 252q170-18 360-6t400 8v46H0z" fill="#3c5f45"/><g transform="translate(536 128)"><path d="M0 168V30" stroke="#4a3427" stroke-width="26"/><path d="M0 60q-70-34-106 8 52 22 106 12M0 84q66-30 100 10-48 20-100 8" fill="#3f6b48" stroke="#2b1b33" stroke-width="4"/><path d="M0 116q-52-22-80 10 40 18 80 8" fill="#4b7a52"/></g><path d="M120 236q60-40 130 0z" fill="#2f4a37"/><ellipse cx="186" cy="228" rx="30" ry="20" fill="#3a2a22"/><g transform="translate(300 176)"><ellipse cx="0" cy="46" rx="42" ry="26" fill="#e8703a" stroke="#2b1b33" stroke-width="4"/><circle cx="-24" cy="14" r="24" fill="#e8703a" stroke="#2b1b33" stroke-width="4"/><path d="M-42 0l-6-22 18 10M-8 4l4-22 12 18" fill="#e8703a" stroke="#2b1b33" stroke-width="3.5"/><circle cx="-30" cy="12" r="3" fill="#2b1b33"/><path d="M-44 30l-24 2M-12 52l6 24M8 52l-4 22" stroke="#2b1b33" stroke-width="5" stroke-linecap="round"/><path d="M0 66q-30 24-56 12" fill="none" stroke="#e8703a" stroke-width="10" stroke-linecap="round"/><path d="M-86 74q-8 6-2 10" stroke="#ffe4c8" stroke-width="6" stroke-linecap="round"/></g><g transform="translate(370 214)"><ellipse cx="0" cy="30" rx="30" ry="18" fill="#f08a4e" stroke="#2b1b33" stroke-width="3.5"/><circle cx="-16" cy="8" r="17" fill="#f08a4e" stroke="#2b1b33" stroke-width="3.5"/><path d="M-29-4l-4-16 13 7M-3 0l3-16 9 13" fill="#f08a4e" stroke="#2b1b33" stroke-width="3"/><circle cx="-21" cy="7" r="2.4" fill="#2b1b33"/><path d="M-30 22l-16 4M-7 34l3 18M7 34l-1 16" stroke="#2b1b33" stroke-width="4" stroke-linecap="round"/><path d="M2 44q-22 16-40 6" fill="none" stroke="#f08a4e" stroke-width="8" stroke-linecap="round"/><path d="M-58 52q-6 4-1 8" stroke="#ffe4c8" stroke-width="5" stroke-linecap="round"/></g><g fill="#ffe9a8"><circle cx="90" cy="150" r="3"/><circle cx="660" cy="170" r="3"/><circle cx="410" cy="120" r="2.5"/><circle cx="244" cy="110" r="2.5"/></g><g fill="#f7f1e4" opacity="0.75"><circle cx="80" cy="60" r="2"/><circle cx="180" cy="38" r="2"/><circle cx="500" cy="50" r="2"/><circle cx="710" cy="120" r="2"/></g></svg>';
    },
    wolf: function () {
      return '<svg viewBox="0 0 760 300" role="img" aria-label="A grey wolf steps out between the pines while Mama Vixen shields Juniper."><defs><linearGradient id="st2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26314a"/><stop offset="1" stop-color="#546b72"/></linearGradient></defs><rect width="760" height="300" fill="url(#st2)"/><circle cx="128" cy="66" r="38" fill="#ffe9b0"/><path d="M0 226h760v74H0z" fill="#233a2d"/><g fill="#172a20"><path d="M20 230l30-120 22 120zM80 230l20-96 18 96zM628 230l26-130 24 130zM700 230l20-100 18 100z"/></g><g fill="#2b1b33"><path d="M96 236v-70M88 176l-14-26 22 10 12-20 6 30z"/></g><g transform="translate(404 130)"><ellipse cx="0" cy="92" rx="70" ry="34" fill="#7b8797" stroke="#2b1b33" stroke-width="4"/><path d="M-56 70q-6-60 50-66 54 8 50 66z" fill="#7b8797" stroke="#2b1b33" stroke-width="4"/><path d="M-48 24l-8-34 22 20M50 24l8-34-22 20" fill="#7b8797" stroke="#2b1b33" stroke-width="3.5"/><circle cx="-22" cy="42" r="4" fill="#ffcf5c"/><circle cx="22" cy="42" r="4" fill="#ffcf5c"/><path d="M-12 76q12 10 24 0" fill="none" stroke="#2b1b33" stroke-width="4"/><path d="M-30 106l-16 34M30 106l16 30M-56 112l-20 30M56 112l20 28" stroke="#2b1b33" stroke-width="6" stroke-linecap="round"/><path d="M62 96q34 10 30 34" fill="none" stroke="#7b8797" stroke-width="14" stroke-linecap="round"/></g><g transform="translate(222 208)"><ellipse cx="0" cy="26" rx="36" ry="20" fill="#e8703a" stroke="#2b1b33" stroke-width="3.5"/><circle cx="-20" cy="2" r="20" fill="#e8703a" stroke="#2b1b33" stroke-width="3.5"/><path d="M-36-10l-6-20 16 10M-6-6l4-20 12 16" fill="#e8703a" stroke="#2b1b33" stroke-width="3"/><circle cx="-26" cy="1" r="2.8" fill="#2b1b33"/><path d="M-36 16l-28 2M-8 34l4 18M8 34l-2 16" stroke="#2b1b33" stroke-width="4.5" stroke-linecap="round"/><path d="M4 42q-26 18-48 4" fill="none" stroke="#e8703a" stroke-width="9" stroke-linecap="round"/></g><g transform="translate(286 244)"><ellipse cx="0" cy="14" rx="20" ry="12" fill="#f08a4e" stroke="#2b1b33" stroke-width="3"/><circle cx="-10" cy="0" r="12" fill="#f08a4e" stroke="#2b1b33" stroke-width="3"/><path d="M-19-8l-3-12 10 5M-2-6l3-12 7 9" fill="#f08a4e" stroke="#2b1b33" stroke-width="2.5"/><circle cx="-14" cy="0" r="2" fill="#2b1b33"/><path d="M-20 10l-12 4" stroke="#2b1b33" stroke-width="3"/></g></svg>';
    },
    run: function () {
      return '<svg viewBox="0 0 760 300" role="img" aria-label="Juniper runs through the dark trees, ears back, with the wolf far behind."><defs><linearGradient id="st3" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#202a40"/><stop offset="1" stop-color="#3c4f5c"/></linearGradient></defs><rect width="760" height="300" fill="url(#st3)"/><circle cx="620" cy="60" r="30" fill="#ffe9b0" opacity="0.85"/><g fill="#172a20" opacity="0.9"><path d="M30 240l40-160 30 160zM140 240l24-120 20 120zM560 240l30-150 26 150zM670 240l24-110 20 110z"/></g><path d="M0 236h760v64H0z" fill="#22362b"/><g stroke="#8fa9a2" stroke-width="3" opacity="0.6"><path d="M120 60h200M320 100h180M80 130h150M540 130h170"/></g><g transform="translate(400 200)"><ellipse cx="0" cy="26" rx="58" ry="22" fill="#f08a4e" stroke="#2b1b33" stroke-width="4"/><circle cx="44" cy="2" r="22" fill="#f08a4e" stroke="#2b1b33" stroke-width="4"/><path d="M32-14l-2-22 16 16 10-18 8 22" fill="#f08a4e" stroke="#2b1b33" stroke-width="3"/><circle cx="52" cy="0" r="3" fill="#2b1b33"/><path d="M-40 20l-34 10M-18 38l-14 24M20 36l10 22M40 30l18 18" stroke="#2b1b33" stroke-width="6" stroke-linecap="round"/><path d="M-52 34q-40 6-56-10" fill="none" stroke="#f08a4e" stroke-width="12" stroke-linecap="round"/><path d="M-108 24q-10 0-12 8" stroke="#ffe4c8" stroke-width="7" stroke-linecap="round"/></g><g transform="translate(150 210) scale(0.7)"><ellipse cx="0" cy="26" rx="52" ry="20" fill="#7b8797" stroke="#2b1b33" stroke-width="4"/><circle cx="40" cy="4" r="20" fill="#7b8797" stroke="#2b1b33" stroke-width="4"/><path d="M30-10l-2-18 14 12 8-16 6 20" fill="#7b8797" stroke="#2b1b33" stroke-width="3"/><path d="M-34 26l-22 20M14 36l8 22" stroke="#2b1b33" stroke-width="6" stroke-linecap="round"/></g></svg>';
    },
    alone: function () {
      return '<svg viewBox="0 0 760 300" role="img" aria-label="Juniper stands alone in tall ferns under a huge empty moon."><defs><linearGradient id="st4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2337"/><stop offset="1" stop-color="#425a63"/></linearGradient></defs><rect width="760" height="300" fill="url(#st4)"/><circle cx="380" cy="98" r="66" fill="#ffecc0" opacity="0.95"/><circle cx="360" cy="84" r="9" fill="#f4d89a" opacity="0.6"/><circle cx="404" cy="116" r="13" fill="#f4d89a" opacity="0.5"/><path d="M0 232q180-30 380-8t380 6v70H0z" fill="#22362b"/><g stroke="#3e6a4b" stroke-width="3" fill="none"><path d="M60 300q-10-80 20-120 12 34 2 78M90 300q6-60 30-92 8 40-4 66M660 300q-4-70 24-110 8 40-2 70M690 300q12-54 34-80 4 36-8 58"/></g><g transform="translate(380 206)"><ellipse cx="0" cy="30" rx="24" ry="15" fill="#f08a4e" stroke="#2b1b33" stroke-width="3.5"/><circle cx="-12" cy="8" r="15" fill="#f08a4e" stroke="#2b1b33" stroke-width="3.5"/><path d="M-24-2l-3-15 11 6M-1 2l3-15 8 12" fill="#f08a4e" stroke="#2b1b33" stroke-width="2.8"/><circle cx="-17" cy="7" r="2.2" fill="#2b1b33"/><path d="M-24 22l-16 8M-8 36l-2 18M8 36l4 16" stroke="#2b1b33" stroke-width="4" stroke-linecap="round"/><path d="M4 44q-20 14-36 4" fill="none" stroke="#f08a4e" stroke-width="7" stroke-linecap="round"/></g><g fill="#ffe9a8" opacity="0.8"><circle cx="120" cy="60" r="2.5"/><circle cx="620" cy="80" r="2"/><circle cx="680" cy="150" r="2.5"/><circle cx="80" cy="170" r="2"/></g><path d="M0 258q180-14 380-4t380 4" fill="none" stroke="#173023" stroke-width="3" stroke-dasharray="5 9"/></svg>';
    },
    hollow: function () {
      return '<svg viewBox="0 0 760 300" role="img" aria-label="Juniper hides inside a hollow tree while the wolf circles outside and an owl watches."><defs><linearGradient id="st5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141d2e"/><stop offset="1" stop-color="#31434d"/></linearGradient></defs><rect width="760" height="300" fill="url(#st5)"/><circle cx="96" cy="54" r="26" fill="#ffe9b0"/><g fill="#172a20"><path d="M0 232l34-150 26 150zM690 232l30-140 24 140z"/></g><path d="M0 236h760v64H0z" fill="#1d2f25"/><g transform="translate(300 40)"><path d="M44 260q-22-130 0-206 60-40 120 0 24 76 0 206z" fill="#4a3427" stroke="#2b1b33" stroke-width="5"/><path d="M84 250q-12-90 2-146 26-30 54 0 16 58 0 146z" fill="#16110f"/><g transform="translate(44 6)"><path d="M20 26q-58-28-84 8 42 20 84 8M-6 8q-30-40-58-20 18 32 50 30" fill="#3f6b48" stroke="#2b1b33" stroke-width="4"/></g><g transform="translate(118 168)"><ellipse cx="0" cy="26" rx="24" ry="15" fill="#f08a4e"/><circle cx="-10" cy="6" r="15" fill="#f08a4e"/><path d="M-21-4l-4-14 11 6M0 0l3-14 8 12" fill="#f08a4e"/><circle cx="-16" cy="5" r="3" fill="#fff"/><circle cx="-15" cy="5" r="1.4" fill="#2b1b33"/><circle cx="7" cy="5" r="3" fill="#fff"/><circle cx="6" cy="5" r="1.4" fill="#2b1b33"/></g></g><g transform="translate(600 196)" fill="#7b8797" stroke="#2b1b33" stroke-width="4"><ellipse cx="0" cy="30" rx="54" ry="22"/><circle cx="38" cy="8" r="21"/><path d="M28-8l-2-18 14 12 8-16 6 20" fill="#7b8797"/><circle cx="46" cy="6" r="3" fill="#ffcf5c"/><path d="M-34 30l-20 20M16 40l10 22" fill="none" stroke="#2b1b33" stroke-width="6" stroke-linecap="round"/></g><g transform="translate(516 96)"><ellipse cx="0" cy="0" rx="20" ry="24" fill="#c8a06e" stroke="#2b1b33" stroke-width="3"/><circle cx="-7" cy="-4" r="7" fill="#fff" stroke="#2b1b33" stroke-width="2"/><circle cx="7" cy="-4" r="7" fill="#fff" stroke="#2b1b33" stroke-width="2"/><circle cx="-7" cy="-4" r="3" fill="#2b1b33"/><circle cx="7" cy="-4" r="3" fill="#2b1b33"/><path d="M-6 8l6 6 6-6" fill="#e0a92d" stroke="#2b1b33" stroke-width="2"/><path d="M-18 14l-10 8M18 14l10 8" stroke="#2b1b33" stroke-width="3"/></g></svg>';
    },
    found: function () {
      return '<svg viewBox="0 0 760 300" role="img" aria-label="At dawn, Mama Vixen and Juniper run to each other across the frosted field."><defs><linearGradient id="st6" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7b7a3"/><stop offset="0.6" stop-color="#f7d9b0"/><stop offset="1" stop-color="#d4e0b8"/></linearGradient></defs><rect width="760" height="300" fill="url(#st6)"/><circle cx="600" cy="72" r="38" fill="#fff3c9"/><path d="M0 230q160-22 380-6t380 6v70H0z" fill="#87a86b"/><g stroke="#bcd39b" stroke-width="2" opacity="0.8"><path d="M60 300q-6-46 10-70M700 300q8-40-6-64"/></g><g transform="translate(286 206)"><ellipse cx="0" cy="26" rx="56" ry="22" fill="#e8703a" stroke="#2b1b33" stroke-width="4"/><circle cx="44" cy="0" r="21" fill="#e8703a" stroke="#2b1b33" stroke-width="4"/><path d="M32-14l-2-22 16 16 10-18 8 22" fill="#e8703a" stroke="#2b1b33" stroke-width="3"/><circle cx="52" cy="-2" r="3" fill="#2b1b33"/><path d="M-40 20l-32 10M-20 40l-16 22M18 38l10 22M38 30l18 18" stroke="#2b1b33" stroke-width="6" stroke-linecap="round"/><path d="M-50 36q-32 2-46-14" fill="none" stroke="#e8703a" stroke-width="11" stroke-linecap="round"/><path d="M-96 26q-8 2-10 8" stroke="#ffe4c8" stroke-width="6" stroke-linecap="round"/></g><g transform="translate(482 210)"><ellipse cx="0" cy="24" rx="34" ry="18" fill="#f08a4e" stroke="#2b1b33" stroke-width="3.5"/><circle cx="-18" cy="2" r="15" fill="#f08a4e" stroke="#2b1b33" stroke-width="3.5"/><path d="M-29-8l-4-16 12 8M-6-2l2-16 9 13" fill="#f08a4e" stroke="#2b1b33" stroke-width="2.8"/><circle cx="-23" cy="1" r="2.4" fill="#2b1b33"/><path d="M-30 18l-22 10M-8 32l4 18M8 32l-2 16" stroke="#2b1b33" stroke-width="4" stroke-linecap="round"/><path d="M2 42q-20 14-34 4" fill="none" stroke="#f08a4e" stroke-width="8" stroke-linecap="round"/></g><g fill="#fff" opacity="0.8"><circle cx="380" cy="120" r="3"/><circle cx="356" cy="146" r="2.5"/><circle cx="404" cy="152" r="2.5"/></g></svg>';
    },
    home: function () {
      return '<svg viewBox="0 0 760 300" role="img" aria-label="Juniper and Mama Vixen curled together in their den under the far tree under the stars."><defs><linearGradient id="st7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101a2d"/><stop offset="1" stop-color="#253a49"/></linearGradient></defs><rect width="760" height="300" fill="url(#st7)"/><circle cx="640" cy="64" r="34" fill="#ffe9b0"/><g fill="#fff"><circle cx="90" cy="50" r="2.4"/><circle cx="170" cy="90" r="2"/><circle cx="300" cy="40" r="2.4"/><circle cx="390" cy="78" r="2"/><circle cx="520" cy="36" r="2.4"/><circle cx="700" cy="130" r="2"/><circle cx="240" cy="130" r="2"/></g><g fill="#172a20"><path d="M0 232l36-140 26 140zM706 232l26-140 24 140z"/></g><path d="M0 236h760v64H0z" fill="#1b2d24"/><g transform="translate(380 60)"><path d="M0 190V10" stroke="#4a3427" stroke-width="40"/><path d="M0 56q-90-40-132 14 66 26 132 10M0 84q88-36 128 18-62 24-128 8" fill="#3c6547" stroke="#2b1b33" stroke-width="4"/><path d="M-30 190q60-50 60 0z" fill="#14100e"/><g transform="translate(0 150)"><ellipse cx="-18" cy="20" rx="38" ry="20" fill="#e8703a"/><circle cx="8" cy="6" r="18" fill="#e8703a"/><path d="M0-6l-2-18 12 12 8-14 6 18" fill="#e8703a"/><path d="M-46 26q-30 6-38-12" fill="none" stroke="#e8703a" stroke-width="10" stroke-linecap="round"/><path d="M-80 18q-6 2-8 8" stroke="#ffe4c8" stroke-width="6" stroke-linecap="round"/><ellipse cx="-22" cy="4" rx="30" ry="14" fill="#f08a4e"/><circle cx="-44" cy="-4" r="12" fill="#f08a4e"/><path d="M-54-12l-3-12 9 5M-38-10l2-11 7 8" fill="#f08a4e"/><circle cx="-47" cy="-6" r="1.8" fill="#2b1b33"/></g><path d="M-70 24q-8 10 2 16M70 24q8 10-2 16" fill="none" stroke="#3c6547" stroke-width="5"/></g><g fill="#ffe9a8"><circle cx="120" cy="180" r="3"/><circle cx="600" cy="196" r="3"/><circle cx="260" cy="220" r="2.5"/><circle cx="680" cy="220" r="2.5"/></g></svg>';
    }
  };

  var CHAPTERS = [
    { title: "The Far Tree", art: ART.dusk, body: "<p>Under the far tree, where the field turns soft with fern and the lane runs out of road, Juniper lived with Mama Vixen. Juniper had a white tip on her tail and one ear that flopped, and she was learning the night the way other children learn their letters.</p><p>“Stay where I can see your tail,” Mama said, every single time. “The pines have long shadows, and shadows have long teeth.”</p><p>Juniper thought the pines were only trees. She was small enough to be wrong.</p>" },
    { title: "A Wolf at the Pines", art: ART.wolf, body: "<p>They went out for nightberries, the sweet ones that grow where the moon sits low. Juniper ran ahead, then back, then ahead again, her feet making small happy sounds in the frost.</p><p>At the edge of the pines, the dark moved.</p><p>A wolf stepped out. Grey as a wet stone and twice as long from nose to tail. Mama went still as a held breath and pushed Juniper behind her, and the wolf watched them both the way a wave watches the shore.</p>" },
    { title: "The Run", art: ART.run, body: "<p>“Run,” Mama said.</p><p>Juniper ran. She ran the way she had never run before — over roots, under branches, through bramble that pulled at her ears. Behind her she could hear the slick wet sound of the wolf and, farther, the bright voice of her mother, calling her toward the far tree.</p><p>Then the trees turned wrong, and the calls thinned out, and Juniper's own feet took her somewhere she did not know.</p>" },
    { title: "Alone in the Fern", art: ART.alone, body: "<p>When she stopped, the night had gone quiet. Too quiet, like the world had put its fingers to its lips.</p><p>Juniper called for Mama. Her voice came back to her smaller and stranger, and she called again anyway. Again. Her chest hurt with it.</p><p>The fern was taller than her shoulders. Every way she turned looked like the way home and not like it at all.</p>" },
    { title: "The Hollow Tree", art: ART.hollow, body: "<p>Juniper found a hollow tree with a mouth just wide enough for a small fox, and she squeezed in with her heart going like a drum.</p><p>The wolf came back near midnight, slow, searching. Its feet hushed past. Juniper watched its shadow slide over the hollow's rim and did not breathe. An owl turned its head above them both and said nothing, which in owl is a promise.</p><p>When the grey shape was gone, the tree held her anyway, the way a hand holds a bird.</p>" },
    { title: "The Call", art: ART.found, body: "<p>The sky went from black to milk to a thin rose. Juniper crept out of the hollow, stiff and cold, and called for her mother one last time.</p><p>And the world called back.</p><p>Mama came out of the pines at a dead run, mud to her elbows, crying Juniper's name. Juniper ran too. They met in the middle of the field and knocked each other half over, and Mama pressed her nose into the floppy ear again and again, checking that all of her was there. All of her was there.</p><p>“You kept going,” Mama said.</p><p>“I kept going,” said Juniper.</p>" },
    { title: "Home Again", art: ART.home, body: "<p>They went home under the far tree, and for a long time they did not go far from the den. Juniper slept with her nose tucked into Mama's warm fur and dreamed about long shadows with no teeth.</p><p>And she grew, and the pines were only trees again, but she never forgot the night she was lost and found again. The far tree stayed. The door of the hollow she still looked at when she passed it. Home was a place she could name because she had once walked all night without it.</p><p>They lived there, under the far tree, and were happy. Ever after.</p>" }
  ];

  var chapterIndex = 0;
  var chapterArt = $("#storyArt");
  var chapterTitle = $("#chapterTitle");
  var chapterText = $("#chapterText");
  var chapterList = $("#chapterList");
  var dots = $("#storyDots");
  var readBtn = $("#chapterRead");
  var speechBusy = false;

  CHAPTERS.forEach(function (c, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = (i + 1) + ". " + c.title;
    b.addEventListener("click", function () { showChapter(i); });
    chapterList.appendChild(b);
    var d = document.createElement("i");
    if (i === 0) d.className = "on";
    dots.appendChild(d);
  });
  function stopSpeech() {
    speechToken += 1;
    if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    readBtn.setAttribute("aria-pressed", "false");
    readBtn.textContent = "🔊 Read";
    speechBusy = false;
  }
  function showChapter(i) {
    chapterIndex = Math.max(0, Math.min(CHAPTERS.length - 1, i));
    var c = CHAPTERS[chapterIndex];
    chapterArt.innerHTML = c.art();
    chapterTitle.textContent = c.title;
    chapterText.innerHTML = c.body;
    $$("button", chapterList).forEach(function (b, n) { b.setAttribute("aria-current", n === chapterIndex ? "true" : "false"); });
    $$("i", dots).forEach(function (d, n) { d.className = n === chapterIndex ? "on" : ""; });
    chapterPrev.disabled = chapterIndex === 0;
    chapterNext.disabled = chapterIndex === CHAPTERS.length - 1;
    chapterNext.textContent = chapterIndex === CHAPTERS.length - 1 ? "The end" : "Next chapter ▶";
    stopSpeech();
    if (soundOn) blip(520, 0.05, "triangle", 0.015);
    var card = $(".story-card");
    if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
  }
  var chapterPrev = $("#chapterPrev");
  var chapterNext = $("#chapterNext");
  chapterPrev.addEventListener("click", function () { showChapter(chapterIndex - 1); });
  chapterNext.addEventListener("click", function () { chapterIndex < CHAPTERS.length - 1 && showChapter(chapterIndex + 1); });
  readBtn.addEventListener("click", function () {
    if (speechBusy) { stopSpeech(); return; }
    var text = CHAPTERS[chapterIndex].body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (speak(text, readBtn, function () { speechBusy = false; })) {
      speechBusy = true;
      readBtn.setAttribute("aria-pressed", "true");
      readBtn.textContent = "■ Stop";
      if (soundOn) blip(700, 0.08, "sine", 0.02);
    }
  });
  showChapter(0);

  /* ---------- comic slides ---------- */
  var INK = "#2b1b33";
  function stars(list) {
    return '<g fill="#ffe9b0">' + list.map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + (c[2] || 3) + '"/>'; }).join("") + '</g>';
  }
  function pine(x, base, h, color) {
    var w = h * 0.3;
    return '<path d="M' + x + ' ' + base + 'L' + (x - w) + ' ' + base + 'l' + w + ' -' + h + 'l' + w + ' ' + h + 'Z" fill="' + color + '"/>' +
      '<path d="M' + x + ' ' + (base - h * 0.55) + 'h0" stroke="' + color + '"/>';
  }
  function tree(x, base, s, canopy) {
    return '<g transform="translate(' + x + ' ' + base + ') scale(' + s + ')">' +
      '<path d="M-30 0q-4-90 2-160 4-80 28-80t28 80q6 70 2 160z" fill="#5a3f2e" stroke="' + INK + '" stroke-width="6"/>' +
      '<path d="M0 -150q-60-30-90-70M0 -190q64-28 92-76M0 -120q-40-10-64-34" fill="none" stroke="#5a3f2e" stroke-width="16" stroke-linecap="round"/>' +
      '<g fill="' + canopy + '" stroke="' + INK + '" stroke-width="4">' +
      '<ellipse cx="-70" cy="-210" rx="72" ry="38" transform="rotate(-14 -70 -210)"/>' +
      '<ellipse cx="74" cy="-224" rx="80" ry="40" transform="rotate(12 74 -224)"/>' +
      '<ellipse cx="0" cy="-250" rx="96" ry="46"/>' +
      '<ellipse cx="-30" cy="-190" rx="58" ry="30" transform="rotate(-8 -30 -190)"/>' +
      '<ellipse cx="30" cy="-184" rx="54" ry="28" transform="rotate(9 30 -184)"/>' +
      '</g></g>';
  }
  function den(x, base, s) {
    return '<g transform="translate(' + x + ' ' + base + ') scale(' + s + ')">' +
      '<path d="M-120 0q-10-70 62-78 76-10 116 40 22 22 20 38z" fill="#3a5a3c" stroke="' + INK + '" stroke-width="5"/>' +
      '<path d="M-56 0q0-38 34-42 38-4 44 42z" fill="#241a14" stroke="' + INK + '" stroke-width="4"/>' +
      '<path d="M-120 0h262" stroke="' + INK + '" stroke-width="4"/></g>';
  }
  function fox(x, y, s, o) {
    o = o || {};
    var flip = o.flip ? -1 : 1;
    var c = o.color || "#e8703a";
    var cub = o.cub ? 0.8 : 1;
    var headY = o.low ? 16 : -6;
    var tail = o.curled
      ? '<path d="M-24 26q-58 8-64-20 26-6 30 12 8 12 34 2z" fill="' + c + '" stroke="' + INK + '" stroke-width="4"/>'
      : '<path d="M-26 22q-46 16-58-4 20-16 34-8 8-8 22 0z" fill="' + c + '" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M-76 20q-12 0-14 6" stroke="#fff5e8" stroke-width="9" fill="none" stroke-linecap="round"/>';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (s * flip) + ' ' + s + ')">' +
      tail +
      '<path d="M-18 34v16M10 34v16" stroke="' + INK + '" stroke-width="' + (cub < 1 ? 7 : 8) + '" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="22" rx="' + (cub < 1 ? 30 : 36) + '" ry="' + (cub < 1 ? 17 : 20) + '" fill="' + c + '" stroke="' + INK + '" stroke-width="4"/>' +
      '<ellipse cx="-6" cy="30" rx="15" ry="7" fill="#fff5e8" opacity="0.7"/>' +
      '<g transform="translate(18 ' + headY + ')">' +
      '<circle cx="0" cy="0" r="' + (cub < 1 ? 17 : 20) + '" fill="' + c + '" stroke="' + INK + '" stroke-width="4"/>' +
      '<path d="M-16 -12l-6-17 18 10z" fill="' + c + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      (o.floppy
        ? '<path d="M10 -16q17 -8 16 6-9 10-19 2z" fill="' + c + '" stroke="' + INK + '" stroke-width="4"/>'
        : '<path d="M6 -17l6-17 12 15z" fill="' + c + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>') +
      '<ellipse cx="12" cy="8" rx="12" ry="8" fill="#fff5e8" opacity="0.9"/>' +
      '<circle cx="6" cy="-2" r="2.7" fill="' + INK + '"/>' +
      '<circle cx="22" cy="6" r="3.2" fill="' + INK + '"/>' +
      (o.sleep
        ? '<path d="M2 -2q4 4 8 0" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>'
        : '<circle cx="7" cy="-3" r="1.1" fill="#fff"/>') +
      '</g></g>';
  }
  function wolf(x, y, s, o) {
    o = o || {};
    var flip = o.flip ? -1 : 1;
    var c = "#7b8797";
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (s * flip) + ' ' + s + ')">' +
      '<path d="M-34 26q-58 10-70-12 24-18 38-8 6-10 24-2z" fill="' + c + '" stroke="' + INK + '" stroke-width="5"/>' +
      '<path d="M-22 38v20M12 38v20M-34 30l-8 26M28 30l10 24" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="22" rx="46" ry="26" fill="' + c + '" stroke="' + INK + '" stroke-width="5"/>' +
      '<path d="M14 6q22 2 26 14-16 14-34 4z" fill="' + c + '" stroke="' + INK + '" stroke-width="4"/>' +
      '<circle cx="34" cy="-6" r="24" fill="' + c + '" stroke="' + INK + '" stroke-width="5"/>' +
      '<path d="M16 -22l-4-24 24 16zM48 -24l8-22 8 26z" fill="' + c + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<ellipse cx="50" cy="6" rx="15" ry="9" fill="#c8d0d8" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="38" cy="-10" r="4" fill="#ffcf5c"/><circle cx="38" cy="-10" r="1.6" fill="' + INK + '"/>' +
      '<circle cx="60" cy="0" r="3.4" fill="' + INK + '"/>' +
      '<path d="M44 12q8 6 14 0" fill="none" stroke="' + INK + '" stroke-width="2.6"/>' +
      '</g>';
  }
  function tuft(x, y, s, c) {
    return '<path d="M' + x + ' ' + y + 'q-' + 5 * s + ' -' + 22 * s + ' ' + 2 * s + ' -' + 30 * s + 'q' + 2 * s + ' ' + 14 * s + ' ' + 5 * s + ' ' + 30 * s + 'z" fill="' + (c || "#39603f") + '"/>';
  }
  function owl(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="0" rx="22" ry="27" fill="#c8a06e" stroke="' + INK + '" stroke-width="4"/>' +
      '<path d="M-20 -18l-4-16 16 10M20 -18l4-16-16 10" fill="#c8a06e" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="-8" cy="-4" r="8" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/><circle cx="8" cy="-4" r="8" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<circle cx="-8" cy="-4" r="3.4" fill="' + INK + '"/><circle cx="8" cy="-4" r="3.4" fill="' + INK + '"/>' +
      '<path d="M-5 10l5 6 5-6z" fill="#e0a92d" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M-20 14l-12 8M20 14l12 8" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g>';
  }

  function comicArt(n) {
    if (n === 0) {
      return OPEN + '<defs><linearGradient id="c0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd3b0"/><stop offset="0.6" stop-color="#f7b7a3"/><stop offset="1" stop-color="#e8a48e"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#c0)"/><g transform="translate(0 -90)">' +
        '<circle cx="640" cy="112" r="52" fill="#fff3c9"/>' +
        stars([[120, 90, 3], [220, 60, 2.5], [430, 80, 2.5], [530, 56, 3]]) +
        '<path d="M0 380q180-36 400-12t400 10v122H0z" fill="#4c7a52"/>' +
        '<path d="M0 430q220-24 420-6t380 8v68H0z" fill="#3c6545"/>' +
        tree(618, 420, 0.95, "#3f6b48") + den(596, 434, 0.86) +
        fox(246, 392, 1.15, {}) + fox(330, 420, 0.9, { cub: true, floppy: true }) +
        tuft(140, 470, 1.2) + tuft(470, 486, 1) + tuft(740, 478, 1.1) +
        '<g fill="#ffe9b0" opacity="0.9"><circle cx="180" cy="300" r="3"/><circle cx="440" cy="260" r="2.5"/><circle cx="356" cy="236" r="2"/><circle cx="524" cy="300" r="2.5"/></g></g><rect y="408" width="800" height="92" fill="#3c6545"/>' + CLOSE;
    }
    if (n === 1) {
      return OPEN + '<defs><linearGradient id="c1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2b8a2"/><stop offset="0.55" stop-color="#a98a8f"/><stop offset="1" stop-color="#5a6070"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#c1)"/><g transform="translate(0 -90)">' +
        '<circle cx="132" cy="96" r="42" fill="#ffe9b0"/>' +
        '<path d="M0 402h800v98H0z" fill="#2b4634"/>' +
        pine(60, 402, 210, "#233c2c") + pine(150, 402, 150, "#233c2c") + pine(690, 402, 230, "#233c2c") + pine(770, 402, 170, "#233c2c") +
        fox(330, 348, 1.15, {}) + fox(410, 386, 0.95, { cub: true, floppy: true }) +
        tuft(240, 452, 1.2) + tuft(540, 462, 1.4) +
        '<g fill="#ffe9b0"><circle cx="260" cy="250" r="3"/><circle cx="480" cy="220" r="2.5"/><circle cx="590" cy="270" r="3"/><circle cx="540" cy="170" r="2"/></g></g><rect y="408" width="800" height="92" fill="#2b4634"/>' + CLOSE;
    }
    if (n === 2) {
      return OPEN + '<rect width="800" height="500" fill="#26314a"/><g transform="translate(0 -90)"><g transform="translate(0 -90)">' +
        '<circle cx="140" cy="92" r="44" fill="#ffe9b0"/>' +
        '<path d="M0 398h800v102H0z" fill="#1e3226"/>' +
        pine(52, 398, 230, "#15251c") + pine(150, 398, 160, "#15251c") + pine(700, 398, 210, "#15251c") +
        fox(170, 382, 1, { cub: true, floppy: true }) + fox(226, 340, 1.2, {}) +
        wolf(478, 328, 1.5, { flip: false }) +
        tuft(260, 440, 1.2, "#2c4a35") + tuft(610, 450, 1.3, "#2c4a35") +
        '<g stroke="#8fa9a2" stroke-width="3" opacity="0.55"><path d="M60 110h210M330 62h190M500 120h220M120 160h140"/></g></g><rect y="408" width="800" height="92" fill="#1e3226"/>' + CLOSE;
    }
    if (n === 3) {
      return OPEN + '<defs><linearGradient id="c3" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b2438"/><stop offset="1" stop-color="#3a4d58"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#c3)"/><g transform="translate(0 -90)">' +
        '<circle cx="640" cy="82" r="40" fill="#ffe9b0" opacity="0.9"/>' +
        '<g fill="#15251c"><path d="M30 400l40-170 30 170zM130 400l24-130 22 130zM560 400l34-160 28 160zM670 400l24-120 20 120z"/></g>' +
        '<path d="M0 396h800v104H0z" fill="#1e3226"/>' +
        '<g stroke="#8fa9a2" stroke-width="5" stroke-linecap="round" opacity="0.5"><path d="M60 90h230M300 140h190M500 66h180M90 200h150M560 210h180"/></g>' +
        fox(410, 300, 1.35, {}) +
        wolf(168, 330, 0.95, {}) +
        '<g stroke="#bcd3c3" stroke-width="4" stroke-linecap="round" opacity="0.65"><path d="M330 440h70M300 460h110M470 430h60"/></g></g><rect y="408" width="800" height="92" fill="#1e3226"/>' + CLOSE;
    }
    if (n === 4) {
      return OPEN + '<defs><linearGradient id="c4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151e31"/><stop offset="1" stop-color="#3c4f5a"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#c4)"/><g transform="translate(0 -90)">' +
        '<circle cx="400" cy="180" r="118" fill="#ffecc0" opacity="0.95"/>' +
        '<circle cx="366" cy="146" r="16" fill="#efd9a0" opacity="0.55"/><circle cx="420" cy="196" r="22" fill="#efd9a0" opacity="0.45"/>' +
        stars([[120, 70, 2.5], [230, 120, 2], [640, 90, 2.5], [700, 200, 2], [90, 210, 2]]) +
        '<path d="M0 420q200-30 400-10t400 10v90H0z" fill="#1e3226"/>' +
        '<g stroke="#3e6a4b" stroke-width="5" fill="none" stroke-linecap="round"><path d="M80 500q-14-100 26-160M120 500q8-70 34-108M700 500q-10-90 30-150M660 500q4-60 28-96"/></g>' +
        fox(400, 380, 0.9, { cub: true, floppy: true }) +
        tuft(300, 470, 1.1, "#2c4a35") + tuft(505, 480, 1.2, "#2c4a35") +
        '<g fill="#ffe9a8" opacity="0.9"><circle cx="250" cy="330" r="3"/><circle cx="556" cy="302" r="2.6"/><circle cx="600" cy="382" r="2.4"/></g></g><rect y="408" width="800" height="92" fill="#1e3226"/>' + CLOSE;
    }
    if (n === 5) {
      return OPEN + '<defs><linearGradient id="c5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141d2e"/><stop offset="1" stop-color="#31434d"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#c5)"/><g transform="translate(0 -90)">' +
        '<circle cx="104" cy="74" r="34" fill="#ffe9b0" opacity="0.9"/>' +
        stars([[220, 60, 2.5], [340, 100, 2], [700, 80, 2.5]]) +
        '<path d="M0 410h800v90H0z" fill="#182a20"/>' +
        '<g transform="translate(380 54) scale(0.88)">' +
        '<path d="M-96 410q-18-140 6-250 10-110 92-110 84 0 96 112 22 108 4 248z" fill="#5a3f2e" stroke="' + INK + '" stroke-width="7"/>' +
        '<path d="M-38 410q-10-72 2-128 14-80 42-80 30 0 44 82 10 54 0 126z" fill="#1a1310" stroke="' + INK + '" stroke-width="5"/>' +
        '<path d="M-96 160q-56-28-86-66M-84 210q-52-6-82-32" fill="none" stroke="#5a3f2e" stroke-width="15" stroke-linecap="round"/>' +
        '<g fill="#3f6b48" stroke="' + INK + '" stroke-width="4"><ellipse cx="-120" cy="120" rx="58" ry="30" transform="rotate(-20 -120 120)"/><ellipse cx="-158" cy="196" rx="52" ry="26" transform="rotate(-10 -158 196)"/><ellipse cx="44" cy="56" rx="70" ry="34" transform="rotate(8 44 56)"/><ellipse cx="110" cy="112" rx="58" ry="28" transform="rotate(14 110 112)"/></g>' +
        '</g>' +
        fox(430, 330, 0.9, { cub: true, floppy: true }) +
        wolf(650, 362, 1.1, { flip: true }) +
        owl(226, 128, 0.95) +
        '<g stroke="#3e6a4b" stroke-width="4" fill="none" stroke-linecap="round"><path d="M60 500q-6-60 16-96M120 500q6-44 22-70"/></g></g><rect y="408" width="800" height="92" fill="#182a20"/>' + CLOSE;
    }
    if (n === 6) {
      return OPEN + '<defs><linearGradient id="c6" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7b7a3"/><stop offset="0.6" stop-color="#f7d9b0"/><stop offset="1" stop-color="#d4e0b8"/></linearGradient></defs>' +
        '<rect width="800" height="500" fill="url(#c6)"/><g transform="translate(0 -90)">' +
        '<circle cx="620" cy="102" r="52" fill="#fff3c9"/>' +
        '<path d="M0 402q200-28 400-10t400 10v98H0z" fill="#87a86b"/>' +
        '<g stroke="#b9d09a" stroke-width="3" fill="none"><path d="M90 500q-8-56 10-84M710 500q8-48-8-76"/></g>' +
        fox(300, 356, 1.2, {}) + fox(500, 372, 0.95, { cub: true, floppy: true, flip: true }) +
        '<g fill="#fff" opacity="0.85"><circle cx="390" cy="250" r="3.5"/><circle cx="366" cy="276" r="2.6"/><circle cx="414" cy="284" r="2.6"/></g>' +
        stars([[130, 120, 2.5], [210, 180, 2], [560, 190, 2]]) + '</g><rect y="408" width="800" height="92" fill="#87a86b"/>' + CLOSE;
    }
    return OPEN + '<defs><linearGradient id="c7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101a2d"/><stop offset="1" stop-color="#253a49"/></linearGradient></defs>' +
      '<rect width="800" height="500" fill="url(#c7)"/><g transform="translate(0 -90)">' +
      '<circle cx="656" cy="86" r="40" fill="#ffe9b0"/>' +
      stars([[110, 64, 2.6], [200, 120, 2], [320, 50, 2.4], [430, 96, 2], [560, 52, 2.4], [716, 168, 2], [250, 176, 2]]) +
      '<path d="M0 410h800v90H0z" fill="#1b2d24"/>' +
      tree(400, 404, 1.05, "#3c6547") + den(396, 438, 0.94) +
      fox(346, 400, 1.1, { curled: true, sleep: true, low: true }) +
      fox(430, 424, 0.88, { cub: true, floppy: true, curled: true, sleep: true, low: true, flip: true }) +
      tuft(200, 470, 1.1, "#2c4a35") + tuft(600, 478, 1.2, "#2c4a35") +
      '<g fill="#ffe9a8"><circle cx="150" cy="300" r="3"/><circle cx="660" cy="290" r="3"/><circle cx="260" cy="246" r="2.4"/><circle cx="600" cy="352" r="2.4"/></g></g><rect y="408" width="800" height="92" fill="#1b2d24"/>' + CLOSE;
  }

  var CLOSE = '</svg>';
  var OPEN = '<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img">';
  var SLIDES = [
    "Under the far tree lived Juniper, a small fox with one floppy ear.",
    "Mama Vixen took Juniper out to learn the night.",
    "At the edge of the pines, a grey wolf stepped into the open.",
    "“Run,” said Mama. And Juniper ran.",
    "The dark trees split them apart.",
    "The wolf circled. Juniper hid in a hollow tree and held her breath.",
    "At dawn, Mama called. Juniper called back.",
    "They went home under the far tree, and stayed. Happily. Ever after."
  ];
  var slideIndex = 0;
  var slideBox = $("#slideBox");
  var slideDots = $("#slideDots");
  var comHint = $("#comicHint");
  SLIDES.forEach(function () { slideDots.appendChild(document.createElement("i")); });
  function showSlide(i) {
    slideIndex = Math.max(0, Math.min(SLIDES.length - 1, i));
    slideBox.innerHTML = '<div style="position:absolute;inset:0">' + comicArt(slideIndex) + '</div><span class="slide-num">' + (slideIndex + 1) + ' / ' + SLIDES.length + '</span><p class="slide-cap">' + SLIDES[slideIndex] + '</p>';
    $$("i", slideDots).forEach(function (d, n) { d.className = n === slideIndex ? "on" : ""; });
    $("#slidePrev").disabled = slideIndex === 0;
    $("#slideNext").disabled = slideIndex === SLIDES.length - 1;
    comHint.textContent = "Slide " + (slideIndex + 1) + " of " + SLIDES.length + " · arrow keys work too";
    if (soundOn) blip(560 + slideIndex * 20, 0.04, "triangle", 0.015);
  }
  $("#slidePrev").addEventListener("click", function () { showSlide(slideIndex - 1); });
  $("#slideNext").addEventListener("click", function () { if (slideIndex < SLIDES.length - 1) { showSlide(slideIndex + 1); if (slideIndex === SLIDES.length - 1) { sfx(880, 0.2, "triangle", 0.03); confetti(30); } } });
  document.addEventListener("keydown", function (e) {
    var r = slideBox.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= (window.innerHeight || 800)) return;
    if (e.target && e.target.matches && e.target.matches("input, select, textarea")) return;
    if (document.activeElement !== document.body) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); showSlide(slideIndex - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); showSlide(slideIndex + 1); }
  });
  var touchX = null;
  slideBox.addEventListener("pointerdown", function (e) { touchX = e.clientX; });
  slideBox.addEventListener("pointerup", function (e) {
    if (touchX === null) return;
    var dx = e.clientX - touchX;
    if (dx < -40) showSlide(slideIndex + 1);
    if (dx > 40) showSlide(slideIndex - 1);
    touchX = null;
  });
  showSlide(0);
  window.__sarahStory = { show: showChapter, index: function () { return chapterIndex; }, chapters: CHAPTERS.length };
  window.__sarahComic = { show: showSlide, index: function () { return slideIndex; }, slides: SLIDES.length };

  /* poem */
  var poemRead = $("#poemRead");
  var poemBusy = false;
  poemRead.addEventListener("click", function () {
    if (poemBusy) {
      speechToken += 1;
      window.speechSynthesis.cancel();
      poemRead.setAttribute("aria-pressed", "false");
      poemRead.textContent = "🔊 Read it to me";
      poemBusy = false;
      return;
    }
    var text = $("#poemCard").innerText;
    if (speak(text, poemRead, function () { poemBusy = false; })) {
      poemBusy = true;
      poemRead.setAttribute("aria-pressed", "true");
      poemRead.textContent = "■ Stop";
    }
  });
  $("#poemPrint").addEventListener("click", function () {
    printHTML($("#poemCard").outerHTML);
    sfx(700, 0.1, "sine", 0.02);
  });

  window.__sarahShared = { $: $, $$: $$, store: store, blip: blip, noise: noise, sweep: sweep, sfx: sfx, speak: speak, confetti: confetti, printHTML: printHTML, sound: function () { return soundOn; } };
})();

(function () {
  "use strict";
  var S = window.__sarahShared;
  if (!S) return;
  var $ = S.$;
  var canvas = $("#cinemaCanvas");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;
  var clips = [
    { title: "Kitten and the Pom-Pom", caption: "Marmalade has found the softest thing in the world.", draw: kitten },
    { title: "Puppy Versus Bubbles", caption: "Biscuit has never lost a bubble fight. He intends to keep it that way.", draw: puppy },
    { title: "Duckling Follow the Leader", caption: "Pip and the ducklings practise their very best line.", draw: ducklings },
    { title: "Bunny and the Big Carrot", caption: "Clover nibbles. Clover sneezes. The carrot remains enormous.", draw: bunny }
  ];
  var index = 0;
  var playing = false;
  var t = 0;
  var raf = 0;
  var last = 0;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function vignette() {
    var g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(20,10,26,0.35)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  function stamp() {
    ctx.save();
    ctx.font = "700 13px Trebuchet MS, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText("PET CAM " + (index + 1) + " · LOOP", 16, H - 16);
    ctx.restore();
  }

  function kitten(time) {
    ctx.fillStyle = "#ffe9d2"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#f7d9b0"; ctx.fillRect(0, H - 120, W, 120);
    ctx.strokeStyle = "#e3bd8f"; ctx.lineWidth = 3;
    for (var i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(60 + i * 78, H - 120); ctx.lineTo(90 + i * 78, H); ctx.stroke(); }
    // yarn basket
    ctx.fillStyle = "#c9884b"; roundRect(74, 250, 120, 74, 14); ctx.fill();
    ctx.strokeStyle = "#8b5a2b"; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = "#ff9bb5"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(134, 246, 34, 0.2, Math.PI * 1.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(122, 240, 20, 0, Math.PI * 1.5); ctx.stroke();
    // pom-pom bouncing
    var bounce = Math.abs(Math.sin(time * 2.2)) * 46;
    var px = 470 + Math.sin(time * 1.1) * 70;
    var py = 232 - bounce;
    ctx.strokeStyle = "rgba(43,27,51,0.35)"; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.moveTo(380, 250); ctx.lineTo(px, py + 22); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#ff9bb5";
    for (var k = 0; k < 12; k++) {
      var a = k * 0.52 + time;
      ctx.beginPath(); ctx.arc(px + Math.cos(a) * 12, py + Math.sin(a) * 12, 10, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#ffcf5c"; ctx.beginPath(); ctx.arc(px, py, 17, 0, Math.PI * 2); ctx.fill();
    // kitten
    var arm = Math.sin(time * 2.2) * 0.5 - 0.45;
    ctx.save(); ctx.translate(330, 268);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 4;
    ctx.fillStyle = "#f0a04b";
    ctx.beginPath(); ctx.ellipse(0, 42, 58, 40, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -2, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-34, -24); ctx.lineTo(-46, -66); ctx.lineTo(-12, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, -24); ctx.lineTo(46, -66); ctx.lineTo(12, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff9bb5";
    ctx.beginPath(); ctx.moveTo(-33, -27); ctx.lineTo(-40, -52); ctx.lineTo(-21, -36); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(33, -27); ctx.lineTo(40, -52); ctx.lineTo(21, -36); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(0, 6); ctx.rotate(arm);
    ctx.strokeStyle = "#f0a04b"; ctx.lineWidth = 16; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(28, 10); ctx.lineTo(72, -8); ctx.stroke();
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(28, 10); ctx.lineTo(72, -8); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#2b1b33";
    ctx.beginPath(); ctx.arc(-15, -4, 6, 0, Math.PI * 2); ctx.arc(15, -4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(-13, -6, 2, 0, Math.PI * 2); ctx.arc(17, -6, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9bb5"; ctx.beginPath(); ctx.arc(0, 10, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(-5, 20, -10, 17); ctx.moveTo(0, 14); ctx.quadraticCurveTo(5, 20, 10, 17); ctx.stroke();
    for (var w = -1; w <= 1; w += 2) {
      ctx.beginPath(); ctx.moveTo(w * 30, 12); ctx.lineTo(w * 58, 6); ctx.moveTo(w * 30, 18); ctx.lineTo(w * 58, 22); ctx.stroke();
    }
    ctx.restore();
    vignette(); stamp();
  }

  function puppy(time) {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#bfe8ff"); sky.addColorStop(1, "#eaf9e6");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#8cc06d"; ctx.fillRect(0, 300, W, 120);
    ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.arc(120, 70, 34, 0, Math.PI * 2); ctx.arc(160, 62, 24, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // bubbles
    for (var i = 0; i < 11; i++) {
      var bx = 120 + i * 52 + Math.sin(time * 0.8 + i) * 22;
      var by = 330 - ((time * 62 + i * 47) % 260);
      var br = 10 + (i % 4) * 6;
      ctx.strokeStyle = "rgba(42,111,151,0.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.32)"; ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath(); ctx.arc(bx - br * 0.3, by - br * 0.35, br * 0.22, 0, Math.PI * 2); ctx.fill();
    }
    // puppy jumping
    var jump = Math.abs(Math.sin(time * 1.9)) * 62;
    ctx.save(); ctx.translate(420, 330 - jump);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 4;
    ctx.fillStyle = "#f6e2c2";
    ctx.beginPath(); ctx.ellipse(0, 40, 54, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(4, 0, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#c9884b";
    ctx.beginPath(); ctx.ellipse(-34, 4, 13, 24, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(42, 4, 13, 24, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-6, -36, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2b1b33";
    ctx.beginPath(); ctx.arc(-12, -4, 5, 0, Math.PI * 2); ctx.arc(20, -4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, 16, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(5, 22); ctx.quadraticCurveTo(0, 30, -6, 25); ctx.moveTo(5, 22); ctx.quadraticCurveTo(10, 30, 16, 25); ctx.stroke();
    ctx.strokeStyle = "#c9884b"; ctx.lineWidth = 12; ctx.lineCap = "round";
    var wag = Math.sin(time * 12) * 0.4;
    ctx.save(); ctx.rotate(wag); ctx.beginPath(); ctx.moveTo(-44, 30); ctx.lineTo(-76, 4); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-30, 62); ctx.lineTo(-40, 82); ctx.moveTo(24, 62); ctx.lineTo(34, 82); ctx.stroke();
    ctx.fillStyle = "#2b1b33"; ctx.beginPath(); ctx.arc(-6, 34, 4, 0, Math.PI * 2); ctx.arc(16, 34, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // grass tufts
    ctx.strokeStyle = "#5d9450"; ctx.lineWidth = 3;
    for (var g = 0; g < 14; g++) {
      var gx = 30 + g * 52;
      ctx.beginPath(); ctx.moveTo(gx, H); ctx.quadraticCurveTo(gx + 4, H - 22, gx + 12, H - 30); ctx.stroke();
    }
    vignette(); stamp();
  }

  function ducklings(time) {
    ctx.fillStyle = "#dff3ff"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#bfe8ff"; ctx.fillRect(0, 250, W, 170);
    ctx.fillStyle = "#a8dcc0"; ctx.fillRect(0, 250, W, 22);
    ctx.strokeStyle = "#8ecbb4"; ctx.lineWidth = 3;
    for (var r = 0; r < 5; r++) {
      ctx.beginPath(); ctx.ellipse((time * 40 + r * 190) % 900, 300 + r * 24, 90, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = "#8ecbb4"; ctx.fillRect(0, 392, W, 28);
    var cx = 520 - ((time * 34) % 620);
    for (var i = 3; i >= 0; i--) {
      var x = cx + i * 74;
      var y = 318 + i * 16 + Math.sin(time * 2.4 + i) * 5;
      var s = 0.72 - i * 0.06;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 4;
      ctx.fillStyle = i === 0 ? "#ffe28a" : "#ffcf5c";
      ctx.beginPath(); ctx.ellipse(0, 18, 38, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(28, -2, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f4624f";
      ctx.beginPath(); ctx.moveTo(46, 0); ctx.lineTo(66, 6); ctx.lineTo(46, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2b1b33"; ctx.beginPath(); ctx.arc(32, -6, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#f4624f"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-6, 38); ctx.lineTo(-2, 50); ctx.moveTo(14, 38); ctx.lineTo(18, 50); ctx.stroke();
      ctx.restore();
    }
    // mama duck at front
    ctx.save(); ctx.translate(cx + 96, 300);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 4;
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.ellipse(0, 20, 54, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(38, -6, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffcf5c"; ctx.beginPath(); ctx.moveTo(60, -4); ctx.lineTo(84, 4); ctx.lineTo(60, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2b1b33"; ctx.beginPath(); ctx.arc(44, -12, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffcf5c"; ctx.beginPath(); ctx.ellipse(-42, 12, 16, 10, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    // reeds
    ctx.strokeStyle = "#4e8c62"; ctx.lineWidth = 5;
    for (var d = 0; d < 8; d++) {
      var rx = 40 + d * 94;
      ctx.beginPath(); ctx.moveTo(rx, H); ctx.quadraticCurveTo(rx + 10, H - 60, rx + 4, H - 94); ctx.stroke();
      ctx.fillStyle = "#8b5a2b"; ctx.beginPath(); ctx.ellipse(rx + 4, H - 102, 5, 13, 0, 0, Math.PI * 2); ctx.fill();
    }
    vignette(); stamp();
  }

  function bunny(time) {
    ctx.fillStyle = "#eaf9e6"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#cbe8b8"; ctx.fillRect(0, H - 110, W, 110);
    ctx.fillStyle = "#8cc06d"; ctx.fillRect(0, H - 70, W, 70);
    // carrot patch
    for (var i = 0; i < 8; i++) {
      var cx = 70 + i * 88;
      ctx.strokeStyle = "#4e8c62"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, H - 60); ctx.quadraticCurveTo(cx - 12, H - 96, cx - 2, H - 116); ctx.moveTo(cx, H - 60); ctx.quadraticCurveTo(cx + 14, H - 96, cx + 6, H - 112); ctx.stroke();
      ctx.fillStyle = "#f08a4e";
      ctx.beginPath(); ctx.moveTo(cx - 15, H - 60); ctx.lineTo(cx + 15, H - 60); ctx.lineTo(cx + 4, H - 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 2.5; ctx.stroke();
    }
    // giant carrot
    ctx.save(); ctx.translate(480, 240); ctx.rotate(-0.12 + Math.sin(time) * 0.03);
    ctx.fillStyle = "#f08a4e"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-64, -30); ctx.lineTo(64, -30); ctx.lineTo(8, 150); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#d96f35"; ctx.lineWidth = 3;
    for (var s = 0; s < 4; s++) { ctx.beginPath(); ctx.moveTo(-46 + s * 28, -2 + s * 6); ctx.lineTo(-18 + s * 24, -2 + s * 6); ctx.stroke(); }
    ctx.strokeStyle = "#4e8c62"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-20, -30); ctx.quadraticCurveTo(-34, -92, -58, -104); ctx.moveTo(0, -30); ctx.quadraticCurveTo(0, -100, 6, -118); ctx.moveTo(20, -30); ctx.quadraticCurveTo(40, -88, 62, -98); ctx.stroke();
    ctx.restore();
    // bunny
    var nib = Math.sin(time * 7) * 0.12;
    var sneeze = Math.max(0, Math.sin(time * 1.3) - 0.94) * 60;
    ctx.save(); ctx.translate(300, 292);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 4;
    ctx.fillStyle = "#f4eef8";
    ctx.beginPath(); ctx.ellipse(0, 32, 46, 38, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(18, -14, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.rotate(-0.14);
    ctx.beginPath(); ctx.ellipse(12, -62, 11, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff9bb5"; ctx.beginPath(); ctx.ellipse(12, -62, 5, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.rotate(0.12);
    ctx.fillStyle = "#f4eef8"; ctx.beginPath(); ctx.ellipse(38, -54, 10, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff9bb5"; ctx.beginPath(); ctx.ellipse(38, -54, 4, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#2b1b33";
    ctx.beginPath(); ctx.arc(26, -20, 4.5, 0, Math.PI * 2); ctx.arc(44, -20, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9bb5"; ctx.beginPath(); ctx.arc(47, -6, 4, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(47, -4); ctx.rotate(nib);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-8, 6); ctx.moveTo(0, 0); ctx.lineTo(8, 8); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 2;
    for (var w = 1; w < 3; w++) { ctx.beginPath(); ctx.moveTo(48, -10 + w * 3); ctx.lineTo(70, -16 + w * 5); ctx.stroke(); }
    if (sneeze > 4) {
      ctx.fillStyle = "#9ad7f5"; ctx.font = "700 16px Trebuchet MS, sans-serif";
      ctx.fillText("achoo!", 62, -44 - sneeze * 0.4);
    }
    ctx.restore();
    // butterflies
    for (var b = 0; b < 3; b++) {
      var bx = 120 + b * 190 + Math.sin(time * 1.4 + b * 2) * 40;
      var by = 90 + Math.cos(time * 1.1 + b) * 30;
      ctx.fillStyle = b % 2 ? "#ff9bb5" : "#c9a7e8";
      var flap = Math.abs(Math.sin(time * 8 + b)) * 8 + 4;
      ctx.beginPath(); ctx.ellipse(bx - 4, by, 5, flap, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx + 4, by, 5, flap, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    vignette(); stamp();
  }

  function draw() {
    clips[index].draw(t);
  }
  function loop(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing) t += dt;
    draw();
    raf = requestAnimationFrame(loop);
  }
  function paintTabs() {
    S.$$("#cinemaTabs button").forEach(function (b, n) { b.setAttribute("aria-pressed", n === index ? "true" : "false"); });
    $("#cinemaTitle").textContent = clips[index].title;
    $("#cinemaCaption").textContent = clips[index].caption;
  }
  function choose(i) {
    index = (i + clips.length) % clips.length;
    t = 0;
    paintTabs();
    draw();
    if (S.sound()) S.blip(640, 0.06, "triangle", 0.02);
  }
  function paintPlay() {
    var btn = $("#cinemaPlay");
    btn.textContent = playing ? "❚❚ Pause" : "▶ Play";
    btn.setAttribute("aria-pressed", playing ? "true" : "false");
    btn.classList.toggle("on", playing);
  }
  $("#cinemaPlay").addEventListener("click", function () {
    playing = !playing;
    paintPlay();
    if (S.sound()) S.blip(playing ? 700 : 420, 0.08, "sine", 0.03);
  });
  $("#cinemaPrev").addEventListener("click", function () { choose(index - 1); });
  $("#cinemaNext").addEventListener("click", function () { choose(index + 1); });
  S.$$("#cinemaTabs button").forEach(function (b) { b.addEventListener("click", function () { choose(Number(b.dataset.clip)); }); });
  canvas.addEventListener("click", function () { if (!playing) { playing = true; paintPlay(); } });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!playing) return;
        if (en.isIntersecting && !raf) { last = 0; raf = requestAnimationFrame(loop); }
      });
    }, { threshold: 0.05 }).observe(canvas);
  }
  paintPlay(); paintTabs(); draw();
  last = 0; raf = requestAnimationFrame(loop);
  window.__sarahCinema = { choose: choose, toggle: function () { playing = !playing; paintPlay(); }, index: function () { return index; }, playing: function () { return playing; } };
})();

(function () {
  "use strict";
  var S = window.__sarahShared;
  if (!S) return;
  var $ = S.$;
  var canvas = $("#worldCanvas");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;
  var TILE = 64, MAPW = 40, MAPH = 40;
  var map = [];
  var sprites = [];
  var pets = [];
  var flowers = [];
  var goldSprites = [];
  var started = false, paused = false, mapOn = false;
  var raf = 0, last = 0;
  var pitch = 0, bob = 0;
  var dragging = false, dragX = 0, dragY = 0;
  var lookVec = { x: 0, y: 0 };
  var stickVec = { x: 0, y: 0 };
  var gold = 0, picked = 0, hearts = 0, inMaze = false, hadGold = 0;
  var toastTimer = 0;
  var player = { x: 19.5 * TILE, y: 34.5 * TILE, dir: -Math.PI / 2, speed: 165, radius: 15 };
  var keys = {};
  var fairSounds = S.store.get("sarah.fairSounds") !== "off";

  function sfx(a, b, c, d) { if (fairSounds) S.sfx(a, b, c, d); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function tileAt(x, y) {
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) return 1;
    return map[ty][tx];
  }
  function solid(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) return true;
    var v = map[ty][tx];
    return v === 1 || v === 2 || v === 3 || v === 4;
  }
  function blocked(x, y) {
    var r = player.radius;
    return solid(Math.floor((x - r) / TILE), Math.floor((y - r) / TILE)) ||
      solid(Math.floor((x + r) / TILE), Math.floor((y - r) / TILE)) ||
      solid(Math.floor((x - r) / TILE), Math.floor((y + r) / TILE)) ||
      solid(Math.floor((x + r) / TILE), Math.floor((y + r) / TILE));
  }

  /* ---------- build the fair ---------- */
  function buildMap() {
    var x, y;
    map = [];
    for (y = 0; y < MAPH; y++) {
      map[y] = [];
      for (x = 0; x < MAPW; x++) map[y][x] = (x < 2 || y < 2 || x > 37 || y > 37) ? 1 : 0;
    }
    // paths
    for (y = 17; y < 35; y++) { map[y][18] = 6; map[y][19] = 6; map[y][20] = 6; }
    for (x = 5; x < 33; x++) { map[18][x] = 6; map[19][x] = 6; }
    for (y = 5; y < 18; y++) { map[y][27] = 6; }

    // corn maze
    var mx = 3, my = 4, mw = 11, mh = 11;
    for (y = 0; y < mh; y++) for (x = 0; x < mw; x++) map[my + y][mx + x] = 2;
    var stack = [[5, 1, 1]];
    map[my + 1][mx + 1] = 0;
    var dirs = [[0, -2], [2, 0], [0, 2], [-2, 0]];
    while (stack.length) {
      var cur = stack[stack.length - 1];
      var cx = cur[0], cy = cur[1];
      var opts = [];
      for (var i = 0; i < 4; i++) {
        var nx = cx + dirs[i][0], ny = cy + dirs[i][1];
        if (nx > 0 && ny > 0 && nx < mw - 1 && ny < mh - 1 && map[my + ny][mx + nx] === 2) opts.push([nx, ny, dirs[i]]);
      }
      if (!opts.length) { stack.pop(); continue; }
      var pick = opts[Math.floor(Math.random() * opts.length)];
      map[my + pick[1]][mx + pick[0]] = 0;
      map[my + (cy + pick[2][1] / 2)][mx + (cx + pick[2][0] / 2)] = 0;
      stack.push([pick[0], pick[1]]);
    }
    // entrance
    map[14][8] = 0; map[13][8] = 0; map[12][8] = 0;
    // dead ends for gold
    var deads = [];
    for (y = 1; y < mh - 1; y++) {
      for (x = 1; x < mw - 1; x++) {
        if (x % 2 === 0 || y % 2 === 0) continue;
        var open = 0;
        for (i = 0; i < 4; i++) if (map[my + y + dirs[i][1] / 2][mx + x + dirs[i][0] / 2] === 0) open++;
        if (open === 1) deads.push([x, y]);
      }
    }
    deads.sort(function () { return Math.random() - 0.5; });
    var spots = deads.slice(0, 3);
    var guard = 0;
    while (spots.length < 3 && guard++ < 600) {
      var rx = 1 + Math.floor(Math.random() * (mw - 2));
      var ry = 1 + Math.floor(Math.random() * (mh - 2));
      if (map[my + ry][mx + rx] !== 0) continue;
      if (ry >= 8 && rx === 5) continue;
      if (spots.some(function (q) { return q[0] === rx && q[1] === ry; })) continue;
      spots.push([rx, ry]);
    }
    spots.forEach(function (d, i) {
      var g = makeSprite("gold", (mx + d[0] + 0.5) * TILE, (my + d[1] + 0.5) * TILE, 52, 52);
      g.gold = true;
      g.taken = false;
      g.action = "Take the golden pumpkin";
      sprites.push(g);
      goldSprites.push(g);
    });

    // ride pens (fence rings with south openings)
    function pen(cx, cy, w, h) {
      for (var px = cx - w; px <= cx + w; px++) for (var py = cy - h; py <= cy + h; py++) {
        if (px === cx - w || px === cx + w || py === cy - h || py === cy + h) map[py][px] = 3;
      }
      map[cy + h][cx] = 0; map[cy + h][cx - 1] = 0;
    }
    pen(27, 8, 4, 3);      // ferris
    pen(30, 20, 4, 3);     // carousel
    pen(23, 29, 3, 2);     // swing
    pen(8, 29, 4, 3);      // playground
    pen(6, 21, 3, 2);      // pumpkin patch
    pen(15, 23, 3, 2);     // petting yard

    // extra scenery
    [[12, 21], [11, 34], [33, 33], [34, 12], [17, 26], [4, 34], [36, 27], [14, 26], [30, 34], [33, 26]].forEach(function (p) {
      var t = makeSprite("tree", p[0] * TILE, p[1] * TILE, 150, 210);
      t.radius = 26;
      t.x += 20; t.y += 20;
      sprites.push(t);
    });
    [[17, 32], [21, 32], [15, 18], [22, 18], [33, 18], [10, 18], [25, 34], [4, 17]].forEach(function (p) {
      sprites.push(makeSprite("lamp", p[0] * TILE + 32, p[1] * TILE + 40, 40, 130));
    });
    // ticket booth
    sprites.push(makeSprite("booth", 18.5 * TILE, 30 * TILE, 120, 160));
    sprites.push(makeSprite("balloons", 20.6 * TILE, 31 * TILE, 90, 170));
    sprites.push(makeSprite("sign", 14.8 * TILE, 34.6 * TILE, 110, 110));
    sprites.push(makeSprite("sign", 12.2 * TILE, 15.6 * TILE, 110, 110));

    // ride sprites
    var rides = [
      { kind: "ferris", x: 27 * TILE, y: 7 * TILE, ix: 27 * TILE, iy: 12.3 * TILE, w: 250, h: 320, label: "Ride the Ferris wheel", ride: "ferris", title: "The Ferris Wheel", text: "Up, up, and over the whole fair." },
      { kind: "carousel", x: 30 * TILE, y: 19 * TILE, ix: 30 * TILE, iy: 23.8 * TILE, w: 240, h: 210, label: "Ride the carousel", ride: "carousel", title: "The Carousel", text: "Pick a painted pony and hold the pole." },
      { kind: "swing", x: 23 * TILE, y: 28 * TILE, ix: 23 * TILE, iy: 31.7 * TILE, w: 180, h: 250, label: "Ride the giant swing", ride: "swing", title: "The Giant Swing", text: "Feet up. The whole sky tips over." },
      { kind: "slide", x: 8 * TILE, y: 28 * TILE, ix: 8 * TILE, iy: 32.8 * TILE, w: 190, h: 240, label: "Ride the curly slide", ride: "slide", title: "The Curly Slide", text: "One last push and down you go." },
      { kind: "seesaw", x: 12 * TILE, y: 33 * TILE, ix: 12 * TILE, iy: 33.8 * TILE, w: 130, h: 80, label: "Ride the seesaw", ride: "seesaw", title: "The Seesaw", text: "Up and down, bump, up and down!" }
    ];
    rides.forEach(function (r) {
      var s = makeSprite(r.kind, r.x, r.y, r.w, r.h);
      s.action = r.label;
      s.ride = r.ride;
      s.title = r.title;
      s.text = r.text;
      s.radius = 230;
      s.ix = r.ix; s.iy = r.iy;
      s.priority = true;
      sprites.push(s);
    });

    // hay bales, pumpkins
    [[9, 32], [12, 31]].forEach(function (p) { sprites.push(makeSprite("hay", p[0] * TILE, p[1] * TILE, 90, 66)); });
    for (var n = 0; n < 7; n++) {
      var p = makeSprite("pumpkin", (4.7 + (n % 3) * 1.1) * TILE, (20 + Math.floor(n / 3) * 0.9) * TILE, 54, 46);
      p.action = "Pick a pumpkin";
      p.radius = 230;
      p.pick = true;
      sprites.push(p);
    }

    // pets
    var petKinds = ["cat", "dog", "duck", "bunny", "pig", "goat"];
    var petNames = ["Marmalade", "Biscuit", "Pip", "Clover", "Poppy", "Button"];
    for (var k = 0; k < 6; k++) {
      var pet = makeSprite(petKinds[k], (13.6 + (k % 3) * 1.2) * TILE, (22.3 + Math.floor(k / 3) * 1.1) * TILE, 58, 58);
      pet.action = "Pet " + petNames[k];
      pet.petName = petNames[k];
      pet.radius = 230;
      pet.pet = true;
      pet.homeX = pet.x;
      pet.homeY = pet.y;
      pet.tx = pet.x;
      pet.ty = pet.y;
      pet.wander = 0;
      pet.happy = 0;
      pets.push(pet);
    }

    // flowers
    for (var f = 0; f < 90; f++) {
      var fx = (3 + Math.random() * 34) * TILE, fy = (3 + Math.random() * 34) * TILE;
      if (tileAt(fx, fy) === 0 && !blocked(fx, fy)) flowers.push({ x: fx, y: fy, c: ["#ffcf5c", "#ff9bb5", "#f7f1e4", "#c9a7e8"][f % 4] });
    }
    flowers = flowers.slice(0, 60);
  }

  /* ---------- sprite art ---------- */
  function makeCanvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  var artCache = {};
  function makeSprite(kind, x, y, w, h) {
    var art = artCache[kind] || (artCache[kind] = drawArt(kind));
    return { kind: kind, x: x, y: y, w: w, h: h, art: art, scale: 1 };
  }
  function drawArt(kind) {
    var c, g;
    if (kind === "ferris") {
      c = makeCanvas(260, 330); g = c.getContext("2d");
      g.strokeStyle = "#2b1b33"; g.lineWidth = 6; g.lineCap = "round";
      g.beginPath(); g.moveTo(130, 326); g.lineTo(130, 96); g.moveTo(130, 326); g.lineTo(36, 326); g.moveTo(130, 326); g.lineTo(224, 326); g.stroke();
      g.strokeStyle = "#5b2a6e"; g.lineWidth = 8;
      g.beginPath(); g.arc(130, 108, 92, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 3;
      for (var i = 0; i < 12; i++) { g.beginPath(); g.moveTo(130, 108); g.lineTo(130 + Math.cos(i * Math.PI / 6) * 92, 108 + Math.sin(i * Math.PI / 6) * 92); g.stroke(); }
      for (i = 0; i < 12; i++) {
        var a = i * Math.PI / 6, gx = 130 + Math.cos(a) * 92, gy = 108 + Math.sin(a) * 92;
        g.fillStyle = i % 2 ? "#ffcf5c" : "#f4624f"; g.strokeStyle = "#2b1b33"; g.lineWidth = 3;
        g.beginPath(); g.roundRect ? g.roundRect(gx - 11, gy - 4, 22, 18, 4) : g.rect(gx - 11, gy - 4, 22, 18); g.fill(); g.stroke();
      }
      g.fillStyle = "#ffcf5c"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.beginPath(); g.arc(130, 108, 14, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#5b2a6e"; g.fillRect(116, 320, 28, 8);
    } else if (kind === "carousel") {
      c = makeCanvas(250, 220); g = c.getContext("2d");
      g.fillStyle = "#ff9bb5"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(16, 70); g.lineTo(125, 14); g.lineTo(234, 70); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = 9;
      for (var s = 0; s < 7; s++) { g.beginPath(); g.moveTo(36 + s * 27, 64); g.lineTo(70 + s * 27, 36); g.stroke(); }
      g.strokeStyle = "#2b1b33"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(125, 76); g.lineTo(125, 204); g.stroke();
      g.beginPath(); g.moveTo(30, 206); g.lineTo(220, 206); g.stroke();
      g.fillStyle = "#ffcf5c"; g.beginPath(); g.arc(125, 14, 10, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#fff";
      [56, 194].forEach(function (hx) {
        g.strokeStyle = "#2b1b33"; g.lineWidth = 3;
        g.beginPath(); g.ellipse(hx, 166, 26, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(hx + 16, 148, 12, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = "#e0a92d"; g.lineWidth = 4;
        g.beginPath(); g.moveTo(hx - 14, 182); g.lineTo(hx - 14, 200); g.moveTo(hx + 14, 182); g.lineTo(hx + 14, 200); g.stroke();
        g.strokeStyle = "#e0a92d"; g.lineWidth = 3;
        g.beginPath(); g.moveTo(hx - 18, 150); g.lineTo(hx, 184); g.lineTo(hx + 18, 150); g.stroke();
      });
      g.fillStyle = "#f4624f"; g.fillRect(0, 204, 250, 16);
    } else if (kind === "swing") {
      c = makeCanvas(190, 260); g = c.getContext("2d");
      g.strokeStyle = "#2b1b33"; g.lineWidth = 7; g.lineCap = "round";
      g.beginPath(); g.moveTo(30, 258); g.lineTo(60, 26); g.moveTo(160, 258); g.lineTo(130, 26); g.moveTo(52, 26); g.lineTo(138, 26); g.stroke();
      g.strokeStyle = "#8b5a2b"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(74, 34); g.lineTo(74, 160); g.moveTo(116, 34); g.lineTo(116, 160); g.stroke();
      g.fillStyle = "#5b2a6e"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.beginPath(); g.roundRect ? g.roundRect(60, 158, 70, 16, 6) : g.rect(60, 158, 70, 16); g.fill(); g.stroke();
      g.strokeStyle = "#ffe9c9"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(60, 166); g.quadraticCurveTo(30, 122, 22, 112); g.moveTo(130, 166); g.quadraticCurveTo(160, 122, 168, 112); g.stroke();
      g.fillStyle = "#ffcf5c"; g.strokeStyle = "#2b1b33"; g.lineWidth = 3;
      g.beginPath(); g.arc(52, 40, 4, 0, Math.PI * 2); g.arc(98, 40, 4, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (kind === "slide") {
      c = makeCanvas(200, 250); g = c.getContext("2d");
      g.strokeStyle = "#2b1b33"; g.lineWidth = 6; g.lineCap = "round";
      g.beginPath(); g.moveTo(30, 246); g.lineTo(30, 100); g.moveTo(30, 100); g.lineTo(118, 100); g.stroke();
      g.fillStyle = "#1f8a83"; g.strokeStyle = "#2b1b33"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(118, 104); g.bezierCurveTo(196, 120, 170, 168, 118, 186); g.bezierCurveTo(70, 205, 128, 236, 176, 244); g.lineTo(176, 256); g.lineTo(130, 252); g.bezierCurveTo(60, 238, 24, 200, 78, 172); g.bezierCurveTo(120, 150, 150, 136, 96, 116); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#ffcf5c"; g.beginPath(); g.arc(52, 96, 5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#8b5a2b"; g.lineWidth = 4;
      for (var r = 0; r < 5; r++) { g.beginPath(); g.moveTo(30, 120 + r * 26); g.lineTo(100, 120 + r * 26); g.stroke(); }
    } else if (kind === "booth") {
      c = makeCanvas(130, 170); g = c.getContext("2d");
      g.fillStyle = "#ffcf5c"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.beginPath(); g.rect(12, 46, 106, 116); g.fill(); g.stroke();
      g.fillStyle = "#f4624f";
      g.beginPath(); g.moveTo(4, 46); g.lineTo(20, 12); g.lineTo(110, 12); g.lineTo(126, 46); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = 8;
      for (var b = 0; b < 5; b++) { g.beginPath(); g.moveTo(18 + b * 22, 44); g.lineTo(30 + b * 22, 14); g.stroke(); }
      g.fillStyle = "#fff"; g.fillRect(24, 70, 82, 34); g.strokeRect(24, 70, 82, 34);
      g.fillStyle = "#2b1b33"; g.font = "800 15px Trebuchet MS, sans-serif"; g.textAlign = "center"; g.fillText("TICKETS", 65, 92);
      g.fillStyle = "#7c4f28"; g.fillRect(32, 120, 66, 42);
    } else if (kind === "balloons") {
      c = makeCanvas(100, 180); g = c.getContext("2d");
      var cols = ["#f4624f", "#ffcf5c", "#1f8a83", "#ff9bb5", "#c9a7e8"];
      for (var i = 0; i < 5; i++) {
        var bx = 26 + i * 12, by = 30 + (i % 3) * 12;
        g.strokeStyle = "#2b1b33"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx, by + 28); g.quadraticCurveTo(bx + 8, 100, 50, 168); g.stroke();
        g.fillStyle = cols[i];
        g.beginPath(); g.ellipse(bx, by, 13, 17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      g.fillStyle = "#8b5a2b"; g.strokeStyle = "#2b1b33"; g.lineWidth = 3;
      g.beginPath(); g.rect(40, 160, 22, 16); g.fill(); g.stroke();
    } else if (kind === "sign") {
      c = makeCanvas(120, 120); g = c.getContext("2d");
      g.strokeStyle = "#2b1b33"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(60, 118); g.lineTo(60, 62); g.stroke();
      g.fillStyle = "#ffe9c9"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(14, 52); g.lineTo(60, 8); g.lineTo(106, 52); g.lineTo(60, 68); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#2b1b33"; g.font = "800 12px Trebuchet MS, sans-serif"; g.textAlign = "center";
      g.fillText("CORN", 60, 38); g.fillText("MAZE", 60, 51);
    } else if (kind === "tree") {
      c = makeCanvas(160, 210); g = c.getContext("2d");
      g.fillStyle = "#6b4a2f"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(68, 208); g.lineTo(74, 90); g.lineTo(88, 90); g.lineTo(94, 208); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#4c7d4a";
      [[80, 54, 54], [46, 80, 40], [116, 84, 42], [80, 92, 44]].forEach(function (q) {
        g.beginPath(); g.arc(q[0], q[1], q[2], 0, Math.PI * 2); g.fill(); g.stroke();
      });
      g.fillStyle = "#5f9455";
      [[66, 44, 30], [98, 52, 26], [80, 76, 30]].forEach(function (q) { g.beginPath(); g.arc(q[0], q[1], q[2], 0, Math.PI * 2); g.fill(); });
    } else if (kind === "lamp") {
      c = makeCanvas(40, 130); g = c.getContext("2d");
      g.strokeStyle = "#2b1b33"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(20, 128); g.lineTo(20, 34); g.stroke();
      g.fillStyle = "#ffe9a8"; g.strokeStyle = "#2b1b33"; g.lineWidth = 3;
      g.beginPath(); g.arc(20, 24, 13, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#5b2a6e"; g.beginPath(); g.moveTo(8, 12); g.lineTo(32, 12); g.lineTo(26, 4); g.lineTo(14, 4); g.closePath(); g.fill(); g.stroke();
    } else if (kind === "hay") {
      c = makeCanvas(90, 70); g = c.getContext("2d");
      g.fillStyle = "#e0b24e"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.beginPath(); g.rect(6, 12, 78, 52); g.fill(); g.stroke();
      g.strokeStyle = "#b8862a"; g.lineWidth = 2;
      for (var h = 0; h < 8; h++) { g.beginPath(); g.moveTo(10 + h * 9, 14); g.lineTo(18 + h * 9, 62); g.stroke(); }
      g.strokeStyle = "#8b5a2b"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(24, 12); g.lineTo(24, 64); g.moveTo(64, 12); g.lineTo(64, 64); g.stroke();
    } else if (kind === "seesaw") {
      c = makeCanvas(140, 90); g = c.getContext("2d");
      g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.fillStyle = "#8b5a2b";
      g.beginPath(); g.moveTo(56, 86); g.lineTo(84, 86); g.lineTo(70, 56); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#f4624f"; g.strokeStyle = "#2b1b33"; g.lineWidth = 4;
      g.save(); g.translate(70, 52); g.rotate(-0.2);
      g.beginPath(); g.rect(-62, -6, 124, 12); g.fill(); g.stroke(); g.restore();
    } else if (kind === "pumpkin" || kind === "gold") {
      c = makeCanvas(70, 60); g = c.getContext("2d");
      var base = kind === "gold" ? "#ffd24a" : "#f08a4e";
      g.fillStyle = base; g.strokeStyle = "#2b1b33"; g.lineWidth = 3;
      g.beginPath(); g.ellipse(35, 40, 28, 20, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = kind === "gold" ? "#e0a92d" : "#c96f35"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(24, 40, 8, 19, 0, 0, Math.PI * 2); g.ellipse(46, 40, 8, 19, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "#4c7d4a"; g.lineWidth = 6; g.beginPath(); g.moveTo(35, 22); g.quadraticCurveTo(42, 10, 52, 12); g.stroke();
      g.fillStyle = "#2b1b33"; g.beginPath(); g.arc(28, 38, 3, 0, Math.PI * 2); g.arc(42, 38, 3, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#2b1b33"; g.lineWidth = 2.4; g.beginPath(); g.arc(35, 45, 7, 0.2, Math.PI - 0.2); g.stroke();
      if (kind === "gold") { g.strokeStyle = "#fff3b0"; g.lineWidth = 2; g.beginPath(); g.arc(35, 40, 25, 0, Math.PI * 2); g.stroke(); }
    } else if (kind === "cat" || kind === "dog" || kind === "duck" || kind === "bunny" || kind === "pig" || kind === "goat") {
      c = makeCanvas(80, 80); g = c.getContext("2d"); g.lineWidth = 3; g.strokeStyle = "#2b1b33";
      if (kind === "cat") {
        g.fillStyle = "#f0a04b";
        g.beginPath(); g.ellipse(40, 54, 24, 16, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(40, 34, 18, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(27, 20); g.lineTo(22, 5); g.lineTo(35, 14); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(53, 20); g.lineTo(58, 5); g.lineTo(45, 14); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = "#2b1b33"; g.beginPath(); g.arc(34, 34, 2.6, 0, Math.PI * 2); g.arc(46, 34, 2.6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(24, 42); g.lineTo(8, 38); g.moveTo(56, 42); g.lineTo(72, 38); g.stroke();
      } else if (kind === "dog") {
        g.fillStyle = "#f6e2c2";
        g.beginPath(); g.ellipse(40, 56, 26, 16, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(40, 34, 18, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "#c9884b"; g.beginPath(); g.ellipse(23, 34, 7, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(57, 34, 7, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "#2b1b33"; g.beginPath(); g.arc(34, 33, 2.6, 0, Math.PI * 2); g.arc(46, 33, 2.6, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(40, 42, 5, 4, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(40, 46); g.quadraticCurveTo(36, 52, 32, 50); g.moveTo(40, 46); g.quadraticCurveTo(44, 52, 48, 50); g.stroke();
      } else if (kind === "duck") {
        g.fillStyle = "#ffcf5c";
        g.beginPath(); g.ellipse(40, 56, 24, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(40, 36, 16, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "#f4624f"; g.beginPath(); g.moveTo(54, 36); g.lineTo(66, 41); g.lineTo(54, 46); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = "#2b1b33"; g.beginPath(); g.arc(44, 32, 2.6, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#f4624f"; g.lineWidth = 4; g.beginPath(); g.moveTo(30, 66); g.lineTo(26, 74); g.moveTo(50, 66); g.lineTo(54, 74); g.stroke();
      } else if (kind === "bunny") {
        g.fillStyle = "#f4eef8";
        g.beginPath(); g.ellipse(40, 56, 22, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(40, 36, 16, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(33, 14, 6, 16, 0.1, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(47, 14, 6, 16, -0.1, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "#ff9bb5"; g.beginPath(); g.ellipse(33, 14, 3, 10, 0.1, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(47, 14, 3, 10, -0.1, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#2b1b33"; g.beginPath(); g.arc(35, 34, 2.4, 0, Math.PI * 2); g.arc(45, 34, 2.4, 0, Math.PI * 2); g.fill();
      } else if (kind === "pig") {
        g.fillStyle = "#ffb3c6";
        g.beginPath(); g.ellipse(40, 56, 24, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(40, 36, 17, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(28, 24); g.lineTo(24, 10); g.lineTo(36, 18); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(52, 24); g.lineTo(56, 10); g.lineTo(44, 18); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = "#ff9bb5"; g.beginPath(); g.ellipse(40, 42, 7, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "#2b1b33"; g.beginPath(); g.arc(36, 41, 1.4, 0, Math.PI * 2); g.arc(44, 41, 1.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(34, 31, 2.2, 0, Math.PI * 2); g.arc(46, 31, 2.2, 0, Math.PI * 2); g.fill();
      } else {
        g.fillStyle = "#f6efe2";
        g.beginPath(); g.ellipse(40, 56, 25, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(40, 35, 16, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = "#d8c6a8";
        g.beginPath(); g.moveTo(30, 24); g.quadraticCurveTo(20, 12, 16, 18); g.quadraticCurveTo(22, 28, 32, 30); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(50, 24); g.quadraticCurveTo(60, 12, 64, 18); g.quadraticCurveTo(58, 28, 48, 30); g.fill(); g.stroke();
        g.fillStyle = "#2b1b33"; g.beginPath(); g.arc(34, 34, 2.4, 0, Math.PI * 2); g.arc(46, 34, 2.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(40, 44, 3, 5, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#2b1b33"; g.lineWidth = 2; g.beginPath(); g.moveTo(40, 49); g.lineTo(40, 54); g.stroke();
      }
    } else {
      c = makeCanvas(60, 60); g = c.getContext("2d"); g.fillStyle = "#c9a7e8"; g.strokeStyle = "#2b1b33"; g.lineWidth = 3;
      g.beginPath(); g.arc(30, 30, 22, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    return c;
  }

  /* wall textures */
  function texture(kind) {
    var c = makeCanvas(64, 64), g = c.getContext("2d");
    if (kind === 1) {
      g.fillStyle = "#9a6b45"; g.fillRect(0, 0, 64, 64);
      g.fillStyle = "#7d5233";
      for (var i = 0; i < 4; i++) g.fillRect(i * 16, 0, 12, 64);
      g.fillStyle = "#5d3b24"; g.fillRect(0, 24, 64, 7); g.fillRect(0, 52, 64, 7);
      g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(0, 2, 64, 2);
    } else if (kind === 2) {
      g.fillStyle = "#3f6b3c"; g.fillRect(0, 0, 64, 64);
      g.fillStyle = "#2e512d";
      for (var x = 0; x < 4; x++) { g.fillRect(x * 17 + 4, 0, 6, 64); }
      g.strokeStyle = "#79a85e"; g.lineWidth = 2;
      for (var s = 0; s < 12; s++) { g.beginPath(); g.moveTo((s * 23) % 64, 64); g.quadraticCurveTo((s * 17) % 64, 34, (s * 29) % 64, 6); g.stroke(); }
      g.fillStyle = "#ffcf5c";
      for (var e = 0; e < 5; e++) { g.beginPath(); g.ellipse((e * 19 + 8) % 64, 16 + (e * 11) % 40, 4, 8, 0.3, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#b8d48e"; g.fillRect(0, 0, 64, 3);
    } else if (kind === 3) {
      g.fillStyle = "#4f7d46"; g.fillRect(0, 0, 64, 64);
      g.fillStyle = "#3c6336";
      for (var b = 0; b < 22; b++) { g.beginPath(); g.arc((b * 29) % 64, (b * 41) % 64, 9, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#649458";
      for (b = 0; b < 14; b++) { g.beginPath(); g.arc((b * 37) % 64, (b * 23) % 64, 6, 0, Math.PI * 2); g.fill(); }
    } else {
      g.fillStyle = "#8a5a3a"; g.fillRect(0, 0, 64, 64);
      g.fillStyle = "#6d452c"; for (var q = 0; q < 5; q++) g.fillRect(q * 13, 0, 6, 64);
      g.fillStyle = "#b07a4e"; g.fillRect(0, 0, 64, 4);
    }
    return c;
  }
  var tex = { 1: texture(1), 2: texture(2), 3: texture(3), 4: texture(4) };

  /* ---------- render ---------- */
  var ZW = Math.floor(W / 4);
  var zbuf = new Float32Array(ZW);
  var skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, "#ffd3b8");
  skyGrad.addColorStop(0.42, "#ffbfa3");
  skyGrad.addColorStop(0.52, "#ffe2bd");
  skyGrad.addColorStop(1, "#8fbf76");

  function groundColor(v) {
    if (v === 6) return "#c9a06e";
    if (v === 2) return "#a9805a";
    if (v === 3) return "#679053";
    return "#6f9a58";
  }

  function drawSky() {
    ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,240,190,0.95)";
    ctx.beginPath(); ctx.arc(W * 0.76, H * 0.2, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,236,170,0.28)";
    ctx.beginPath(); ctx.arc(W * 0.76, H * 0.2, 66, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    [[0.18, 0.14, 30, 12], [0.3, 0.1, 22, 9], [0.55, 0.18, 26, 10], [0.9, 0.32, 20, 8]].forEach(function (cl) {
      ctx.beginPath(); ctx.ellipse(W * cl[0], H * cl[1], cl[2], cl[3], 0, 0, Math.PI * 2); ctx.fill();
    });
    // distant fair silhouette
    ctx.fillStyle = "rgba(109,74,110,0.35)";
    for (var i = 0; i < 14; i++) {
      var x = (i * 83 + 30) % W;
      ctx.beginPath(); ctx.moveTo(x, H * 0.56); ctx.lineTo(x + 22, H * 0.46); ctx.lineTo(x + 44, H * 0.56); ctx.fill();
    }
    ctx.strokeStyle = "rgba(109,74,110,0.4)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W * 0.9, H * 0.4, 40, 0, Math.PI * 2); ctx.stroke();
  }

  function render() {
    var horizon = H * 0.5 + pitch;
    drawSky();
    var dirX = Math.cos(player.dir), dirY = Math.sin(player.dir);
    var planeX = -dirY * 0.72, planeY = dirX * 0.72;

    // ground
    for (var y = Math.ceil(horizon) + 2; y < H; y += 5) {
      var rowDist = (H * 0.5 * TILE) / (y - horizon);
      var shade = clamp(rowDist / 950, 0, 0.55);
      for (var gx = 0; gx < W; gx += 8) {
        var camX = (2 * gx) / W - 1;
        var wx = player.x + (dirX + planeX * camX) * rowDist;
        var wy = player.y + (dirY + planeY * camX) * rowDist;
        var v = tileAt(wx, wy);
        ctx.fillStyle = groundColor(v);
        ctx.fillRect(gx, y, 8, 5);
        if (shade > 0.02) { ctx.fillStyle = "rgba(60,45,80," + shade + ")"; ctx.fillRect(gx, y, 8, 5); }
      }
    }
    // flowers
    // (drawn as tiny marks)
    var fdx, fdy, ft, fsx, fsy;
    for (var f = 0; f < flowers.length; f++) {
      fdx = flowers[f].x - player.x; fdy = flowers[f].y - player.y;
      ft = fdx * dirX + fdy * dirY;
      if (ft < 18 || ft > 700) continue;
      fsx = W / 2 + (fdx * -dirY * 0.72 + fdy * dirX * 0.72) / (ft * 0.9) * W / 2;
      if (fsx < 0 || fsx > W) continue;
      fsy = horizon + (H * 0.5 * TILE) / ft;
      ctx.fillStyle = flowers[f].c;
      var rad = clamp(120 / ft, 1, 4);
      ctx.beginPath(); ctx.arc(fsx, fsy, rad, 0, Math.PI * 2); ctx.fill();
    }

    // walls
    for (var x = 0; x < ZW; x++) {
      var cam = (2 * (x * 4 + 2)) / W - 1;
      var rdx = dirX + planeX * cam, rdy = dirY + planeY * cam;
      var mx = Math.floor(player.x / TILE), my = Math.floor(player.y / TILE);
      var ddx = Math.abs(1 / (rdx || 0.00001)), ddy = Math.abs(1 / (rdy || 0.00001));
      var stepX = rdx < 0 ? -1 : 1, stepY = rdy < 0 ? -1 : 1;
      var sdx = (rdx < 0 ? (player.x / TILE - mx) : (mx + 1 - player.x / TILE)) * ddx;
      var sdy = (rdy < 0 ? (player.y / TILE - my) : (my + 1 - player.y / TILE)) * ddy;
      var side = 0, hit = 0, guard = 0;
      while (!hit && guard++ < 60) {
        if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0; }
        else { sdy += ddy; my += stepY; side = 1; }
        if (mx < 0 || my < 0 || mx >= MAPW || my >= MAPH) break;
        if (solid(mx, my)) hit = map[my][mx];
      }
      if (!hit) { zbuf[x] = 10000; continue; }
      var dist = side === 0 ? (sdx - ddx) : (sdy - ddy);
      dist = Math.max(dist * TILE, 1);
      zbuf[x] = dist;
      var lineH = (H * TILE) / dist;
      var top = horizon - lineH / 2;
      var wallX = side === 0 ? player.y / TILE + dist / TILE * rdy : player.x / TILE + dist / TILE * rdx;
      var texX = Math.floor((wallX - Math.floor(wallX)) * 64);
      if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) texX = 63 - texX;
      ctx.drawImage(tex[hit], texX, 0, 1, 64, x * 4, top, 4, lineH);
      var fog = clamp(dist / 1200, 0, 0.62);
      if (fog > 0.02) { ctx.fillStyle = "rgba(255,206,170," + fog + ")"; ctx.fillRect(x * 4, top, 4, lineH); }
      ctx.fillStyle = "rgba(40,25,50," + clamp(0.3 - dist / 4000, 0.04, 0.28) + ")";
      ctx.fillRect(x * 4, top, 4, 3);
    }

    // sprites
    var list = sprites.concat(pets);
    list.forEach(function (s) { s.d = (s.x - player.x) * (s.x - player.x) + (s.y - player.y) * (s.y - player.y); });
    list.sort(function (a, b) { return b.d - a.d; });
    var invDet = 1 / (planeX * dirY - planeY * dirX);
    list.forEach(function (s) {
      if (s.taken) return;
      var dx = s.x - player.x, dy = s.y - player.y;
      var tx = invDet * (dirY * dx - dirX * dy);
      var ty = invDet * (-planeY * dx + planeX * dy);
      if (ty < 24 || ty > 1500) return;
      var sx = (W / 2) * (1 + tx / ty);
      var hgt = (H * s.h) / ty;
      var wid = (W * s.w) / ty;
      var bottom = horizon + (H * TILE * 0.5) / ty;
      var top = bottom - hgt;
      if (sx + wid / 2 < 0 || sx - wid / 2 > W) return;
      var bobY = 0;
      if (s.pet) bobY = Math.sin(s.bob || 0) * 2;
      var x0 = Math.floor(sx - wid / 2), x1 = Math.ceil(sx + wid / 2);
      for (var col = x0; col < x1; col += 4) {
        var zi = Math.floor(col / 4);
        if (zi < 0 || zi >= ZW || zbuf[zi] < ty) continue;
        var u = (col - (sx - wid / 2)) / wid;
        var sw = s.art.width, sh = s.art.height;
        ctx.drawImage(s.art, Math.floor(u * sw), 0, Math.max(1, 4 / wid * sw), sh, col, top + bobY, 4, hgt);
      }
      var fogS = clamp(ty / 1200, 0, 0.55);
      if (fogS > 0.02) {
        ctx.save(); ctx.globalAlpha = fogS * 0.6; ctx.fillStyle = "#ffceaa";
        ctx.fillRect(x0, top + bobY, Math.max(1, x1 - x0), hgt); ctx.restore();
      }
      // name tags for pets
      if (s.pet && ty < 400) {
        ctx.font = "700 11px Trebuchet MS, sans-serif"; ctx.textAlign = "center";
        var label = s.petName + (s.happy > 0 ? " ♥" : "");
        var tw = ctx.measureText(label).width;
        ctx.fillStyle = "rgba(43,27,51,0.75)";
        ctx.fillRect(sx - tw / 2 - 5, top - 22, tw + 10, 17);
        ctx.fillStyle = "#fff"; ctx.fillText(label, sx, top - 9);
      }
    });

    // glow for gold pumpkins
    goldSprites.forEach(function (g) {
      if (g.taken) return;
      var dd = Math.hypot(g.x - player.x, g.y - player.y);
      if (dd < 500) {
        ctx.fillStyle = "rgba(255,220,90,0.14)";
        ctx.beginPath(); ctx.arc(W / 2 + (g.x - player.x) * 0.2, H * 0.55, 40, 0, Math.PI * 2); ctx.fill();
      }
    });

    // minimap
    if (mapOn) {
      var mw = 108, mh = 108, ox = W - mw - 12, oy = 12;
      ctx.fillStyle = "rgba(43,27,51,0.78)"; ctx.fillRect(ox, oy, mw, mh);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, mw, mh);
      var sc = mw / MAPW;
      for (var myy = 0; myy < MAPH; myy += 2) for (var mxx = 0; mxx < MAPW; mxx += 2) {
        var vv = map[myy][mxx];
        if (vv === 1) ctx.fillStyle = "#b6865a";
        else if (vv === 2) ctx.fillStyle = "#2f6b3c";
        else if (vv === 3) ctx.fillStyle = "#4f8a4a";
        else if (vv === 6) ctx.fillStyle = "#c9a06e";
        else continue;
        ctx.fillRect(ox + mxx * sc, oy + myy * sc, sc * 2, sc * 2);
      }
      ctx.fillStyle = "#f4624f";
      ctx.beginPath(); ctx.arc(ox + player.x / TILE * sc, oy + player.y / TILE * sc, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ox + player.x / TILE * sc, oy + player.y / TILE * sc);
      ctx.lineTo(ox + player.x / TILE * sc + Math.cos(player.dir) * 8, oy + player.y / TILE * sc + Math.sin(player.dir) * 8); ctx.stroke();
    }

    // crosshair
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(W / 2, H / 2 + pitch, 3, 0, Math.PI * 2); ctx.stroke();
  }

  /* ---------- zones and interaction ---------- */
  var ZONES = [
    { x: 27 * TILE, y: 7 * TILE, r: 220, name: "Ferris wheel" },
    { x: 30 * TILE, y: 19 * TILE, r: 210, name: "Carousel" },
    { x: 23 * TILE, y: 28 * TILE, r: 180, name: "Giant swing" },
    { x: 8 * TILE, y: 28 * TILE, r: 220, name: "Playground" },
    { x: 6 * TILE, y: 21 * TILE, r: 190, name: "Pumpkin patch" },
    { x: 15 * TILE, y: 23 * TILE, r: 180, name: "Petting yard" },
    { x: 18.5 * TILE, y: 30 * TILE, r: 130, name: "Ticket booth" }
  ];
  function zone() {
    if (player.x > 3 * TILE && player.x < 14 * TILE && player.y > 4 * TILE && player.y < 15 * TILE) return "Corn maze";
    var best = "Carnival gate", bd = 1e9;
    ZONES.forEach(function (z) {
      var d = Math.hypot(z.x - player.x, z.y - player.y);
      if (d < z.r && d < bd) { bd = d; best = z.name; }
    });
    return best;
  }

  var currentTarget = null;
  function nearest() {
    var best = null, bd = 1e9;
    sprites.concat(pets).forEach(function (s) {
      if (s.taken || !s.action) return;
      var d = Math.hypot((s.ix || s.x) - player.x, (s.iy || s.y) - player.y);
      var r = s.radius || 70;
      if (d < r && d < bd) { bd = d; best = s; }
    });
    return best;
  }
  function paintPrompt() {
    var btn = $("#actionBtn");
    currentTarget = nearest();
    if (!currentTarget) { btn.classList.remove("show"); btn.textContent = "Ride"; return; }
    btn.textContent = currentTarget.action;
    btn.classList.add("show");
  }
  function toast(msg) {
    var t = $("#worldToast");
    if (!t) { t = document.createElement("div"); t.id = "worldToast"; t.className = "world-hint"; t.style.cssText = "position:absolute;left:50%;bottom:64px;transform:translateX(-50%);background:rgba(43,27,51,0.9);color:#fff;padding:6px 12px;border-radius:999px;font:700 12px Trebuchet MS,sans-serif;z-index:5;pointer-events:none;max-width:80%;text-align:center;transition:opacity .4s"; $(".world-frame").appendChild(t); }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.style.opacity = "0"; t.style.transition = "opacity .4s"; }, 1600);
  }
  function updateCounters() {
    $("#worldScore").textContent = "Pumpkins " + picked + " · Gold " + gold + "/3";
    $("#pumpkinCount").textContent = picked;
    $("#heartCount").textContent = hearts;
    $("#goldCount").textContent = gold + "/3";
  }
  function paintMazeBadge() {
    var b = $("#mazeBadge");
    if (b) b.hidden = S.store.get("sarah.mazeDone") !== "1";
  }

  function act() {
    var target = currentTarget || nearest();
    if (!target) return;
    if (target.ride) {
      if (window.__sarahRide) window.__sarahRide.open(target.ride, target.title, target.text);
      paused = true;
      return;
    }
    if (target.gold) {
      target.taken = true; gold++;
      updateCounters(); toast("Golden pumpkin! " + gold + " of 3");
      sfx(880, 0.12, "triangle", 0.04); sfx(1180, 0.16, "sine", 0.03);
      S.confetti(24);
      paintPrompt();
      return;
    }
    if (target.pick) {
      target.taken = true; picked++;
      updateCounters(); toast("Pumpkin picked! " + picked + " in the basket.");
      sfx(520, 0.1, "square", 0.03); S.confetti(8);
      paintPrompt();
      return;
    }
    if (target.pet) {
      target.happy = 12; hearts++;
      updateCounters(); toast(target.petName + " says hello back. ♥");
      sfx(target.kind === "dog" ? 240 : 640, 0.12, "triangle", 0.03);
      target.tx = player.x + (Math.random() - 0.5) * 60;
      target.ty = player.y + (Math.random() - 0.5) * 60;
      paintPrompt();
    }
  }

  /* ---------- update ---------- */
  function update(dt) {
    if (paused) return;
    var dirX = Math.cos(player.dir), dirY = Math.sin(player.dir);
    var mx = 0, my = 0;
    if (keys.w || keys.ArrowUp) { mx += dirX; my += dirY; }
    if (keys.s || keys.ArrowDown) { mx -= dirX; my -= dirY; }
    if (keys.a || keys.ArrowLeft) { mx += dirY; my -= dirX; }
    if (keys.d || keys.ArrowRight) { mx -= dirY; my += dirX; }
    mx += stickVec.x * -dirY + stickVec.y * dirX;
    my += stickVec.x * dirX + stickVec.y * dirY;
    var len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    var speed = player.speed * (keys.Shift ? 1.55 : 1) * dt;
    var nx = player.x + mx * speed, ny = player.y + my * speed;
    if (!blocked(nx, player.y)) player.x = nx;
    if (!blocked(player.x, ny)) player.y = ny;
    if (len > 0.08) {
      bob += dt * 8;
      if (soundOnStep()) sfx(120 + Math.sin(bob) * 30, 0.04, "triangle", 0.012);
    }
    if (stickVec.x) player.dir += stickVec.x * dt * 0.9;
    if (lookVec.x) player.dir += lookVec.x * dt * 1.9;
    if (lookVec.y) pitch = clamp(pitch + lookVec.y * dt * 90, -80, 60);

    // zone name
    var z = zone();
    $("#zoneName").textContent = z;
    if (z === "Corn maze" && !inMaze) { inMaze = true; hadGold = gold; }
    if (inMaze && z !== "Corn maze") {
      inMaze = false;
      if (gold >= 3) {
        toast("You made it out with every golden pumpkin! Maze master! 🏆");
        S.confetti(70); sfx(880, 0.2, "triangle", 0.04);
        store_set("sarah.mazeDone", "1");
        paintMazeBadge();
      } else if (gold > hadGold) {
        toast("Out of the maze. Three golden pumpkins are waiting inside.");
      }
    }

    // pets wander
    pets.forEach(function (p) {
      p.bob = (p.bob || 0) + dt * 6;
      if (p.happy > 0) p.happy -= dt;
      var dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      if (d > 6) {
        p.x += (dx / d) * 26 * dt; p.y += (dy / d) * 26 * dt;
      } else if ((p.wander -= dt) <= 0) {
        p.wander = 2 + Math.random() * 3;
        p.tx = p.homeX + (Math.random() - 0.5) * 150;
        p.ty = p.homeY + (Math.random() - 0.5) * 110;
      }
      if (blocked(p.x, p.y)) { p.x = p.homeX; p.y = p.homeY; p.tx = p.homeX; p.ty = p.homeY; }
    });

    paintPrompt();
  }
  function soundOnStep() { return S.sound(); }
  function store_set(k, v) { S.store.set(k, v); }

  function loop(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (started) update(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  /* ---------- input ---------- */
  window.addEventListener("keydown", function (e) {
    if (document.activeElement !== canvas) return;
    if (e.target && e.target.matches && e.target.matches("input, select, textarea")) return;
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (["w", "a", "s", "d", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Shift"].indexOf(k) >= 0) {
      if (!started) startWorld();
      keys[k] = true;
      if (k.indexOf("Arrow") === 0) e.preventDefault();
    }
    if ((k === "e" || k === "Enter" || k === " ") && started && !paused) { e.preventDefault(); act(); }
  });
  canvas.addEventListener("pointerdown", function () { try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); } });
  canvas.addEventListener("blur", function () { keys = {}; });
  window.addEventListener("keyup", function (e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys[k] = false;
  });
  window.addEventListener("blur", function () { keys = {}; });

  canvas.addEventListener("pointerdown", function (e) {
    dragging = true; dragX = e.clientX; dragY = e.clientY;
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    player.dir += (e.clientX - dragX) * 0.005;
    pitch = clamp(pitch - (e.clientY - dragY) * 0.5, -80, 60);
    dragX = e.clientX; dragY = e.clientY;
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    canvas.addEventListener(ev, function () { dragging = false; });
  });

  var stick = $("#stick"), nub = $("#stickNub");
  var stickId = null;
  function stickMove(e) {
    var r = stick.getBoundingClientRect();
    var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    var len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    stickVec.x = dx; stickVec.y = -dy;
    nub.style.transform = "translate(" + (dx * 22) + "px," + (dy * 22) + "px)";
    if (!started) startWorld();
  }
  stick.addEventListener("pointerdown", function (e) {
    stickId = e.pointerId; stick.setPointerCapture && stick.setPointerCapture(e.pointerId); stickMove(e); e.preventDefault();
  });
  stick.addEventListener("pointermove", function (e) { if (e.pointerId === stickId) { stickMove(e); e.preventDefault(); } });
  ["pointerup", "pointercancel"].forEach(function (ev) {
    stick.addEventListener(ev, function () {
      stickId = null; stickVec.x = 0; stickVec.y = 0; nub.style.transform = "";
    });
  });

  var lookpad = $("#lookpad");
  var lookId = null, lookStart = null;
  lookpad.addEventListener("pointerdown", function (e) {
    lookId = e.pointerId; lookStart = { x: e.clientX, y: e.clientY };
    lookpad.setPointerCapture && lookpad.setPointerCapture(e.pointerId); e.preventDefault();
  });
  lookpad.addEventListener("pointermove", function (e) {
    if (e.pointerId !== lookId || !lookStart) return;
    lookVec.x = (e.clientX - lookStart.x) / 45;
    lookVec.y = -(e.clientY - lookStart.y) / 45;
    e.preventDefault();
  });
  ["pointerup", "pointercancel"].forEach(function (ev) {
    lookpad.addEventListener(ev, function () { lookId = null; lookStart = null; lookVec.x = 0; lookVec.y = 0; });
  });

  function startWorld() {
    if (started) return;
    started = true;
    $("#worldStart").textContent = "Pause walking";
    $("#worldStart").setAttribute("aria-pressed", "true");
    try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); }
    sfx(520, 0.1, "sine", 0.03);
    toast("Drag to look. Walk with the stick or W A S D.");
  }
  $("#worldStart").addEventListener("click", function () {
    if (!started) { startWorld(); return; }
    started = !started;
    this.textContent = started ? "Pause walking" : "Start walking";
    this.setAttribute("aria-pressed", started ? "true" : "false");
    if (started) { try { canvas.focus({ preventScroll: true }); } catch { canvas.focus(); } }
  });
  $("#worldMapBtn").addEventListener("click", function () {
    mapOn = !mapOn;
    this.setAttribute("aria-pressed", mapOn ? "true" : "false");
    sfx(600, 0.05, "triangle", 0.02);
  });
  var fairBtn = $("#worldSoundBtn");
  function paintFairSounds() {
    if (!fairBtn) return;
    fairBtn.setAttribute("aria-pressed", fairSounds ? "true" : "false");
    fairBtn.textContent = fairSounds ? "Fair sounds" : "Fair sounds off";
  }
  if (fairBtn) fairBtn.addEventListener("click", function () {
    fairSounds = !fairSounds;
    S.store.set("sarah.fairSounds", fairSounds ? "on" : "off");
    paintFairSounds();
    if (fairSounds) S.sfx(700, 0.08, "sine", 0.02);
  });
  paintFairSounds();
  $("#actionBtn").addEventListener("click", function () { act(); if (!started) startWorld(); });

  buildMap();
  updateCounters();
  paintMazeBadge();
  paintPrompt();
  render();
  last = 0; raf = requestAnimationFrame(loop);

  window.__sarahWorld = {
    start: startWorld,
    act: act,
    tick: function (dt) { update(dt); render(); },
    pos: function () { return { x: player.x, y: player.y, dir: player.dir }; },
    setPos: function (x, y, dir) { player.x = x * TILE; player.y = y * TILE; if (dir !== undefined) player.dir = dir; },
    target: function () { return currentTarget ? currentTarget.action : null; },
    find: function (action) { return sprites.concat(pets).filter(function (s) { return s.action === action && !s.taken; }).map(function (s) { return { x: (s.ix || s.x) / TILE, y: (s.iy || s.y) / TILE }; }); },
    counts: function () { return { gold: gold, picked: picked, hearts: hearts }; },
    maze: function () { return inMaze; },
    resume: function () { paused = false; },
    pause: function () { paused = true; },
    reset: function () { player.x = 19.5 * TILE; player.y = 34.5 * TILE; player.dir = -Math.PI / 2; },
    sprites: function () { return sprites.length; }
  };
})();

(function () {
  "use strict";
  var S = window.__sarahShared;
  if (!S) return;
  var $ = S.$;
  var layer = $("#rideLayer");
  var canvas = $("#rideCanvas");
  if (!layer || !canvas) return;
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;
  var kind = null, t = 0, raf = 0, last = 0, open = false;
  var title = $("#rideTitle"), text = $("#rideText"), off = $("#rideOff");

  function sky() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#ffcfae"); g.addColorStop(0.5, "#ffb79c"); g.addColorStop(1, "#ffe3b8");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,240,190,0.95)"; ctx.beginPath(); ctx.arc(560, 90, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    [[120, 80, 46, 16], [220, 60, 30, 12], [380, 100, 40, 14], [660, 140, 34, 12]].forEach(function (c) {
      ctx.beginPath(); ctx.ellipse(c[0], c[1], c[2], c[3], 0, 0, Math.PI * 2); ctx.fill();
    });
  }
  function fairBelow(yOff) {
    ctx.fillStyle = "#6f9a58"; ctx.fillRect(0, H - 120 + yOff, W, 160);
    ctx.fillStyle = "#8ab46d";
    for (var i = 0; i < 20; i++) ctx.fillRect((i * 71) % W, H - 120 + yOff, 34, 7);
    // tents and wheel silhouettes
    ctx.fillStyle = "#c9556b";
    for (var k = 0; k < 7; k++) {
      var x = 30 + k * 106;
      ctx.beginPath(); ctx.moveTo(x, H - 50 + yOff); ctx.lineTo(x + 26, H - 90 + yOff); ctx.lineTo(x + 52, H - 50 + yOff); ctx.fill();
      ctx.fillStyle = k % 2 ? "#e0a92d" : "#c9556b";
    }
    ctx.strokeStyle = "rgba(91,42,110,0.65)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(600, H - 96 + yOff, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(600, H - 150 + yOff); ctx.lineTo(600, H - 42 + yOff); ctx.stroke();
  }
  function star(x, y, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function ferris(time) {
    var rise = 0.5 + 0.5 * Math.sin(time * 0.16 - 1.2);
    sky();
    fairBelow(Math.round(rise * 90));
    var sway = Math.sin(time * 0.8) * 0.03;
    ctx.save(); ctx.translate(W / 2, H / 2 + 40); ctx.rotate(sway);
    // gondola
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-230, -150); ctx.lineTo(0, -190); ctx.lineTo(230, -150); ctx.stroke();
    ctx.strokeStyle = "#ffe9c9"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-230, -150); ctx.lineTo(0, -190); ctx.lineTo(230, -150); ctx.stroke();
    ctx.fillStyle = "#f4624f"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-150, -80, 300, 150, 18) : ctx.rect(-150, -80, 300, 150); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffe9c9"; ctx.fillRect(-130, -58, 260, 64);
    ctx.fillStyle = "#5b2a6e"; ctx.fillRect(-130, 6, 260, 44);
    ctx.fillStyle = "#ffe9c9"; ctx.font = "800 22px Trebuchet MS, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("SARAH'S FAIR", 0, 38);
    ctx.fillStyle = "#ffcf5c"; star(-190, -170, 16); ctx.fill();
    ctx.fillStyle = "#2b1b33"; ctx.fillRect(-6, -190, 12, 20);
    // rails
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(-150, -80); ctx.lineTo(-150, -150); ctx.moveTo(150, -80); ctx.lineTo(150, -150); ctx.stroke();
    ctx.restore();
    // birds
    var birdY = 130 + Math.sin(time) * 12;
    ctx.strokeStyle = "#5b2a6e"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(150, birdY); ctx.quadraticCurveTo(160, birdY - 8, 170, birdY); ctx.quadraticCurveTo(180, birdY - 8, 190, birdY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(590, birdY + 30); ctx.quadraticCurveTo(600, birdY + 22, 610, birdY + 30); ctx.quadraticCurveTo(620, birdY + 22, 630, birdY + 30); ctx.stroke();
    // wheel edge rotating past
    ctx.strokeStyle = "rgba(91,42,110,0.4)"; ctx.lineWidth = 3;
    for (var i = 0; i < 8; i++) {
      var a = time * 0.25 + i * Math.PI / 4;
      ctx.beginPath(); ctx.arc(W / 2, H / 2 + 150, 330, a, a + 0.2); ctx.stroke();
    }
  }
  function carousel(time) {
    sky();
    fairBelow(90);
    var bob = Math.sin(time * 4) * 12;
    // canopy rotating above
    ctx.save(); ctx.translate(W / 2, 40);
    var cols = ["#f4624f", "#ffcf5c", "#1f8a83", "#ff9bb5"];
    for (var i = -6; i <= 6; i++) {
      ctx.fillStyle = cols[(Math.abs(i) + Math.floor(time * 4)) % cols.length];
      ctx.beginPath();
      var x = i * 66 + ((time * 40) % 66);
      ctx.moveTo(x, -40); ctx.lineTo(x + 66, -40); ctx.lineTo(x + 96, 110); ctx.lineTo(x + 30, 110); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#5b2a6e"; ctx.fillRect(-W, 100, W * 2, 26);
    ctx.restore();
    // horse
    ctx.save(); ctx.translate(W / 2, H / 2 + 100 + bob);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(0, -190); ctx.lineTo(0, 110); ctx.stroke();
    ctx.strokeStyle = "#e0a92d"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -190); ctx.lineTo(0, 110); ctx.stroke();
    // tail
    ctx.strokeStyle = "#5b2a6e"; ctx.lineWidth = 14; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-92, 14); ctx.quadraticCurveTo(-138, 36, -126, 86); ctx.stroke();
    // legs
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 12; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-56, 48); ctx.lineTo(-66, 128); ctx.moveTo(46, 48); ctx.lineTo(56, 128); ctx.stroke();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-56, 48); ctx.lineTo(-66, 128); ctx.moveTo(46, 48); ctx.lineTo(56, 128); ctx.stroke();
    // body
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(0, 24, 100, 48, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // neck
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 46; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(56, 8); ctx.lineTo(102, -58); ctx.stroke();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 36;
    ctx.beginPath(); ctx.moveTo(56, 8); ctx.lineTo(102, -58); ctx.stroke();
    // head
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.ellipse(112, -50, 38, 27, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // ear
    ctx.beginPath(); ctx.moveTo(92, -70); ctx.lineTo(88, -92); ctx.lineTo(106, -78); ctx.closePath(); ctx.fill(); ctx.stroke();
    // muzzle
    ctx.fillStyle = "#ffe9c9"; ctx.beginPath(); ctx.ellipse(140, -44, 16, 11, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // eye + nostril
    ctx.fillStyle = "#2b1b33"; ctx.beginPath(); ctx.arc(118, -56, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(148, -44, 2.5, 0, Math.PI * 2); ctx.fill();
    // mane
    ctx.strokeStyle = "#5b2a6e"; ctx.lineWidth = 9; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(84, -66); ctx.quadraticCurveTo(66, -50, 58, -18); ctx.quadraticCurveTo(54, 2, 44, 16); ctx.stroke();
    // saddle
    ctx.fillStyle = "#e0a92d"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-60, -6); ctx.quadraticCurveTo(0, -20, 60, -6); ctx.lineTo(58, 18); ctx.quadraticCurveTo(0, 30, -58, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-36, 22); ctx.quadraticCurveTo(-40, 48, -30, 60); ctx.moveTo(36, 22); ctx.quadraticCurveTo(40, 48, 30, 60); ctx.stroke();
    // forelock
    ctx.fillStyle = "#5b2a6e"; ctx.beginPath(); ctx.arc(100, -78, 12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // lights
    for (var l = 0; l < 14; l++) {
      var lx = 40 + l * 50, ly = 96 + Math.sin(time * 3 + l) * 3;
      ctx.fillStyle = l % 2 ? "#ffe9a8" : "#ffcf5c";
      ctx.beginPath(); ctx.arc(lx, ly, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#ffe9c9"; ctx.font = "800 18px Trebuchet MS, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("HOLD THE POLE", W / 2, H - 22);
  }
  function swing(time) {
    sky();
    // horizon tilt
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(Math.sin(time * 0.9) * 0.14);
    fairBelow(30);
    ctx.restore();
    var swingA = Math.sin(time * 1.3) * 0.42;
    ctx.save(); ctx.translate(W / 2, 60);
    ctx.rotate(swingA);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-120, 0); ctx.lineTo(-120, 300); ctx.moveTo(120, 0); ctx.lineTo(120, 300); ctx.stroke();
    ctx.strokeStyle = "#ffe9c9"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-120, 0); ctx.lineTo(-120, 300); ctx.moveTo(120, 0); ctx.lineTo(120, 300); ctx.stroke();
    ctx.fillStyle = "#5b2a6e"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-150, 292, 300, 34, 10) : ctx.rect(-150, 292, 300, 34); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffcf5c"; ctx.fillRect(-126, 306, 252, 8);
    // boots
    ctx.fillStyle = "#f4624f"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-104, 330, 56, 46, 12) : ctx.rect(-104, 330, 56, 46); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(48, 330, 56, 46, 12) : ctx.rect(48, 330, 56, 46); ctx.fill(); ctx.stroke();
    ctx.restore();
    // wind lines
    ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 3;
    for (var i = 0; i < 9; i++) {
      var y = 80 + i * 40, off = (time * 260 + i * 60) % 300;
      ctx.beginPath(); ctx.moveTo(off, y); ctx.lineTo(off + 60, y); ctx.stroke();
    }
    ctx.fillStyle = "rgba(43,27,51,0.55)"; ctx.font = "800 16px Trebuchet MS, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("feet up!", W / 2, H - 20);
  }
  function slide(time) {
    // sky rushing, spiral tube edges
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#bff0e9"); g.addColorStop(1, "#ffe3b8");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var speed = (time * 1.6) % 1;
    ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 4;
    for (var i = 0; i < 16; i++) {
      var a = i * 0.5 + time * 3;
      var r = 120 + ((i * 37 + time * 300) % 260);
      ctx.beginPath(); ctx.arc(W / 2, H / 2, r, a, a + 0.35); ctx.stroke();
    }
    // tube rim
    ctx.strokeStyle = "#1f8a83"; ctx.lineWidth = 40;
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 330, 250, Math.sin(time) * 0.1, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#7fd8cd"; ctx.lineWidth = 24;
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2, 330, 250, Math.sin(time) * 0.1, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffe9c9"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2 + 30, 150, 90, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f4624f"; ctx.beginPath(); ctx.ellipse(W / 2, H / 2 + 20, 40, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(W / 2 - 60, H / 2 + 4); ctx.lineTo(W / 2 - 100, H / 2 - 30); ctx.moveTo(W / 2 + 60, H / 2 + 4); ctx.lineTo(W / 2 + 100, H / 2 - 30); ctx.stroke();
    ctx.fillStyle = "#5b2a6e"; ctx.font = "800 22px Trebuchet MS, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("wheee!", W / 2, H - 30);
    // speed lines
    ctx.strokeStyle = "rgba(43,27,51,0.3)"; ctx.lineWidth = 3;
    for (var s = 0; s < 10; s++) {
      var ang = s * 0.63 + time;
      ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(ang) * 340, H / 2 + Math.sin(ang) * 260);
      ctx.lineTo(W / 2 + Math.cos(ang) * 390, H / 2 + Math.sin(ang) * 300); ctx.stroke();
    }
  }
  function seesaw(time) {
    sky();
    fairBelow(100);
    // playground ground
    ctx.fillStyle = "#c98d5a"; ctx.fillRect(0, H - 150, W, 150);
    ctx.fillStyle = "rgba(255,233,201,0.35)";
    for (var g = 0; g < 12; g++) ctx.fillRect((g * 79) % W, H - 120, 44, 8);
    // fulcrum
    ctx.fillStyle = "#5b2a6e"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(W / 2, H / 2 + 48); ctx.lineTo(W / 2 - 56, H / 2 + 118); ctx.lineTo(W / 2 + 56, H / 2 + 118); ctx.closePath(); ctx.fill(); ctx.stroke();
    // tilting plank and handles
    var tilt = Math.sin(time * 2.4) * 0.36;
    ctx.save(); ctx.translate(W / 2, H / 2 + 70); ctx.rotate(tilt);
    ctx.fillStyle = "#f4624f"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-270, -18, 540, 36, 18) : ctx.rect(-270, -18, 540, 36); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffcf5c"; ctx.fillRect(-190, -28, 70, 20); ctx.fillRect(120, -28, 70, 20);
    ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-220, -18); ctx.lineTo(-220, -86); ctx.moveTo(220, -18); ctx.lineTo(220, -86); ctx.stroke();
    ctx.strokeStyle = "#ffe9c9"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-220, -18); ctx.lineTo(-220, -86); ctx.moveTo(220, -18); ctx.lineTo(220, -86); ctx.stroke();
    ctx.restore();
    // bobbing riders
    var side = Math.sin(time * 2.4) > 0 ? -1 : 1;
    for (var r = -1; r <= 1; r += 2) {
      var ry = H / 2 + 70 + Math.sin(time * 2.4) * 115 * r;
      var rx = W / 2 + r * 210;
      ctx.fillStyle = r === side ? "#ffcf5c" : "#ff9bb5"; ctx.strokeStyle = "#2b1b33"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(rx, ry - 26, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2b1b33";
      ctx.beginPath(); ctx.arc(rx - 7, ry - 29, 2.6, 0, Math.PI * 2); ctx.arc(rx + 7, ry - 29, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "rgba(43,27,51,0.55)"; ctx.font = "800 18px Trebuchet MS, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("up and down!", W / 2, H - 24);
  }
  var scenes = { ferris: ferris, carousel: carousel, swing: swing, slide: slide, seesaw: seesaw };

  function draw() {
    if (!kind) return;
    scenes[kind](t);
  }
  function loop(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    draw();
    raf = requestAnimationFrame(loop);
  }
  function start(kindName) {
    kind = kindName;
    t = 0;
    if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
  }
  function openRide(k, titleText, body) {
    open = true;
    title.textContent = titleText;
    text.textContent = body;
    layer.classList.add("open");
    layer.setAttribute("aria-hidden", "false");
    start(k);
    off.focus();
    if (window.__sarahSfx) window.__sarahSfx(660, 0.12, "triangle", 0.03);
  }
  function closeRide() {
    var wasOpen = open;
    open = false;
    layer.classList.remove("open");
    layer.setAttribute("aria-hidden", "true");
    kind = null;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (window.__sarahWorld) window.__sarahWorld.resume();
    if (wasOpen) {
      var worldCanvas = document.getElementById("worldCanvas");
      if (worldCanvas) { try { worldCanvas.focus({ preventScroll: true }); } catch (err) { worldCanvas.focus(); } }
    }
    if (window.__sarahSfx) window.__sarahSfx(440, 0.1, "sine", 0.02);
  }
  off.addEventListener("click", closeRide);
  document.addEventListener("keydown", function (e) { if (open && e.key === "Escape") closeRide(); });
  layer.addEventListener("click", function (e) { if (e.target === layer) closeRide(); });

  window.__sarahRide = { open: openRide, close: closeRide, kind: function () { return kind; }, isOpen: function () { return open; } };
})();

(function () {
  "use strict";
  var S = window.__sarahShared;
  if (!S) return;
  var $ = S.$;

  var THEMES = {
    pets: {
      word: "wagging",
      place: "petting yard",
      things: ["a puppy with one ear up", "a kitten in a teacup", "a duckling in a rain boot", "a bunny with a pocket of clover"],
      sounds: ["yip", "mew", "quack", "thump"],
      colors: ["#ff9bb5", "#ffcf5c", "#1f8a83"],
      lines: [
        "The petting yard was all a-wag,\nthe gate was standing wide.\n{name} came in with both boots on\nand every tail was on her side.",
        "A puppy brought a chewed-up stick,\na kitten brought a bow.\nThey piled their treasures at her feet\nand would not let her go.",
        "The sun went down behind the tent.\nThe pets all pressed in close.\n{name} said, “Same time tomorrow?”\nand every one of them said yes — in pet.",
        "So if you need a hello,\nsome fur to hold your hand,\nthe petting yard keeps one gate open\nand writes your name in the sand."
      ],
      story: [
        "On the first morning of the fair, {name} found the petting yard before anyone else did. There were six animals in it, and every single one had an opinion about breakfast.",
        "She did not rush them. She sat on the low fence and let a duckling decide she was safe. By noon the puppy was asleep across her shoes and the kitten had claimed her shoulder. People stopped to take pictures of the girl with the whole yard around her.",
        "When the fair closed, the animals did not want to go in. So {name} made them a promise and a sign: BACK AT SUNRISE. She was there at sunrise. She was there every sunrise after that, and the petting yard became the most popular place at the fair — not because of the animals, but because of the girl who let them choose."
      ],
      comic: ["{name} arrives at the petting yard early.", "A duckling decides she is safe.", "By noon, every animal has claimed a spot on her.", "The sign says BACK AT SUNRISE. She is."],
      tagline: "the gate is always open"
    },
    carnival: {
      word: "spinning",
      place: "carnival",
      things: ["a fistful of tickets", "a paper cone of popcorn", "a balloon on a long string", "a painted wooden horse"],
      sounds: ["clang", "whoosh", "ding", "whee"],
      colors: ["#f4624f", "#ffcf5c", "#5b2a6e"],
      lines: [
        "The carnival was all at once —\nthe lights, the bells, the brass.\n{name} walked in with both hands full\nand let the evening pass.",
        "She rode the wheel up to the top\nand saw the whole world small.\nThe tents were coloured pins below,\nthe moon was over all.",
        "The carousel went round and round,\na pony painted blue.\n{name} held the pole and laughed\nlike the sky had asked her to.",
        "The lights go out. The grass grows dark.\nThe tickets fall like snow.\nBut {name} keeps one in her pocket\nso the carnival can't go."
      ],
      story: [
        "The carnival came to the field on a Tuesday, in a line of trucks that left ruts all the way to the road. By Friday there was a wheel of lights and a tent the colour of strawberry ice cream, and {name} was first through the gate.",
        "She had saved her tickets all week. She spent one on the carousel, one on the wheel, and one on the game where you toss a ring at a duck. She won a small blue pony. She named it Ticket and rode the carousel until the operator pretended to be tired.",
        "On the last night, the carnival packed itself away like a held breath. {name} stood at the empty gate with Ticket in her fist and understood something: the fair was a visitor, but the way it made her feel did not have to be. She could carry the lights inside her. She does."
      ],
      comic: ["The carnival arrives in a line of trucks.", "{name} saves her tickets all week.", "She wins a small blue pony and names it Ticket.", "The fair leaves. The lights stay inside her."],
      tagline: "one more ride before the lights go out"
    },
    pumpkins: {
      word: "orange",
      place: "pumpkin patch",
      things: ["a pumpkin as round as a drum", "a knobbly green gourd", "a vine with a curly end", "a wheelbarrow with one squeaky wheel"],
      sounds: ["thump", "rustle", "creak", "squeak"],
      colors: ["#f08a4e", "#ffcf5c", "#4c7d4a"],
      lines: [
        "The pumpkin patch was orange fire,\nthe vines were rough and wild.\n{name} stepped over every one\nand picked the roundest child.",
        "She thumped it once. It answered low.\nShe wiped it on her sleeve.\nShe set it in the barrow\nlike a crown she meant to leave.",
        "The field went gold, the crows went home,\nthe scarecrow kept his post.\n{name} wheeled her pumpkin home\nand ate the toast with most.",
        "A pumpkin is a patient thing —\nit grows and does not shout.\n{name} knows how to be like that:\nquiet, and full of sprout."
      ],
      story: [
        "The pumpkin patch sat at the bottom of the field like a spilled box of oranges. {name} went out with the wheelbarrow and a strict instruction: one pumpkin, and not the biggest one, because the biggest one was for the fair.",
        "She took her time. She thumped and listened, the way her grandpa taught her, and she chose a small lopsided pumpkin with a curly stem. “That one?” asked her grandpa. “That one,” said {name}. It had a good face, she thought. It looked like it was trying.",
        "They carved it that night on the porch. It was not the biggest pumpkin at the fair. It did not win a ribbon. But when the candles went in and the whole lopsided face lit up, {name} decided that being the pumpkin somebody chose on purpose was better than being the biggest one in the field."
      ],
      comic: ["The patch is a spilled box of oranges.", "{name} thumps and listens.", "She chooses a small lopsided pumpkin with a good face.", "It does not win a ribbon. It wins the porch."],
      tagline: "pick the one that looks like it is trying"
    },
    playground: {
      word: "swinging",
      place: "playground",
      things: ["a swing going high", "a slide with a curl in it", "a chalk rainbow", "a pocket full of jacks"],
      sounds: ["creak", "thump", "clap", "whee"],
      colors: ["#9ad7f5", "#8cc06d", "#ffcf5c"],
      lines: [
        "The playground was a noisy ship\nof swings and shouts and chalk.\n{name} climbed the curly slide\nand made the whole thing talk.",
        "Up she went, and up, and up,\npast the climbing frame.\nShe called the clouds by silly names\nand every one of them came.",
        "The bell for supper rang across\nthe field, the fence, the street.\n{name} took the long way home\nwith grass stuck to her feet.",
        "A playground is a promise, too:\ncome back, the gate is wide.\n{name} will. She always does.\nShe has the grass to hide."
      ],
      story: [
        "The playground had a curly slide and a swing that creaked in a friendly way, and {name} knew every inch of both. She knew where the chalk lived and which bar was warm from the sun. She knew the long way around the fence.",
        "On the day the big kids came, they took the swings. {name} did not argue. She found the chalk and drew a river all the way around the climbing frame, then a bridge, then a boat. By the time the big kids looked down, the playground had a whole country in it, and they wanted to live there.",
        "So they did. The big kids were the boat crew. {name} was the map maker. When the supper bell rang, nobody wanted to leave, which is the highest compliment a playground can get. The rain washed the chalk away that night, but it did not wash away the country. It was in them now."
      ],
      comic: ["The big kids take the swings.", "{name} draws a river around the climbing frame.", "Then a bridge. Then a boat.", "The playground becomes a country. Nobody wants to leave."],
      tagline: "the gate is wide, come back"
    },
    maze: {
      word: "rustling",
      place: "corn maze",
      things: ["a map with three wrong turns", "a golden pumpkin", "a cobweb with a bead of dew", "a flag on a tall pole"],
      sounds: ["rustle", "swish", "tick", "hoot"],
      colors: ["#3f6b3c", "#ffcf5c", "#f08a4e"],
      lines: [
        "The corn stood taller than the gate,\nthe path turned left, then right.\n{name} took the map in hand\nand walked into the night.",
        "She marked the turns she would not take.\nShe listened for the crowd.\nShe found a golden pumpkin\nand she said its name out loud.",
        "The middle of a maze is loud\nwith all the things you fear.\n{name} kept her hand on the wall\nand let the exit near.",
        "The corn lets go. The gate comes back.\nThe sky is very wide.\n{name} walks out with pumpkin light\nand all her fear inside."
      ],
      story: [
        "The corn maze was eleven rows deep and full of wrong turns, and {name} went in with a map and a small determined chin. “If you get lost, stand still and holler,” said the gate keeper. {name} nodded, then immediately took a left that was not on the map.",
        "That was the point. She wanted to find the corners nobody else found. She found a cobweb with a bead of dew in it, a corn stalk with two cobs like a pair of shoes, and a golden pumpkin tucked where the path stopped.",
        "When she came out, the gate keeper asked how she had done it. {name} held up the pumpkin. “I kept my hand on the wall and I did not run,” she said. The gate keeper wrote that down on the back of the map, and now it is the rule at the top of every new one."
      ],
      comic: ["{name} goes into the maze with a map and a determined chin.", "She takes a left that is not on the map.", "She finds a cobweb, a two-cob stalk, and a golden pumpkin.", "She comes out and teaches everyone the rule: keep your hand on the wall."],
      tagline: "the exit is closer than it feels"
    },
    stars: {
      word: "glittering",
      place: "night parade",
      things: ["a lantern shaped like a moon", "a pocket of star stickers", "a blanket on the grass", "a whistle that only dogs hear"],
      sounds: ["twinkle", "hush", "hum", "pop"],
      colors: ["#5b2a6e", "#ffcf5c", "#9ad7f5"],
      lines: [
        "The night parade came down the street\nwith lanterns made of moon.\n{name} spread her blanket out\nand hummed a marching tune.",
        "The stars came out like popcorn,\none, and then a crowd.\nShe stuck a sticker on her boot\nand wore the dark out loud.",
        "The band went by in silver coats.\nThe dogs all sang along.\n{name} clapped the loudest\nand the night felt like a song.",
        "The parade turns at the corner.\nThe street goes quiet and deep.\n{name} folds her blanket up\nand carries home the sleep."
      ],
      story: [
        "The night parade started at moonrise, which is the only sensible time for a parade made of lanterns. {name} had a blanket, a pocket of star stickers, and the best seat on the whole street.",
        "The lanterns went by in the shape of moons and fish and one extremely long dog. The band wore silver coats. Every dog on the block sang along, including the one who had been sleeping under the hedge for a decade. {name} clapped until her palms stung.",
        "When the parade turned the corner, the street went quiet the way a room does after a story. {name} folded her blanket and walked home under the ordinary stars. She stuck one sticker to her headboard before bed. The parade was over, but the sky had been in on it, and she wanted to remember."
      ],
      comic: ["The night parade starts at moonrise.", "Lanterns shaped like moons, fish, and one long dog.", "Every dog on the block sings along.", "{name} keeps one star sticker for her headboard."],
      tagline: "the sky is in on it"
    }
  };

  var state = { kind: "poem", nonce: 0, current: null, typing: 0 };
  var stageEmpty = $("#studioEmpty");
  var stageOut = $("#studioOut");
  var textEl = $("#studioText");
  var thinking = $("#aiThinking");
  var galleryEl = $("#aiGallery");

  function esc(v) {
    return String(v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function seeded() {
    var name = $("#aiName").value.trim() || "Sarah";
    var theme = $("#aiTheme").value;
    var str = name + "|" + theme + "|" + state.kind + "|" + state.nonce + "|" + Date.now();
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return { r: rng(h), name: name, theme: theme };
  }

  function art(theme, name, kind, rand) {
    var t = THEMES[theme];
    var c1 = t.colors[0], c2 = t.colors[1], c3 = t.colors[2];
    var id = "g" + Math.floor(rand() * 1e6);
    var shapes = "";
    if (theme === "pets") {
      for (var p = 0; p < 11; p++) {
        var x = 40 + rand() * 480, y = 60 + rand() * 250, sc = 0.5 + rand() * 0.9;
        shapes += '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ') rotate(' + (rand() * 40 - 20) + ')" fill="none" stroke="' + c3 + '" stroke-width="3" opacity="0.5"><ellipse cx="0" cy="12" rx="13" ry="10"/><circle cx="-13" cy="-6" r="4.5"/><circle cx="0" cy="-10" r="4.5"/><circle cx="13" cy="-6" r="4.5"/></g>';
      }
      shapes += '<g transform="translate(280 190)"><ellipse cx="0" cy="26" rx="46" ry="30" fill="' + c1 + '" stroke="#2b1b33" stroke-width="4"/><circle cx="0" cy="-6" r="33" fill="' + c1 + '" stroke="#2b1b33" stroke-width="4"/><path d="M-27-28l-6-24 19 13M27-28l6-24-19 13" fill="' + c1 + '" stroke="#2b1b33" stroke-width="4"/><circle cx="-11" cy="-8" r="4" fill="#2b1b33"/><circle cx="11" cy="-8" r="4" fill="#2b1b33"/><path d="M-7 6q7 7 14 0" fill="none" stroke="#2b1b33" stroke-width="3"/></g>';
    } else if (theme === "carnival") {
      shapes += '<g transform="translate(280 180)" stroke="' + c3 + '" fill="none"><circle r="92" stroke-width="6"/><g stroke-width="3">';
      for (var i = 0; i < 12; i++) shapes += '<path d="M0 0L' + (Math.cos(i * Math.PI / 6) * 92) + ' ' + (Math.sin(i * Math.PI / 6) * 92) + '"/>';
      shapes += '</g>';
      for (i = 0; i < 12; i++) shapes += '<circle cx="' + (Math.cos(i * Math.PI / 6) * 92) + '" cy="' + (Math.sin(i * Math.PI / 6) * 92) + '" r="8" fill="' + (i % 2 ? c1 : c2) + '" stroke="#2b1b33" stroke-width="3"/>';
      shapes += '<circle r="12" fill="' + c2 + '" stroke="#2b1b33" stroke-width="3"/></g>';
      shapes += '<path d="M40 40q70 34 140 0t140 0 120 0" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 8"/>';
    } else if (theme === "pumpkins") {
      shapes += '<circle cx="440" cy="82" r="42" fill="#fff3c9" opacity="0.9"/>';
      for (i = 0; i < 7; i++) {
        var px = 60 + i * 70, py = 250 + (i % 3) * 18;
        shapes += '<g transform="translate(' + px + ' ' + py + ')"><ellipse rx="' + (20 + (i % 3) * 6) + '" ry="16" fill="' + (i % 2 ? c1 : c2) + '" stroke="#2b1b33" stroke-width="3"/><path d="M0-14q6-14 16-16" fill="none" stroke="#4c7d4a" stroke-width="5"/><circle cx="-6" cy="-2" r="2.5" fill="#2b1b33"/><circle cx="6" cy="-2" r="2.5" fill="#2b1b33"/></g>';
      }
      shapes += '<path d="M30 180q90-50 180 0t180 0" fill="none" stroke="#4c7d4a" stroke-width="4"/>';
    } else if (theme === "playground") {
      shapes += '<circle cx="420" cy="80" r="38" fill="' + c2 + '" stroke="#2b1b33" stroke-width="4"/>';
      shapes += '<g fill="none" stroke="' + c3 + '" stroke-width="5"><path d="M120 290V120h130"/><path d="M250 124q80 40 40 90t-60 70"/><path d="M60 290l-30-90M150 290l30-90"/></g>';
      shapes += '<g stroke="#2b1b33" stroke-width="3"><rect x="60" y="196" width="80" height="14" fill="' + c1 + '"/><path d="M100 196v-50" stroke="#2b1b33" stroke-width="4"/></g>';
      shapes += '<path d="M30 300q120-40 240 0t240 0" fill="none" stroke="' + c3 + '" stroke-width="4" stroke-dasharray="8 10"/>';
    } else if (theme === "maze") {
      for (i = 0; i < 26; i++) {
        var x2 = 30 + rand() * 500, y2 = 40 + rand() * 260;
        shapes += '<g transform="translate(' + x2 + ' ' + y2 + ')" stroke="#2b1b33" stroke-width="2" fill="' + (i % 3 ? c1 : c3) + '"><path d="M0 26q-3-26 2-40"/><path d="M8 20q4-20-2-32" fill="none"/></g>';
      }
      shapes += '<path d="M40 300q60-80 130-40t90-60 90-60 90 0" fill="none" stroke="#ffe9c9" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 14"/>';
      shapes += '<g transform="translate(250 190)"><ellipse rx="30" ry="20" fill="' + c2 + '" stroke="#2b1b33" stroke-width="4"/><path d="M0-20q4-14 14-16" fill="none" stroke="#4c7d4a" stroke-width="4"/></g>';
    } else {
      for (i = 0; i < 26; i++) {
        var sx = 30 + rand() * 500, sy = 30 + rand() * 240, sr = 2 + rand() * 5;
        shapes += '<circle cx="' + sx + '" cy="' + sy + '" r="' + sr + '" fill="#fff3c9" opacity="' + (0.4 + rand() * 0.6) + '"/>';
      }
      shapes += '<circle cx="400" cy="100" r="54" fill="#fff3c9" stroke="#2b1b33" stroke-width="4"/><circle cx="382" cy="88" r="9" fill="#f4d89a"/><circle cx="414" cy="114" r="12" fill="#f4d89a"/>';
      shapes += '<g transform="translate(280 250)"><ellipse rx="46" ry="22" fill="' + c2 + '" stroke="#2b1b33" stroke-width="4"/><circle cx="-30" cy="-12" r="20" fill="' + c1 + '" stroke="#2b1b33" stroke-width="4"/></g>';
    }
    if (kind === "comic") {
      return '<svg viewBox="0 0 560 380" role="img" aria-label="A four panel comic for ' + esc(name) + '">' +
        '<rect width="560" height="380" fill="#fff6e8"/>' +
        '<g stroke="#2b1b33" stroke-width="4" fill="none"><rect x="12" y="12" width="260" height="170" rx="8"/><rect x="288" y="12" width="260" height="170" rx="8"/><rect x="12" y="198" width="260" height="170" rx="8"/><rect x="288" y="198" width="260" height="170" rx="8"/></g>' +
        '<g transform="translate(28 26) scale(0.45)">' + shapes + '</g>' +
        '<g transform="translate(304 26) scale(0.45)">' + shapes + '</g>' +
        '<g transform="translate(28 212) scale(0.45)">' + shapes + '</g>' +
        '<g transform="translate(304 212) scale(0.45)">' + shapes + '</g>' +
        '<g font-family="Trebuchet MS, sans-serif" font-weight="700" font-size="12" fill="#2b1b33"><text x="26" y="174">' + esc(name) + ' and the ' + esc(t.word) + ' ' + esc(theme) + '.</text><text x="302" y="174">' + esc(t.tagline) + '.</text><text x="26" y="360">made by Aria for ' + esc(name) + '.</text><text x="302" y="360">' + (state.nonce + 1) + ' of many.</text></g>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 560 380" role="img" aria-label="A ' + esc(theme) + ' poster for ' + esc(name) + '">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="0.55" stop-color="' + c2 + '"/><stop offset="1" stop-color="' + c3 + '"/></linearGradient></defs>' +
      '<rect width="560" height="380" fill="url(#' + id + ')"/>' +
      '<rect x="16" y="16" width="528" height="348" rx="14" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="10 9" opacity="0.75"/>' +
      shapes +
      '<g text-anchor="middle" font-family="Arial Black, Trebuchet MS, sans-serif">' +
      '<rect x="70" y="278" width="420" height="58" rx="29" fill="#fff" stroke="#2b1b33" stroke-width="4" transform="rotate(-2 280 307)"/>' +
      '<text x="280" y="314" font-size="25" fill="#2b1b33" transform="rotate(-2 280 307)">' + esc(name).toUpperCase() + "'S " + esc(theme).toUpperCase() + '</text>' +
      '<text x="280" y="358" font-size="12" fill="#2b1b33">' + esc(t.tagline) + ' · made with Aria</text></g></svg>';
  }

  function makePoem(name, t, rand) {
    var lines = t.lines.slice();
    var chosen = [];
    while (chosen.length < 3 && lines.length) chosen.push(lines.splice(Math.floor(rand() * lines.length), 1)[0]);
    var title = ["A " + t.word + " " + t.place + " for " + name, name + " and the " + t.word + " " + t.place, "The " + t.place + " keeps a light on"][Math.floor(rand() * 3)];
    var body = chosen.join("\n\n").replace(/\{name\}/g, name);
    if (rand() > 0.55) {
      var extra = t.things[Math.floor(rand() * t.things.length)];
      body = body.replace("\n\n", "\n\nShe brought " + extra + ",\nand set it by the gate.\n");
    }
    return { title: title, body: body };
  }
  function makeStory(name, t, rand) {
    var title = ["The " + t.word + " " + t.place, name + " and the " + t.place, "One Good Day at the " + t.place][Math.floor(rand() * 3)];
    return { title: title, body: t.story.join("\n\n").replace(/\{name\}/g, name) };
  }
  function makeComic(name, t) {
    return { title: name + " and the " + t.word + " " + t.place, body: t.comic.map(function (c, i) { return "Panel " + (i + 1) + " — " + c.replace(/\{name\}/g, name); }).join("\n\n") };
  }
  function makePoster(name, t, rand) {
    var line = t.lines[Math.floor(rand() * t.lines.length)].split("\n").slice(0, 3).join(" ").replace(/\{name\}/g, name);
    return { title: name + "'s " + t.place, body: line + "\n\n" + t.tagline.charAt(0).toUpperCase() + t.tagline.slice(1) + "." };
  }

  function generate() {
    var name = $("#aiName").value.trim() || "Sarah";
    var theme = $("#aiTheme").value;
    var t = THEMES[theme] || THEMES.pets;
    var seed = seeded();
    state.nonce++;
    var made;
    if (state.kind === "story") made = makeStory(name, t, seed.r);
    else if (state.kind === "comic") made = makeComic(name, t);
    else if (state.kind === "poster") made = makePoster(name, t, seed.r);
    else made = makePoem(name, t, seed.r);
    state.current = { kind: state.kind, theme: theme, name: name, title: made.title, body: made.body, art: art(theme, name, state.kind, seed.r) };

    stageEmpty.hidden = true;
    stageOut.hidden = false;
    thinking.hidden = false;
    textEl.innerHTML = "";
    $("#aiAgain").hidden = true;
    $("#aiSave").hidden = true;
    $("#aiPrint").hidden = true;
    S.sfx(600, 0.05, "sine", 0.02);
    var full = made.body;
    var built = 0;
    clearInterval(state.typing);
    state.typing = setInterval(function () {
      built += 3;
      textEl.textContent = full.slice(0, built);
      if (built >= full.length) {
        clearInterval(state.typing);
        finishTyping();
      }
    }, 14);
  }
  function finishTyping() {
    clearInterval(state.typing);
    if (!state.current) return;
    thinking.hidden = true;
    textEl.innerHTML = '<h3>' + esc(state.current.title) + '</h3><div class="art">' + state.current.art + '</div><p>' + esc(state.current.body).replace(/\n\n/g, "</p><p>") + "</p>";
    $("#aiAgain").hidden = false;
    $("#aiSave").hidden = false;
    $("#aiPrint").hidden = false;
    S.sfx(880, 0.12, "triangle", 0.03);
    S.confetti(10);
  }

  S.$$(".kind-tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      state.kind = b.dataset.kind;
      S.$$(".kind-tabs button").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
    });
  });
  $("#aiMake").addEventListener("click", generate);
  $("#aiAgain").addEventListener("click", generate);
  $("#aiName").addEventListener("keydown", function (e) { if (e.key === "Enter") generate(); });
  textEl.addEventListener("click", function () { if (state.typing && thinking.hidden === false) finishTyping(); });
  $("#aiPrint").addEventListener("click", function () {
    if (!state.current) return;
    S.printHTML('<h2>' + esc(state.current.title) + '</h2>' + state.current.art + '<p>' + esc(state.current.body).replace(/\n\n/g, "</p><p>") + "</p><p><i>Made with Aria for " + esc(state.current.name) + ".</i></p>");
  });

  function loadGallery() {
    var list = [];
    try { list = JSON.parse(S.store.get("sarah.ai.gallery") || "[]"); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    return list;
  }
  function saveGallery(list) { S.store.set("sarah.ai.gallery", JSON.stringify(list.slice(0, 12))); }
  function paintGallery() {
    var list = loadGallery();
    galleryEl.innerHTML = "";
    if (!list.length) {
      var p = document.createElement("p");
      p.className = "gallery-empty";
      p.textContent = "Nothing saved yet. Make something, then press Save to gallery.";
      galleryEl.appendChild(p);
      return;
    }
    list.forEach(function (item, i) {
      var card = document.createElement("div");
      card.className = "gallery-card";
      var b = document.createElement("button");
      b.type = "button";
      b.innerHTML = '<div class="thumb">' + item.art + '</div><b>' + esc(item.title) + '</b><span>' + esc(item.kind) + " · " + esc(item.theme) + '</span>';
      b.addEventListener("click", function () {
        state.current = item;
        state.kind = item.kind;
        $("#aiName").value = item.name;
        $("#aiTheme").value = item.theme;
        S.$$(".kind-tabs button").forEach(function (o) { o.setAttribute("aria-pressed", o.dataset.kind === item.kind ? "true" : "false"); });
        stageEmpty.hidden = true; stageOut.hidden = false;
        finishTyping();
        S.sfx(640, 0.08, "sine", 0.02);
      });
      card.appendChild(b);
      var del = document.createElement("button");
      del.type = "button";
      del.textContent = "✕";
      del.setAttribute("aria-label", "Delete " + item.title);
      del.style.cssText = "position:relative;float:right;margin-top:-24px;border:1.5px solid #2b1b33;background:#fff;border-radius:999px;width:20px;height:20px;font-size:0.6rem;padding:0";
      del.addEventListener("click", function () {
        var next = loadGallery(); next.splice(i, 1); saveGallery(next); paintGallery();
      });
      card.appendChild(del);
      galleryEl.appendChild(card);
    });
  }
  $("#aiSave").addEventListener("click", function () {
    if (!state.current) return;
    var list = loadGallery();
    list.unshift(state.current);
    saveGallery(list);
    paintGallery();
    S.sfx(760, 0.12, "triangle", 0.03);
    S.confetti(12);
    this.textContent = "Saved!";
    var self = this;
    setTimeout(function () { self.textContent = "Save to gallery"; }, 1200);
  });
  paintGallery();
  window.__sarahAI = {
    make: generate,
    finish: finishTyping,
    kind: function () { return state.kind; },
    current: function () { return state.current; },
    gallery: loadGallery
  };
})();

(function () {
  "use strict";
  var S = window.__sarahShared;
  if (!S) return;
  var $ = S.$;

  var PAGES = [
    {
      name: "Four tiny animals",
      src: "./media/img/four-tiny-animals.svg",
      alt: "Line art of a pig, a goat, a duck and a cat on a little stage under a spotlight."
    },
    {
      name: "Ferris friends",
      svg: '<svg viewBox="0 0 900 620" role="img" aria-label="Two kids and a puppy under the ferris wheel with balloons."><rect width="900" height="620" fill="#fff"/>' +
        '<g fill="none" stroke="#2b1b33" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="620" cy="230" r="150"/><circle cx="620" cy="230" r="20"/>' +
        '<path d="M620 80v20M620 360v20M470 230h20M750 230h20M514 124l14 14M712 322l14 14M712 124l-14 14M514 322l-14 14"/>' +
        '<path d="M620 380l-95 140M620 380l95 140M620 380v140M525 520h190"/>' +
        '</g><g fill="#fff" stroke="#2b1b33" stroke-width="5" stroke-linejoin="round">' +
        '<rect x="524" y="164" width="54" height="44" rx="8"/><rect x="662" y="164" width="54" height="44" rx="8"/><rect x="524" y="252" width="54" height="44" rx="8"/><rect x="662" y="252" width="54" height="44" rx="8"/><rect x="584" y="86" width="54" height="44" rx="8"/><rect x="584" y="330" width="54" height="44" rx="8"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="250" cy="352" r="46"/><path d="M250 306v-46M216 300l-32-26M284 300l32-26"/>' +
        '<path d="M222 394l-12 78M278 394l12 78M226 472l-16 28M274 472l16 28"/>' +
        '<circle cx="386" cy="366" r="42"/><path d="M386 324v-40M354 330l-26-30M418 330l26-30"/>' +
        '<path d="M360 404l-8 66M412 404l10 66M356 470l-14 24M414 470l16 24"/>' +
        '<path d="M250 368q18 14 36 0M386 380q14 12 28 0"/>' +
        '<path d="M236 342h2M264 342h2M374 358h2M398 358h2"/>' +
        '</g><g fill="#fff" stroke="#2b1b33" stroke-width="5">' +
        '<ellipse cx="566" cy="492" rx="46" ry="34"/><circle cx="600" cy="440" r="34"/><path d="M576 418l-8-34 26 20M624 418l8-34-26 20"/>' +
        '<path d="M552 526v20M580 526v20"/><path d="M566 466q-8-6-12 2M590 466q8-6 12 2"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5">' +
        '<path d="M700 420q20-60 70-60t60 40"/><path d="M706 470q26-36 62-36t54 26"/>' +
        '<path d="M452 456q40-20 80 0M436 486q50-22 104 0"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5"><circle cx="162" cy="250" r="40"/><path d="M162 210v-16M162 290v16M122 250h-16M202 250h16"/></g><g fill="#fff" stroke="#2b1b33" stroke-width="5"><ellipse cx="120" cy="160" rx="26" ry="34"/><path d="M96 190l20 26 22-24"/><ellipse cx="262" cy="190" rx="24" ry="32"/><path d="M240 218l18 24 20-22"/></g><g fill="none" stroke="#2b1b33" stroke-width="5"><path d="M40 560q90-30 180 0t150 0 150 0 150 0 150 0"/></g></svg>'
    },
    {
      name: "Fox and cub",
      svg: '<svg viewBox="0 0 900 620" role="img" aria-label="A mother fox and her cub curled under a big tree under the moon."><rect width="900" height="620" fill="#fff"/>' +
        '<g fill="none" stroke="#2b1b33" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="710" cy="130" r="66"/><path d="M640 70q-20-20-8-42 24 6 34 30"/>' +
        '<path d="M710 196v-18M710 64V46M774 130h18M646 130h-18"/>' +
        '<path d="M568 470V150" /><path d="M568 150q-70-50-150 0 46 40 150 26M568 196q80-50 160 6-54 38-160 22M568 246q-56-40-110 0 38 30 110 20"/>' +
        '<path d="M430 400q-40-40-100-10 40 40 100 10M706 410q30-44 96-22-34 42-96 22"/>' +
        '<path d="M60 560q130-40 250-16t250 10 280-10"/>' +
        '<path d="M470 470q-30 30-40 80M660 480q30 26 40 70"/>' +
        '</g><g fill="#fff" stroke="#2b1b33" stroke-width="5" stroke-linejoin="round">' +
        '<path d="M230 470q-30-60 20-90 60 6 70 60 40 0 56 36 10 34-30 48-60 20-110 0-30-18-6-54z"/>' +
        '<path d="M256 410q-14-34 6-56 26 4 32 28M330 416q24-30 50-18 4 26-18 38"/>' +
        '<circle cx="250" cy="448" r="5"/><circle cx="336" cy="452" r="5"/>' +
        '<path d="M270 480q16 14 34 2M290 500q-14 10-26 2"/>' +
        '</g><g fill="#fff" stroke="#2b1b33" stroke-width="5" stroke-linejoin="round">' +
        '<ellipse cx="392" cy="514" rx="66" ry="38"/><circle cx="438" cy="480" r="34"/><path d="M418 452l-4-34 24 22M458 456l10-30-22 22"/>' +
        '<path d="M376 548v18M414 550v16M454 540v18"/><path d="M446 502q12 8 22 0"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="4">' +
        '<path d="M120 540q-8-60 18-96M156 552q-2-50 26-84M766 540q10-50-10-86"/>' +
        '<circle cx="518" cy="320" r="6"/><circle cx="560" cy="286" r="4"/><circle cx="230" cy="300" r="5"/><circle cx="296" cy="266" r="4"/>' +
        '<path d="M700 560q40-22 80 0M60 580q60-14 120 0"/>' +
        '</g></svg>'
    },
    {
      name: "Pumpkin wagon",
      svg: '<svg viewBox="0 0 900 620" role="img" aria-label="A kitten riding in a little wagon among pumpkins."><rect width="900" height="620" fill="#fff"/>' +
        '<g fill="none" stroke="#2b1b33" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M120 560q140-40 300-16t340 6"/>' +
        '<path d="M210 500h340l30-100H180z"/><path d="M200 400h360" />' +
        '<circle cx="272" cy="520" r="38"/><circle cx="272" cy="520" r="12"/><circle cx="486" cy="520" r="38"/><circle cx="486" cy="520" r="12"/>' +
        '<path d="M180 400l-40 70M540 352h70q30 0 28 30"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5" stroke-linejoin="round">' +
        '<ellipse cx="392" cy="330" rx="58" ry="44"/><circle cx="392" cy="272" r="40"/>' +
        '<path d="M366 238l-6-36 28 22M418 238l6-36-28 22"/>' +
        '<circle cx="378" cy="270" r="4"/><circle cx="406" cy="270" r="4"/><path d="M392 282l-6 8 6 6 6-6zM392 296q-10 8-18 0M392 296q10 8 18 0"/>' +
        '<path d="M364 336q-16 10-30 0M420 336q16 10 30 0"/>' +
        '<path d="M352 300q-24 0-26 20M432 300q24 0 26 20"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5">' +
        '<ellipse cx="702" cy="452" rx="64" ry="48"/><path d="M702 404q8-24 26-30M670 438q20-30 44-16M734 438q-20-30-44-16"/>' +
        '<ellipse cx="778" cy="512" rx="46" ry="34"/><path d="M778 478q6-18 20-22"/>' +
        '<ellipse cx="100" cy="520" rx="44" ry="32"/><path d="M100 488q6-16 18-20"/>' +
        '<path d="M74 400q50-30 100 0M756 340q40-24 80 0"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="4">' +
        '<path d="M60 440q20-40 50-30M604 260q30-20 60-4M240 300q-14-36 3-56"/>' +
        '<circle cx="596" cy="470" r="5"/><circle cx="630" cy="520" r="4"/><circle cx="120" cy="330" r="4"/>' +
        '</g></svg>'
    },
    {
      name: "Corn maze",
      svg: '<svg viewBox="0 0 900 620" role="img" aria-label="A scarecrow at the entrance to a tall corn maze with a golden pumpkin hiding in the rows."><rect width="900" height="620" fill="#fff"/>' +
        '<g fill="none" stroke="#2b1b33" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M40 620V220M120 620V180M200 620V250M760 620V200M840 620V240"/>' +
        '<path d="M40 300q-30-36 0-70M120 260q-34-44-2-84M200 330q-26-30 0-60M760 280q-30-40 0-70M840 320q-26-30 0-60"/>' +
        '<path d="M40 420q-24-28 0-54M120 400q-28-32 0-60M200 440q-22-26 0-50M760 400q-24-30 0-56M840 420q-22-26 0-50"/>' +
        '<path d="M250 620q60-90 120-120t80-140" /><path d="M650 620q-40-120-10-190t40-140"/><path d="M560 620q-10-80-40-130"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M450 470V290M450 330l-70-40M450 330l70-40M450 380l-50-30M450 380l50-30"/>' +
        '<circle cx="450" cy="258" r="34"/><path d="M424 234l-10-30 26 18M476 234l10-30-26 18"/>' +
        '<path d="M436 258h3M461 258h3"/><path d="M442 272q8 6 16 0"/>' +
        '<path d="M450 292l-50 40v40l-20 10M450 292l50 40v40l20 10M430 332l-40 20M470 332l40 20"/>' +
        '<path d="M450 470l-30 24M450 470l30 24"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="4">' +
        '<path d="M370 624q30-80 90-120M500 624q-20-100 30-170"/>' +
        '<path d="M290 190q30-24 60 0M640 200q-30-24-60 0M680 520q30-20 56 0M180 520q-26-18-50 0"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5">' +
        '<ellipse cx="700" cy="566" rx="46" ry="34"/><path d="M700 532q6-20 20-24"/>' +
        '<path d="M620 552h38M622 540l34 22"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="4">' +
        '<circle cx="320" cy="170" r="5"/><circle cx="600" cy="120" r="4"/><circle cx="820" cy="160" r="5"/>' +
        '</g><g fill="none" stroke="#2b1b33" stroke-width="5"><rect x="330" y="120" width="60" height="40" rx="4"/><path d="M352 160v34"/></g></svg>'
    }
  ];

  var lineArt = $("#lineArt");
  var canvas = $("#paintCanvas");
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;
  var color = "#ffcf5c", size = 20, erasing = false, drawing = false, last = null;
  var page = 0;

  /* the four tiny animals art sits under every stroke, so it survives clear, save and print */
  var backdropSrc = "./media/img/four-tiny-animals.svg";
  var backdrop = new Image();
  backdrop.src = backdropSrc;
  backdrop.addEventListener("load", function () {
    if (PAGES[page].src === backdropSrc) drawBackdrop();
  });

  function drawBackdrop() {
    if (!backdrop.complete || !backdrop.naturalWidth) return;
    var s = Math.max(W / backdrop.naturalWidth, H / backdrop.naturalHeight);
    var dw = backdrop.naturalWidth * s, dh = backdrop.naturalHeight * s;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(backdrop, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
  }

  function paint() {
    var pg = PAGES[page];
    if (pg.src) {
      var art = document.createElement("img");
      art.src = pg.src; art.alt = pg.alt;
      lineArt.replaceChildren(art);
    } else {
      var doc = new DOMParser().parseFromString(pg.svg, "image/svg+xml");
      lineArt.replaceChildren(document.importNode(doc.documentElement, true));
    }
    ctx.clearRect(0, 0, W, H);
    if (pg.src) drawBackdrop();
  }
  function setColor(c, btn) {
    color = c; erasing = false;
    $("#eraserBtn").setAttribute("aria-pressed", "false");
    S.$$(".swatch").forEach(function (el) { el.setAttribute("aria-pressed", el === btn ? "true" : "false"); });
  }
  S.$$(".swatch").forEach(function (b) { b.addEventListener("click", function () { setColor(b.dataset.color, b); S.sfx(600 + Math.random() * 300, 0.05, "sine", 0.02); }); });
  S.$$("#brushSizes button").forEach(function (b) {
    b.addEventListener("click", function () {
      size = Number(b.dataset.size);
      S.$$("#brushSizes button").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
    });
  });
  $("#eraserBtn").addEventListener("click", function () {
    erasing = !erasing;
    this.setAttribute("aria-pressed", erasing ? "true" : "false");
    if (erasing) S.$$(".swatch").forEach(function (el) { el.setAttribute("aria-pressed", "false"); });
  });
  $("#surpriseColor").addEventListener("click", function () {
    var opts = S.$$(".swatch").filter(function (el) { return el.dataset.color !== color; });
    var pick = opts[Math.floor(Math.random() * opts.length)];
    setColor(pick.dataset.color, pick);
    S.sfx(880, 0.1, "triangle", 0.03);
  });
  $("#clearColor").addEventListener("click", function () {
    ctx.clearRect(0, 0, W, H);
    if (PAGES[page].src) drawBackdrop();
    S.sfx(440, 0.1, "sine", 0.03);
  });

  function point(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (r.width ? W / r.width : 1), y: (e.clientY - r.top) * (r.height ? H / r.height : 1) };
  }
  function stroke(p) {
    if (!last) last = p;
    ctx.save();
    ctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.lineWidth = erasing ? size * 2.2 : size;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (last.x === p.x && last.y === p.y) {
      ctx.beginPath(); ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.restore();
    last = p;
  }
  canvas.addEventListener("pointerdown", function (e) {
    drawing = true; last = point(e);
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
    stroke(last); e.preventDefault();
  });
  canvas.addEventListener("pointermove", function (e) { if (drawing) { stroke(point(e)); e.preventDefault(); } });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    canvas.addEventListener(ev, function () { drawing = false; last = null; });
  });

  S.$$("#colorTabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      page = Number(b.dataset.page);
      paint();
      S.$$("#colorTabs button").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
      S.sfx(560, 0.06, "triangle", 0.02);
    });
  });

  function compose(blank) {
    var out = document.createElement("canvas");
    out.width = W; out.height = H;
    var c = out.getContext("2d");
    var pg = PAGES[page];
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    var img = new Image();
    img.src = pg.svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(pg.svg) : pg.src;
    return new Promise(function (res) {
      var settled = false;
      function finish() {
        if (settled) return;
        settled = true;
        if (!blank) { try { c.drawImage(canvas, 0, 0); } catch (e) {} }
        if (img.complete && img.naturalWidth) {
          c.save();
          c.globalCompositeOperation = "multiply";
          if (pg.svg) {
            c.drawImage(img, 0, 0, W, H);
          } else {
            var s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
            var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
            c.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
          }
          c.restore();
        }
        res(out);
      }
      if (img.complete && img.naturalWidth) finish();
      else {
        img.onload = finish;
        img.onerror = function () { if (settled) return; settled = true; res(out); };
      }
    });
  }
  $("#saveColor").addEventListener("click", function () {
    compose(false).then(function (out) {
      var a = document.createElement("a");
      a.href = out.toDataURL("image/png");
      a.download = "sarah-coloring-" + (page + 1) + ".png";
      a.click();
      S.sfx(760, 0.12, "triangle", 0.03);
    });
  });
  $("#printColor").addEventListener("click", function () {
    compose(true).then(function (out) {
      S.printHTML('<h2>' + PAGES[page].name + '</h2><img src="' + out.toDataURL("image/png") + '" alt="A blank coloring page" />');
      S.sfx(700, 0.1, "sine", 0.02);
    });
  });

  paint();
  window.__sarahColor = { page: function () { return page; }, choose: function (n) { page = n; paint(); }, painted: function () { var d = ctx.getImageData(0, 0, W, H).data; var n = 0; for (var i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }, clear: function () { ctx.clearRect(0, 0, W, H); } };

  /* pet band */
  function animalSound(kind) {
    if (!S.sound()) return;
    var now = 0.01;
    if (kind === "meow") {
      /* Marmalade: "me-ow", a rise then a falling purr */
      S.sweep(620, 980, 0.13, "triangle", 0.055, now, 6, 18);
      S.sweep(980, 480, 0.32, "triangle", 0.05, now + 0.13, 7, 28);
      S.blip(1560, 0.12, "sine", 0.012, now + 0.02);
    } else if (kind === "woof") {
      /* Biscuit: two low, growly woofs */
      S.sweep(250, 110, 0.13, "square", 0.06, now, 0, 0);
      S.noise(0.08, 0.035, 320, 0.8, now + 0.01);
      S.sweep(210, 95, 0.15, "square", 0.05, now + 0.2, 0, 0);
      S.noise(0.09, 0.03, 280, 0.8, now + 0.21);
    } else if (kind === "quack") {
      /* Pip: buzzy two-part quack */
      S.sweep(820, 640, 0.1, "sawtooth", 0.05, now, 26, 55);
      S.sweep(700, 560, 0.12, "sawtooth", 0.045, now + 0.14, 24, 50);
    } else if (kind === "thump") {
      /* Clover: soft bunny foot thumps */
      S.sweep(95, 52, 0.18, "sine", 0.09, now, 0, 0);
      S.noise(0.03, 0.02, 500, 0.8, now + 0.005);
      S.sweep(85, 48, 0.14, "sine", 0.07, now + 0.24, 0, 0);
    } else if (kind === "oink") {
      /* Poppy: snorty oink with a wobbly pitch */
      S.sweep(190, 140, 0.13, "sawtooth", 0.05, now, 18, 32);
      S.noise(0.1, 0.025, 380, 0.9, now + 0.02);
      S.sweep(175, 130, 0.13, "sawtooth", 0.045, now + 0.17, 16, 28);
    } else if (kind === "maa") {
      /* Button: long wobbly goat bleat */
      S.sweep(430, 370, 0.55, "sawtooth", 0.045, now, 7, 45);
      S.sweep(860, 740, 0.4, "triangle", 0.015, now + 0.02, 7, 30);
    } else if (kind === "neigh") {
      /* Pepper: a real whinny with fast vibrato */
      S.sweep(720, 300, 0.5, "sawtooth", 0.045, now, 12, 60);
      S.sweep(620, 260, 0.38, "triangle", 0.03, now + 0.16, 14, 40);
      S.noise(0.35, 0.02, 900, 0.9, now + 0.05);
    } else if (kind === "hoot") {
      /* Tilly: two soft, breathy hoots */
      S.sweep(370, 330, 0.24, "sine", 0.055, now, 0, 0);
      S.noise(0.22, 0.012, 320, 0.8, now);
      S.sweep(325, 290, 0.32, "sine", 0.045, now + 0.32, 0, 0);
      S.noise(0.3, 0.01, 300, 0.8, now + 0.32);
    } else {
      S.blip(440, 0.12, "sine", 0.05);
    }
  }
  S.$$("#bandPads button").forEach(function (b) {
    b.addEventListener("click", function () {
      animalSound(b.dataset.sound);
      b.classList.add("playing");
      setTimeout(function () { b.classList.remove("playing"); }, 450);
    });
  });
})();
(function () {
  "use strict";
  var grid = document.getElementById("playGrid");
  if (!grid) return;

  // Two animals per play, in the order they are seated left / right.
  var ACTS = [
    {
      title: "The Popcorn Thief",
      cast: "Biscuit & Poppy", set: "snack",
      who: ["dog", "pig"],
      caption: "A bag of popcorn goes missing. Poppy is very calm about it.",
      lines: [
        { s: "left", a: "hide", t: "Hff hff hff. I can smell popcorn and I can smell a pig." },
        { s: "right", a: "walkin", t: "You cannot prove anything. I have been here the whole time." },
        { s: "left", a: "gesture", t: "You are standing IN the bag, Poppy." },
        { s: "right", a: "bounce", t: "I am standing near the bag. There is a difference." },
        { s: "left", a: "bump", t: "Look behind you! A kernel!" },
        { s: "right", a: "gesture", t: "I am not falling for that aga—" },
        { s: "left", a: "dance", t: "And now the popcorn is mine. Thank you and goodnight." },
        { s: "right", a: "shiver", t: "Next year I am bringing a lid." }
      ]
    },
    {
      title: "Ticket Trouble",
      cast: "Marmalade & Pip", set: "pier",
      who: ["cat", "duck"],
      caption: "Pip has no ticket. Marmalade has all the tickets. One of them will cry.",
      lines: [
        { s: "right", a: "walkin", t: "Quack! One puddle pass, please." },
        { s: "left", a: "gesture", t: "A pass? You need a ticket. Everybody needs a ticket." },
        { s: "right", a: "bounce", t: "I am a duckling. We go under things." },
        { s: "left", a: "point", t: "That is not how tickets work, Pip." },
        { s: "right", a: "hide", t: "Then I will sit here and be extremely small." },
        { s: "left", a: "gesture", t: "…Fine. One small-bird discount." },
        { s: "right", a: "dance", t: "I knew it. Ducks always win." },
        { s: "left", a: "bump", t: "Do not tell the rabbits." }
      ]
    },
    {
      title: "The Maze Map Muncher",
      cast: "Button & Clover", set: "maze",
      who: ["goat", "bunny"],
      caption: "Button eats the map. Clover has to guide forty people anyway.",
      lines: [
        { s: "right", a: "gesture", t: "Button, hand me the maze map." },
        { s: "left", a: "hide", t: "Mmm. About the map." },
        { s: "right", a: "shiver", t: "Button. Where is the map." },
        { s: "left", a: "bounce", t: "In a much more useful place now." },
        { s: "right", a: "point", t: "You ate the map." },
        { s: "left", a: "dance", t: "I ATE the maze. It was made of very good decisions." },
        { s: "right", a: "gesture", t: "Then you can lead the whole parade. From the front." },
        { s: "left", a: "shiver", t: "Oh no. Which way is left?" }
      ]
    },
    {
      title: "Slow and Steady, Loud and Proud",
      cast: "Tilly & Pepper", set: "race",
      who: ["turtle", "pony"],
      caption: "A turtle and a pony race to the gate. Nobody agrees on the rules.",
      lines: [
        { s: "right", a: "walkin", t: "First one to the gate wins. Ready?" },
        { s: "left", a: "gesture", t: "I have been ready since Tuesday." },
        { s: "right", a: "bounce", t: "Off we—wait, why are you already at the gate?" },
        { s: "left", a: "hide", t: "I am not. The gate is over here. This is my shell." },
        { s: "right", a: "bump", t: "Then I am winning. Definitely winning." },
        { s: "left", a: "point", t: "You are standing on the path I have been mowing all day." },
        { s: "right", a: "dance", t: "Pride of the carnival, me." },
        { s: "left", a: "shiver", t: "Pride of the path, more like." }
      ]
    }
  ];

  // Every play gets its own set. No red proscenium curtains here: a snack stall
  // at midnight, a pier in a storm, a corn maze at dusk, a racetrack at sunset.
  function rep(n, tag, cls) {
    var out = "";
    for (var k = 0; k < n; k += 1) out += "<" + tag + ' class="' + cls + '" style="--i:' + k + '"></' + tag + ">";
    return out;
  }

  var SETS = {
    snack:
      '<div class="set set-snack" aria-hidden="true">' +
      '<div class="sn-sky"></div><div class="sn-stars"></div><div class="sn-moon"></div>' +
      '<div class="sn-awning"></div>' +
      '<div class="sn-marquee"><span>POPCORN</span></div>' +
      '<div class="sn-stand"><b class="sn-stand-sign">SODA</b></div><div class="sn-crate a"></div><div class="sn-crate b"></div><div class="sn-crate c"></div><div class="sn-cart"><i class="sn-bag"></i><i class="sn-corn"></i><span class="sn-cart-text">HOT &amp; SALTY</span><i class="sn-wheel a"></i><i class="sn-wheel b"></i></div>' +
      '<div class="sn-string">' + rep(7, "i", "sn-bulb") + "</div>" +
      '<div class="sn-fall">' + rep(16, "i", "sn-kernel") + "</div>" +
      '<div class="sn-ground"></div><div class="sn-frame"></div>' +
      "</div>",
    pier:
      '<div class="set set-pier" aria-hidden="true">' +
      '<div class="pr-sky"></div><div class="pr-cloud a"></div><div class="pr-cloud b"></div>' +
      '<div class="pr-cloud c"></div>' +
      '<svg class="pr-bolt" viewBox="0 0 100 300" preserveAspectRatio="none"><path d="M58 0 30 128h34L22 300l64-186H48L84 0Z" fill="#fff6c9"/></svg>' +
      '<div class="pr-sea"></div><div class="pr-rain">' + rep(26, "i", "pr-drop") + "</div>" +
      '<div class="pr-lighthouse"><i class="pr-beam"></i><i class="pr-tower"></i></div>' +
      '<div class="pr-booth"><span class="pr-booth-sign">TICKETS</span><i class="pr-window"></i><i class="pr-slit"></i></div>' +
      '<div class="pr-rope"></div>' +
      '<div class="pr-railing"></div>' +
      '<div class="pr-lamp"><i></i></div>' +
      '<div class="pr-puddle a"></div><div class="pr-puddle b"></div>' +
      '<div class="pr-ground"></div><div class="pr-frame"></div>' +
      "</div>",
    maze:
      '<div class="set set-maze" aria-hidden="true">' +
      '<div class="mz-sky"></div><div class="mz-moon"></div><div class="mz-haze"></div>' +
      '<div class="mz-corn far">' + rep(13, "i", "mz-stalk") + "</div>" +
      '<div class="mz-corn mid">' + rep(9, "i", "mz-stalk") + "</div>" +
      '<div class="mz-crow"><i class="mz-wing l"></i><i class="mz-wing r"></i></div>' +
      '<div class="mz-scarecrow"><i class="mz-hat"></i><i class="mz-head"></i><i class="mz-arm l"></i><i class="mz-arm r"></i><i class="mz-coat"></i><i class="mz-post"></i></div>' +
      '<div class="mz-pumpkin a"></div><div class="mz-pumpkin b"></div>' +
      '<div class="mz-flies">' + rep(11, "i", "mz-fly") + "</div>" +
      '<div class="mz-corn near">' + rep(6, "i", "mz-stalk") + "</div>" +
      '<div class="mz-ground"></div><div class="mz-arch"></div>' +
      "</div>",
    race:
      '<div class="set set-race" aria-hidden="true">' +
      '<div class="rc-sky"></div><div class="rc-sun"></div><div class="rc-rays"></div>' +
      '<div class="rc-stand"></div><div class="rc-crowd">' + rep(22, "i", "rc-head") + "</div>" +
      '<div class="rc-bunting">' + rep(9, "i", "rc-flag") + "</div>" +
      '<div class="rc-fireworks">' + rep(3, "i", "rc-burst") + "</div>" +
      '<div class="rc-gantry"><span>FINISH</span></div>' +
      '<div class="rc-post l"></div><div class="rc-post r"></div>' +
      '<div class="rc-dust">' + rep(8, "i", "rc-puff") + "</div>" +
      '<div class="rc-check"></div><div class="rc-track"></div><div class="rc-lane"></div>' +
      "</div>"
  };

  function setFor(name) { return SETS[name] || ""; }

  var TIMING = 2600;

  function svgFor(kind) {
    var card = document.querySelector('.pet-card[data-pet="' + kind + '"] svg');
    return card ? card.outerHTML : "";
  }

  function nameFor(kind) {
    var card = document.querySelector('.pet-card[data-pet="' + kind + '"] h3');
    return card ? card.textContent : kind;
  }

  function makeEngine(card, act, big) {
    var stage = card.querySelector(".stage");
    var actors = { left: card.querySelector(".actor.left"), right: card.querySelector(".actor.right") };
    var bubble = card.querySelector(".bubble");
    var rail = card.querySelectorAll(".rail span");
    var saveNote = card.querySelector(".play-save");
    var playBtn = card.querySelector(".playBtn");
    var pauseBtn = card.querySelector(".pauseBtn");
    var i = 0, timer = null, running = false;
    var key = "sarah.play." + act.title;

    try { i = Math.min(act.lines.length - 1, Number(localStorage.getItem(key)) || 0); } catch { i = 0; }

    function paint() {
      var line = act.lines[i];
      ["left", "right"].forEach(function (side) {
        var el = actors[side];
        el.className = "actor " + side;
        if (side === line.s) el.classList.add(line.a);
      });
      bubble.replaceChildren();
      var speaker = document.createElement("b");
      speaker.textContent = nameFor(act.who[line.s === "left" ? 0 : 1]);
      bubble.appendChild(speaker);
      bubble.appendChild(document.createTextNode(line.t));
      bubble.classList.remove("on");
      void bubble.offsetWidth;
      bubble.classList.add("on");
      rail.forEach(function (r, n) {
        r.className = n < i ? "done" : n === i ? "now" : "";
      });
      try { localStorage.setItem(key, String(i)); } catch {}
      if (saveNote) saveNote.textContent = "Line " + (i + 1) + " of " + act.lines.length;
    }

    function stopTimer() { clearInterval(timer); timer = null; }

    function play() {
      if (i >= act.lines.length - 1) i = 0;
      stage.classList.add("open");
      running = true;
      playBtn.textContent = "▶ Playing";
      playBtn.classList.add("on");
      playBtn.setAttribute("aria-pressed", "true");
      bubble.classList.add("on");
      paint();
      stopTimer();
      timer = setInterval(function () {
        if (i < act.lines.length - 1) {
          i += 1;
          paint();
          if (i === act.lines.length - 1) {
            stopTimer();
            running = false;
            playBtn.textContent = "▶ Play the scene";
            playBtn.classList.remove("on");
            playBtn.setAttribute("aria-pressed", "false");
          }
        }
      }, TIMING);
    }

    function pause() {
      stopTimer();
      running = false;
      playBtn.textContent = "▶ Play the scene";
      playBtn.classList.remove("on");
      playBtn.setAttribute("aria-pressed", "false");
      bubble.classList.remove("on");
    }

    playBtn.addEventListener("click", function () { if (running) { pause(); } else { play(); } });
    pauseBtn.addEventListener("click", pause);
    card.querySelector(".restartBtn").addEventListener("click", function () {
      i = 0;
      play();
    });
    var bigBtn = card.querySelector(".openBig");
    if (bigBtn) {
      bigBtn.addEventListener("click", function () { openBig(act); });
    }

    paint();
    if (big) play();
    return { play: play, pause: pause, stage: stage };
  }

  function makeCard(act) {
    var card = document.createElement("article");
    card.className = "play";
    card.innerHTML =
      '<div class="play-head"><h3>' + act.title + "</h3><span class=\"play-cast\">" + act.cast + "</span></div>" +
      '<div class="stage-wrap"><div class="stage" data-set="' + act.set + '">' +
      setFor(act.set) +
      '<div class="stage-spot"></div>' +
      '<div class="actor left">' + svgFor(act.who[0]) + "</div>" +
      '<div class="actor right">' + svgFor(act.who[1]) + "</div>" +
      '<div class="stage-floor"></div><div class="bubble" aria-live="polite"></div>' +
      "</div></div>" +
      '<div class="rail">' + act.lines.map(function () { return "<span></span>"; }).join("") + "</div>" +
      '<div class="play-controls">' +
      '<button class="btn wide playBtn" type="button" aria-pressed="false">▶ Play the scene</button>' +
      '<button class="btn pauseBtn" type="button">❚❚ Pause</button>' +
      '<button class="btn restartBtn" type="button">↺ Restart</button>' +
      '<button class="btn openBig" type="button">⤢ Open big</button>' +
      "</div>" +
      '<p class="play-caption">' + act.caption + "</p>" +
      '<p class="play-save" aria-live="polite"></p>';
    grid.appendChild(card);
    makeEngine(card, act, false);
  }

  var dialog = document.getElementById("filmDialog");
  var dialogBody = document.getElementById("filmDialogBody");
  var dialogTitle = document.getElementById("filmDialogTitle");
  var dialogEngine = null;

  function openBig(act) {
    if (!dialog || !dialog.showModal) return;
    if (dialogEngine) dialogEngine.pause();
    dialogEngine = null;
    dialogTitle.textContent = act.title;
    dialogBody.innerHTML = "";
    var card = document.createElement("article");
    card.className = "play";
    card.innerHTML =
      '<div class="stage-wrap"><div class="stage open" data-set="' + act.set + '">' +
      setFor(act.set) +
      '<div class="stage-spot"></div>' +
      '<div class="actor left">' + svgFor(act.who[0]) + "</div>" +
      '<div class="actor right">' + svgFor(act.who[1]) + "</div>" +
      '<div class="stage-floor"></div><div class="bubble on" aria-live="polite"></div>' +
      "</div></div>" +
      '<div class="rail">' + act.lines.map(function () { return "<span></span>"; }).join("") + "</div>" +
      '<div class="play-controls">' +
      '<button class="btn wide playBtn" type="button" aria-pressed="false">▶ Play the scene</button>' +
      '<button class="btn pauseBtn" type="button">❚❚ Pause</button>' +
      '<button class="btn restartBtn" type="button">↺ Restart</button>' +
      "</div>" +
      '<p class="play-caption">' + act.caption + "</p>" +
      '<p class="play-save" aria-live="polite"></p>';
    dialogBody.appendChild(card);
    dialogEngine = makeEngine(card, act, true);
    dialog.showModal();
    var close = document.getElementById("filmDialogClose");
    if (close) close.focus();
  }

  if (dialog) {
    var closeBtn = document.getElementById("filmDialogClose");
    if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("close", function () {
      if (dialogEngine) dialogEngine.pause();
      dialogEngine = null;
      dialogBody.innerHTML = "";
    });
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  ACTS.forEach(makeCard);
})();
/* ---------- theme + music toggles ---------- */
(function toggles() {
  var themeBtn = document.getElementById("themeBtn");
  var themeIcon = document.getElementById("themeIcon");
  var themeLabel = document.getElementById("themeLabel");
  var root = document.documentElement;
  function paintTheme() {
    var dark = root.dataset.theme === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeIcon.textContent = dark ? "☀️" : "🌙";
    themeLabel.textContent = dark ? "Light" : "Dark";
  }
  try {
    var saved = localStorage.getItem("sarah.theme");
    root.dataset.theme = saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  } catch { root.dataset.theme = "light"; }
  paintTheme();
  themeBtn.addEventListener("click", function () {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("sarah.theme", root.dataset.theme); } catch {}
    paintTheme();
  });

  var musicBtn = document.getElementById("musicBtn");
  var musicLabel = document.getElementById("musicLabel");
  var track = document.getElementById("music");
  function paintMusic() {
    var on = !track.paused;
    musicBtn.setAttribute("aria-pressed", String(on));
    musicBtn.setAttribute("aria-label", on ? "Pause Wings Over This Wide-Open Land" : "Play Wings Over This Wide-Open Land");
    musicLabel.textContent = on ? "Music on" : "Music";
  }
  track.volume = 1;
  track.muted = false;
  paintMusic();
  musicBtn.addEventListener("click", function () {
    if (track.paused) {
      track.muted = false;
      if (track.volume === 0) track.volume = 1;
      var playing = track.play();
      if (playing && playing.catch) playing.catch(function () { paintMusic(); });
    } else {
      track.pause();
    }
  });
  track.addEventListener("play", paintMusic);
  track.addEventListener("pause", paintMusic);
  track.addEventListener("ended", paintMusic);
  track.addEventListener("error", paintMusic);
})();
