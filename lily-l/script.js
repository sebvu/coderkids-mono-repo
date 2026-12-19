/* Lily's Build Lab */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    },
  };

  /* ---------------------------------------------------------------- theme */

  const root = document.documentElement;
  const themeBtn = $("#themeToggle");
  const metaScheme = document.querySelector('meta[name="color-scheme"]');

  function isDark() {
    const t = root.dataset.theme;
    if (t === "dark") return true;
    if (t === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function paintTheme() {
    const dark = isDark();
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }

  themeBtn.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.dataset.theme = next;
    metaScheme.content = next;
    store.set("lily-theme", next);
    paintTheme();
  });

  paintTheme();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!root.dataset.theme) paintTheme();
  });

  /* ---------------------------------------------------------------- music */

  const musicBtn = $("#musicToggle");
  const nowPlaying = $("#nowPlaying");
  const ambient = new Audio("./media/music.mp3");
  ambient.loop = true;
  ambient.preload = "metadata";
  ambient.hidden = true;
  document.body.append(ambient);
  let musicOn = false;

  function paintMusic() {
    musicBtn.setAttribute("aria-pressed", String(musicOn));
    musicBtn.setAttribute("aria-label", musicOn ? "Pause music" : "Play music");
    nowPlaying.hidden = !musicOn;
  }

  function playMusic() {
    ambient.play().then(() => {
      musicOn = true;
      paintMusic();
      store.set("lily-music", true);
    }).catch(() => {
      musicOn = false;
      paintMusic();
    });
  }

  function pauseMusic() {
    ambient.pause();
    musicOn = false;
    paintMusic();
    store.set("lily-music", false);
  }

  musicBtn.addEventListener("click", () => {
    if (musicOn) pauseMusic();
    else playMusic();
  });
  paintMusic();

  /* -------------------------------------------------------------- lightbox */

  const lightbox = $("#lightbox");
  const lightboxImg = $("#lightboxImg");
  const lightboxCap = $("#lightboxCaption");

  $$(".zoom").forEach((btn) => {
    btn.addEventListener("click", () => {
      const img = $("img", btn);
      lightboxImg.src = btn.dataset.full;
      lightboxImg.alt = img ? img.alt : "";
      lightboxCap.textContent = btn.dataset.caption || "";
      if (typeof lightbox.showModal === "function") lightbox.showModal();
      else lightbox.setAttribute("open", "");
    });
  });

  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) lightbox.close();
  });

  /* ---------------------------------------------------------- learning lab */

  const teacherSay = $("#teacherSay");
  const teachers = {
    owl: { name: "Professor Owl", line: "“Books open, brain on. Let’s be brilliant.”" },
    cat: { name: "Captain Cat", line: "“Sharp pencils, sharp claws. Go on then.”" },
    penguin: { name: "Dr. Penguin", line: "“Cool heads only. Science says so.”" },
    axolotl: { name: "Coach Axolotl", line: "“If you lose a leg, grow another. Same with answers.”" },
  };
  let teacher = "owl";

  $$(".teacher").forEach((btn) => {
    btn.addEventListener("click", () => {
      teacher = btn.dataset.teacher;
      $$(".teacher").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-selected", on);
        b.setAttribute("aria-pressed", String(on));
      });
      teacherSay.textContent = teachers[teacher].line;
    });
  });

  const facts = [
    "Axolotls can regrow a lost leg, and even part of their heart.",
    "Octopuses have three hearts and blue blood.",
    "A group of flamingos is called a flamboyance.",
    "Bananas are berries. Strawberries are not.",
    "Honeybees can recognise human faces.",
    "Some turtles can breathe through their skin.",
    "The Moon drifts about 3.8 cm further from Earth every year.",
    "Olympus Mons on Mars is about 22 km tall — nearly 2.5 Everests.",
    "A panda’s wrist bone works like a thumb for holding bamboo.",
    "Zellige tiles are cut by hand, one small piece at a time.",
    "Penguins can’t fly, but they can swim at 35 km/h.",
    "The Sahara is about the size of the whole United States.",
  ];

  function dayIndex() {
    const start = new Date(new Date().getFullYear(), 0, 0);
    return Math.floor((Date.now() - start.getTime()) / 86400000) % facts.length;
  }

  const factText = $("#factText");
  factText.textContent = facts[dayIndex()];
  $("#newFact").addEventListener("click", () => {
    let next = Math.floor(Math.random() * facts.length);
    if (facts[next] === factText.textContent) next = (next + 1) % facts.length;
    factText.textContent = facts[next];
  });

  const stickerShelf = $("#stickerShelf");
  let stickers = store.get("lily-stickers", []);

  function paintStickers() {
    stickerShelf.innerHTML = "";
    stickers.forEach((emoji) => {
      const s = document.createElement("span");
      s.className = "sticker";
      s.textContent = emoji;
      s.setAttribute("aria-label", "Sticker: " + emoji);
      stickerShelf.append(s);
    });
    if (!stickers.length) {
      const p = document.createElement("span");
      p.className = "muted";
      p.style.fontSize = ".78rem";
      p.textContent = "Nothing yet — play a game.";
      stickerShelf.append(p);
    }
  }

  function awardSticker() {
    const emoji = pick(["⭐", "🌟", "🎖️", "🦉", "🐼", "🤖", "🍀", "🏆"]);
    stickers.push(emoji);
    stickers = stickers.slice(-24);
    store.set("lily-stickers", stickers);
    paintStickers();
  }

  $("#clearStickers").addEventListener("click", () => {
    stickers = [];
    store.set("lily-stickers", stickers);
    paintStickers();
  });
  paintStickers();

  /* --- mini game engine --- */

  const spellingBank = [
    { word: "adventure", wrong: ["adventer", "adventrue"] },
    { word: "beautiful", wrong: ["beutiful", "beautifull"] },
    { word: "different", wrong: ["diferent", "diffrent"] },
    { word: "knowledge", wrong: ["knowlege", "knoledge"] },
    { word: "remember", wrong: ["remembr", "rember"] },
    { word: "discover", wrong: ["discuver", "discoverr"] },
    { word: "bamboo", wrong: ["bambu", "bambo"] },
    { word: "neighbour", wrong: ["neighbor", "neigbour"] },
    { word: "treasure", wrong: ["tresure", "treashure"] },
    { word: "enormous", wrong: ["enourmous", "enormus"] },
  ];

  const readingBank = [
    {
      text: "Pip hid bamboo sticks under towels and behind floats. Ellie sprayed gentle hints with her trunk. The turtles checked the flowerpots. Soon every animal was laughing.",
      q: "What is this part of the story mostly about?",
      options: ["The animals search together", "Pip breaks the diving board", "The snacks float away", "Ellie goes home"],
      answer: 0,
    },
    {
      text: "The robot read a book on Mars. The penguins in the story built a snow-machine, then painted the red desert white. The robot turned the page and beeped happily.",
      q: "Why did the penguins paint the desert?",
      options: ["To hide from the robot", "To make it snow", "To make it look white", "To sell the paint"],
      answer: 2,
    },
    {
      text: "Nia wanted to swing at the ball, but she waited. She watched the ball come closer. When it crossed the yellow zone, she swung hard. The bat cracked and the ball flew.",
      q: "What did Nia do first?",
      options: ["She swung hard", "She dropped the bat", "She watched and waited", "She ran to first base"],
      answer: 2,
    },
    {
      text: "The medersa had a fountain in the middle. Students washed there before lessons, then sat under the arches with their books. The walls were covered in tiny cut tiles.",
      q: "What was the fountain used for?",
      options: ["Washing before lessons", "Filling water balloons", "Cooling the tiles", "Feeding the birds"],
      answer: 0,
    },
    {
      text: "A smoothie needs something cold. Ice makes it thick and bright. Without ice it is just sad juice in a cup. The blender bot refuses to blend sad juice.",
      q: "What does the blender bot need?",
      options: ["A new cup", "Ice", "More juice", "A nap"],
      answer: 1,
    },
    {
      text: "Pip thought he had to be the main attraction. After his giant splash, he learned something better: the party was not about one star. It was about everyone having fun together.",
      q: "What did Pip learn?",
      options: ["Pandas can’t swim", "Splashing is bad", "Everyone should have fun together", "Parties need a star"],
      answer: 2,
    },
  ];

  function mathItem() {
    const type = pick(["mult", "div", "add", "word"]);
    let prompt = "";
    let answer = 0;
    if (type === "mult") {
      const a = 6 + Math.floor(Math.random() * 7);
      const b = 3 + Math.floor(Math.random() * 6);
      answer = a * b;
      prompt = `What is ${a} × ${b}?`;
    } else if (type === "div") {
      const b = 2 + Math.floor(Math.random() * 8);
      const answerValue = 4 + Math.floor(Math.random() * 9);
      const a = b * answerValue;
      answer = answerValue;
      prompt = `What is ${a} ÷ ${b}?`;
    } else if (type === "add") {
      const a = 120 + Math.floor(Math.random() * 780);
      const b = 110 + Math.floor(Math.random() * 680);
      answer = a + b;
      prompt = `What is ${a} + ${b}?`;
    } else {
      const rows = 3 + Math.floor(Math.random() * 5);
      const each = 4 + Math.floor(Math.random() * 5);
      answer = rows * each;
      prompt = `A farmer has ${rows} rows of trees. Each row has ${each} trees. How many trees altogether?`;
    }
    const distractors = [];
    for (const offset of [10, -10, 1, -1, 2, -2, 5, -5]) {
      const candidate = answer + offset;
      if (candidate > 0 && candidate !== answer && !distractors.includes(candidate)) {
        distractors.push(candidate);
      }
      if (distractors.length === 3) break;
    }
    const options = shuffle([answer, ...distractors]);
    return { prompt, options, answer: options.indexOf(answer), passage: false };
  }

  function spellingItem() {
    const item = pick(spellingBank);
    const options = shuffle([item.word, ...item.wrong]);
    return {
      prompt: `Which spelling is correct?`,
      options,
      answer: options.indexOf(item.word),
      passage: false,
    };
  }

  function readingItem() {
    const item = pick(readingBank);
    return {
      prompt: item.q,
      options: item.options,
      answer: item.answer,
      passage: item.text,
    };
  }

  const gameMakers = { math: mathItem, spelling: spellingItem, reading: readingItem };
  const games = {};

  $$(".game-card").forEach((card) => {
    const key = card.dataset.game;
    games[key] = { round: 0, done: 0, locked: false, item: null };
    const prompt = $("[data-prompt]", card);
    const choices = $("[data-choices]", card);
    const feedback = $("[data-feedback]", card);
    const progress = $("[data-progress]", card);
    const startBtn = $("[data-start]", card);

    function nextRound() {
      const state = games[key];
      if (state.round >= 3) {
        feedback.textContent = "🏅 Three of three. Sticker earned!";
        feedback.className = "game-feedback ok";
        progress.textContent = "3 / 3";
        prompt.className = "game-prompt";
        prompt.textContent = `Nice work, says ${teachers[teacher].name}.`;
        choices.innerHTML = "";
        if (!state.awarded) {
          state.awarded = true;
          awardSticker();
        }
        startBtn.textContent = "Play again";
        startBtn.hidden = false;
        return;
      }
      state.item = gameMakers[key]();
      state.locked = false;
      prompt.className = "game-prompt" + (state.item.passage ? " passage" : "");
      prompt.textContent = state.item.passage
        ? state.item.passage + " — " + state.item.prompt
        : state.item.prompt;
      choices.innerHTML = "";
      state.item.options.forEach((opt, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "choice";
        b.textContent = opt;
        b.addEventListener("click", () => answer(i));
        choices.append(b);
      });
      progress.textContent = `${state.round} / 3`;
      feedback.textContent = "";
      feedback.className = "game-feedback";
    }

    function answer(index) {
      const state = games[key];
      if (state.locked || !state.item) return;
      state.locked = true;
      const buttons = $$(".choice", choices);
      const right = state.item.answer;
      buttons.forEach((b, i) => {
        b.disabled = true;
        if (i === right) b.classList.add("is-right");
        else if (i === index) b.classList.add("is-wrong");
      });
      if (index === right) {
        state.done += 1;
        feedback.textContent = pick([
          `✅ Yes! ${teachers[teacher].name} does a little dance.`,
          "✅ Exactly right.",
          "✅ Correct. The bamboo straw is yours.",
        ]);
        feedback.className = "game-feedback ok";
      } else {
        feedback.textContent = `❌ Not quite. The answer is “${state.item.options[right]}”.`;
        feedback.className = "game-feedback no";
      }
      state.round += 1;
      progress.textContent = `${state.round} / 3`;
      window.setTimeout(nextRound, 1100);
    }

    startBtn.addEventListener("click", () => {
      const state = games[key];
      state.round = 0;
      state.done = 0;
      state.awarded = false;
      startBtn.hidden = true;
      nextRound();
    });
  });

  /* ----------------------------------------------------------- robot builder */

  const COLS = 9;
  const ROWS = 7;
  const DIRS = [
    { x: 0, y: -1, face: 0 },
    { x: 1, y: 0, face: 90 },
    { x: 0, y: 1, face: 180 },
    { x: -1, y: 0, face: 270 },
  ];

  const levels = [
    {
      start: [1, 1, 1],
      battery: [6, 1],
      walls: [],
      hint: "Straight line. Add five MOVE blocks, then GRAB.",
    },
    {
      start: [2, 5, 1],
      battery: [7, 2],
      walls: [[3, 4], [4, 4], [5, 4], [7, 4]],
      hint: "The wall has a gap. Go right, turn, then up.",
    },
    {
      start: [1, 1, 1],
      battery: [8, 6],
      walls: [[4, 1], [4, 2], [4, 3], [5, 3], [6, 3], [2, 5], [3, 5], [6, 5], [7, 5]],
      hint: "Long way round: right, down, right, down, right.",
    },
  ];

  const grid = $("#botGrid");
  const programList = $("#programList");
  const programEmpty = $("#programEmpty");
  const cmdCount = $("#cmdCount");
  const boardStatus = $("#boardStatus");
  const levelNum = $("#levelNum");
  const levelHint = levels[0].hint;

  let level = 0;
  let robot = { x: 0, y: 0, dir: 1, carrying: false };
  let program = [];
  let running = false;
  let runToken = 0;

  function isWall(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
    return levels[level].walls.some(([wx, wy]) => wx === x && wy === y);
  }

  function drawGrid() {
    grid.innerHTML = "";
    const [bx, by] = levels[level].battery;
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.setAttribute("role", "gridcell");
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        if (isWall(x, y)) {
          cell.classList.add("wall");
          cell.setAttribute("aria-label", "Wall");
        }
        if (x === bx && y === by && !robot.carrying) {
          cell.classList.add("batt");
          cell.textContent = "🔋";
          cell.setAttribute("aria-label", "Battery");
        }
        if (x === robot.x && y === robot.y) {
          cell.classList.add("bot");
          cell.dataset.face = String(DIRS[robot.dir].face);
          cell.setAttribute("aria-label", "Pip-2, facing " + ["north", "east", "south", "west"][robot.dir]);
        }
        grid.append(cell);
      }
    }
  }

  function setStatus(text) {
    boardStatus.textContent = text;
  }

  function drawProgram() {
    programList.innerHTML = "";
    program.forEach((cmd, i) => {
      const li = document.createElement("li");
      const labels = { move: "MOVE ↑", left: "TURN LEFT ↺", right: "TURN RIGHT ↻", grab: "GRAB ⚡" };
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = String(i + 1);
      const label = document.createElement("span");
      label.textContent = labels[cmd];
      li.append(num, label);
      const mini = document.createElement("span");
      mini.className = "mini";
      const up = document.createElement("button");
      up.type = "button";
      up.textContent = "↑";
      up.setAttribute("aria-label", `Move command ${i + 1} earlier`);
      up.addEventListener("click", () => {
        if (i === 0) return;
        [program[i - 1], program[i]] = [program[i], program[i - 1]];
        drawProgram();
      });
      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "✕";
      del.setAttribute("aria-label", `Remove command ${i + 1}`);
      del.addEventListener("click", () => {
        program.splice(i, 1);
        drawProgram();
      });
      mini.append(up, del);
      li.append(mini);
      programList.append(li);
    });
    programEmpty.hidden = program.length > 0;
    cmdCount.textContent = String(program.length);
  }

  function addCommand(cmd) {
    if (running) return;
    program.push(cmd);
    drawProgram();
    setStatus("Command added. Press RUN.");
  }

  function resetLevel(newLevel = level, announce = true) {
    runToken += 1;
    running = false;
    level = newLevel;
    const [x, y, dir] = levels[level].start;
    robot = { x, y, dir, carrying: false };
    program = [];
    levelNum.textContent = String(level + 1);
    drawGrid();
    drawProgram();
    setStatus(announce ? levels[level].hint : "Ready.");
  }

  function clearRunning() {
    $$(".program li.running").forEach((li) => li.classList.remove("running"));
  }

  function finishWin() {
    running = false;
    robot.carrying = true;
    clearRunning();
    drawGrid();
    awardSticker();
    setStatus("⚡ Battery grabbed! Level clear. Loading the next one…");
    if (level < levels.length - 1) {
      setTimeout(() => resetLevel(level + 1), 1500);
    } else {
      setTimeout(() => {
        setStatus("🏆 All three levels done. You are an official robot coder.");
      }, 1200);
    }
  }

  async function run() {
    if (running) return;
    if (!program.length) {
      setStatus("Your program is empty. Add a block first.");
      return;
    }
    running = true;
    const token = ++runToken;
    let bumper = true;
    setStatus("Running your program…");
    for (let i = 0; i < program.length; i += 1) {
      if (token !== runToken) return;
      const cmd = program[i];
      const row = programList.children[i];
      if (row) row.classList.add("running");
      await new Promise((r) => setTimeout(r, 330));
      if (token !== runToken) return;

      if (cmd === "left") robot.dir = (robot.dir + 3) % 4;
      else if (cmd === "right") robot.dir = (robot.dir + 1) % 4;
      else if (cmd === "grab") {
        const [bx, by] = levels[level].battery;
        if (robot.x === bx && robot.y === by) {
          finishWin();
          return;
        }
        setStatus("Nothing to grab here. Stand on the battery.");
      } else if (cmd === "move") {
        const d = DIRS[robot.dir];
        const nx = robot.x + d.x;
        const ny = robot.y + d.y;
        if (isWall(nx, ny)) {
          drawGrid();
          const cell = grid.querySelector(`[data-x="${robot.x}"][data-y="${robot.y}"]`);
          if (cell) cell.classList.add("bump");
          setStatus(`Bump! A wall at command ${i + 1}.`);
          bumper = false;
          break;
        }
        robot.x = nx;
        robot.y = ny;
      }
      drawGrid();
      if (row) row.classList.remove("running");
    }
    running = false;
    clearRunning();
    if (bumper) {
      const [bx, by] = levels[level].battery;
      if (robot.x === bx && robot.y === by) setStatus("On the battery — add GRAB as the last block.");
      else setStatus("Program finished. Not there yet — adjust and run again.");
    }
  }

  function step() {
    if (running) return;
    if (!program.length) {
      setStatus("Add a block to step through.");
      return;
    }
    const token = ++runToken;
    running = true;
    const cmd = program[0];
    program.shift();
    drawProgram();
    if (cmd === "left") robot.dir = (robot.dir + 3) % 4;
    else if (cmd === "right") robot.dir = (robot.dir + 1) % 4;
    else if (cmd === "grab") {
      const [bx, by] = levels[level].battery;
      if (robot.x === bx && robot.y === by) {
        finishWin();
        return;
      }
      setStatus("Nothing to grab here.");
    } else {
      const d = DIRS[robot.dir];
      const nx = robot.x + d.x;
      const ny = robot.y + d.y;
      if (isWall(nx, ny)) setStatus("Bump! Wall ahead.");
      else {
        robot.x = nx;
        robot.y = ny;
      }
    }
    drawGrid();
    drawProgram();
    running = false;
    if (token !== runToken) return;
    const [bx, by] = levels[level].battery;
    if (robot.x === bx && robot.y === by && !program.some((c) => c === "grab")) {
      setStatus("On the battery — add GRAB.");
    }
  }

  $$(".block").forEach((btn) => {
    btn.addEventListener("click", () => addCommand(btn.dataset.cmd));
    btn.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("text/plain", btn.dataset.cmd);
      e.dataTransfer.effectAllowed = "copy";
    });
  });

  programList.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });
  programList.addEventListener("drop", (e) => {
    e.preventDefault();
    const cmd = e.dataTransfer.getData("text/plain");
    if (["move", "left", "right", "grab"].includes(cmd)) addCommand(cmd);
  });

  $("#runProgram").addEventListener("click", run);
  $("#stepProgram").addEventListener("click", step);
  $("#resetLevel").addEventListener("click", () => resetLevel());
  $("#clearProgram").addEventListener("click", () => {
    if (running) return;
    program = [];
    drawProgram();
    setStatus("Code cleared.");
  });

  document.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (["input", "textarea", "select"].includes(tag)) return;
    const robotSection = $("#robot");
    const rect = robotSection.getBoundingClientRect();
    const visible = rect.top < window.innerHeight * 0.7 && rect.bottom > window.innerHeight * 0.3;
    if (!visible) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const map = { m: "move", l: "left", r: "right", g: "grab" };
    if (map[e.key.toLowerCase()]) {
      e.preventDefault();
      addCommand(map[e.key.toLowerCase()]);
    } else if (e.key === "Enter" && tag !== "button") {
      e.preventDefault();
      run();
    }
  });

  drawProgram();
  resetLevel(0, true);

  /* --------------------------------------------------------------- softball */

  const lane = $("#lane");
  const pitch = $("#pitch");
  const swingBtn = $("#swingBtn");
  const startInning = $("#startInning");
  const swingCall = $("#swingCall");
  const cheer = $("#cheer");
  const runScore = $("#runScore");
  const strikeDots = $("#strikeDots");
  const bestScore = $("#bestScore");

  let ball = { live: false, start: 0, y: -1, raf: 0 };
  let strikes = 0;
  let score = 0;
  let best = store.get("lily-best", 0);
  let pitchSpeed = 1.9;
  bestScore.textContent = String(best);

  function paintScore() {
    runScore.textContent = String(score);
    strikeDots.textContent = "● ".repeat(strikes) + "○ ".repeat(3 - strikes);
    strikeDots.setAttribute("aria-label", `${strikes} strike${strikes === 1 ? "" : "s"}`);
    strikeDots.style.color = strikes ? "#ff8a3d" : "";
    if (score > best) {
      best = score;
      bestScore.textContent = String(best);
      store.set("lily-best", best);
    }
  }

  let nextTimer = 0;
  let pitchTimer = 0;

  function clearTimers() {
    window.clearTimeout(nextTimer);
    window.clearTimeout(pitchTimer);
    nextTimer = 0;
    pitchTimer = 0;
  }

  function zoneCentre() {
    return lane.clientHeight * 0.69 - pitch.offsetTop - pitch.offsetHeight / 2;
  }

  function newPitch() {
    if (strikes >= 3) return;
    clearTimers();
    ball.live = true;
    ball.start = performance.now();
    pitch.style.transform = "translate(-50%, 0)";
    pitch.style.opacity = "1";
    pitch.classList.remove("hit");
    pitchSpeed = 1.55 + Math.random() * 1.1;
    let last = performance.now();
    ball.y = 0;

    function frame(now) {
      if (!ball.live) return;
      const dt = Math.min(now - last, 60);
      last = now;
      ball.y += (lane.clientHeight * 1.2 * dt) / (pitchSpeed * 1000);
      pitch.style.transform = `translate(-50%, ${ball.y}px)`;
      if (ball.y > lane.clientHeight + 30) {
        ball.live = false;
        strike("MISSED! That one got past you.");
        return;
      }
      ball.raf = requestAnimationFrame(frame);
    }
    ball.raf = requestAnimationFrame(frame);
  }

  function strike(text) {
    ball.live = false;
    cancelAnimationFrame(ball.raf);
    clearTimers();
    strikes += 1;
    paintScore();
    swingCall.textContent = text;
    pitch.classList.remove("hit");
    if (strikes >= 3) {
      swingCall.textContent = "OUT! Three strikes. Press NEW INNING to bat again.";
      cheer.textContent = score > 0 ? `You scored ${score} run${score === 1 ? "" : "s"}.` : "Good eye. Next time.";
      swingBtn.disabled = true;
      return;
    }
    nextTimer = window.setTimeout(() => {
      if (strikes < 3) {
        swingCall.textContent = "Next pitch coming…";
        pitchTimer = window.setTimeout(newPitch, 550);
      }
    }, 700);
  }

  function swing() {
    if (strikes >= 3) return;
    if (!ball.live) {
      if (!ball.start) {
        swingCall.textContent = "Here comes the first pitch…";
        newPitch();
      }
      return;
    }
    ball.live = false;
    cancelAnimationFrame(ball.raf);
    const dist = Math.abs(ball.y - zoneCentre());
    const h = lane.clientHeight;
    pitch.classList.add("hit");
    if (dist < h * 0.035) {
      score += 4;
      cheer.textContent = "HOME RUN! That one is still going.";
      swingCall.textContent = "💥 Crushed it! 4 runs.";
      paintScore();
      nextAfterSwing();
    } else if (dist < h * 0.08) {
      score += 2;
      cheer.textContent = "Double off the wall!";
      swingCall.textContent = "🔥 Two runs.";
      paintScore();
      nextAfterSwing();
    } else if (dist < h * 0.13) {
      score += 1;
      cheer.textContent = "Little blooper — it drops in.";
      swingCall.textContent = "✅ One run.";
      paintScore();
      nextAfterSwing();
    } else if (dist < h * 0.19) {
      cheer.textContent = "Foul tip.";
      strike("Foul ball. That counts as a strike.");
    } else {
      cheer.textContent = "Way off the timing.";
      strike("SWING AND A MISS.");
    }
  }

  function nextAfterSwing() {
    clearTimers();
    nextTimer = window.setTimeout(() => {
      if (strikes >= 3) return;
      swingCall.textContent = "Next pitch coming…";
      pitchTimer = window.setTimeout(newPitch, 600);
    }, 700);
  }

  function newInning() {
    ball.live = false;
    cancelAnimationFrame(ball.raf);
    clearTimers();
    ball.start = 0;
    strikes = 0;
    score = 0;
    cheer.textContent = "";
    swingBtn.disabled = false;
    paintScore();
    pitch.classList.remove("hit");
    pitch.style.transform = "translate(-50%, -20px)";
    swingCall.textContent = "New inning. Press SWING or SPACE to see a pitch.";
  }

  swingBtn.addEventListener("click", swing);
  startInning.addEventListener("click", newInning);
  lane.addEventListener("click", swing);

  document.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.code !== "Space") return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "button" || tag === "input" || tag === "a") return;
    const rect = lane.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) return;
    e.preventDefault();
    swing();
  });

  pitch.style.transform = "translate(-50%, -20px)";

  /* --------------------------------------------------------------- smoothies */

  const blendForm = $("#blendForm");
  const blendWarn = $("#blendWarn");
  const blendName = $("#blendName");
  const jar = $("#jar");
  const saveFave = $("#saveFave");
  const faveList = $("#faveList");
  const faveEmpty = $("#faveEmpty");
  let currentBlend = "";
  let faves = store.get("lily-faves", []);

  const adjectives = ["Sunny", "Turbo", "Bamboo", "Starlight", "Electric", "Mossy", "Puddle", "Rocket"];
  const colours = {
    strawberry: "#ff8fb1",
    mango: "#ffb347",
    blueberry: "#7d8bff",
    banana: "#ffe28a",
    kiwi: "#8bcf6a",
    pineapple: "#ffe14d",
    peach: "#ffbf9b",
    spinach: "#4faf6a",
  };

  function paintFaves() {
    faveList.innerHTML = "";
    faves.forEach((name, i) => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.textContent = name;
      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "✕";
      del.setAttribute("aria-label", `Remove ${name}`);
      del.addEventListener("click", () => {
        faves.splice(i, 1);
        store.set("lily-faves", faves);
        paintFaves();
      });
      li.append(span, del);
      faveList.append(li);
    });
    faveEmpty.hidden = faves.length > 0;
  }

  paintFaves();

  blendForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const fruits = $$('input[name="fruit"]:checked', blendForm).map((i) => i.value);
    const ice = $('input[name="ice"]:checked', blendForm).value;
    if (!fruits.length) {
      blendWarn.textContent = "Pick at least one fruit. The bot needs something to blend.";
      blendName.textContent = "Empty cup. Sad.";
      return;
    }
    blendWarn.textContent = "";
    const adjective = pick(adjectives);
    const fruitNames = fruits.map((f) => f[0].toUpperCase() + f.slice(1));
    currentBlend = `${adjective} ${fruitNames.join(" + ")} ${ice === "snow" ? "Snowstorm" : ice === "crushed" ? "Crush" : "Chiller"} Smoothie`;
    blendName.textContent = "🧪 " + currentBlend;
    jar.style.background = `linear-gradient(180deg, transparent 0 26%, ${fruits.map((f) => colours[f]).join(", ")})`;
    jar.innerHTML = "";
    const jarSpan = document.createElement("span");
    jarSpan.textContent = fruits.map((f) => ({ strawberry: "🍓", mango: "🥭", blueberry: "🫐", banana: "🍌", kiwi: "🥝", pineapple: "🍍", peach: "🍑", spinach: "🥬" }[f])).join(" ") + " " + (ice === "snow" ? "❄️" : "🧊");
    jar.append(jarSpan);
    jar.classList.remove("blended");
    void jar.offsetWidth;
    jar.classList.add("blended");
    saveFave.hidden = false;
    blendWarn.textContent = "";
  });

  saveFave.addEventListener("click", () => {
    if (!currentBlend) return;
    if (faves.includes(currentBlend)) {
      blendWarn.textContent = "That one is already on the shelf.";
      return;
    }
    faves.push(currentBlend);
    faves = faves.slice(-8);
    store.set("lily-faves", faves);
    paintFaves();
    blendWarn.textContent = "Saved to the favourite shelf.";
    saveFave.hidden = true;
  });

  /* -------------------------------------------------------------- christmas */

  const xmasBtn = $("#xmasToggle");
  const xmasState = $("#xmasState");

  function paintXmas() {
    const on = root.classList.contains("xmas");
    xmasBtn.setAttribute("aria-pressed", String(on));
    xmasState.textContent = on ? "Decorations are ON. The lab is glowing." : "Decorations are off.";
  }

  xmasBtn.addEventListener("click", () => {
    const on = root.classList.toggle("xmas");
    store.set("lily-xmas", on ? "on" : "off");
    paintXmas();
  });
  paintXmas();

  /* -------------------------------------------------------------- colouring */

  let colour = "#ffd23f";
  let eraser = false;
  const fillables = $$(".fillable");
  const defaults = new Map(fillables.map((el) => [el, el.getAttribute("fill") || "#fdf8e7"]));

  $$(".swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = btn.dataset.colour;
      eraser = value === "eraser";
      if (!eraser) colour = value;
      $$(".swatch").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    });
  });

  fillables.forEach((el) => {
    el.addEventListener("click", () => {
      if (eraser) el.setAttribute("fill", defaults.get(el));
      else el.setAttribute("fill", colour);
    });
  });

  function activeSvg() {
    return $(".sheet:not([hidden]) .colouring-svg");
  }

  $("#resetArt").addEventListener("click", () => {
    const svg = activeSvg();
    $$(".fillable", svg).forEach((el) => el.setAttribute("fill", defaults.get(el)));
  });

  $("#printArt").addEventListener("click", () => window.print());

  $("#saveArt").addEventListener("click", () => {
    const svg = activeSvg();
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", "840");
    clone.setAttribute("height", "920");
    const data = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([data], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 840;
      canvas.height = 920;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fdf8e7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((png) => {
        if (!png) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(png);
        a.download = "lily-robot-colouring.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, "image/png");
    };
    img.src = url;
  });

  const tabs = $$('[role="tab"]');
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => activateTab(i));
    tab.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      let next = i;
      if (e.key === "ArrowLeft") next = (i + tabs.length - 1) % tabs.length;
      if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
      if (e.key === "Home") next = 0;
      if (e.key === "End") next = tabs.length - 1;
      activateTab(next);
      tabs[next].focus();
    });
  });

  function activateTab(index) {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      panel.hidden = !on;
    });
  }

  /* ------------------------------------------------- startup niceties */

  if (store.get("lily-music", false)) {
    const startMusic = () => {
      ambient.play().then(() => {
        musicOn = true;
        paintMusic();
      }).catch(() => {});
      document.removeEventListener("pointerdown", startMusic);
      document.removeEventListener("keydown", startMusic);
    };
    document.addEventListener("pointerdown", startMusic, { once: true });
    document.addEventListener("keydown", startMusic, { once: true });
  }

  // announce the level hint on first view of the builder
  setStatus(levelHint);
})();