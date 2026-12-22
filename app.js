/* Garden Gate Puzzles — Daily 3-Minute Large Print Word Search */
(function () {
  "use strict";

  const STORAGE_KEY = "ggp_daily_puzzle_v1";

  // DOM elements
  const elDate = document.getElementById("puzzle-date");
  const elTitle = document.getElementById("puzzle-title");
  const elGrid = document.getElementById("puzzle-grid");
  const elWordList = document.getElementById("word-list");
  const elProgress = document.getElementById("progress-badge");
  const elTimer = document.getElementById("timer-display");
  const elStreak = document.getElementById("streak-display");
  const elStatus = document.getElementById("status-message");
  const elHintBtn = document.getElementById("hint-btn");
  const elPrintBtn = document.getElementById("print-btn");
  const elPrintSolvedBtn = document.getElementById("print-solved-btn");
  const elCelebration = document.getElementById("celebration-card");
  const elCelebHeading = document.getElementById("celebration-heading");
  const elCelebSummary = document.getElementById("celebration-summary");
  const elSharePreview = document.getElementById("share-preview");
  const elCopyBtn = document.getElementById("copy-score-btn");
  const elWhatsappLink = document.getElementById("whatsapp-share-link");
  const elCopyFeedback = document.getElementById("copy-feedback");

  // State
  let puzzle = null;
  let puzzleNumber = 1;
  let todayKey = "";
  let foundWords = new Set();
  let hintedWords = new Set();
  let hintsUsed = 0;
  let elapsedSeconds = 0;
  let timerStarted = false;
  let timerId = null;
  let completed = false;

  // Interaction state (supports both click-first-then-last AND drag)
  let anchorCell = null;      // { r, c } for tap-start, tap-end
  let isPointerDown = false;
  let dragStart = null;       // { r, c }
  let dragMoved = false;
  let activePath = [];        // [{ r, c }, ...]

  function localDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function parseDateKey(key) {
    const parts = key.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function diffDays(aKey, bKey) {
    const a = parseDateKey(aKey);
    const b = parseDateKey(bKey);
    const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcB - utcA) / 86400000);
  }

  function formatFriendlyDate(key) {
    const d = parseDateKey(key);
    return d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ":" + String(s).padStart(2, "0");
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      // ignore storage errors
    }
    return { streak: 0, lastCompletedDate: null, days: {} };
  }

  function saveStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_) {
      // ignore storage errors
    }
  }

  function getTodayKey() {
    const params = new URLSearchParams(window.location.search);
    const override = params.get("date");
    if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) {
      return override;
    }
    return localDateKey(new Date());
  }

  function pickPuzzleForDate(data, dateKey) {
    const list = data.puzzles;
    const exact = list.find((p) => p.date === dateKey);
    if (exact) {
      return { puzzle: exact, number: exact.number };
    }
    const delta = diffDays(data.startDate, dateKey);
    const len = list.length;
    const idx = ((delta % len) + len) % len;
    const num = delta >= 0 ? delta + 1 : idx + 1;
    return { puzzle: list[idx], number: num };
  }

  function startTimerIfNeeded() {
    if (timerStarted || completed) return;
    timerStarted = true;
    timerId = window.setInterval(() => {
      if (completed) {
        stopTimer();
        return;
      }
      elapsedSeconds += 1;
      elTimer.textContent = formatTime(elapsedSeconds);
      persistDayState();
    }, 1000);
  }

  function stopTimer() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function persistDayState() {
    const store = loadStore();
    store.days[todayKey] = {
      found: Array.from(foundWords),
      hinted: Array.from(hintedWords),
      hintsUsed,
      elapsedSeconds,
      completed,
    };
    saveStore(store);
  }

  function updateStreakDisplay() {
    const store = loadStore();
    let streak = store.streak || 0;
    if (store.lastCompletedDate) {
      const gap = diffDays(store.lastCompletedDate, todayKey);
      if (gap > 1) {
        streak = 0;
      }
    }
    elStreak.textContent = streak === 1 ? "1 day" : streak + " days";
    return streak;
  }

  function recordCompletionStreak() {
    const store = loadStore();
    if (store.lastCompletedDate !== todayKey) {
      if (store.lastCompletedDate && diffDays(store.lastCompletedDate, todayKey) === 1) {
        store.streak = (store.streak || 0) + 1;
      } else {
        store.streak = 1;
      }
      store.lastCompletedDate = todayKey;
      saveStore(store);
    }
    return updateStreakDisplay();
  }

  function cellEl(r, c) {
    return elGrid.querySelector('[data-r="' + r + '"][data-c="' + c + '"]');
  }

  function computeLinePath(a, b) {
    if (!a || !b) return [];
    const dr = b.r - a.r;
    const dc = b.c - a.c;
    // Strictly horizontal or vertical
    if (dr !== 0 && dc !== 0) return [];
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    const stepR = steps === 0 ? 0 : dr / steps;
    const stepC = steps === 0 ? 0 : dc / steps;
    const path = [];
    for (let i = 0; i <= steps; i++) {
      path.push({ r: a.r + stepR * i, c: a.c + stepC * i });
    }
    return path;
  }

  function clearSelectionVisuals() {
    elGrid.querySelectorAll(".grid-cell.selected, .grid-cell.anchor").forEach((el) => {
      el.classList.remove("selected", "anchor");
    });
  }

  function renderActivePath(path, showAnchor) {
    clearSelectionVisuals();
    path.forEach((pt, idx) => {
      const el = cellEl(pt.r, pt.c);
      if (!el) return;
      if (showAnchor && idx === 0 && path.length === 1) {
        el.classList.add("anchor");
      } else {
        el.classList.add("selected");
      }
    });
  }

  function markWordFoundVisuals(wordObj) {
    for (let i = 0; i < wordObj.word.length; i++) {
      const r = wordObj.row + wordObj.dr * i;
      const c = wordObj.col + wordObj.dc * i;
      const el = cellEl(r, c);
      if (el) {
        el.classList.remove("hint-pulse");
        el.classList.add("found");
      }
    }
  }

  function flashWrong(path) {
    path.forEach((pt) => {
      const el = cellEl(pt.r, pt.c);
      if (el) el.classList.add("wrong-flash");
    });
    window.setTimeout(() => {
      elGrid.querySelectorAll(".grid-cell.wrong-flash").forEach((el) => {
        el.classList.remove("wrong-flash");
      });
    }, 320);
  }

  function renderWordList() {
    elWordList.innerHTML = "";
    puzzle.words.forEach((w) => {
      const li = document.createElement("li");
      const isFound = foundWords.has(w.word);
      li.className = "word-item" + (isFound ? " found" : "");
      li.innerHTML =
        '<span class="word-text">' + w.word + '</span>' +
        '<span class="word-check" aria-hidden="true">' + (isFound ? "✓" : "") + "</span>";
      elWordList.appendChild(li);
    });
    elProgress.textContent = foundWords.size + " / " + puzzle.words.length;
  }

  function tryMatchPath(path) {
    if (path.length < 2) return false;
    const forward = path.map((pt) => puzzle.grid[pt.r][pt.c]).join("");
    const backward = forward.split("").reverse().join("");

    const match = puzzle.words.find((w) => {
      if (foundWords.has(w.word)) return false;
      if (w.word !== forward && w.word !== backward) return false;
      // Verify exact coordinates match
      const start = w.word === forward ? path[0] : path[path.length - 1];
      const end = w.word === forward ? path[path.length - 1] : path[0];
      const expectedEndR = w.row + w.dr * (w.word.length - 1);
      const expectedEndC = w.col + w.dc * (w.word.length - 1);
      return (
        start.r === w.row &&
        start.c === w.col &&
        end.r === expectedEndR &&
        end.c === expectedEndC
      );
    });

    if (match) {
      foundWords.add(match.word);
      markWordFoundVisuals(match);
      renderWordList();
      elStatus.textContent = "Found " + match.word + "! (" + foundWords.size + " of " + puzzle.words.length + ")";
      persistDayState();

      if (foundWords.size === puzzle.words.length) {
        handlePuzzleComplete();
      }
      return true;
    }
    return false;
  }

  function buildShareText(streak) {
    const wordBoxes = puzzle.words
      .map((w) => (hintedWords.has(w.word) ? "🟨" : "✅"))
      .join("");
    const LIVE_URL = "https://cryptohans65.github.io/garden-gate-daily-puzzle/";
    const pageUrl =
      window.location.href.startsWith("http") &&
      !window.location.hostname.includes("localhost") &&
      !window.location.hostname.includes("127.0.0.1")
        ? window.location.origin + window.location.pathname
        : LIVE_URL;

    const lines = [
      "🌿 Garden Gate Puzzles — Daily Large Print #" + puzzleNumber,
      "Theme: " + puzzle.theme,
      "⏱️ " + formatTime(elapsedSeconds) + " | 🔥 " + streak + (streak === 1 ? "-day" : "-day") + " streak",
      "🌿" + wordBoxes + "🌿 (" + puzzle.words.length + "/" + puzzle.words.length + " words)",
      "Play today's free 3-minute puzzle: " + pageUrl,
    ];
    return lines.join("\n");
  }

  function handlePuzzleComplete() {
    completed = true;
    stopTimer();
    const streak = recordCompletionStreak();
    persistDayState();

    elHintBtn.disabled = true;
    elStatus.textContent = "All 6 words found — wonderfully done!";

    const hintNote = hintsUsed === 0 ? "with no hints" : hintsUsed === 1 ? "with 1 gentle hint" : "with " + hintsUsed + " gentle hints";
    elCelebHeading.textContent = "Well Done — " + puzzle.theme + " Complete!";
    elCelebSummary.textContent =
      "You found all " + puzzle.words.length + " words in " + formatTime(elapsedSeconds) + " (" + hintNote + "). Streak: " + streak + (streak === 1 ? " day." : " days.");

    const shareText = buildShareText(streak);
    elSharePreview.textContent = shareText;
    elWhatsappLink.href = "https://wa.me/?text=" + encodeURIComponent(shareText);

    elCelebration.classList.remove("hidden");
    elCelebration.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function getCellFromPoint(clientX, clientY) {
    const target = document.elementFromPoint(clientX, clientY);
    if (!target) return null;
    const btn = target.closest(".grid-cell");
    if (!btn || !elGrid.contains(btn)) return null;
    return { r: Number(btn.dataset.r), c: Number(btn.dataset.c) };
  }

  function handleCellTap(pt) {
    startTimerIfNeeded();
    if (completed) return;

    if (!anchorCell) {
      anchorCell = pt;
      renderActivePath([pt], true);
      elStatus.textContent = "Starting at '" + puzzle.grid[pt.r][pt.c] + "' — now tap the last letter of the word.";
      return;
    }

    if (anchorCell.r === pt.r && anchorCell.c === pt.c) {
      // Deselect anchor
      anchorCell = null;
      clearSelectionVisuals();
      elStatus.textContent = "";
      return;
    }

    const path = computeLinePath(anchorCell, pt);
    if (path.length >= 2) {
      const matched = tryMatchPath(path);
      clearSelectionVisuals();
      if (!matched) {
        flashWrong(path);
        elStatus.textContent = "Not one of today's words — try another pair of letters.";
      }
      anchorCell = null;
    } else {
      // Clicked a cell not in the same row/column: move anchor to this new cell!
      anchorCell = pt;
      renderActivePath([pt], true);
      elStatus.textContent = "Starting at '" + puzzle.grid[pt.r][pt.c] + "' — tap the last letter in the same row or column.";
    }
  }

  function bindGridEvents() {
    elGrid.addEventListener("pointerdown", (e) => {
      if (completed) return;
      const btn = e.target.closest(".grid-cell");
      if (!btn) return;
      e.preventDefault();
      startTimerIfNeeded();
      isPointerDown = true;
      dragMoved = false;
      dragStart = { r: Number(btn.dataset.r), c: Number(btn.dataset.c) };
      activePath = [dragStart];
    });

    window.addEventListener("pointermove", (e) => {
      if (!isPointerDown || !dragStart || completed) return;
      const pt = getCellFromPoint(e.clientX, e.clientY);
      if (!pt) return;
      if (pt.r !== dragStart.r || pt.c !== dragStart.c) {
        dragMoved = true;
        anchorCell = null; // dragging overrides tap-anchor mode
      }
      const path = computeLinePath(dragStart, pt);
      if (path.length > 0) {
        activePath = path;
        renderActivePath(activePath, false);
      }
    });

    window.addEventListener("pointerup", () => {
      if (!isPointerDown) return;
      isPointerDown = false;
      const start = dragStart;
      dragStart = null;

      if (dragMoved && activePath.length >= 2) {
        const matched = tryMatchPath(activePath);
        clearSelectionVisuals();
        if (!matched) {
          flashWrong(activePath);
          elStatus.textContent = "Keep looking — words read left to right or top to bottom.";
        }
        activePath = [];
      } else if (start) {
        activePath = [];
        handleCellTap(start);
      }
    });

    // Keyboard accessibility (Enter/Space on grid buttons)
    elGrid.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const btn = e.target.closest(".grid-cell");
      if (!btn) return;
      e.preventDefault();
      handleCellTap({ r: Number(btn.dataset.r), c: Number(btn.dataset.c) });
    });
  }

  function giveGentleHint() {
    if (completed || !puzzle) return;
    startTimerIfNeeded();
    const remaining = puzzle.words.filter((w) => !foundWords.has(w.word));
    if (remaining.length === 0) return;

    const target = remaining[0];
    hintsUsed += 1;
    hintedWords.add(target.word);
    persistDayState();

    const firstEl = cellEl(target.row, target.col);
    if (firstEl) {
      firstEl.classList.remove("hint-pulse");
      // Force reflow so animation replays cleanly
      void firstEl.offsetWidth;
      firstEl.classList.add("hint-pulse");
    }
    const dirLabel = target.dir === "H" ? "across" : "down";
    elStatus.textContent =
      "Hint: '" + target.word + "' starts at the highlighted '" + target.word[0] + "' (reading " + dirLabel + ").";
  }

  function copyScore() {
    const text = elSharePreview.textContent;
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => {
          elCopyFeedback.textContent = "Score copied! Paste it into any message or group chat.";
        },
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      elCopyFeedback.textContent = "Score copied! Paste it into any message or group chat.";
    } catch (_) {
      elCopyFeedback.textContent = "Select the score box above to copy it.";
    }
    document.body.removeChild(ta);
  }

  function renderGrid() {
    elGrid.innerHTML = "";
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const ch = puzzle.grid[r][c];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "grid-cell";
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.textContent = ch;
        btn.setAttribute("role", "gridcell");
        btn.setAttribute("aria-label", "Row " + (r + 1) + " Column " + (c + 1) + " letter " + ch);
        elGrid.appendChild(btn);
      }
    }
  }

  function initWithData(data) {
    todayKey = getTodayKey();
    const picked = pickPuzzleForDate(data, todayKey);
    puzzle = picked.puzzle;
    puzzleNumber = picked.number;

    elDate.textContent = formatFriendlyDate(todayKey);
    elTitle.textContent = "Daily Large Print Puzzle #" + puzzleNumber + " — " + puzzle.theme;
    document.title = "Daily Puzzle #" + puzzleNumber + ": " + puzzle.theme + " — Garden Gate Puzzles";

    // Restore saved state for today if any
    const store = loadStore();
    const saved = store.days && store.days[todayKey];
    if (saved) {
      foundWords = new Set(saved.found || []);
      hintedWords = new Set(saved.hinted || []);
      hintsUsed = saved.hintsUsed || 0;
      elapsedSeconds = saved.elapsedSeconds || 0;
      completed = Boolean(saved.completed);
    }

    elTimer.textContent = formatTime(elapsedSeconds);
    const streak = updateStreakDisplay();

    renderGrid();
    puzzle.words.forEach((w) => {
      if (foundWords.has(w.word)) markWordFoundVisuals(w);
    });
    renderWordList();

    if (completed) {
      elHintBtn.disabled = true;
      const hintNote = hintsUsed === 0 ? "with no hints" : hintsUsed === 1 ? "with 1 gentle hint" : "with " + hintsUsed + " gentle hints";
      elCelebHeading.textContent = "Well Done — " + puzzle.theme + " Complete!";
      elCelebSummary.textContent =
        "You found all " + puzzle.words.length + " words in " + formatTime(elapsedSeconds) + " (" + hintNote + "). Streak: " + streak + (streak === 1 ? " day." : " days.");
      const shareText = buildShareText(streak);
      elSharePreview.textContent = shareText;
      elWhatsappLink.href = "https://wa.me/?text=" + encodeURIComponent(shareText);
      elCelebration.classList.remove("hidden");
    }

    bindGridEvents();
    elHintBtn.addEventListener("click", giveGentleHint);
    elPrintBtn.addEventListener("click", () => window.print());
    elPrintSolvedBtn.addEventListener("click", () => window.print());
    elCopyBtn.addEventListener("click", copyScore);
  }

  // Load puzzles.json via fetch (for static web hosting), falling back to window.GGP_PUZZLES (for offline file://)
  fetch("./puzzles.json")
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => initWithData(data))
    .catch(() => {
      if (window.GGP_PUZZLES) {
        initWithData(window.GGP_PUZZLES);
      } else {
        elTitle.textContent = "Could not load today's puzzle";
        elStatus.textContent = "Please refresh the page to try again.";
      }
    });
})();
