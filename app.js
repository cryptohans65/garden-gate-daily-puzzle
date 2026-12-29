/* Garden Gate Puzzles — free large-print word search web app */
(function () {
  "use strict";

  const DAILY_KEY = "ggp_daily_puzzle_v1";
  const EXTRA_KEY = "ggp_extra_puzzles_v1";
  const SPANISH_KEY = "ggp_spanish_puzzles_v1";
  const TEXT_KEY = "ggp_text_size_v1";
  const LIVE_URL = "https://cryptohans65.github.io/garden-gate-daily-puzzle/";

  const elDate = document.getElementById("puzzle-date");
  const elTitle = document.getElementById("puzzle-title");
  const elStreak = document.getElementById("streak-display");
  const elThemePicker = document.getElementById("theme-picker");
  const elSpanishPicker = document.getElementById("spanish-picker");
  const elSaleBanner = document.getElementById("sale-banner");
  const elBundleEyebrow = document.getElementById("bundle-eyebrow");
  const elTextSmaller = document.getElementById("text-smaller");
  const elTextLarger = document.getElementById("text-larger");
  const elPlayAnother = document.getElementById("play-another-btn");
  const elBackToDaily = document.getElementById("back-to-daily-btn");
  const elNextPuzzle = document.getElementById("next-puzzle-btn");
  const elExtraNext = document.getElementById("extra-next-puzzle-btn");
  const elSpanishNext = document.getElementById("spanish-next-btn");
  const elCopyBtn = document.getElementById("copy-score-btn");
  const elWhatsappLink = document.getElementById("whatsapp-share-link");
  const elCopyFeedback = document.getElementById("copy-feedback");
  const elSharePreview = document.getElementById("share-preview");
  const elPrintBtn = document.getElementById("print-btn");
  const elPrintSolvedBtn = document.getElementById("print-solved-btn");

  let dailyData = null;
  let spanishData = [];
  let todayKey = "";
  let dailyPuzzle = null;
  let dailyNumber = 1;
  let extraPuzzle = null;
  let spanishPuzzle = null;
  let textSize = 1;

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
    return parseDateKey(key).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return fallback;
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function loadDailyStore() {
    const store = readJson(DAILY_KEY, null);
    if (store && typeof store === "object") {
      store.streak = store.streak || 0;
      store.days = store.days || {};
      return store;
    }
    return { streak: 0, lastCompletedDate: null, days: {} };
  }

  function saveDailyStore(store) {
    writeJson(DAILY_KEY, store);
  }

  function getTodayKey() {
    const params = new URLSearchParams(window.location.search);
    const override = params.get("date");
    if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
    return localDateKey(new Date());
  }

  function pickPuzzleForDate(data, dateKey) {
    const list = data.puzzles;
    const exact = list.find((p) => p.date === dateKey);
    if (exact) return { puzzle: exact, number: exact.number };
    const delta = diffDays(data.startDate, dateKey);
    const len = list.length;
    const idx = ((delta % len) + len) % len;
    const num = delta >= 0 ? delta + 1 : idx + 1;
    return { puzzle: list[idx], number: num };
  }

  function amsterdamNowParts() {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Amsterdam",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = {};
    fmt.formatToParts(new Date()).forEach((part) => {
      if (part.type !== "literal") parts[part.type] = part.value;
    });
    return parts;
  }

  function saleIsActive() {
    const p = amsterdamNowParts();
    const stamp =
      p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute + ":" + p.second;
    return stamp < "2027-01-06T00:00:00";
  }

  function applySaleBanner() {
    const active = saleIsActive();
    if (elSaleBanner) elSaleBanner.classList.toggle("hidden", !active);
    if (elBundleEyebrow) {
      elBundleEyebrow.textContent = active ? "25% New Year Sale • 5 Printable Books" : "5 Printable Books";
    }
  }

  function applyTextSize(size) {
    textSize = Math.min(4, Math.max(1, size));
    document.documentElement.setAttribute("data-text-size", String(textSize));
    writeJson(TEXT_KEY, textSize);
    elTextSmaller.disabled = textSize <= 1;
    elTextLarger.disabled = textSize >= 4;
  }

  function updateStreakDisplay() {
    const store = loadDailyStore();
    let streak = store.streak || 0;
    if (store.lastCompletedDate) {
      const gap = diffDays(store.lastCompletedDate, todayKey);
      if (gap > 2) streak = 0;
    }
    elStreak.textContent = streak === 1 ? "Streak: 1 day" : "Streak: " + streak + " days";
    return streak;
  }

  function recordDailyStreak() {
    const store = loadDailyStore();
    if (store.lastCompletedDate !== todayKey) {
      const gap = store.lastCompletedDate ? diffDays(store.lastCompletedDate, todayKey) : null;
      if (gap === 1 || gap === 2) store.streak = (store.streak || 0) + 1;
      else store.streak = 1;
      store.lastCompletedDate = todayKey;
      saveDailyStore(store);
    }
    return updateStreakDisplay();
  }

  function wordKey(entry, bilingual) {
    return bilingual ? entry.grid_word : entry.word;
  }

  function puzzleSize(puzzle) {
    return puzzle.size || puzzle.grid.length;
  }

  function cellLetter(puzzle, r, c) {
    return puzzle.grid[r][c];
  }

  function allowedDiagonal(puzzle) {
    return puzzle.directions === "forward_diagonal";
  }

  function createBoard(config) {
    const state = {
      puzzle: null,
      found: new Set(),
      hinted: new Set(),
      hintsUsed: 0,
      completed: false,
      anchor: null,
      pointerDown: false,
      dragStart: null,
      dragMoved: false,
      activePath: [],
      pointerId: null,
    };

    function cellEl(r, c) {
      return config.gridEl.querySelector('[data-r="' + r + '"][data-c="' + c + '"]');
    }

    function computeLinePath(a, b) {
      if (!a || !b || !state.puzzle) return [];
      const dr = b.r - a.r;
      const dc = b.c - a.c;
      const straight = dr === 0 || dc === 0;
      const diagonal = Math.abs(dr) === Math.abs(dc);
      if (!straight && !(allowedDiagonal(state.puzzle) && diagonal)) return [];
      const steps = Math.max(Math.abs(dr), Math.abs(dc));
      if (steps === 0) return [{ r: a.r, c: a.c }];
      const stepR = dr / steps;
      const stepC = dc / steps;
      const path = [];
      for (let i = 0; i <= steps; i++) {
        path.push({ r: a.r + stepR * i, c: a.c + stepC * i });
      }
      return path;
    }

    function clearSelectionVisuals() {
      config.gridEl.querySelectorAll(".grid-cell.selected, .grid-cell.anchor").forEach((el) => {
        el.classList.remove("selected", "anchor");
      });
    }

    function renderActivePath(path, showAnchor) {
      clearSelectionVisuals();
      path.forEach((pt, idx) => {
        const el = cellEl(pt.r, pt.c);
        if (!el) return;
        if (showAnchor && idx === 0 && path.length === 1) el.classList.add("anchor");
        else el.classList.add("selected");
      });
    }

    function markWordFoundVisuals(entry) {
      const word = wordKey(entry, config.bilingual);
      const row = config.bilingual ? entry.pos.r : entry.row;
      const col = config.bilingual ? entry.pos.c : entry.col;
      const dr = config.bilingual ? entry.pos.dr : entry.dr;
      const dc = config.bilingual ? entry.pos.dc : entry.dc;
      for (let i = 0; i < word.length; i++) {
        const el = cellEl(row + dr * i, col + dc * i);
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
        config.gridEl.querySelectorAll(".grid-cell.wrong-flash").forEach((el) => {
          el.classList.remove("wrong-flash");
        });
      }, 320);
    }

    function renderWordList() {
      config.wordListEl.innerHTML = "";
      state.puzzle.words.forEach((entry) => {
        const key = wordKey(entry, config.bilingual);
        const isFound = state.found.has(key);
        const li = document.createElement("li");
        li.className = "word-item" + (isFound ? " found" : "");
        if (config.bilingual) {
          li.innerHTML =
            '<span class="word-copy"><span class="word-es word-text">' +
            entry.es +
            '</span><span class="word-en">' +
            entry.en +
            '</span></span><span class="word-check" aria-hidden="true">' +
            (isFound ? "✓" : "") +
            "</span>";
        } else {
          li.innerHTML =
            '<span class="word-text">' +
            entry.word +
            '</span><span class="word-check" aria-hidden="true">' +
            (isFound ? "✓" : "") +
            "</span>";
        }
        config.wordListEl.appendChild(li);
      });
      config.progressEl.textContent = state.found.size + " / " + state.puzzle.words.length;
    }

    function persist() {
      config.saveState({
        found: Array.from(state.found),
        hinted: Array.from(state.hinted),
        hintsUsed: state.hintsUsed,
        completed: state.completed,
      });
    }

    function entryStart(entry) {
      return config.bilingual
        ? { r: entry.pos.r, c: entry.pos.c }
        : { r: entry.row, c: entry.col };
    }

    function entryDelta(entry) {
      return config.bilingual
        ? { dr: entry.pos.dr, dc: entry.pos.dc }
        : { dr: entry.dr, dc: entry.dc };
    }

    function tryMatchPath(path) {
      if (path.length < 2 || !state.puzzle) return false;
      const forward = path.map((pt) => cellLetter(state.puzzle, pt.r, pt.c)).join("");
      const backward = forward.split("").reverse().join("");
      const match = state.puzzle.words.find((entry) => {
        const key = wordKey(entry, config.bilingual);
        if (state.found.has(key)) return false;
        if (key !== forward && key !== backward) return false;
        const start = key === forward ? path[0] : path[path.length - 1];
        const end = key === forward ? path[path.length - 1] : path[0];
        const origin = entryStart(entry);
        const delta = entryDelta(entry);
        const expectedEndR = origin.r + delta.dr * (key.length - 1);
        const expectedEndC = origin.c + delta.dc * (key.length - 1);
        return (
          start.r === origin.r &&
          start.c === origin.c &&
          end.r === expectedEndR &&
          end.c === expectedEndC
        );
      });

      if (!match) return false;
      const key = wordKey(match, config.bilingual);
      state.found.add(key);
      markWordFoundVisuals(match);
      renderWordList();
      const label = config.bilingual ? match.es : match.word;
      config.statusEl.textContent =
        "Found " + label + "! (" + state.found.size + " of " + state.puzzle.words.length + ")";
      persist();
      if (state.found.size === state.puzzle.words.length) handleComplete();
      return true;
    }

    function handleComplete() {
      state.completed = true;
      persist();
      if (config.hintBtn) config.hintBtn.disabled = true;
      config.statusEl.textContent = "All " + state.puzzle.words.length + " words found. Wonderfully done!";
      config.onComplete(state);
    }

    function getCellFromPoint(clientX, clientY) {
      const target = document.elementFromPoint(clientX, clientY);
      if (!target) return null;
      const btn = target.closest(".grid-cell");
      if (!btn || !config.gridEl.contains(btn)) return null;
      return { r: Number(btn.dataset.r), c: Number(btn.dataset.c) };
    }

    function resetPointer() {
      state.pointerDown = false;
      state.dragStart = null;
      state.dragMoved = false;
      state.activePath = [];
      state.pointerId = null;
    }

    function handleCellTap(pt) {
      if (state.completed || !state.puzzle) return;
      if (!state.anchor) {
        state.anchor = pt;
        renderActivePath([pt], true);
        config.statusEl.textContent =
          "Starting at '" + cellLetter(state.puzzle, pt.r, pt.c) + "'. Now tap the last letter of the word.";
        return;
      }
      if (state.anchor.r === pt.r && state.anchor.c === pt.c) {
        state.anchor = null;
        clearSelectionVisuals();
        config.statusEl.textContent = "";
        return;
      }
      const path = computeLinePath(state.anchor, pt);
      if (path.length >= 2) {
        const matched = tryMatchPath(path);
        clearSelectionVisuals();
        if (!matched) {
          flashWrong(path);
          config.statusEl.textContent = "That is not one of the listed words. Try another pair of letters.";
        }
        state.anchor = null;
      } else {
        state.anchor = pt;
        renderActivePath([pt], true);
        config.statusEl.textContent = allowedDiagonal(state.puzzle)
          ? "Starting at '" + cellLetter(state.puzzle, pt.r, pt.c) + "'. Tap the last letter across, down, or diagonally."
          : "Starting at '" + cellLetter(state.puzzle, pt.r, pt.c) + "'. Tap the last letter in the same row or column.";
      }
    }

    function giveHint() {
      if (state.completed || !state.puzzle) return;
      const remaining = state.puzzle.words.filter((entry) => !state.found.has(wordKey(entry, config.bilingual)));
      if (!remaining.length) return;
      const target = remaining[0];
      const key = wordKey(target, config.bilingual);
      const origin = entryStart(target);
      const delta = entryDelta(target);
      state.hintsUsed += 1;
      state.hinted.add(key);
      persist();
      const firstEl = cellEl(origin.r, origin.c);
      if (firstEl) {
        firstEl.classList.remove("hint-pulse");
        void firstEl.offsetWidth;
        firstEl.classList.add("hint-pulse");
      }
      let dirLabel = "across";
      if (delta.dr !== 0 && delta.dc !== 0) dirLabel = "diagonally";
      else if (delta.dr !== 0) dirLabel = "down";
      const shown = config.bilingual ? target.es : target.word;
      config.statusEl.textContent =
        "Hint: '" + shown + "' starts at the highlighted letter and reads " + dirLabel + ".";
    }

    function renderGrid() {
      const size = puzzleSize(state.puzzle);
      config.gridEl.innerHTML = "";
      config.gridEl.classList.remove("size-8", "size-13");
      config.gridEl.classList.add(size === 13 ? "size-13" : "size-8");
      config.gridEl.setAttribute("aria-label", size + " by " + size + " letter grid");
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const ch = cellLetter(state.puzzle, r, c);
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "grid-cell";
          btn.dataset.r = String(r);
          btn.dataset.c = String(c);
          btn.textContent = ch;
          btn.setAttribute("role", "gridcell");
          btn.setAttribute("aria-label", "Row " + (r + 1) + " Column " + (c + 1) + " letter " + ch);
          config.gridEl.appendChild(btn);
        }
      }
    }

    function loadPuzzle(puzzle, saved) {
      state.puzzle = puzzle;
      state.found = new Set((saved && saved.found) || []);
      state.hinted = new Set((saved && saved.hinted) || []);
      state.hintsUsed = (saved && saved.hintsUsed) || 0;
      state.completed = Boolean(saved && saved.completed);
      state.anchor = null;
      resetPointer();
      renderGrid();
      puzzle.words.forEach((entry) => {
        if (state.found.has(wordKey(entry, config.bilingual))) markWordFoundVisuals(entry);
      });
      renderWordList();
      if (config.hintBtn) config.hintBtn.disabled = state.completed;
      if (state.completed) config.onComplete(state, true);
      else if (config.celebrationEl) config.celebrationEl.classList.add("hidden");
    }

    function bind() {
      config.gridEl.addEventListener("pointerdown", (e) => {
        if (state.completed) return;
        const btn = e.target.closest(".grid-cell");
        if (!btn) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        state.pointerDown = true;
        state.pointerId = e.pointerId;
        state.dragMoved = false;
        state.dragStart = { r: Number(btn.dataset.r), c: Number(btn.dataset.c) };
        state.activePath = [state.dragStart];
        try {
          config.gridEl.setPointerCapture(e.pointerId);
        } catch (_) {}
      });

      config.gridEl.addEventListener("pointermove", (e) => {
        if (!state.pointerDown || !state.dragStart || state.completed) return;
        if (state.pointerId !== null && e.pointerId !== state.pointerId) return;
        const pt = getCellFromPoint(e.clientX, e.clientY);
        if (!pt) return;
        if (pt.r !== state.dragStart.r || pt.c !== state.dragStart.c) {
          state.dragMoved = true;
          state.anchor = null;
        }
        const path = computeLinePath(state.dragStart, pt);
        if (path.length > 0) {
          state.activePath = path;
          renderActivePath(state.activePath, false);
        }
      });

      function finishPointer(e, cancelled) {
        if (!state.pointerDown) return;
        if (state.pointerId !== null && e && e.pointerId !== state.pointerId) return;
        const start = state.dragStart;
        const moved = state.dragMoved;
        const path = state.activePath.slice();
        resetPointer();
        clearSelectionVisuals();
        if (cancelled) {
          config.statusEl.textContent = "";
          return;
        }
        if (moved && path.length >= 2) {
          const matched = tryMatchPath(path);
          if (!matched) {
            flashWrong(path);
            config.statusEl.textContent = allowedDiagonal(state.puzzle)
              ? "Keep looking. Words read across, down, or diagonally."
              : "Keep looking. Words read across or down.";
          }
        } else if (start) {
          handleCellTap(start);
        }
      }

      config.gridEl.addEventListener("pointerup", (e) => finishPointer(e, false));
      config.gridEl.addEventListener("pointercancel", (e) => finishPointer(e, true));
      config.gridEl.addEventListener("lostpointercapture", (e) => {
        if (state.pointerDown) finishPointer(e, true);
      });

      config.gridEl.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const btn = e.target.closest(".grid-cell");
        if (!btn) return;
        e.preventDefault();
        handleCellTap({ r: Number(btn.dataset.r), c: Number(btn.dataset.c) });
      });

      if (config.hintBtn) config.hintBtn.addEventListener("click", giveHint);
    }

    bind();

    return {
      loadPuzzle: loadPuzzle,
      getState: function () {
        return state;
      },
    };
  }

  function saveDailyProgress(snapshot) {
    const store = loadDailyStore();
    const prev = store.days[todayKey] || {};
    store.days[todayKey] = {
      found: snapshot.found,
      hinted: snapshot.hinted,
      hintsUsed: snapshot.hintsUsed,
      elapsedSeconds: prev.elapsedSeconds || 0,
      completed: snapshot.completed,
    };
    saveDailyStore(store);
  }

  function saveMapProgress(storageKey, id, snapshot) {
    const store = readJson(storageKey, {});
    store[String(id)] = snapshot;
    writeJson(storageKey, store);
  }

  function loadMapProgress(storageKey, id) {
    const store = readJson(storageKey, {});
    return store[String(id)] || null;
  }

  const dailyBoard = createBoard({
    gridEl: document.getElementById("puzzle-grid"),
    wordListEl: document.getElementById("word-list"),
    progressEl: document.getElementById("progress-badge"),
    statusEl: document.getElementById("status-message"),
    hintBtn: document.getElementById("hint-btn"),
    celebrationEl: document.getElementById("daily-celebration"),
    bilingual: false,
    saveState: saveDailyProgress,
    onComplete: function (state, restored) {
      const streak = restored ? updateStreakDisplay() : recordDailyStreak();
      const heading = document.getElementById("daily-celebration-heading");
      const summary = document.getElementById("daily-celebration-summary");
      heading.textContent = "Well Done — " + dailyPuzzle.theme + " Complete!";
      summary.textContent =
        "You found all " + dailyPuzzle.words.length + " words. Streak: " + streak + (streak === 1 ? " day." : " days.");
      const shareText = buildShareText(streak);
      elSharePreview.textContent = shareText;
      elWhatsappLink.href = "https://wa.me/?text=" + encodeURIComponent(shareText);
      document.getElementById("daily-celebration").classList.remove("hidden");
      if (!restored) document.getElementById("daily-celebration").scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
  });

  const extraBoard = createBoard({
    gridEl: document.getElementById("extra-grid"),
    wordListEl: document.getElementById("extra-word-list"),
    progressEl: document.getElementById("extra-progress-badge"),
    statusEl: document.getElementById("extra-status-message"),
    hintBtn: document.getElementById("extra-hint-btn"),
    celebrationEl: document.getElementById("extra-celebration"),
    bilingual: false,
    saveState: function (snapshot) {
      if (extraPuzzle) saveMapProgress(EXTRA_KEY, extraPuzzle.number, snapshot);
    },
    onComplete: function (state, restored) {
      document.getElementById("extra-celebration-heading").textContent =
        "Well Done — " + extraPuzzle.theme + " Complete!";
      document.getElementById("extra-celebration-summary").textContent =
        "You found all " + extraPuzzle.words.length + " words. Your daily streak is unchanged.";
      document.getElementById("extra-celebration").classList.remove("hidden");
      if (!restored) document.getElementById("extra-celebration").scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
  });

  const spanishBoard = createBoard({
    gridEl: document.getElementById("spanish-grid"),
    wordListEl: document.getElementById("spanish-word-list"),
    progressEl: document.getElementById("spanish-progress-badge"),
    statusEl: document.getElementById("spanish-status-message"),
    hintBtn: document.getElementById("spanish-hint-btn"),
    celebrationEl: document.getElementById("spanish-celebration"),
    bilingual: true,
    saveState: function (snapshot) {
      if (spanishPuzzle) saveMapProgress(SPANISH_KEY, spanishPuzzle.number, snapshot);
    },
    onComplete: function (state, restored) {
      document.getElementById("spanish-celebration-heading").textContent =
        "Well Done — " + spanishPuzzle.en_title + " Complete!";
      document.getElementById("spanish-celebration-summary").textContent =
        "You found all " + spanishPuzzle.words.length + " Spanish words.";
      document.getElementById("spanish-celebration").classList.remove("hidden");
      if (!restored) document.getElementById("spanish-celebration").scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
  });

  function buildShareText(streak) {
    const wordBoxes = dailyPuzzle.words
      .map((w) => (dailyBoard.getState().hinted.has(w.word) ? "🟨" : "✅"))
      .join("");
    const pageUrl =
      window.location.href.startsWith("http") &&
      !window.location.hostname.includes("localhost") &&
      !window.location.hostname.includes("127.0.0.1")
        ? window.location.origin + window.location.pathname
        : LIVE_URL;
    return [
      "Garden Gate Puzzles — Daily Large Print #" + dailyNumber,
      "Theme: " + dailyPuzzle.theme,
      "Streak: " + streak + (streak === 1 ? " day" : " days"),
      wordBoxes + " (" + dailyPuzzle.words.length + "/" + dailyPuzzle.words.length + " words)",
      "Play today's free puzzle: " + pageUrl,
    ].join("\n");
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
      elCopyFeedback.textContent = "Score copied. Paste it into any message or group chat.";
    } catch (_) {
      elCopyFeedback.textContent = "Select the score box above to copy it.";
    }
    document.body.removeChild(ta);
  }

  function copyScore() {
    const text = elSharePreview.textContent;
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          elCopyFeedback.textContent = "Score copied. Paste it into any message or group chat.";
        },
        function () {
          fallbackCopy(text);
        }
      );
    } else {
      fallbackCopy(text);
    }
  }

  function renderThemePicker() {
    elThemePicker.innerHTML = "";
    dailyData.puzzles.forEach((puzzle) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-btn";
      btn.dataset.number = String(puzzle.number);
      btn.textContent = puzzle.theme;
      btn.setAttribute("aria-pressed", extraPuzzle && extraPuzzle.number === puzzle.number ? "true" : "false");
      btn.addEventListener("click", function () {
        openExtraPuzzle(puzzle);
      });
      elThemePicker.appendChild(btn);
    });
  }

  function renderSpanishPicker() {
    elSpanishPicker.innerHTML = "";
    spanishData.forEach((puzzle) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "spanish-pick-btn";
      btn.dataset.number = String(puzzle.number);
      btn.innerHTML =
        '<span class="pick-en">' + puzzle.en_title + '</span><span class="pick-es">' + puzzle.es_title + "</span>";
      btn.setAttribute("aria-pressed", spanishPuzzle && spanishPuzzle.number === puzzle.number ? "true" : "false");
      btn.addEventListener("click", function () {
        openSpanishPuzzle(puzzle);
      });
      elSpanishPicker.appendChild(btn);
    });
  }

  function openExtraPuzzle(puzzle) {
    extraPuzzle = puzzle;
    document.getElementById("extra-workspace").classList.remove("hidden");
    document.getElementById("extra-label").textContent = "Extra puzzle: " + puzzle.theme;
    elBackToDaily.classList.remove("hidden");
    extraBoard.loadPuzzle(puzzle, loadMapProgress(EXTRA_KEY, puzzle.number));
    renderThemePicker();
    document.getElementById("extra-workspace").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function pickAnotherPuzzle() {
    const current = extraPuzzle ? extraPuzzle.number : dailyPuzzle.number;
    const extras = readJson(EXTRA_KEY, {});
    const unfinished = dailyData.puzzles.filter(function (p) {
      return p.number !== dailyPuzzle.number && p.number !== current && !(extras[String(p.number)] && extras[String(p.number)].completed);
    });
    const pool = unfinished.length
      ? unfinished
      : dailyData.puzzles.filter(function (p) {
          return p.number !== current;
        });
    const choice = pool[Math.floor(Math.random() * pool.length)];
    openExtraPuzzle(choice);
  }

  function directionNote(puzzle) {
    if (puzzle.directions === "forward_diagonal") {
      return "Words read <strong>across</strong> (left to right), <strong>down</strong> (top to bottom), or <strong>diagonally</strong>.";
    }
    return "Words read <strong>across</strong> (left to right) or <strong>down</strong> (top to bottom).";
  }

  function openSpanishPuzzle(puzzle) {
    spanishPuzzle = puzzle;
    document.getElementById("spanish-workspace").classList.remove("hidden");
    document.getElementById("spanish-label").textContent = puzzle.en_title + " · " + puzzle.es_title;
    document.getElementById("spanish-direction-note").innerHTML = directionNote(puzzle);
    document.getElementById("spanish-instruction").textContent =
      puzzle.directions === "forward_diagonal"
        ? "Find all 12 words. Tap the first letter, then the last letter. Words may run across, down, or diagonally."
        : "Find all 12 words. Tap the first letter, then the last letter. Words run across or down.";
    spanishBoard.loadPuzzle(puzzle, loadMapProgress(SPANISH_KEY, puzzle.number));
    renderSpanishPicker();
    document.getElementById("spanish-workspace").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function pickAnotherSpanish() {
    if (!spanishData.length) return;
    const current = spanishPuzzle ? spanishPuzzle.number : null;
    const saved = readJson(SPANISH_KEY, {});
    const unfinished = spanishData.filter(function (p) {
      return p.number !== current && !(saved[String(p.number)] && saved[String(p.number)].completed);
    });
    const pool = unfinished.length ? unfinished : spanishData.filter(function (p) { return p.number !== current; });
    openSpanishPuzzle(pool[0] || spanishData[0]);
  }

  function backToDaily() {
    document.getElementById("daily-workspace").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function initDaily(data) {
    dailyData = data;
    todayKey = getTodayKey();
    const picked = pickPuzzleForDate(data, todayKey);
    dailyPuzzle = picked.puzzle;
    dailyNumber = picked.number;
    elDate.textContent = formatFriendlyDate(todayKey);
    elTitle.textContent = "Daily Large Print Puzzle #" + dailyNumber + " — " + dailyPuzzle.theme;
    document.title = "Daily Puzzle #" + dailyNumber + ": " + dailyPuzzle.theme + " — Garden Gate Puzzles";
    const store = loadDailyStore();
    dailyBoard.loadPuzzle(dailyPuzzle, store.days[todayKey] || null);
    updateStreakDisplay();
    renderThemePicker();
  }

  function initSpanish(list) {
    spanishData = list;
    renderSpanishPicker();
  }

  function loadAll() {
    const dailyFetch = fetch("./puzzles.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .catch(function () {
        if (window.GGP_PUZZLES) return window.GGP_PUZZLES;
        throw new Error("daily missing");
      });

    const spanishFetch = fetch("./spanish-puzzles.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .catch(function () {
        if (window.GGP_SPANISH_PUZZLES) return window.GGP_SPANISH_PUZZLES;
        throw new Error("spanish missing");
      });

    Promise.all([dailyFetch, spanishFetch])
      .then(function (pair) {
        initDaily(pair[0]);
        initSpanish(pair[1]);
      })
      .catch(function () {
        elTitle.textContent = "Could not load today's puzzle";
        document.getElementById("status-message").textContent = "Please refresh the page to try again.";
      });
  }

  applyTextSize(Number(readJson(TEXT_KEY, 1)) || 1);
  applySaleBanner();

  elTextSmaller.addEventListener("click", function () {
    applyTextSize(textSize - 1);
  });
  elTextLarger.addEventListener("click", function () {
    applyTextSize(textSize + 1);
  });
  elPlayAnother.addEventListener("click", pickAnotherPuzzle);
  elNextPuzzle.addEventListener("click", pickAnotherPuzzle);
  elExtraNext.addEventListener("click", pickAnotherPuzzle);
  elSpanishNext.addEventListener("click", pickAnotherSpanish);
  elBackToDaily.addEventListener("click", backToDaily);
  elCopyBtn.addEventListener("click", copyScore);
  elPrintBtn.addEventListener("click", function () {
    window.print();
  });
  elPrintSolvedBtn.addEventListener("click", function () {
    window.print();
  });

  loadAll();
})();
