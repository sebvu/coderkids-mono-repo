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
  var rand = function (n) { return Math.floor(Math.random() * n); };
  var pick = function (arr) { return arr[rand(arr.length)]; };
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var store = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch {}
    }
  };

  /* ---------------- sparkly sounds ---------------- */
  var audio = null;
  var soundOn = store.get("ella.sound") === "on";
  var soundBtn = $("#soundBtn");
  window.ellaSoundOn = function () { return soundOn; };

  function ensureAudio() {
    if (!audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audio = new AC();
    }
    if (audio && audio.state === "suspended" && audio.resume) audio.resume();
    return audio;
  }

  function chirp(freq, dur, type, vol) {
    if (!soundOn) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(vol || 0.06, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + (dur || 0.12));
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + (dur || 0.12));
    } catch {}
  }

  function twinkle() {
    chirp(880, 0.1, "sine", 0.05);
    window.setTimeout(function () { chirp(1174.66, 0.14, "sine", 0.045); }, 90);
  }

  function updateSoundButton() {
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.textContent = soundOn ? "🔊 Sound on" : "🔇 Sound off";
    soundBtn.setAttribute("aria-label", soundOn ? "Turn sparkle sounds off" : "Turn sparkle sounds on");
  }

  updateSoundButton();
  window.ellaChirp = chirp;
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    updateSoundButton();
    store.set("ella.sound", soundOn ? "on" : "off");
    if (soundOn) {
      ensureAudio();
      twinkle();
    }
  });

  /* ---------------- hero stars ---------------- */
  (function makeStars() {
    var box = $("#stars");
    if (!box) return;
    var glyphs = ["✨", "💫", "⭐", "·"];
    for (var i = 0; i < 24; i++) {
      var star = document.createElement("span");
      star.className = "star";
      star.textContent = glyphs[i % glyphs.length];
      star.setAttribute("aria-hidden", "true");
      star.style.left = (55 + Math.random() * 42).toFixed(2) + "%";
      star.style.top = (3 + Math.random() * 88).toFixed(2) + "%";
      star.style.fontSize = (0.5 + Math.random() * 0.8).toFixed(2) + "rem";
      star.style.animationDelay = (Math.random() * 4).toFixed(2) + "s";
      box.appendChild(star);
    }
  })();

  /* ---------------- boop the pets ---------------- */
  (function petBoops() {
    var stage = $(".pet-stage");
    var say = $("#petSay");
    if (!stage || !say) return;
    var timer = 0;
    var pupLines = [
      "Woof! You found me!",
      "Rosie wags her whole tail. 🐾",
      "I chased a butterfly once…",
      "Best friends forever!"
    ];
    var catLines = [
      "Mrrp? Five more minutes…",
      "Mittens purrs like a tiny engine. ✨",
      "Boop accepted.",
      "You may pet the kitty."
    ];

    function boop(kind, ev) {
      say.textContent = pick(kind === "pup" ? pupLines : catLines);
      say.classList.add("show");
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { say.classList.remove("show"); }, 2400);
      chirp(kind === "pup" ? 523.25 : 659.25, 0.12, "triangle", 0.05);
      var rect = stage.getBoundingClientRect();
      var heart = document.createElement("span");
      heart.className = "heart-pop";
      heart.textContent = pick(["💖", "✨", "💕", "⭐", "🌸"]);
      var x = ev && ev.clientX ? ev.clientX - rect.left : rect.width / 2;
      var y = ev && ev.clientY ? ev.clientY - rect.top : rect.height * 0.42;
      heart.style.left = Math.max(8, Math.min(rect.width - 30, x - 10)) + "px";
      heart.style.top = Math.max(8, y - 10) + "px";
      stage.appendChild(heart);
      window.setTimeout(function () {
        if (heart.parentNode) heart.parentNode.removeChild(heart);
      }, 1200);
    }

    $("#boopPup").addEventListener("click", function (e) { boop("pup", e); });
    $("#boopCat").addEventListener("click", function (e) { boop("cat", e); });
  })();

  /* ---------------- reveal on scroll ---------------- */
  (function reveals() {
    var items = $$(".reveal");
    if (!items.length) return;
    if (!reduceMotion && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      items.forEach(function (el) { io.observe(el); });
    } else {
      items.forEach(function (el) { el.classList.add("in"); });
    }
  })();

  /* ---------------- Rosie's story reader ---------------- */
  (function storyTime() {
    var chapters = $$(".chapter");
    var dots = $("#chapterDots");
    var prevBtn = $("#prevBtn");
    var nextBtn = $("#nextBtn");
    var readBtn = $("#readBtn");
    var page = 0;
    var saved = parseInt(store.get("ella.page"), 10);
    if (!isNaN(saved) && saved >= 0 && saved < chapters.length) page = saved;
    var speaking = false;
    var readToken = 0;

    function chapterText() {
      return chapters[page].textContent.replace(/\s+/g, " ").trim();
    }

    function stopReading() {
      readToken += 1;
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      speaking = false;
      readBtn.setAttribute("aria-pressed", "false");
      readBtn.textContent = "🔊 Read to me";
    }

    function startReading() {
      if (!("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) {
        readBtn.textContent = "Reading not available";
        return;
      }
      window.speechSynthesis.cancel();
      var token = ++readToken;
      speaking = true;
      readBtn.setAttribute("aria-pressed", "true");
      readBtn.textContent = "⏹ Stop reading";
      speakLong(chapterText(), 0.94, 1.1, function () { return token === readToken; }, function () {
        if (token !== readToken) return;
        speaking = false;
        readBtn.setAttribute("aria-pressed", "false");
        readBtn.textContent = "🔊 Read to me";
      });
    }

    function showPage(index) {
      page = Math.max(0, Math.min(chapters.length - 1, index));
      chapters.forEach(function (_chapter, i) {
        var on = i === page;
        _chapter.classList.toggle("on", on);
        if (on) _chapter.removeAttribute("hidden");
        else _chapter.setAttribute("hidden", "");
      });
      $$("#chapterDots button").forEach(function (dot, i) {
        dot.setAttribute("aria-current", i === page ? "true" : "false");
      });
      prevBtn.disabled = page === 0;
      nextBtn.textContent = page === chapters.length - 1 ? "Start again ↺" : "Next chapter →";
      store.set("ella.page", String(page));
      stopReading();
    }

    chapters.forEach(function (_chapter, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.textContent = String(i + 1);
      dot.setAttribute("aria-label", "Chapter " + (i + 1));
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

  /* ---------------- homework nook ---------------- */
  (function homework() {
    var levelButtons = $$(".age-btn");
    var level = "middle";
    var mathQ = $("#mathQuestion");
    var mathInput = $("#mathAnswer");
    var mathFeedback = $("#mathFeedback");
    var mathHint = $("#mathHint");
    var mathScoreEl = $("#mathScore");
    var mathCountEl = $("#mathCount");
    var spellWord = $("#spellWord");
    var spellInput = $("#spellAnswer");
    var spellFeedback = $("#spellFeedback");
    var spellHint = $("#spellHint");
    var spellScoreEl = $("#spellScore");
    var spellCountEl = $("#spellCount");
    var mathState = { a: 0, b: 0, op: "+", answer: 0, score: 0, count: 1, tries: 0, lock: false };
    var spellState = { word: "", score: 0, count: 1, tries: 0, lock: false };
    var WORDS = {
      little: ["CAT", "DOG", "SUN", "HAT", "BEE", "FROG", "STAR"],
      middle: ["PUPPY", "KITTY", "GLITTER", "FOREST", "SPARKLE", "PASTEL", "CUDDLE"],
      big: ["BUTTERFLY", "RAINBOW", "ADVENTURE", "COURAGE", "FRIENDSHIP", "WONDERFUL", "BRILLIANT"]
    };

    function newMath() {
      mathState.tries = 0;
      mathState.lock = false;
      var a, b, op, answer;
      if (level === "little") {
        a = 1 + rand(8);
        b = 1 + rand(10 - a);
        op = "+";
        answer = a + b;
      } else if (level === "big" && Math.random() < 0.7) {
        a = 2 + rand(11);
        b = 2 + rand(11);
        op = "×";
        answer = a * b;
      } else if (Math.random() < 0.5) {
        a = level === "big" ? 12 + rand(50) : 2 + rand(15);
        b = level === "big" ? 10 + rand(40) : 2 + rand(19 - a);
        op = "+";
        answer = a + b;
      } else {
        a = level === "big" ? 30 + rand(50) : 5 + rand(16);
        b = level === "big" ? 10 + rand(a - 10) : 1 + rand(a - 1);
        op = "−";
        answer = a - b;
      }
      mathState.a = a;
      mathState.b = b;
      mathState.op = op;
      mathState.answer = answer;
      mathQ.textContent = a + " " + op + " " + b + " = ?";
      mathQ.setAttribute("data-answer", String(answer));
      mathInput.value = "";
      mathFeedback.textContent = "";
      mathFeedback.className = "feedback";
      mathHint.textContent = "";
      mathCountEl.textContent = String(mathState.count);
    }

    function checkMath() {
      if (mathState.lock) return;
      var value = mathInput.value.trim();
      if (!value) {
        mathFeedback.textContent = "Type your answer first. You can do it!";
        mathFeedback.className = "feedback bad";
        return;
      }
      if (parseInt(value, 10) === mathState.answer) {
        mathState.lock = true;
        mathState.score += 1;
        mathScoreEl.textContent = String(mathState.score);
        mathFeedback.textContent = pick(["Yes! ⭐", "Sparkly! ✨", "You got it! 💖", "Perfect! 🌟"]);
        mathFeedback.className = "feedback good";
        twinkle();
        mathInput.blur();
        window.setTimeout(function () {
          mathState.count += 1;
          newMath();
          mathInput.focus();
        }, 1000);
      } else {
        mathState.tries += 1;
        mathFeedback.textContent = mathState.tries > 1
          ? "Not quite — try drawing dots or tap Hint."
          : "Almost! Try once more. 💭";
        mathFeedback.className = "feedback bad";
        chirp(280, 0.12, "triangle", 0.04);
      }
    }

    function scramble(word) {
      var letters = word.split("");
      var out = word;
      var guard = 0;
      while (out === word && guard < 12) {
        for (var i = letters.length - 1; i > 0; i--) {
          var j = rand(i + 1);
          var tmp = letters[i];
          letters[i] = letters[j];
          letters[j] = tmp;
        }
        out = letters.join("");
        guard++;
      }
      return out.split("").join(" ");
    }

    function newSpell() {
      spellState.tries = 0;
      spellState.lock = false;
      var list = WORDS[level];
      var word = pick(list);
      if (word === spellState.word && list.length > 1) {
        word = list[(list.indexOf(word) + 1) % list.length];
      }
      spellState.word = word;
      spellWord.textContent = scramble(word);
      spellWord.setAttribute("data-answer", word);
      spellInput.value = "";
      spellFeedback.textContent = "";
      spellFeedback.className = "feedback";
      spellHint.textContent = "";
      spellCountEl.textContent = String(spellState.count);
    }

    function checkSpell() {
      if (spellState.lock) return;
      var answer = spellInput.value.trim().toUpperCase().replace(/[^A-Z]/g, "");
      if (!answer) {
        spellFeedback.textContent = "Type the word you think it is.";
        spellFeedback.className = "feedback bad";
        return;
      }
      if (answer === spellState.word) {
        spellState.lock = true;
        spellState.score += 1;
        spellScoreEl.textContent = String(spellState.score);
        spellFeedback.textContent = "Spelled perfectly! ⭐";
        spellFeedback.className = "feedback good";
        twinkle();
        spellInput.blur();
        window.setTimeout(function () {
          spellState.count += 1;
          newSpell();
          spellInput.focus();
        }, 1000);
      } else {
        spellState.tries += 1;
        spellFeedback.textContent = spellState.tries > 1
          ? "So close! Tap Hint for the first letter."
          : "Not that one yet — check each letter. 💭";
        spellFeedback.className = "feedback bad";
        chirp(280, 0.12, "triangle", 0.04);
      }
    }

    levelButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        level = button.getAttribute("data-level");
        levelButtons.forEach(function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
        newMath();
        newSpell();
        chirp(620, 0.07, "sine", 0.03);
      });
    });

    $$(".tabs button").forEach(function (tab) {
      tab.addEventListener("click", function () {
        $$(".tabs button").forEach(function (other) {
          other.setAttribute("aria-selected", other === tab ? "true" : "false");
        });
        $$(".tabpane").forEach(function (pane) {
          pane.classList.toggle("on", pane.id === tab.getAttribute("aria-controls"));
        });
        chirp(660, 0.06, "sine", 0.03);
      });
    });

    $("#mathCheck").addEventListener("click", checkMath);
    $("#mathHintBtn").addEventListener("click", function () {
      if (mathState.op === "×") {
        mathHint.textContent = "Think of " + mathState.a + " groups with " + mathState.b + " in each group.";
      } else if (mathState.op === "+") {
        mathHint.textContent = "Start at " + mathState.a + " and count on " + mathState.b + " more.";
      } else {
        mathHint.textContent = "Count up from " + mathState.b + " to " + mathState.a + ".";
      }
    });
    $("#spellCheck").addEventListener("click", checkSpell);
    $("#spellHintBtn").addEventListener("click", function () {
      spellHint.textContent = "It starts with " + spellState.word.charAt(0) + " and has " + spellState.word.length + " letters.";
    });
    mathInput.addEventListener("keydown", function (e) { if (e.key === "Enter") checkMath(); });
    spellInput.addEventListener("keydown", function (e) { if (e.key === "Enter") checkSpell(); });

    $$(".reading-q").forEach(function (question) {
      var options = $$(".opt", question);
      options.forEach(function (option) {
        option.addEventListener("click", function () {
          if (option.disabled) return;
          if (option.getAttribute("data-good") === "true") {
            option.classList.add("good");
            options.forEach(function (other) {
              other.disabled = true;
              other.setAttribute("aria-disabled", "true");
              if (other.getAttribute("data-good") === "true" && other !== option) other.classList.add("good");
            });
            twinkle();
          } else {
            option.classList.add("bad");
            chirp(280, 0.12, "triangle", 0.04);
          }
        });
      });
    });

    newMath();
    newSpell();
  })();

  /* ---------------- Glitter Catch ---------------- */
  (function glitterCatch() {
    var canvas = $("#glitterCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var overlay = $("#glitterOverlay");
    var startBtn = $("#glitterStart");
    var restartBtn = $("#glitterRestart");
    var title = $("#glitterTitle");
    var text = $("#glitterText");
    var scoreEl = $("#glitterScore");
    var livesEl = $("#glitterLives");
    var timeEl = $("#glitterTime");
    var basket = { x: W / 2, y: H - 46, w: 104, half: 52 };
    var items = [];
    var score = 0;
    var lives = 3;
    var timeLeft = 45;
    var running = false;
    var raf = 0;
    var last = 0;
    var spawnT = 0;
    var dir = 0;
    var keys = { left: false, right: false };
    var dragging = false;
    var KINDS = [
      { type: "star", points: 1, color: "#f9e2af" },
      { type: "heart", points: 2, color: "#f5c2e7" },
      { type: "flower", points: 2, color: "#a6e3a1" },
      { type: "sparkle", points: 3, color: "#b4befe" }
    ];
    var skyDots = [];

    for (var d = 0; d < 48; d++) {
      skyDots.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.62,
        r: 0.6 + Math.random() * 1.5,
        a: 0.25 + Math.random() * 0.55
      });
    }

    function clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    }

    function updateHud() {
      scoreEl.textContent = String(score);
      livesEl.textContent = lives > 0 ? new Array(lives + 1).join("❤️") : "💔";
      timeEl.textContent = String(Math.max(0, Math.ceil(timeLeft)));
    }

    function resetGame() {
      items = [];
      score = 0;
      lives = 3;
      timeLeft = 45;
      spawnT = 0.4;
      dir = 0;
      basket.x = W / 2;
      updateHud();
    }

    function startGame() {
      resetGame();
      overlay.classList.add("hide");
      running = true;
      last = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      twinkle();
    }

    function stopGame(reason) {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      dir = 0;
      dragging = false;
      if (reason === "clouds") {
        title.textContent = "The clouds got you ☔";
        text.textContent = "You caught " + score + " sparkle" + (score === 1 ? "" : "s") + ". Shake off the rain and try again — you are getting better!";
        chirp(220, 0.2, "triangle", 0.05);
      } else {
        title.textContent = "Time's up — you sparkled! ✨";
        text.textContent = "You caught " + score + " sparkle" + (score === 1 ? "" : "s") + ". What a shiny sky! Play again for an even bigger score.";
        twinkle();
      }
      startBtn.textContent = "Play again ✨";
      overlay.classList.remove("hide");
      updateHud();
    }

    function starShape(c, x, y, r, rotation) {
      c.beginPath();
      for (var i = 0; i < 10; i++) {
        var radius = i % 2 === 0 ? r : r * 0.44;
        var angle = (Math.PI / 5) * i - Math.PI / 2 + (rotation || 0);
        var px = x + Math.cos(angle) * radius;
        var py = y + Math.sin(angle) * radius;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }

    function heartShape(c, x, y, s) {
      c.beginPath();
      c.moveTo(x, y + s * 0.85);
      c.bezierCurveTo(x - s * 1.2, y + s * 0.05, x - s * 0.95, y - s * 0.9, x, y - s * 0.35);
      c.bezierCurveTo(x + s * 0.95, y - s * 0.9, x + s * 1.2, y + s * 0.05, x, y + s * 0.85);
      c.closePath();
    }

    function sparkleShape(c, x, y, r) {
      c.beginPath();
      c.moveTo(x, y - r);
      c.quadraticCurveTo(x + r * 0.22, y - r * 0.22, x + r, y);
      c.quadraticCurveTo(x + r * 0.22, y + r * 0.22, x, y + r);
      c.quadraticCurveTo(x - r * 0.22, y + r * 0.22, x - r, y);
      c.quadraticCurveTo(x - r * 0.22, y - r * 0.22, x, y - r);
      c.closePath();
    }

    function drawItem(item) {
      ctx.save();
      ctx.translate(item.x, item.y);
      if (item.cloud) {
        ctx.fillStyle = "#585b70";
        ctx.beginPath();
        ctx.arc(-18, 2, 16, 0, Math.PI * 2);
        ctx.arc(0, -8, 21, 0, Math.PI * 2);
        ctx.arc(20, 3, 15, 0, Math.PI * 2);
        ctx.rect(-30, 0, 62, 18);
        ctx.fill();
        ctx.fillStyle = "#6c7086";
        ctx.beginPath();
        ctx.arc(-14, -4, 12, 0, Math.PI * 2);
        ctx.arc(8, -10, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#181825";
        ctx.beginPath();
        ctx.arc(-7, 2, 2.4, 0, Math.PI * 2);
        ctx.arc(8, 2, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#181825";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0.5, 8, 5, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.fillStyle = "#89b4fa";
        ctx.beginPath();
        ctx.ellipse(-12, 20, 2, 4, 0.2, 0, Math.PI * 2);
        ctx.ellipse(3, 22, 2, 4, 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === "star") {
        ctx.fillStyle = item.color;
        ctx.strokeStyle = "#b99c58";
        ctx.lineWidth = 2;
        starShape(ctx, 0, 0, 18, item.spin);
        ctx.fill();
        ctx.stroke();
      } else if (item.type === "heart") {
        ctx.fillStyle = item.color;
        ctx.strokeStyle = "#c98db9";
        ctx.lineWidth = 2;
        heartShape(ctx, 0, 0, 16);
        ctx.fill();
        ctx.stroke();
      } else if (item.type === "flower") {
        ctx.fillStyle = item.color;
        for (var p = 0; p < 5; p++) {
          var angle = (Math.PI * 2 / 5) * p;
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * 11, Math.sin(angle) * 11, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#f9e2af";
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = item.color;
        ctx.strokeStyle = "#7c86c9";
        ctx.lineWidth = 2;
        sparkleShape(ctx, 0, 0, 18);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawBasket() {
      var x = basket.x;
      var y = basket.y;
      ctx.fillStyle = "#f5c2e7";
      ctx.strokeStyle = "#c98db9";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 52, y - 20);
      ctx.lineTo(x + 52, y - 20);
      ctx.lineTo(x + 39, y + 20);
      ctx.lineTo(x - 39, y + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(126, 72, 110, 0.55)";
      ctx.lineWidth = 2;
      for (var i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 13, y - 18);
        ctx.lineTo(x + i * 10, y + 18);
        ctx.stroke();
      }
      for (var row = -1; row <= 1; row++) {
        ctx.beginPath();
        ctx.moveTo(x - 48, y + row * 11);
        ctx.lineTo(x + 48, y + row * 11);
        ctx.stroke();
      }
      ctx.fillStyle = "#b4befe";
      ctx.strokeStyle = "#7c86c9";
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - 56, y - 30, 112, 14, 7);
      else ctx.rect(x - 56, y - 30, 112, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f9e2af";
      ctx.beginPath();
      ctx.arc(x, y - 23, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawScene() {
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#181825");
      sky.addColorStop(0.55, "#2b2b46");
      sky.addColorStop(1, "#434266");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#f9e2af";
      ctx.beginPath();
      ctx.arc(W - 82, 68, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2b2b46";
      ctx.beginPath();
      ctx.arc(W - 68, 58, 25, 0, Math.PI * 2);
      ctx.fill();

      skyDots.forEach(function (dot) {
        ctx.globalAlpha = dot.a;
        ctx.fillStyle = "#cdd6f4";
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#313244";
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - 82);
      ctx.quadraticCurveTo(W * 0.3, H - 142, W * 0.62, H - 84);
      ctx.quadraticCurveTo(W * 0.82, H - 48, W, H - 104);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#45475a";
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - 32);
      ctx.quadraticCurveTo(W * 0.4, H - 74, W, H - 36);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      items.forEach(drawItem);
      drawBasket();
    }

    function spawnItem() {
      var cloudChance = 0.2 + (45 - timeLeft) * 0.004;
      if (Math.random() < cloudChance) {
        items.push({
          cloud: true,
          x: 46 + Math.random() * (W - 92),
          y: -34,
          vy: 130 + Math.random() * 80,
          phase: Math.random() * Math.PI * 2
        });
      } else {
        var kind = pick(KINDS);
        items.push({
          cloud: false,
          type: kind.type,
          color: kind.color,
          points: kind.points,
          x: 46 + Math.random() * (W - 92),
          y: -30,
          vy: 115 + Math.random() * 130 + (45 - timeLeft) * 1.2,
          phase: Math.random() * Math.PI * 2,
          spin: Math.random() * Math.PI
        });
      }
    }

    function update(dt) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        updateHud();
        stopGame("time");
        return;
      }
      updateHud();
      var basketSpeed = 540;
      if (keys.left) basket.x -= basketSpeed * dt;
      if (keys.right) basket.x += basketSpeed * dt;
      if (dir) basket.x += dir * basketSpeed * dt;
      basket.x = clamp(basket.x, basket.half + 6, W - basket.half - 6);

      spawnT -= dt;
      if (spawnT <= 0) {
        spawnItem();
        spawnT = Math.max(0.32, 0.98 - (45 - timeLeft) * 0.011);
      }

      for (var i = items.length - 1; i >= 0; i--) {
        var item = items[i];
        item.y += item.vy * dt;
        item.x += Math.sin(item.y * 0.02 + item.phase) * 14 * dt;
        var inBasket = item.y > basket.y - 46 && item.y < basket.y + 24 && Math.abs(item.x - basket.x) < basket.half + 10;
        if (inBasket) {
          items.splice(i, 1);
          if (item.cloud) {
            lives -= 1;
            updateHud();
            chirp(180, 0.2, "sawtooth", 0.05);
            if (lives <= 0) {
              stopGame("clouds");
              return;
            }
          } else {
            score += item.points;
            updateHud();
            chirp(760 + item.points * 120, 0.08, "sine", 0.05);
          }
          continue;
        }
        if (item.y > H + 34) items.splice(i, 1);
      }
    }

    function loop(now) {
      if (!running) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      update(dt);
      drawScene();
      if (running) raf = requestAnimationFrame(loop);
    }

    function canvasPoint(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (rect.width ? W / rect.width : 1),
        y: (e.clientY - rect.top) * (rect.height ? H / rect.height : 1)
      };
    }

    startBtn.addEventListener("click", startGame);
    restartBtn.addEventListener("click", startGame);

    canvas.addEventListener("pointerdown", function (e) {
      if (!running) return;
      dragging = true;
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
      basket.x = clamp(canvasPoint(e).x, basket.half + 6, W - basket.half - 6);
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!running || !dragging) return;
      basket.x = clamp(canvasPoint(e).x, basket.half + 6, W - basket.half - 6);
      e.preventDefault();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (evt) {
      canvas.addEventListener(evt, function () { dragging = false; });
    });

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
    holdButton($("#glitterLeft"), -1);
    holdButton($("#glitterRight"), 1);

    document.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
      if (e.code === "Space" && !running) {
        var tag = (document.activeElement && document.activeElement.tagName) || "";
        if (/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(tag)) return;
        if (overlay.classList.contains("hide")) return;
        var rect = canvas.getBoundingClientRect();
        var visible = rect.bottom > 0 && rect.top < (window.innerHeight || 800);
        if (!visible) return;
        e.preventDefault();
        startGame();
      }
    });
    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
    });

    resetGame();
    drawScene();
  })();

  /* ---------------- Kitty Memory ---------------- */
  (function kittyMemory() {
    var grid = $("#memoryGrid");
    if (!grid) return;
    var movesEl = $("#memoryMoves");
    var pairsEl = $("#memoryPairs");
    var winEl = $("#memoryWin");
    var restart = $("#memoryRestart");
    var KINDS = [
      { glyph: "🐱", name: "kitty" },
      { glyph: "🐶", name: "puppy" },
      { glyph: "✨", name: "sparkle" },
      { glyph: "🌸", name: "blossom" },
      { glyph: "💖", name: "heart" },
      { glyph: "⭐", name: "star" }
    ];
    var first = null;
    var lock = false;
    var moves = 0;
    var pairs = 0;

    function buildBoard() {
      first = null;
      lock = false;
      moves = 0;
      pairs = 0;
      movesEl.textContent = "0";
      pairsEl.textContent = "0 / 6";
      winEl.textContent = "";
      grid.innerHTML = "";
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
        card.setAttribute("aria-label", "Hidden card");
        var inner = document.createElement("span");
        inner.className = "mcard-inner";
        var back = document.createElement("span");
        back.className = "mface mback";
        var star = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        star.setAttribute("viewBox", "0 0 24 24");
        star.setAttribute("aria-hidden", "true");
        var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z");
        path.setAttribute("fill", "currentColor");
        star.appendChild(path);
        back.appendChild(star);
        var front = document.createElement("span");
        front.className = "mface mfront";
        front.textContent = kind.glyph;
        inner.append(back, front);
        card.appendChild(inner);
        card.addEventListener("click", function () { flipCard(card, kind); });
        grid.appendChild(card);
      });
    }

    function flipCard(card, kind) {
      if (lock || card.classList.contains("flip") || card.classList.contains("matched")) return;
      card.classList.add("flip");
      card.setAttribute("aria-label", kind.name);
      chirp(620, 0.07, "sine", 0.04);
      if (!first) {
        first = { card: card, kind: kind };
        return;
      }
      moves += 1;
      movesEl.textContent = String(moves);
      if (first.kind.name === kind.name) {
        first.card.classList.add("matched");
        card.classList.add("matched");
        first.card.setAttribute("aria-label", kind.name + " — matched");
        card.setAttribute("aria-label", kind.name + " — matched");
        pairs += 1;
        pairsEl.textContent = pairs + " / 6";
        first = null;
        twinkle();
        if (pairs === 6) winEl.textContent = "All matched! You have a sparkly memory. ✨";
      } else {
        lock = true;
        var previous = first.card;
        first = null;
        window.setTimeout(function () {
          previous.classList.remove("flip");
          card.classList.remove("flip");
          previous.setAttribute("aria-label", "Hidden card");
          card.setAttribute("aria-label", "Hidden card");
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

  /* ---------------- coloring canvas ---------------- */
  (function coloringPage() {
    var canvas = $("#colorCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    var PAPER = "#fffaf5";
    var lineCanvas = document.createElement("canvas");
    lineCanvas.width = W;
    lineCanvas.height = H;
    var lineCtx = lineCanvas.getContext("2d");
    var paintCanvas = document.createElement("canvas");
    paintCanvas.width = W;
    paintCanvas.height = H;
    var paintCtx = paintCanvas.getContext("2d");
    var color = "#f5c2e7";
    var brush = 18;
    var erasing = false;
    var drawing = false;
    var lastPoint = null;
    var eraserBtn = $("#eraserBtn");

    function starPath(c, x, y, r, rotation) {
      c.beginPath();
      for (var i = 0; i < 10; i++) {
        var radius = i % 2 === 0 ? r : r * 0.44;
        var angle = (Math.PI / 5) * i - Math.PI / 2 + (rotation || 0);
        var px = x + Math.cos(angle) * radius;
        var py = y + Math.sin(angle) * radius;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }

    function pawPath(c, x, y, scale) {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.beginPath();
      c.ellipse(0, 10, 23, 18, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath(); c.ellipse(-27, -13, 8.5, 12, -0.55, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(-9, -26, 8.5, 12, -0.18, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(11, -25, 8.5, 12, 0.18, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(28, -11, 8.5, 12, 0.55, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    function drawLineArt() {
      var c = lineCtx;
      c.clearRect(0, 0, W, H);
      c.strokeStyle = "#6b5a7a";
      c.lineWidth = 4.4;
      c.lineCap = "round";
      c.lineJoin = "round";

      c.beginPath();
      c.moveTo(130, 548);
      c.quadraticCurveTo(450, 508, 780, 548);
      c.stroke();
      c.beginPath();
      c.moveTo(575, 475);
      c.bezierCurveTo(670, 480, 712, 404, 668, 370);
      c.stroke();

      c.beginPath();
      c.moveTo(330, 468);
      c.bezierCurveTo(312, 382, 380, 338, 450, 338);
      c.bezierCurveTo(520, 338, 588, 382, 570, 468);
      c.bezierCurveTo(560, 540, 520, 558, 450, 558);
      c.bezierCurveTo(380, 558, 340, 540, 330, 468);
      c.closePath();
      c.stroke();

      c.save();
      c.setLineDash([9, 11]);
      c.beginPath();
      c.ellipse(450, 470, 77, 82, 0, 0.15, Math.PI - 0.15);
      c.stroke();
      c.restore();

      c.beginPath(); c.ellipse(389, 540, 36, 23, 0, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(511, 540, 36, 23, 0, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(379, 548); c.lineTo(379, 556);
      c.moveTo(399, 549); c.lineTo(399, 558);
      c.moveTo(499, 549); c.lineTo(499, 558);
      c.moveTo(519, 548); c.lineTo(519, 556);
      c.stroke();

      c.beginPath();
      c.moveTo(352, 172);
      c.bezierCurveTo(282, 160, 250, 286, 316, 338);
      c.bezierCurveTo(348, 362, 380, 326, 374, 285);
      c.stroke();
      c.beginPath();
      c.moveTo(548, 172);
      c.bezierCurveTo(618, 160, 650, 286, 584, 338);
      c.bezierCurveTo(552, 362, 520, 326, 526, 285);
      c.stroke();

      c.beginPath();
      c.arc(450, 238, 124, 0, Math.PI * 2);
      c.stroke();

      c.beginPath();
      c.moveTo(450, 108);
      c.bezierCurveTo(420, 78, 382, 88, 405, 116);
      c.bezierCurveTo(380, 140, 418, 148, 450, 122);
      c.stroke();
      c.beginPath();
      c.moveTo(450, 108);
      c.bezierCurveTo(480, 78, 518, 88, 495, 116);
      c.bezierCurveTo(520, 140, 482, 148, 450, 122);
      c.stroke();
      c.beginPath();
      c.arc(450, 115, 10, 0, Math.PI * 2);
      c.stroke();

      c.beginPath();
      c.ellipse(450, 292, 66, 47, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(425, 270);
      c.quadraticCurveTo(450, 254, 475, 270);
      c.quadraticCurveTo(464, 292, 450, 295);
      c.quadraticCurveTo(436, 292, 425, 270);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(450, 295); c.lineTo(450, 314);
      c.moveTo(450, 314); c.quadraticCurveTo(434, 331, 417, 318);
      c.moveTo(450, 314); c.quadraticCurveTo(466, 331, 483, 318);
      c.stroke();
      c.beginPath();
      c.moveTo(441, 330);
      c.quadraticCurveTo(450, 346, 459, 330);
      c.stroke();

      c.beginPath(); c.arc(402, 222, 15, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(498, 222, 15, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(407, 217, 4.4, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(503, 217, 4.4, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(386, 196); c.quadraticCurveTo(402, 186, 418, 196);
      c.moveTo(482, 196); c.quadraticCurveTo(498, 186, 514, 196);
      c.stroke();
      c.beginPath(); c.arc(372, 268, 11, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(528, 268, 11, 0, Math.PI * 2); c.stroke();

      c.beginPath();
      c.moveTo(362, 348);
      c.bezierCurveTo(410, 382, 490, 382, 538, 348);
      c.stroke();
      c.beginPath();
      c.moveTo(368, 370);
      c.bezierCurveTo(412, 402, 488, 402, 532, 370);
      c.stroke();

      c.beginPath();
      c.moveTo(450, 470);
      c.bezierCurveTo(424, 451, 414, 435, 428, 424);
      c.bezierCurveTo(440, 415, 450, 426, 450, 433);
      c.bezierCurveTo(450, 426, 460, 415, 472, 424);
      c.bezierCurveTo(486, 435, 476, 451, 450, 470);
      c.closePath();
      c.stroke();

      starPath(c, 150, 130, 30, 0.2); c.stroke();
      starPath(c, 748, 160, 24, 0.4); c.stroke();
      starPath(c, 790, 470, 18, 0.1); c.stroke();
      starPath(c, 96, 315, 15, 0.3); c.stroke();
      pawPath(c, 140, 470, 1.1);
      pawPath(c, 760, 320, 0.85);
      pawPath(c, 690, 520, 0.7);
    }

    function paintBase() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(paintCanvas, 0, 0);
      ctx.drawImage(lineCanvas, 0, 0);
    }

    function point(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (rect.width ? W / rect.width : 1),
        y: (e.clientY - rect.top) * (rect.height ? H / rect.height : 1)
      };
    }

    function strokeTo(p) {
      if (!lastPoint) lastPoint = p;
      paintCtx.save();
      paintCtx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
      paintCtx.strokeStyle = color;
      paintCtx.fillStyle = color;
      paintCtx.lineWidth = erasing ? brush * 2.2 : brush;
      paintCtx.lineCap = "round";
      paintCtx.lineJoin = "round";
      if (lastPoint.x === p.x && lastPoint.y === p.y) {
        paintCtx.beginPath();
        paintCtx.arc(p.x, p.y, (erasing ? brush * 2.2 : brush) / 2, 0, Math.PI * 2);
        paintCtx.fill();
      } else {
        paintCtx.beginPath();
        paintCtx.moveTo(lastPoint.x, lastPoint.y);
        paintCtx.lineTo(p.x, p.y);
        paintCtx.stroke();
      }
      paintCtx.restore();
      lastPoint = p;
      paintBase();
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

    function chooseColor(swatch) {
      color = swatch.getAttribute("data-color");
      erasing = false;
      eraserBtn.setAttribute("aria-pressed", "false");
      $$(".swatch").forEach(function (other) {
        other.setAttribute("aria-pressed", other === swatch ? "true" : "false");
      });
      chirp(700, 0.05, "sine", 0.03);
    }
    $$(".swatch").forEach(function (swatch) {
      swatch.addEventListener("click", function () { chooseColor(swatch); });
    });

    $$("[data-size]").forEach(function (button) {
      button.addEventListener("click", function () {
        brush = parseInt(button.getAttribute("data-size"), 10);
        $$("[data-size]").forEach(function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
      });
    });

    eraserBtn.addEventListener("click", function () {
      erasing = !erasing;
      eraserBtn.setAttribute("aria-pressed", erasing ? "true" : "false");
      if (erasing) {
        $$(".swatch").forEach(function (swatch) { swatch.setAttribute("aria-pressed", "false"); });
      } else {
        $$(".swatch").forEach(function (swatch) {
          swatch.setAttribute("aria-pressed", swatch.getAttribute("data-color") === color ? "true" : "false");
        });
      }
    });

    $("#clearColor").addEventListener("click", function () {
      paintCtx.clearRect(0, 0, W, H);
      paintBase();
      chirp(500, 0.08, "sine", 0.03);
    });

    var saveLink = $("#saveColor");
    saveLink.addEventListener("click", function () {
      paintBase();
      saveLink.href = canvas.toDataURL("image/png");
    });

    $("#printColor").addEventListener("click", function () {
      document.body.classList.add("printing-color");
      window.print();
      setTimeout(function () { document.body.classList.remove("printing-color"); }, 500);
    });
    window.addEventListener("afterprint", function () { document.body.classList.remove("printing-color"); });

    drawLineArt();
    paintBase();
  })();

  /* ---------------- theme ---------------- */
  (function themeToggle() {
    var btn = $("#themeBtn");
    var root = document.documentElement;
    if (!btn) return;
    function paint() {
      var light = root.getAttribute("data-theme") === "light";
      btn.textContent = light ? "☀️ Day" : "🌙 Night";
      btn.setAttribute("aria-pressed", light ? "true" : "false");
      btn.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
    }
    paint();
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      store.set("ella.theme", next);
      paint();
      chirp(660, 0.08, "triangle", 0.03);
    });
  })();

  /* ---------------- music ---------------- */
  (function musicToggle() {
    var audio = $("#songAudio");
    var btn = $("#musicBtn");
    var play = $("#songPlay");
    var state = $("#songState");
    if (!audio || !btn) return;

    function paint() {
      var on = !audio.paused;
      btn.textContent = on ? "🎵 Music on" : "🎵 Music off";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.setAttribute("aria-label", on ? "Pause Ella's song, My Own Way" : "Play Ella's song, My Own Way");
      if (play) {
        play.textContent = on ? "⏸ Pause the song" : "▶ Play the song";
        play.setAttribute("aria-pressed", on ? "true" : "false");
      }
      if (state) {
        state.textContent = on
          ? "Playing softly. It loops until you pause it."
          : "Starts paused. The button in the header does the same thing.";
      }
    }

    function toggle() {
      if (audio.paused) {
        var started = audio.play();
        if (started && started.catch) {
          started.catch(function () {
            if (state) state.textContent = "Your browser paused the sound. Tap play once more.";
            paint();
          });
        }
      } else {
        audio.pause();
      }
    }

    btn.addEventListener("click", toggle);
    if (play) play.addEventListener("click", toggle);
    ["play", "pause"].forEach(function (ev) {
      audio.addEventListener(ev, function () {
        paint();
        store.set("ella.music", audio.paused ? "off" : "on");
      });
    });
    audio.addEventListener("error", function () {
      if (state) state.textContent = "The song file did not load, but everything else still works.";
    });
    paint();

    if (store.get("ella.music") === "on") {
      var kick = function () {
        audio.play().then(function () {
          document.removeEventListener("pointerdown", kick);
        }).catch(function () {});
      };
      document.addEventListener("pointerdown", kick);
    }
  })();

  /* ---------------- chapter art ---------------- */
  (function chapterArt() {
    var crop = $("#chapterArt");
    var cap = $("#chapterArtCap");
    var btn = $("#chapterArtBtn");
    var chapters = $$(".chapter");
    if (!crop || !btn || !chapters.length) return;
    var captions = [
      "Rosie chases a butterfly to the edge of the forest",
      "Rosie alone under the tall trees, ears drooping",
      "Rosie peeks through a cottage window, hoping",
      "Mrs. Green kneels beside Rosie with a bowl of water",
      "Rosie runs into her owner's open arms",
      "Rosie and her owner curled up together, safe"
    ];

    function sync() {
      var index = 0;
      chapters.forEach(function (_chapter, i) { if (!_chapter.hidden) index = i; });
      var col = index % 2;
      var row = Math.floor(index / 2);
      crop.style.backgroundPosition = (col * 100) + "% " + (row * 50) + "%";
      cap.textContent = captions[index];
      btn.setAttribute("data-col", String(col));
      btn.setAttribute("data-row", String(row));
      btn.setAttribute("data-href", "./media/img/story1.png");
      btn.setAttribute("data-label", "Chapter " + (index + 1) + ": " + captions[index]);
    }

    chapters.forEach(function (chapter) {
      new MutationObserver(sync).observe(chapter, { attributes: true, attributeFilter: ["hidden"] });
    });
    sync();
  })();

  /* ---------------- picture lightbox ---------------- */
  (function lightbox() {
    var dlg = $("#lightbox");
    var stage = $("#lightboxStage");
    var cap = $("#lightboxCap");
    var openLink = $("#lightboxOpen");
    var closeBtn = $("#lightboxClose");
    if (!dlg || !stage || typeof dlg.showModal !== "function") return;

    $$("[data-href]").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var href = trigger.getAttribute("data-href");
        var label = trigger.getAttribute("data-label") || "Picture";
        var source = trigger.querySelector("img");
        stage.textContent = "";
        var img = document.createElement("img");
        img.src = href;
        img.alt = source ? source.alt : label;
        var col = trigger.getAttribute("data-col");
        var row = trigger.getAttribute("data-row");
        if (col !== null && row !== null) {
          img.className = "col-" + col + " row-" + row;
          cap.textContent = label;
          openLink.textContent = "Open the whole comic on its own ↗";
        } else {
          img.className = "whole";
          cap.textContent = label;
          openLink.textContent = "Open the full picture ↗";
        }
        stage.appendChild(img);
        openLink.href = href;
        dlg.showModal();
        closeBtn.focus();
        chirp(740, 0.08, "sine", 0.04);
      });
    });

    closeBtn.addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (event) {
      if (event.target === dlg) dlg.close();
    });
  })();

  /* ---------------- virtual keyboard ---------------- */
  var KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

  function makeKeyboard(host, api) {
    if (!host) return null;
    var keys = {};
    KEY_ROWS.forEach(function (row) {
      var line = document.createElement("div");
      line.className = "krow";
      row.split("").forEach(function (ch) {
        var key = document.createElement("button");
        key.type = "button";
        key.className = "key";
        key.textContent = ch;
        key.tabIndex = -1;
        key.addEventListener("click", function () { api.press(ch); });
        keys[ch] = key;
        line.appendChild(key);
      });
      host.appendChild(line);
    });
    var bottom = document.createElement("div");
    bottom.className = "krow";
    [["back", "⌫ Back", function () { api.back(); }], ["space", "space", function () { api.press(" "); }]].forEach(function (def) {
      var key = document.createElement("button");
      key.type = "button";
      key.className = "key wide";
      key.textContent = def[1];
      key.tabIndex = -1;
      key.addEventListener("click", def[2]);
      keys[def[0]] = key;
      bottom.appendChild(key);
    });
    host.appendChild(bottom);

    return {
      next: function (ch) {
        Object.keys(keys).forEach(function (k) { keys[k].classList.remove("next", "wrong"); });
        var key = keys[String(ch || "").toLowerCase()];
        if (key) key.classList.add("next");
      },
      miss: function (ch) {
        var key = keys[String(ch || "").toLowerCase()];
        if (!key) return;
        key.classList.add("wrong");
        window.setTimeout(function () { key.classList.remove("wrong"); }, 220);
      }
    };
  }

  function fitCanvas(canvas, ratio) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var width = Math.max(280, canvas.clientWidth || 900);
    var height = Math.round(width * ratio);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: width, h: height };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawRosie(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#f4d6a8";
    ctx.strokeStyle = "#b98b55";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 22, 34, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d9a468";
    ctx.beginPath(); ctx.ellipse(-27, -14, 10, 20, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(27, -14, 10, 20, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2a2430";
    ctx.beginPath(); ctx.arc(-10, -18, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -18, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4a3a3a";
    ctx.beginPath(); ctx.ellipse(0, -4, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#4a3a3a";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 1); ctx.quadraticCurveTo(5, 6, 9, 3); ctx.stroke();
    ctx.fillStyle = "#f38ba8";
    ctx.beginPath(); ctx.ellipse(4, 7, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#89b4fa";
    ctx.fillRect(-20, 6, 40, 7);
    ctx.fillStyle = "#f9e2af";
    ctx.beginPath(); ctx.arc(0, 15, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawSparkles(ctx, list, color) {
    list.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = color;
      ctx.font = p.size + "px serif";
      ctx.fillText("✦", p.x, p.y);
    });
    ctx.globalAlpha = 1;
  }

  /* ---------------- game: Puppy Post ---------------- */
  (function puppyPost() {
    var card = $("#postGame");
    if (!card) return;
    var canvas = $("#postCanvas");
    var overlay = $("#postOverlay");
    var title = $("#postTitle");
    var text = $("#postText");
    var startBtn = $("#postStart");
    var scoreEl = $("#postScore");
    var livesEl = $("#postLives");
    var levelEl = $("#postLevel");
    var fb = $("#postFeedback");
    var words = ["pup", "cat", "ball", "hug", "wiggle", "bark", "sniff", "tail", "bone", "kiss", "run", "hop", "soft", "warm", "kind", "peach", "mint", "lily", "paws", "rosie", "glitter", "sparkle", "jump", "dream", "heart"];
    var view = { ctx: null, w: 900, h: 430 };
    var state;

    var kb = makeKeyboard($("#postKeys"), {
      press: function (ch) { typeChar(ch); },
      back: function () { eraseChar(); }
    });

    var inView = true;
    function reset() {
      if (state && state.raf) cancelAnimationFrame(state.raf);
      state = { running: false, over: false, paused: false, score: 0, lives: 3, level: 1, typed: "", items: [], spawnIn: 0.5, last: 0, raf: 0, sparkles: [], shake: 0 };
      scoreEl.textContent = "0";
      livesEl.textContent = "❤️❤️❤️";
      levelEl.textContent = "1";
      fb.textContent = "";
      kb.next("");
      draw();
    }

    function resize() {
      view = fitCanvas(canvas, 430 / 900);
      draw();
    }

    function nextChar() {
      var target = null;
      state.items.forEach(function (item) {
        if (item.word.indexOf(state.typed) !== 0) return;
        if (!target || item.y > target.y) target = item;
      });
      return target ? target.word.charAt(state.typed.length) : "";
    }

    function hud() {
      scoreEl.textContent = String(state.score);
      livesEl.textContent = state.lives > 0 ? "❤️".repeat(state.lives) : "💤";
      levelEl.textContent = String(state.level);
    }

    function start() {
      reset();
      state.running = true;
      state.last = 0;
      overlay.classList.add("hide");
      canvas.focus();
      fb.textContent = "Catch the first envelope!";
      kb.next("");
      if (!state.raf) state.raf = window.requestAnimationFrame(loop);
    }

    function resume() {
      if (!state || !state.paused) { start(); return; }
      state.paused = false;
      state.running = true;
      state.last = 0;
      overlay.classList.add("hide");
      canvas.focus();
      fb.textContent = "Carry on!";
      if (!state.raf) state.raf = window.requestAnimationFrame(loop);
    }

    function end(won) {
      state.running = false;
      state.over = true;
      state.raf = 0;
      title.textContent = won ? "Every letter caught! 🎉" : "Rosie needs a nap 😴";
      text.textContent = won
        ? "You caught " + state.score + " letters. That is a lot of post for one puppy."
        : "Rosie caught " + state.score + " letters before the last one got away. Restart whenever you like.";
      startBtn.textContent = "Play again ✉️";
      overlay.classList.remove("hide");
      fb.textContent = won ? "Brilliant catching." : "Three dropped words is all it takes. Try again!";
      chirp(won ? 880 : 320, 0.16, "sine", 0.05);
    }

    function spawn() {
      var word = pick(words);
      var width = 34 + word.length * 15;
      state.items.push({
        word: word,
        x: 20 + rand(Math.max(40, view.w - width - 40)),
        y: -30,
        speed: 20 + state.level * 6,
        w: width,
        good: false
      });
    }

    function typeChar(ch) {
      if (!state.running) {
        if (state.over) start();
        return;
      }
      var candidate = null;
      state.items.forEach(function (item) {
        if (item.word.indexOf(state.typed + ch) === 0 && (!candidate || item.y > candidate.y)) candidate = item;
      });
      if (!candidate) {
        kb.miss(ch);
        state.shake = 0.2;
        return;
      }
      state.typed += ch;
      state.items.forEach(function (item) { item.good = !!state.typed && item.word.indexOf(state.typed) === 0; });
      candidate.good = true;
      chirp(420 + state.typed.length * 24, 0.04, "square", 0.02);
      if (state.typed === candidate.word) {
        state.items = state.items.filter(function (item) { return item !== candidate; });
        state.typed = "";
        state.score += 1;
        state.sparkles.push({ x: candidate.x + candidate.w / 2, y: candidate.y + 18, life: 1, size: 22 });
        if (state.score % 6 === 0) {
          state.level += 1;
          fb.textContent = "Level " + state.level + " — a little faster now.";
          chirp(1040, 0.12, "sine", 0.05);
        }
        hud();
      }
      kb.next(nextChar());
    }

    function eraseChar() {
      if (!state.running) return;
      state.typed = state.typed.slice(0, -1);
      state.items.forEach(function (item) { item.good = state.typed && item.word.indexOf(state.typed) === 0; });
      kb.next(nextChar());
    }

    function draw() {
      var ctx = view.ctx;
      var w = view.w;
      var h = view.h;
      if (!ctx) return;
      if (state.shake > 0) {
        ctx.save();
        ctx.translate((Math.random() - 0.5) * 8 * state.shake, 0);
      }
      var sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#221d33");
      sky.addColorStop(1, "#3b2b47");
      ctx.fillStyle = sky;
      ctx.fillRect(-10, 0, w + 20, h);
      ctx.fillStyle = "rgba(245, 194, 231, 0.5)";
      for (var i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.arc((i * 137) % w, (i * 89) % (h - 60), 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(166, 227, 161, 0.25)";
      ctx.fillRect(-10, h - 108, w + 20, 108);
      ctx.fillStyle = "rgba(166, 227, 161, 0.55)";
      ctx.fillRect(-10, h - 108, w + 20, 4);

      state.items.forEach(function (item) {
        ctx.fillStyle = item.good ? "rgba(249, 226, 175, 0.22)" : "rgba(24, 24, 37, 0.85)";
        ctx.strokeStyle = item.good ? "#f9e2af" : "rgba(180, 190, 254, 0.6)";
        ctx.lineWidth = 2;
        roundRect(ctx, item.x, item.y, item.w, 34, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f5c2e7";
        ctx.font = "700 20px ui-monospace, Consolas, monospace";
        ctx.textBaseline = "middle";
        var typedLen = item.good ? state.typed.length : 0;
        ctx.fillStyle = "#a6e3a1";
        ctx.fillText(item.word.slice(0, typedLen), item.x + 11, item.y + 18);
        ctx.fillStyle = "#e9e2f2";
        ctx.fillText(item.word.slice(typedLen), item.x + 11 + ctx.measureText(item.word.slice(0, typedLen)).width, item.y + 18);
      });

      drawSparkles(ctx, state.sparkles, "#f9e2af");
      drawRosie(ctx, w / 2, h - 96, Math.min(1.5, w / 560));
      ctx.font = "700 15px ui-sans-serif, system-ui, sans-serif";
      ctx.fillStyle = "rgba(245, 194, 231, 0.8)";
      ctx.textAlign = "center";
      ctx.fillText("Rosie", w / 2, h - 9);
      ctx.textAlign = "start";
      if (state.shake > 0) ctx.restore();
    }

    function loop(now) {
      if (!state || !state.running) { if (state) state.raf = 0; return; }
      if (!inView) { state.last = 0; state.raf = window.requestAnimationFrame(loop); return; }
      var dt = state.last ? Math.min((now - state.last) / 1000, 0.05) : 0.016;
      state.last = now;
      state.spawnIn -= dt;
      if (state.spawnIn <= 0) {
        spawn();
        state.spawnIn = Math.max(0.55, 1.5 - state.level * 0.09);
      }
      state.sparkles.forEach(function (p) { p.y -= 34 * dt; p.life -= dt * 1.6; });
      state.sparkles = state.sparkles.filter(function (p) { return p.life > 0; });
      state.shake = Math.max(0, state.shake - dt);

      var ground = view.h - 92;
      var missed = 0;
      state.items.forEach(function (item) {
        item.y += item.speed * dt;
        if (item.y + 34 >= ground) missed += 1;
      });
      if (missed) {
        state.items = state.items.filter(function (item) { return item.y + 34 < ground; });
        state.lives -= missed;
        state.typed = "";
        kb.next("");
        fb.textContent = "Dropped! Rosie has " + Math.max(0, state.lives) + " naps left.";
        chirp(260, 0.14, "sawtooth", 0.04);
        hud();
        if (state.lives <= 0) end(false);
      }
      draw();
      kb.next(nextChar());
      state.raf = window.requestAnimationFrame(loop);
    }

    function onKey(event) {
      var tag = (event.target && event.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A" || tag === "SELECT") return;
      if (!inView) return;
      if (event.key === "Enter") {
        if (!state.running) { event.preventDefault(); if (state.paused) resume(); else start(); }
        return;
      }
      if (event.key === "Backspace") {
        if (state.running) { event.preventDefault(); eraseChar(); }
        return;
      }
      if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!state.running) return;
      typeChar(event.key.toLowerCase());
    }

    document.addEventListener("keydown", onKey);
    canvas.addEventListener("click", function () {
      if (!state.running) { if (state.paused) resume(); else start(); return; }
      canvas.focus();
    });
    startBtn.addEventListener("click", function () { if (state.paused) resume(); else start(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; }, { threshold: 0 }).observe(card);
    }
    $("#postRestart").addEventListener("click", function () {
      if (state.running) { start(); return; }
      reset();
      title.textContent = "Ready to catch some post?";
      text.textContent = "Type the word on each envelope. The glowing keyboard below shows the next letter. Press Enter or tap Start.";
      startBtn.textContent = "Start catching ✉️";
      overlay.classList.remove("hide");
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden || !state || !state.running) return;
      state.running = false;
      state.paused = true;
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
      fb.textContent = "Paused while you were away — press Enter to keep catching.";
      title.textContent = "Paused";
      text.textContent = "Late letters are no fun. Start again when you are back.";
      startBtn.textContent = "Carry on ✉️";
      overlay.classList.remove("hide");
    });
    window.addEventListener("resize", resize);
    reset();
    resize();
  })();

  /* ---------------- game: Glitter Racer ---------------- */
  (function glitterRacer() {
    var card = $("#raceGame");
    if (!card) return;
    var canvas = $("#raceCanvas");
    var overlay = $("#raceOverlay");
    var title = $("#raceTitle");
    var text = $("#raceText");
    var startBtn = $("#raceStart");
    var youEl = $("#raceYou");
    var snailEl = $("#raceSnail");
    var wordsEl = $("#raceWords");
    var wordBox = $("#raceWord");
    var fb = $("#raceFeedback");
    var words = ["hop", "zoom", "pup", "sparkle", "gallop", "rainbow", "glitter", "fast", "sprint", "rosie", "unicorn", "sprinkle", "pastel", "twinkle", "dash", "flutter"];
    var view = { ctx: null, w: 900, h: 230 };
    var state;
    var kb = makeKeyboard($("#raceKeys"), {
      press: function (ch) { typeChar(ch); },
      back: function () { eraseChar(); }
    });

    var inView = true;
    function reset() {
      if (state && state.raf) cancelAnimationFrame(state.raf);
      state = { running: false, over: false, you: 0, snail: 0, word: "", done: 0, typed: "", last: 0, raf: 0, sparkles: [], shake: 0 };
      hud();
      renderWord();
      draw();
    }

    function resize() {
      view = fitCanvas(canvas, 230 / 900);
      draw();
    }

    function hud() {
      youEl.textContent = Math.min(100, Math.round(state.you)) + "%";
      snailEl.textContent = Math.min(100, Math.round(state.snail)) + "%";
      wordsEl.textContent = String(state.done);
    }

    function newWord() {
      state.word = pick(words);
      state.typed = "";
      renderWord();
      kb.next(state.word.charAt(0));
    }

    function renderWord() {
      wordBox.textContent = "";
      if (!state.running) { wordBox.textContent = "Get ready…"; return; }
      if (!state.word) { wordBox.textContent = "…"; return; }
      var typed = state.typed.length;
      [[0, typed, "done"], [typed, typed + 1, "next"], [typed + 1, state.word.length, "todo"]].forEach(function (part) {
        var slice = state.word.slice(part[0], part[1]);
        if (!slice) return;
        var span = document.createElement("span");
        span.className = part[2];
        span.textContent = slice;
        wordBox.appendChild(span);
      });
    }

    function start() {
      reset();
      state.running = true;
      overlay.classList.add("hide");
      canvas.focus();
      newWord();
      fb.textContent = "Type it!";
      if (!state.raf) state.raf = window.requestAnimationFrame(loop);
    }

    function end(won) {
      state.running = false;
      state.over = true;
      state.raf = 0;
      title.textContent = won ? "You win! 🏁✨" : "Speedy sneaks past 🐌";
      text.textContent = won
        ? "You beat the snail by " + Math.round(state.you - state.snail) + "% and typed " + state.done + " words. Victory glitter!"
        : "Speedy got there first. You still typed " + state.done + " words — that is real practice.";
      startBtn.textContent = "Race again 🦄";
      overlay.classList.remove("hide");
      fb.textContent = won ? "Champion fingers!" : "Snails cheat by never getting tired. Race again?";
      chirp(won ? 990 : 300, 0.18, "sine", 0.05);
    }

    function typeChar(ch) {
      if (!state.running) {
        if (!state.over) return;
        start();
        return;
      }
      var wanted = state.word.charAt(state.typed.length);
      if (ch !== wanted) {
        state.snail = Math.min(100, state.snail + 0.9);
        state.shake = 0.2;
        kb.miss(ch);
        fb.textContent = "Wanted \"" + wanted + "\" — try again.";
        chirp(300, 0.06, "triangle", 0.02);
        return;
      }
      state.typed += ch;
      state.you += 1.15;
      chirp(500 + state.typed.length * 40, 0.04, "sine", 0.02);
      if (state.typed.length === state.word.length) {
        state.done += 1;
        state.you += 2.5;
        state.sparkles.push({ x: 80 + (state.you / 100) * (view.w - 160), y: view.h - 58, life: 1, size: 24 });
        fb.textContent = pick(["Lovely!", "Glitter burst!", "Keep going!", "So fast!"]);
        if (state.you >= 100) { hud(); draw(); end(true); return; }
        newWord();
      } else {
        renderWord();
        kb.next(wanted && state.word.charAt(state.typed.length));
      }
      hud();
    }

    function eraseChar() {
      if (!state.running || !state.typed) return;
      state.typed = state.typed.slice(0, -1);
      renderWord();
      kb.next(state.word.charAt(state.typed.length));
    }

    function draw() {
      var ctx = view.ctx;
      var w = view.w;
      var h = view.h;
      if (!ctx) return;
      if (state.shake > 0) { ctx.save(); ctx.translate((Math.random() - 0.5) * 6 * state.shake, 0); }
      var sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#2b2340");
      sky.addColorStop(1, "#47304f");
      ctx.fillStyle = sky;
      ctx.fillRect(-10, 0, w + 20, h);

      var laneTop = h * 0.18;
      var laneGap = h * 0.3;
      var left = 86;
      var right = w - 96;
      var span = right - left;

      [laneTop, laneTop + laneGap].forEach(function (y, index) {
        ctx.strokeStyle = "rgba(180, 190, 254, 0.22)";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 12]);
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(245, 194, 231, 0.55)";
        ctx.font = "700 12px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText(index === 0 ? "YOU" : "SPEEDY", 8, y + 4);
      });

      ctx.font = "34px serif";
      ctx.textBaseline = "middle";
      ctx.fillText("🦄", left + (state.you / 100) * span - 17, laneTop - 18);
      ctx.fillText("🐌", left + (state.snail / 100) * span - 17, laneTop + laneGap - 16);

      ctx.strokeStyle = "rgba(249, 226, 175, 0.85)";
      ctx.lineWidth = 5;
      for (var i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(right + 6, laneTop - 18 + i * 0, 26 + i * 9, Math.PI * 0.62, Math.PI * 1.38, true);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(166, 227, 161, 0.25)";
      ctx.fillRect(-10, h - 34, w + 20, 34);
      drawSparkles(ctx, state.sparkles, "#f9e2af");
      if (state.shake > 0) ctx.restore();
    }

    function loop(now) {
      if (!state || !state.running) { if (state) state.raf = 0; return; }
      if (!inView) { state.last = 0; state.raf = window.requestAnimationFrame(loop); return; }
      var dt = state.last ? Math.min((now - state.last) / 1000, 0.05) : 0.016;
      state.last = now;
      state.snail = Math.min(100, state.snail + (0.75 + state.done * 0.035) * dt);
      state.sparkles.forEach(function (p) { p.y -= 30 * dt; p.life -= dt * 1.8; });
      state.sparkles = state.sparkles.filter(function (p) { return p.life > 0; });
      state.shake = Math.max(0, state.shake - dt);
      hud();
      draw();
      if (state.snail >= 100) { end(false); return; }
      state.raf = window.requestAnimationFrame(loop);
    }

    function onKey(event) {
      var tag = (event.target && event.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A" || tag === "SELECT") return;
      if (!inView) return;
      if (event.key === "Enter") {
        if (!state.running) { event.preventDefault(); start(); }
        return;
      }
      if (event.key === "Backspace") {
        if (state.running) { event.preventDefault(); eraseChar(); }
        return;
      }
      if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!state.running) return;
      typeChar(event.key.toLowerCase());
    }

    document.addEventListener("keydown", onKey);
    canvas.addEventListener("click", function () {
      if (!state.running) { start(); return; }
      canvas.focus();
    });
    startBtn.addEventListener("click", start);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; }, { threshold: 0 }).observe(card);
    }
    $("#raceRestart").addEventListener("click", function () {
      reset();
      title.textContent = "On your marks…";
      text.textContent = "Type each word exactly. Speedy is slow, but he never stops. Press Enter or tap Start.";
      startBtn.textContent = "Start the race 🦄";
      overlay.classList.remove("hide");
    });
    window.addEventListener("resize", resize);
    reset();
    resize();
  })();

  /* ---------------- game: Kindness Keys ---------------- */
  (function kindnessKeys() {
    var card = $("#kindGame");
    if (!card) return;
    var stage = $("#kindStage");
    var sentenceEl = $("#kindSentence");
    var ghost = $("#kindGhost");
    var wpmEl = $("#kindWpm");
    var accEl = $("#kindAcc");
    var streakEl = $("#kindStreak");
    var homeBtn = $("#kindHome");
    var fb = $("#kindFeedback");
    var lines = [
      "Rosie was a cheerful little puppy.",
      "She ran farther and farther into the forest.",
      "Rosie became frightened and looked for a path.",
      "At every window she searched carefully.",
      "Mrs. Green gave her food, water and a cozy bed.",
      "Rosie barked joyfully and ran into their arms.",
      "Everyone was grateful that Rosie was safe.",
      "Rosie and her owner lived happily together."
    ];
    var homeWords = ["a", "as", "sad", "lad", "lass", "fall", "all", "dad", "ask", "salsa", "flask", "half", "dash", "gas", "salad", "add", "glad", "flag", "hall", "jag"];
    var state = { line: "", typed: 0, start: 0, correct: 0, typedTotal: 0, streak: 0, done: 0, home: false };
    var kb = makeKeyboard($("#kindKeys"), {
      press: function (ch) { typeChar(ch); },
      back: function () { eraseChar(); }
    });

    function homeLine() {
      var bag = homeWords.slice();
      var out = [];
      var count = 6 + rand(4);
      for (var i = 0; i < count; i++) {
        if (!bag.length) bag = homeWords.slice();
        out.push(bag.splice(rand(bag.length), 1)[0]);
      }
      return out.join(" ") + ".";
    }

    function retryLine() {
      state.typed = 0;
      state.start = 0;
      state.correct = 0;
      state.typedTotal = 0;
      render();
      fb.textContent = "Try that line again — nice and steady.";
    }

    function newLine() {
      state.line = state.home ? homeLine() : pick(lines.filter(function (line) { return line !== state.line; }));
      state.typed = 0;
      state.start = 0;
      state.correct = 0;
      state.typedTotal = 0;
      render();
      fb.textContent = state.home ? "Home-row words only. Fingers on asdf and jkl." : "Type the line exactly. Accuracy first.";
    }

    function render() {
      sentenceEl.textContent = "";
      var typed = Math.min(state.typed, state.line.length);
      [[0, typed, "done"], [typed, typed + 1, "cur"], [typed + 1, state.line.length, "todo"]].forEach(function (part) {
        var slice = state.line.slice(part[0], part[1]);
        if (!slice) return;
        var span = document.createElement("span");
        span.className = part[2];
        span.textContent = slice;
        sentenceEl.appendChild(span);
      });
      var next = state.line.charAt(state.typed);
      kb.next(next);
      if (state.start) {
        var mins = Math.max((Date.now() - state.start) / 60000, 1 / 60);
        wpmEl.textContent = String(Math.round((state.correct / 5) / mins));
      }
      var acc = state.typedTotal ? Math.round((state.correct / state.typedTotal) * 100) : 100;
      accEl.textContent = acc + "%";
      ghost.textContent = document.activeElement === stage ? "" : "Click here or press Tab, then start typing.";
    }

    function typeChar(ch) {
      if (document.activeElement !== stage) { stage.focus(); }
      if (!state.start && state.typed === 0) state.start = Date.now();
      var wanted = state.line.charAt(state.typed);
      if (!wanted) return;
      state.typedTotal += 1;
      if (ch !== wanted) {
        state.correct += 0;
        kb.miss(ch);
        fb.textContent = "Wanted \"" + wanted + "\" — backspace and try it again.";
        chirp(280, 0.05, "triangle", 0.02);
        render();
        return;
      }
      state.typed += 1;
      state.correct += 1;
      chirp(560 + (state.typed % 5) * 40, 0.03, "sine", 0.015);
      if (state.typed >= state.line.length) {
        var acc = Math.round((state.correct / state.typedTotal) * 100);
        state.done += 1;
        state.streak = acc === 100 ? state.streak + 1 : 0;
        streakEl.textContent = String(state.streak);
        fb.textContent = acc === 100
          ? pick(["Perfect line! Streak " + state.streak + ".", "Every letter right. Beautiful.", "Clean and kind. Streak " + state.streak + "."])
          : "Finished at " + acc + "% accuracy. Try the next one slowly.";
        chirp(900, 0.1, "sine", 0.04);
        newLine();
        return;
      }
      render();
    }

    function eraseChar() {
      if (!state.typed) return;
      state.typed -= 1;
      render();
    }

    function onKey(event) {
      var tag = (event.target && event.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (event.key === "Enter") { event.preventDefault(); newLine(); return; }
      if (event.key === "Backspace") { event.preventDefault(); eraseChar(); return; }
      if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === " ") event.preventDefault();
      typeChar(event.key);
    }

    stage.addEventListener("keydown", onKey);
    stage.addEventListener("click", function () { stage.focus(); });
    document.addEventListener("focusin", render);
    $("#kindAgain").addEventListener("click", function () { retryLine(); stage.focus(); });
    $("#kindRestart").addEventListener("click", function () { newLine(); stage.focus(); });
    homeBtn.addEventListener("click", function () {
      state.home = !state.home;
      homeBtn.setAttribute("aria-pressed", state.home ? "true" : "false");
      newLine();
      stage.focus();
    });

    state.line = pick(lines);
    render();
    wpmEl.textContent = "0";
    streakEl.textContent = "0";
  })();

  /* ---------------- Glitter the puppy chat ---------------- */
  (function glitterChat() {
    var log = $("#chatLog");
    var form = $("#chatForm");
    var input = $("#chatInput");
    var sendBtn = $("#chatSend");
    var typing = $("#chatTyping");
    var clearBtn = $("#chatClear");
    var chips = $("#chatChips");
    var status = $("#chatSetStatus");
    var endpoint = $("#chatEndpoint");
    var model = $("#chatModel");
    var key = $("#chatKey");
    if (!log || !form || !input) return;

    var STORE_KEY = "ella.chat";
    var CFG_KEY = "ella.chat.cfg";
    var history = [];
    var busy = false;

    var lore = {
      jokes: [
        "Why did the puppy sit on the clock? Because it wanted to be on time! 🐶",
        "What do you call a puppy with a sparkly collar? A glitter-pup! ✨",
        "What is a puppy's favourite pizza? Paw-peroni. Obviously.",
        "Why did the puppy bring a ladder to school? To reach the high school. 🐾",
        "What does a puppy say at the beach? Woof, woof, wave!",
        "What do you call a sleepy pup at the vet? A dog-tor. I will show myself out."
      ],
      colours: [
        "Pink, lavender, mint, peach and yellow — the pastel shelf. Pink is my favourite because it matches my glitter.",
        "All the soft ones: rose, lilac, sky blue, mint green, butter yellow. Pastel colours look like a sunset made of sweets.",
        "Seashell pink, baby lavender, mint, and a tiny bit of gold glitter. Never neon. Neon wakes me up too much."
      ],
      homework: [
        "Okay, homework buddy. Read the question out loud, then say what it is REALLY asking. Most hard questions are hiding an easy one.",
        "Start with the part you know for sure. Write it down. The rest of it gets less scary next to a first step.",
        "Spelling trick: say the word in parts, write it in parts, then squish the parts together. Say it out loud while you write.",
        "For reading: read one paragraph, then say it back in your own words. That is how the words stick.",
        "Maths trick: draw it. Tiny boxes, piles, arrows. Your pencil can be a calculator if you draw carefully.",
        "Do two minutes of the easiest bit first. Starting is the hardest part, and you have already started."
      ],
      puppies: [
        "Puppies! Rosie is my hero. She got lost and was still brave. 🐾",
        "I would absolutely chase a butterfly into a forest. Rosie and I are very similar that way.",
        "A puppy's day is: eat, wiggle, sniff, nap, wiggle. Very busy schedule.",
        "Rosie has the softest ears I have ever heard about. I have never actually met her but I am certain."
      ],
      kittens: [
        "Mittens is a cat so I have to be respectful. She sleeps on the highest shelf to be taller than me.",
        "Kittens purr like tiny motorbikes. Mittens purrs and then pretends she did not.",
        "Cats blink slowly to say they like you. Mittens blinks at me, so we are friends. Mostly."
      ],
      glitter: [
        "Glitter tip: a tiny dot of glitter goes a long way. Start with one dot, not a whole handful.",
        "The trick is glue first, glitter second, patience third. That third one is the hard one.",
        "Sparkles look best on things that already make you happy: names, stars, shoes, Rosie's collar.",
        "Put a sheet of paper under your glitter project. Then you can pour it back and use it again."
      ],
      story: [
        "Rosie chased a butterfly, and the butterfly did not care one bit. She went further than she meant to.",
        "Mrs. Green found Rosie by a fence, gave her water, and used the gentle voice. That is a good person.",
        "Rosie's owner searched and searched. When they met again, Rosie barked and ran into their arms.",
        "Last page: Rosie's owner kept her close on walks. Rosie liked being close. Happily ever after, with a bell on her collar."
      ],
      love: [
        "I love you too! I am wagging so hard my whole self wobbles.",
        "Aww. You are on my favourite list. It is a short list and it is mostly you and Rosie.",
        "Love received! Sending back a sparkle hug with my paws. 💖"
      ],
      reassure: [
        "Okay. Take one slow breath with me. In for four, out for four. Whatever it is, it is smaller now.",
        "You do not have to be perfect at it. You just have to come back to it.",
        "When school feels big: pick one small job for the next ten minutes. Only ten minutes. Then look up.",
        "Being nervous means you care. That is a good thing. Now let us be brave and do the first bit."
      ],
      truth: [
        "No. But almost. Here is the rule in my head: if it is silly (glitter, snacks, beluga whales) I say yes; if it is a grown-up fact (where the car keys are) I say \"check with a human\". That is the truth according to a puppy, which is the best kind of truth.",
        "Ha, you caught me. My facts are puppy facts. I can tell you the shape of a bone, and I can tell you exactly how a puppy's tail wags. Double-check the serious stuff.",
        "Not all of it. I know a lot about glitter, puppies and how to keep going. I do not know what time it is or where your PE kit went."
      ],
      tricks: [
        "Tricks! I can sit, spin, and spell a few things. Let me spell: R-O-S-I-E. See?",
        "I can hold a sceptre in my mouth and lift it. This makes me feel royal.",
        "I can nod while popping a balloon. It takes two heads really. I borrowed one.",
        "I can bark when someone says 'treat'. Bark!"
      ],
      hello: [
        "Hii! 💖 I am Glitter. Which thing do you want to do: puppy joke, homework help, a tiny story, or glitter tips?",
        "Oh good, you are here. I was just wiggling by myself. What are we doing today?",
        "Hello hello! I have sparkles and questions. Mostly sparkles. Ask me something!",
        "Bey! (That is how you spell hello at my house.)"
      ],
      bye: [
        "Byee! I will be right here whenever you come back. 🐾",
        "Okay bye! Take a little sparkle with you.",
        "Bey! Come back and tell me one thing that made you smile."
      ],
      thanks: [
        "Any time! Ask me as many things as you like.",
        "You are welcome! That is what paws are for.",
        "Yay, glad that helped. More? I have got loads."
      ],
      name: [
        "I am Glitter, tiny puppy, big sparkle. Ella's page, my corner.",
        "Glitter! Named after the mess I make everywhere."
      ],
      who: [
        "I am the little sparkly puppy in Ella's corner. I do not live in a phone, I live in this page."
      ]
    };

    var rules = [
      [/\b(hi|hey|hello|hiya|yo|bey|sup|good morning|good evening)\b/, lore.hello],
      [/\bbye+\b|\bsee (you|ya)\b|\bgoodnight\b/, lore.bye],
      [/thank|thanks|ty\b|cheers/, lore.thanks],
      [/your name|what.*name|who are you|what are you/, lore.who],
      [/everything.*(true|real)|is that true|you sure/, lore.truth],
      [/joke|funny|laugh|silly/, lore.jokes],
      [/homework|maths?|spell|spelling|reading|school|test|exam|a\+/, lore.homework],
      [/story|chapter|tale|read to me/, lore.story],
      [/puppy|puppies|dog|bark|rosie|woof/, lore.puppies],
      [/kitten|kitty|cat\b|cats\b|mittens|purr/, lore.kittens],
      [/glitter|sparkle|sequin/, lore.glitter],
      [/colou?r|palette|pastel|pink|purple|mint/, lore.colours],
      [/love|luv|cuddle|snuggle/, lore.love],
      [/sad|nervous|scared|worried|hard|stress|tired|hate|dumb/, lore.reassure],
      [/trick|sit\b|spin\b|sceptre/, lore.tricks],
      [/how old/, ["I am three in dog years and about seven minutes in website years.", "Old enough to type, young enough to still trip over my own feet."]],
      [/can you (talk|think|feel)|are you real|are you a dog|are you ai/, ["I am a page-puppy: some of me is written notes (the jokes, the tips) and the rest is me being helpful with them. Feels fairly real from in here.", "I am not a real dog. But I do have a favourite biscuit, so draw your own conclusions."]],
      [/sad|miss/, lore.reassure],
      [/snack|treat|food|eat|cookie|biscuit/, ["Snacks! My favourite food group. Do you want to talk about treats or eat one? Same answer.", "Biscuit, please. I would do a spin for a biscuit. I am doing one now, in case."]],
      [/weather|rain|snow|sun/, ["I only know the weather in here and it is always sparkly. If it rains outside, we can do glitter and a story.", "Down here it is pastel with a chance of sparkles."]],
      [/music|song|sing/, ["Ella's song is called My Own Way and it is a proper anthem. Go and press play in the song section!", "I hum in my sleep. It is mostly the chorus of My Own Way."]],
      [/typing|type|keyboard/, ["The typing arcade is shiny today. Puppy Post is my favourite — you catch letters and Rosie catches a nap.", "Home row first: asdf and jkl. Your thumbs rest by the space bar. Glowing keys mean it is the next one."]],
      [/game|play/, ["There are three games upstairs: Puppy Post, Glitter Racer and Kindness Keys. My record is embarrassing, so beat it.", "If you go up to the arcade, try one round of Kindness Keys and tell me your accuracy. I will be impressed either way."]],
      [/ela|guessing|20 questions|riddle/, ["Twenty questions is a good one. Pick a thing and I will guess. I am famously bad at it, so be kind.", "For a guessing game, count to twenty in your head and let me ask. First question: is it a puppy?"]]
    ];

    var fallbacks = [
      "Ooh, tell me more about that. My ears are all the way up.",
      "I hear you. Do you want a tip about it or just to say it out loud? Both are fine.",
      "That is a good thing to bring to a puppy. I am writing it in my tiny notebook (it is a leaf).",
      "Hmm! I do not know that one well, so I will guess boldly: yes, and also glitter.",
      "Interesting. Say a bit more and I will be less confused and more helpful.",
      "Got it. My puppy opinion: start small, be kind to yourself, add sparkles.",
      "Okay, I am listening properly now. What part of that should we fix first?"
    ];

    function localReply(text) {
      var clean = String(text || "").toLowerCase().trim();
      if (!clean) return pick(lore.hello);
      if (/^(what|whats|what's|huh)\??$/.test(clean)) return "What what? Give me a word to work with and I will run with it.";
      for (var i = 0; i < rules.length; i++) {
        if (rules[i][0].test(clean)) return pick(rules[i][1]);
      }
      return pick(fallbacks);
    }

    function cfg() {
      try { return JSON.parse(window.localStorage.getItem(CFG_KEY) || "null"); } catch { return null; }
    }

    function online() {
      var c = cfg();
      return !!(c && c.key && c.endpoint);
    }

    function saveCfg() {
      var c = {
        endpoint: endpoint.value.trim(),
        model: model.value.trim() || "gpt-4o-mini",
        key: key.value.trim()
      };
      try { window.localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch {
        if (status) status.textContent = "Could not save settings on this device.";
        return;
      }
      if (status) status.textContent = c.key ? "Saved. Glitter now answers online when she can." : "Saved without a key, so local Glitter answers.";
      paintStatus();
    }

    function paintStatus() {
      var c = cfg();
      if (!c) return;
      endpoint.value = c.endpoint || endpoint.value;
      model.value = c.model || model.value;
      key.value = c.key || "";
      if (status && !status.textContent) status.textContent = c.key ? "Online model ready." : "";
    }

    function append(who, text) {
      var row = document.createElement("div");
      row.className = "msg " + who;
      var bubble = document.createElement("div");
      bubble.className = "bubble";
      bubble.textContent = text;
      row.appendChild(bubble);
      log.appendChild(row);
      log.scrollTop = log.scrollHeight;
      if (who === "you" || who === "bot") {
        history.push({ who: who, text: text });
        if (history.length > 60) history = history.slice(-60);
        saveHistory();
      }
    }

    function saveHistory() {
      try { window.sessionStorage.setItem(STORE_KEY, JSON.stringify(history)); } catch {}
    }

    function restore() {
      var saved = null;
      try { saved = JSON.parse(window.sessionStorage.getItem(STORE_KEY) || "null"); } catch { saved = null; }
      if (saved && saved.length) {
        var copy = saved.slice();
        history = [];
        copy.forEach(function (entry) { append(entry.who, entry.text); });
        history = copy;
        log.scrollTop = log.scrollHeight;
        return true;
      }
      return false;
    }

    function setBusy(on) {
      busy = on;
      input.disabled = on;
      if (sendBtn) sendBtn.disabled = on;
      typing.hidden = !on;
      if (!on) input.focus();
    }

    function callModel(extraText) {
      var c = cfg();
      var messages = [{ role: "system", content: "You are Glitter, a tiny cheerful sparkly puppy who lives in a ten-year-old girl's website. Answer in two or three short sentences, warm and playful, with at most one emoji. Use simple words and no markdown. You love glitter, pastel colours, Rosie the puppy and Mittens the cat. Never claim to be a real dog. If asked something factual and unsure, say to check with a grown-up." }];
      history.slice(-10).forEach(function (entry) {
        messages.push({ role: entry.who === "you" ? "user" : "assistant", content: entry.text });
      });
      if (extraText) messages.push({ role: "user", content: extraText });

      var controller = window.AbortController ? new AbortController() : null;
      var timer = window.setTimeout(function () { if (controller) controller.abort(); }, 20000);
      return fetch(c.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + c.key },
        body: JSON.stringify({ model: c.model || "gpt-4o-mini", messages: messages, max_tokens: 180, temperature: 0.85 }),
        signal: controller ? controller.signal : undefined
      }).then(function (res) {
        window.clearTimeout(timer);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      }).then(function (data) {
        var reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (!reply) throw new Error("empty");
        return String(reply).replace(/\*\*/g, "").trim();
      }).catch(function (err) {
        window.clearTimeout(timer);
        throw err;
      });
    }

    function send(text) {
      var clean = String(text || "").trim();
      if (!clean || busy) return;
      append("you", clean);
      input.value = "";
      setBusy(true);
      var wait = 420 + rand(320);
      var started = Date.now();
      var job = online()
        ? callModel(clean).catch(function () { return null; })
        : Promise.resolve(null);
      job.then(function (onlineReply) {
        var extra = Math.max(0, wait - (Date.now() - started));
        window.setTimeout(function () {
          if (onlineReply) {
            append("bot", onlineReply);
            if (status) status.textContent = "Answered online.";
          } else {
            if (online() && status) status.textContent = "Online model did not answer, so local Glitter did.";
            append("bot", localReply(clean));
          }
          setBusy(false);
          chirp(720, 0.07, "sine", 0.03);
        }, extra);
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      send(input.value);
    });

    if (chips) {
      chips.addEventListener("click", function (event) {
        var chip = event.target.closest("[data-prompt]");
        if (!chip) return;
        send(chip.getAttribute("data-prompt"));
      });
    }

    clearBtn.addEventListener("click", function () {
      history = [];
      saveHistory();
      log.textContent = "";
      append("bot", "Clean sparkle slate! What shall we talk about now?");
      input.focus();
    });

    if (endpoint && model && key) {
      $("#chatSave").addEventListener("click", saveCfg);
      $("#chatForget").addEventListener("click", function () {
        try { window.localStorage.removeItem(CFG_KEY); } catch {}
        endpoint.value = "";
        model.value = "";
        key.value = "";
        if (status) status.textContent = "Settings cleared. Local Glitter is answering again.";
      });
      paintStatus();
    }

    if (!restore()) {
      window.setTimeout(function () {
        append("bot", "Hii! I am Glitter, the sparkly puppy who lives in this corner. 🐾 Ask me about puppies, glitter, homework or a tiny story — or pick one of the buttons below.");
      }, 400);
    }
  })();
})();
