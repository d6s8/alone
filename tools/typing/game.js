"use strict";

(() => {
  const M = window.TypingMechanics;
  const targetEl = document.getElementById("tt-target");
  const inputEl = document.getElementById("tt-input");
  const statusEl = document.getElementById("tt-status");
  const statsEl = document.getElementById("tt-stats");
  const newTestBtn = document.getElementById("tt-new");
  const resetStatsBtn = document.getElementById("tt-reset-stats");
  const statsDialog = document.getElementById("tt-stats-dialog");
  const statsBody = document.getElementById("tt-stats-body");
  const promptEl = document.getElementById("tt-prompt");
  const announcement = document.getElementById("tt-announcement");
  const STATS_KEY = "alone.typing.stats.v1";

  let targetWords = [];
  let wordElements = [];
  let typed = "";
  let startTime = null;
  let timer;
  let result = null;
  let attempts = 0;
  let correctAttempts = 0;
  let composing = false;
  let stats = readStats();

  function defaultStats() {
    return { tests: 0, lastWpm: 0, lastAccuracy: 0, bestWpm: 0, bestAccuracy: 0, avgWpm: 0 };
  }

  function readStats() {
    const values = readSavedValue(STATS_KEY);
    return Object.fromEntries(Object.keys(defaultStats()).map((key) => {
      const value = values?.[key];
      return [key, Number.isFinite(value) && value >= 0 ? value : 0];
    }));
  }

  function startTest() {
    clearInterval(timer);
    const target = M.generateText(6, Math.random);
    targetWords = target.split(" ");
    promptEl.textContent = target;
    typed = "";
    startTime = null;
    result = null;
    attempts = 0;
    correctAttempts = 0;
    composing = false;
    announcement.textContent = "";
    inputEl.value = "";
    inputEl.maxLength = 256;
    inputEl.readOnly = false;
    targetEl.replaceChildren();
    wordElements = targetWords.map((word, index) => {
      const wrapper = document.createElement("span");
      wrapper.className = "tt-word";
      const letters = Array.from(word, (letter) => characterSpan(letter));
      const extra = document.createElement("span");
      extra.className = "tt-extra";
      const boundary = characterSpan(index < targetWords.length - 1 ? " " : "");
      boundary.classList.add("tt-boundary");
      wrapper.append(...letters, extra, boundary);
      targetEl.append(wrapper);
      return { letters, extra, boundary };
    });
    renderTarget();
    renderStats();
    renderStatus();
  }

  function characterSpan(character) {
    const span = document.createElement("span");
    span.className = "tt-char";
    span.textContent = character;
    return span;
  }

  function renderTarget() {
    const words = typed.split(" ");
    const activeWord = words.length - 1;
    wordElements.forEach(({ letters, extra, boundary }, index) => {
      const entered = Array.from(words[index] ?? "");
      const active = !result && index === activeWord;
      const submitted = index < activeWord || Boolean(result);
      letters.forEach((letter, position) => {
        const state = position < entered.length
          ? entered[position] === targetWords[index][position] ? "is-correct" : "is-error"
          : submitted ? "is-missed" : "";
        letter.className = state ? `tt-char ${state}` : "tt-char";
        letter.classList.toggle("is-caret", active && position === entered.length);
      });
      const excess = entered.slice(letters.length);
      extra.textContent = excess.length > 5 ? `${excess.slice(0, 4).join("")}…` : excess.join("");
      boundary.classList.toggle("is-caret", active && entered.length >= letters.length);
      boundary.classList.toggle("is-missed", index < activeWord && entered.length < letters.length);
    });
  }

  function elapsedSeconds() {
    return (performance.now() - startTime) / 1000;
  }

  function accuracy() {
    return attempts ? Math.round(100 * correctAttempts / attempts) : 100;
  }

  function renderStatus() {
    if (result) {
      statusEl.textContent = `${result.wpm} wpm · ${result.accuracy}% accuracy · ${result.duration.toFixed(1)}s`;
    } else if (startTime === null) {
      statusEl.textContent = "Ready to type.";
    } else {
      const duration = elapsedSeconds();
      const wpm = duration < 1 ? 0 : M.computeWpm(M.countCorrectCharacters(typed, targetWords), duration);
      statusEl.textContent = `${wpm} wpm · ${accuracy()}% accuracy · ${Math.floor(duration)}s`;
    }
  }

  function renderStats() {
    statsEl.textContent = `tests ${stats.tests} · best ${stats.bestWpm} wpm · best ${stats.bestAccuracy}%`;
  }

  function onInput() {
    if (result || composing) return;
    const words = inputEl.value.replace(/\s/g, " ").split(" ");
    const lastIndex = targetWords.length - 1;
    const lastLength = targetWords[lastIndex].length;
    const enteredWords = words.slice(0, targetWords.length);
    if (enteredWords.length === targetWords.length) {
      enteredWords[lastIndex] = Array.from(enteredWords[lastIndex]).slice(0, lastLength).join("");
    }
    const next = enteredWords.join(" ");
    if (inputEl.value !== next) inputEl.value = next;
    moveCaretToEnd();
    if (next !== typed) {
      if (startTime === null) {
        startTime = performance.now();
        timer = setInterval(renderStatus, 250);
      }

      let common = 0;
      const previous = Array.from(typed);
      const current = Array.from(next);
      // Keep corrected mistakes in the accuracy total and score only newly entered text.
      while (common < previous.length && previous[common] === current[common]) common += 1;
      attempts += current.length - common;
      correctAttempts += M.countCorrectCharacters(next, targetWords)
        - M.countCorrectCharacters(current.slice(0, common).join(""), targetWords);
      typed = next;
    }
    if (words.length > targetWords.length || Array.from(enteredWords[lastIndex] ?? "").length === lastLength) {
      finishTest();
    } else {
      renderTarget();
      renderStatus();
    }
  }

  function finishTest() {
    if (result || startTime === null) return;
    clearInterval(timer);
    const duration = elapsedSeconds();
    const wpm = M.computeWpm(M.countCorrectCharacters(typed, targetWords), duration);
    result = { wpm, accuracy: accuracy(), duration };
    inputEl.readOnly = true;
    stats.tests += 1;
    stats.lastWpm = wpm;
    stats.lastAccuracy = result.accuracy;
    stats.bestWpm = Math.max(stats.bestWpm, wpm);
    stats.bestAccuracy = Math.max(stats.bestAccuracy, result.accuracy);
    stats.avgWpm = (stats.avgWpm * (stats.tests - 1) + wpm) / stats.tests;
    writeSavedValue(STATS_KEY, stats);
    renderTarget();
    renderStats();
    renderStatus();
    announcement.textContent = statusEl.textContent;
  }

  function renderStatsDialog() {
    statsBody.replaceChildren();
    const rows = [
      ["tests", stats.tests],
      ["avg wpm", Math.round(stats.avgWpm)],
      ["best wpm", stats.bestWpm],
      ["best accuracy", stats.bestAccuracy],
    ];
    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = String(value);
      const span = document.createElement("span");
      span.textContent = label;
      row.append(strong, span);
      statsBody.append(row);
    });
  }

  function resetStats() {
    stats = defaultStats();
    writeSavedValue(STATS_KEY, stats);
    renderStatsDialog();
    renderStats();
    announcement.textContent = "Stats reset.";
  }

  function moveCaretToEnd() {
    const end = inputEl.value.length;
    if (!composing && (inputEl.selectionStart !== end || inputEl.selectionEnd !== end)) {
      inputEl.setSelectionRange(end, end);
    }
  }

  inputEl.addEventListener("compositionstart", () => { composing = true; });
  inputEl.addEventListener("compositionend", () => {
    composing = false;
    onInput();
  });
  inputEl.addEventListener("input", onInput);
  inputEl.addEventListener("focus", moveCaretToEnd);
  inputEl.addEventListener("click", moveCaretToEnd);
  inputEl.addEventListener("select", moveCaretToEnd);
  inputEl.addEventListener("paste", (event) => event.preventDefault());
  inputEl.addEventListener("drop", (event) => event.preventDefault());
  inputEl.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    if (typed.split(" ").length === targetWords.length) finishTest();
  });
  newTestBtn.addEventListener("click", () => {
    startTest();
    inputEl.focus({ preventScroll: true });
  });
  resetStatsBtn.addEventListener("click", resetStats);
  document.getElementById("tt-stats-open").addEventListener("click", () => {
    renderStatsDialog();
    if (typeof statsDialog.showModal === "function") statsDialog.showModal();
  });

  startTest();
})();
