"use strict";

(() => {
  const {
    wordAnswerList, dailyWordFor, createWordStorageKey, wordStatsStorageKey, readWordStats,
    wordSaveIsValid, wordDayNumber, scoreWordGuess, wordLetterPattern, normalizeWordLetter,
    validWordSets, wordFirstPuzzleDate,
  } = window.WordleMechanics;

  const wordModeSelect = document.getElementById("word-mode");
  const wordLengthSelect = document.getElementById("word-length");
  const wordLanguageSelect = document.getElementById("word-language");
  const wordPastToggle = document.getElementById("word-past-toggle");
  const wordNewGame = document.getElementById("word-new-game");
  const wordPuzzleMeta = document.getElementById("word-puzzle-meta");
  const wordGrid = document.getElementById("word-grid");
  const wordStatus = document.getElementById("word-status");
  const wordKeyboard = document.getElementById("word-keyboard");
  const wordPanel = document.getElementById("game-word");
  const wordOptionsToggle = document.getElementById("word-options-toggle");
  const wordOptions = document.getElementById("word-options");
  const wordColorblindHints = document.getElementById("word-colorblind-hints");
  const wordSwapKeys = document.getElementById("word-swap-keys");
  const wordPlaceholders = document.getElementById("word-placeholders");
  const wordArchiveDialog = document.getElementById("word-archive-dialog");
  const wordArchiveList = document.getElementById("word-archive-list");
  const wordStatsDialog = document.getElementById("word-stats-dialog");
  const wordStatsElement = document.getElementById("word-stats");
  const savedWordLanguage = readSavedValue("alone.word.language.v1");
  let wordMode = "daily";
  let wordLanguage = savedWordLanguage === "ru" ? "ru" : "en";
  let wordLength = 5;
  let wordDateKey = currentUtcDateKey();
  let wordStorageKey = "";
  let wordAnswer = "";
  let wordGuesses = [];
  let wordCurrentGuess = "";
  let wordFinished = false;
  let wordResultRecorded = false;
  let wordKeyboardStates = {};
  const stateRank = { "is-absent": 1, "is-present": 2, "is-correct": 3 };
  const stateLabels = { "is-absent": "absent", "is-present": "elsewhere", "is-correct": "correct" };

  wordLanguageSelect.value = wordLanguage;

  function createWordKeyboard() {
    const rows = wordLanguage === "ru"
      ? [
        ["Й", "Ц", "У", "К", "Е", "Н", "Г", "Ш", "Щ", "З", "Х", "Ъ"],
        ["Ф", "Ы", "В", "А", "П", "Р", "О", "Л", "Д", "Ж", "Э"],
        ["Я", "Ч", "С", "М", "И", "Т", "Ь", "Б", "Ю"],
      ]
      : [
        ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
        ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
        ["Z", "X", "C", "V", "B", "N", "M"],
      ];
    const actions = wordSwapKeys.checked
      ? ["BACKSPACE", ...rows[2], "ENTER"]
      : ["ENTER", ...rows[2], "BACKSPACE"];
    rows[2] = actions;
    wordKeyboard.classList.toggle("word-keyboard--russian", wordLanguage === "ru");
    wordKeyboard.replaceChildren();

    rows.forEach((keys) => {
      const row = document.createElement("div");
      row.className = "word-key-row";
      keys.forEach((key) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "word-key";
        button.dataset.key = key;
        button.textContent = key === "BACKSPACE" ? "⌫" : key === "ENTER" ? "enter" : key.toLocaleLowerCase();
        button.setAttribute("aria-label", key === "BACKSPACE" ? "Backspace" : key === "ENTER" ? "Submit guess" : key);
        if (key === "ENTER" || key === "BACKSPACE") {
          button.classList.add("word-key--wide");
        }
        row.append(button);
      });
      wordKeyboard.append(row);
    });
  }

  function updateKeyboardStates({ word, states }) {
    states.forEach((state, index) => {
      const letter = word[index];
      if (!wordKeyboardStates[letter] || stateRank[state] > stateRank[wordKeyboardStates[letter]]) {
        wordKeyboardStates[letter] = state;
      }
    });
  }

  function updateWordStatus() {
    const remaining = 6 - wordGuesses.length;
    if (wordGuesses.at(-1)?.word === wordAnswer) {
      wordStatus.textContent = `Solved in ${wordGuesses.length}/6.`;
    } else if (wordFinished) {
      wordStatus.textContent = `The word was ${wordAnswer}.`;
    } else {
      wordStatus.textContent = `${remaining} ${remaining === 1 ? "try" : "tries"} left.`;
    }
  }

  function persistWordGame() {
    writeSavedValue(wordStorageKey, {
      answer: wordAnswer,
      guesses: wordGuesses,
      currentGuess: wordCurrentGuess,
      finished: wordFinished,
      resultRecorded: wordResultRecorded,
    });
  }

  function loadWordGame({
    mode = wordMode,
    dateKey = currentUtcDateKey(),
    language = wordLanguage,
    length = Number(wordLengthSelect.value),
    forceNew = false,
  } = {}) {
    wordMode = mode;
    wordLanguage = language;
    wordLength = Number(length);
    wordDateKey = dateKey;
    wordLanguageSelect.value = wordLanguage;
    wordLengthSelect.value = String(wordLength);
    wordStorageKey = createWordStorageKey(mode, wordLength, dateKey, language);

    const daily = mode === "daily" || mode === "past";
    const dailyPuzzle = daily ? dailyWordFor(language, wordLength, dateKey) : null;
    const answers = wordAnswerList(language, wordLength);
    const saved = readSavedValue(wordStorageKey);
    const validSave = !forceNew && wordSaveIsValid(saved, daily ? dailyPuzzle.answer : saved?.answer, language, wordLength)
      && (daily || answers.includes(saved.answer)) ? saved : null;
    const nextAnswers = forceNew ? answers.filter((answer) => answer !== saved?.answer) : answers;
    wordAnswer = daily
      ? dailyPuzzle.answer
      : validSave?.answer ?? nextAnswers[Math.floor(Math.random() * nextAnswers.length)];

    wordGuesses = validSave ? validSave.guesses.map(({ word }) => ({ word, states: scoreWordGuess(word, wordAnswer) })) : [];
    wordFinished = wordGuesses.length === 6 || wordGuesses.at(-1)?.word === wordAnswer;
    wordCurrentGuess = wordFinished ? "" : validSave?.currentGuess ?? "";
    wordResultRecorded = wordFinished && Boolean(validSave?.resultRecorded);
    wordKeyboardStates = {};
    wordGuesses.forEach(updateKeyboardStates);

    wordModeSelect.value = mode;
    wordNewGame.textContent = mode === "past" ? "replay puzzle" : "new game";
    wordNewGame.title = mode === "past" ? "Restart this archived puzzle" : "Start a new endless puzzle";
    wordPuzzleMeta.textContent = mode === "infinite"
      ? `${wordLength} ${wordLanguage === "ru" ? "букв" : "letters"} · endless mode`
      : `${mode === "past" ? "archive" : "daily"} #${dailyPuzzle.day} · ${dateKeyToShortDate(dateKey)}`;
    wordGrid.style.setProperty("--word-length", String(wordLength));
    wordGrid.style.setProperty("--word-grid-width", `${wordLength * (wordLength > 5 ? 38 : 44) + (wordLength - 1) * 4}px`);
    createWordGrid();
    createWordKeyboard();
    renderWordGame();
    updateWordStatus();

    if (!validSave) {
      persistWordGame();
    }
  }

  function updateWordStats(won) {
    if (wordMode === "past" || wordResultRecorded) {
      return;
    }

    const savedStats = readWordStats(wordLanguage, wordLength);
    const distribution = Array.isArray(savedStats.distribution)
      ? savedStats.distribution.slice(0, 6).map((count) => Number(count) || 0)
      : [0, 0, 0, 0, 0, 0];
    const nextStats = {
      played: (Number(savedStats.played) || 0) + 1,
      wins: (Number(savedStats.wins) || 0) + (won ? 1 : 0),
      currentStreak: wordMode === "daily"
        ? won
          ? (Number(savedStats.currentStreak) || 0) + 1
          : 0
        : Number(savedStats.currentStreak) || 0,
      bestStreak: Number(savedStats.bestStreak) || 0,
      distribution: distribution.slice(0, 6),
    };
    while (nextStats.distribution.length < 6) {
      nextStats.distribution.push(0);
    }
    if (won) {
      nextStats.bestStreak = Math.max(nextStats.bestStreak, nextStats.currentStreak);
      nextStats.distribution[wordGuesses.length - 1] += 1;
    }

    writeSavedValue(wordStatsStorageKey(wordLanguage, wordLength), nextStats);
    wordResultRecorded = true;
  }

  function submitWordGuess() {
    if (wordFinished) {
      return;
    }
    if (wordCurrentGuess.length !== wordLength) {
      wordStatus.textContent = `Enter a ${wordLength}-letter word.`;
      return;
    }
    if (!validWordSets[wordLanguage].has(wordCurrentGuess)) {
      wordStatus.textContent = "That word is not in the accepted list.";
      wordGrid.classList.remove("is-shaking");
      void wordGrid.offsetWidth;
      wordGrid.classList.add("is-shaking");
      return;
    }

    wordGrid.classList.remove("is-shaking");
    const entry = { word: wordCurrentGuess, states: scoreWordGuess(wordCurrentGuess, wordAnswer) };
    wordGuesses.push(entry);
    wordCurrentGuess = "";
    updateKeyboardStates(entry);

    const won = entry.word === wordAnswer;
    wordFinished = won || wordGuesses.length === 6;
    updateWordStatus();
    if (wordFinished) {
      updateWordStats(won);
    }

    persistWordGame();
    renderWordGame(wordGuesses.length - 1);
  }

  function createWordGrid() {
    wordGrid.classList.remove("is-shaking");
    wordGrid.replaceChildren();
    for (let rowIndex = 0; rowIndex < 6; rowIndex += 1) {
      const row = document.createElement("div");
      row.className = "word-row";
      row.setAttribute("role", "row");
      const entry = wordGuesses[rowIndex];
      for (let column = 0; column < wordLength; column += 1) {
        const cell = document.createElement("span");
        cell.className = "word-cell";
        cell.setAttribute("role", "gridcell");
        cell.style.setProperty("--reveal-delay", `${column * 55}ms`);
        if (entry) showScoredCell(cell, entry.word[column], entry.states[column]);
        row.append(cell);
      }
      wordGrid.append(row);
    }
  }

  function showScoredCell(cell, letter, state) {
    cell.textContent = letter;
    cell.className = `word-cell ${state}`;
    cell.setAttribute("aria-label", `${letter}, ${stateLabels[state]}`);
  }

  function renderWordGame(revealRowIndex = -1) {
    const greenHints = Array(wordLength).fill("");
    wordGuesses.forEach((entry) => {
      entry.states.forEach((state, index) => {
        if (state === "is-correct") {
          greenHints[index] = entry.word[index];
        }
      });
    });

    const activeRowIndex = wordGuesses.length;
    const entry = wordGuesses[revealRowIndex];
    if (entry) {
      Array.from(wordGrid.children[revealRowIndex].children).forEach((cell, column) => {
        showScoredCell(cell, entry.word[column], entry.states[column]);
        cell.classList.add("is-revealing");
      });
    }
    if (!wordFinished) {
      Array.from(wordGrid.children[activeRowIndex].children).forEach((cell, column) => {
        const typedLetter = wordCurrentGuess[column];
        const placeholder = !typedLetter && wordPlaceholders.checked ? greenHints[column] : "";
        cell.textContent = typedLetter || placeholder;
        cell.classList.toggle("is-typed", Boolean(typedLetter));
        cell.classList.toggle("is-placeholder", Boolean(placeholder));
      });
    }

    wordKeyboard.querySelectorAll("[data-key]").forEach((button) => {
      const state = wordKeyboardStates[button.dataset.key];
      button.classList.remove("is-correct", "is-present", "is-absent");
      if (state) {
        button.classList.add(state);
      }
      button.disabled = wordFinished;
    });
    wordPanel.classList.toggle("is-colorblind", wordColorblindHints.checked);
  }

  function handleWordKey(key) {
    if (wordFinished) {
      return;
    }
    if (key === "ENTER") {
      submitWordGuess();
      return;
    }
    if (key === "BACKSPACE") {
      if (!wordCurrentGuess) return;
      wordCurrentGuess = wordCurrentGuess.slice(0, -1);
    } else {
      const letter = normalizeWordLetter(key, wordLanguage);
      if (letter.length !== 1 || !wordLetterPattern(wordLanguage).test(letter) || wordCurrentGuess.length >= wordLength) {
        return;
      }
      wordCurrentGuess += letter;
    }

    wordGrid.classList.remove("is-shaking");
    updateWordStatus();
    persistWordGame();
    renderWordGame();
  }

  function renderWordStats() {
    const stats = readWordStats(wordLanguage, wordLength);
    const played = Number(stats.played) || 0;
    const wins = Number(stats.wins) || 0;
    const distribution = Array.isArray(stats.distribution) ? stats.distribution : [];
    const summary = document.createElement("div");
    summary.className = "word-stats-summary";
    [
      ["played", played],
      ["win %", played ? Math.round((wins / played) * 100) : 0],
      ["streak", Number(stats.currentStreak) || 0],
      ["best", Number(stats.bestStreak) || 0],
    ].forEach(([label, value]) => {
      const item = document.createElement("div");
      const statistic = document.createElement("strong");
      statistic.textContent = String(value);
      const caption = document.createElement("span");
      caption.textContent = label;
      item.append(statistic, caption);
      summary.append(item);
    });
    wordStatsElement.replaceChildren(summary);

    const heading = document.createElement("p");
    heading.className = "word-stats-label";
    heading.textContent = `${wordLanguage === "ru" ? "russian" : "english"} · ${wordLength} letters · guess distribution`;
    wordStatsElement.append(heading);
    const maximum = Math.max(1, ...distribution);
    for (let index = 0; index < 6; index += 1) {
      const row = document.createElement("div");
      row.className = "word-stats-row";
      const label = document.createElement("span");
      label.textContent = String(index + 1);
      const bar = document.createElement("span");
      bar.className = "word-stats-bar";
      const count = Number(distribution[index]) || 0;
      bar.style.width = `${Math.max(8, (count / maximum) * 100)}%`;
      bar.textContent = String(count);
      row.append(label, bar);
      wordStatsElement.append(row);
    }
  }

  function dateNumberToKey(dayNumber) {
    return new Date(dayNumber * 86400000).toISOString().slice(0, 10);
  }

  function renderWordArchive() {
    wordArchiveList.replaceChildren();
    const today = currentUtcDateKey();
    const firstDay = dateKeyNumber(wordFirstPuzzleDate);
    const lastDay = Math.max(firstDay, dateKeyNumber(today));
    const languages = ["en", "ru"];
    const lengths = [4, 5, 6, 7];

    for (let dayNumber = lastDay; dayNumber >= firstDay; dayNumber -= 1) {
      const dateKey = dateNumberToKey(dayNumber);
      const puzzle = document.createElement("section");
      puzzle.className = "word-archive-day";
      const heading = document.createElement("div");
      heading.className = "word-archive-date";
      const number = document.createElement("strong");
      number.textContent = `#${wordDayNumber(dateKey)}`;
      const date = document.createElement("time");
      date.dateTime = dateKey;
      date.textContent = `${dateKeyToShortDate(dateKey)}${dateKey === today ? " · today" : ""}`;
      heading.append(number, date);

      const choices = document.createElement("div");
      choices.className = "word-archive-choices";
      languages.forEach((language) => {
        lengths.forEach((length) => {
          const button = document.createElement("button");
          const saved = readSavedValue(createWordStorageKey("past", length, dateKey, language));
          button.type = "button";
          button.className = "word-archive-choice";
          if (saved && (saved.guesses?.length || saved.finished)) {
            button.classList.add("is-played");
          }
          button.textContent = `${language}${length}`;
          button.setAttribute(
            "aria-label",
            `${language === "en" ? "English" : "Russian"}, ${length} letters, puzzle ${wordDayNumber(dateKey)}, ${dateKeyToShortDate(dateKey)}`,
          );
          button.addEventListener("click", () => {
            wordArchiveDialog.close();
            wordPastToggle.setAttribute("aria-expanded", "false");
            loadWordGame({ mode: dateKey === today ? "daily" : "past", dateKey, language, length });
            wordPanel.focus({ preventScroll: true });
            wordPanel.scrollIntoView({ block: "nearest" });
          });
          choices.append(button);
        });
      });
      puzzle.append(heading, choices);
      wordArchiveList.append(puzzle);
    }
  }

  wordKeyboard.addEventListener("click", (event) => {
    const button = event.target.closest("[data-key]");
    if (button && !button.disabled) {
      if (event.detail > 0) wordPanel.focus({ preventScroll: true });
      handleWordKey(button.dataset.key);
    }
  });

  wordPanel.addEventListener("keydown", (event) => {
    if (
      wordFinished ||
      wordStatsDialog.open ||
      wordArchiveDialog.open ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    const control = event.target.closest("button, input, select");
    if (control && !control.matches(".word-key")) {
      return;
    }
    if (event.key === "Enter") {
      if (control) return;
      event.preventDefault();
      if (!event.repeat) handleWordKey("ENTER");
    } else if (event.key === "Backspace") {
      event.preventDefault();
      handleWordKey("BACKSPACE");
    } else if (event.key.length === 1 && wordLetterPattern(wordLanguage).test(normalizeWordLetter(event.key, wordLanguage))) {
      event.preventDefault();
      if (!event.repeat) handleWordKey(event.key);
    }
  });

  wordModeSelect.addEventListener("change", () => {
    loadWordGame({ mode: wordModeSelect.value });
    wordPanel.focus({ preventScroll: true });
  });

  wordLengthSelect.addEventListener("change", () => {
    loadWordGame({
      mode: wordMode,
      dateKey: wordDateKey,
      length: Number(wordLengthSelect.value),
    });
    wordPanel.focus({ preventScroll: true });
  });

  wordLanguageSelect.addEventListener("change", () => {
    wordLanguage = wordLanguageSelect.value;
    writeSavedValue("alone.word.language.v1", wordLanguage);
    loadWordGame({
      mode: wordMode,
      dateKey: wordDateKey,
      language: wordLanguage,
    });
    wordPanel.focus({ preventScroll: true });
  });

  wordPastToggle.addEventListener("click", () => {
    renderWordArchive();
    wordPastToggle.setAttribute("aria-expanded", "true");
    if (typeof wordArchiveDialog.showModal === "function") {
      wordArchiveDialog.showModal();
    }
  });
  wordArchiveDialog.addEventListener("close", () => {
    wordPastToggle.setAttribute("aria-expanded", "false");
  });

  wordNewGame.addEventListener("click", () => {
    if (wordMode === "past") {
      loadWordGame({ mode: "past", dateKey: wordDateKey, forceNew: true });
    } else {
      loadWordGame({ mode: "infinite", forceNew: true });
    }
    wordPanel.focus({ preventScroll: true });
  });

  wordOptionsToggle.addEventListener("click", () => {
    const isOpening = wordOptions.hidden;
    wordOptions.hidden = !isOpening;
    wordOptionsToggle.setAttribute("aria-expanded", String(isOpening));
  });

  const savedWordOptions = readSavedValue("alone.word.options.v1") || {};
  wordColorblindHints.checked = Boolean(savedWordOptions.colorblindHints);
  wordSwapKeys.checked = Boolean(savedWordOptions.swapEnterAndBackspace);
  wordPlaceholders.checked = Boolean(savedWordOptions.placeholders);

  function saveWordOptions() {
    writeSavedValue("alone.word.options.v1", {
      colorblindHints: wordColorblindHints.checked,
      swapEnterAndBackspace: wordSwapKeys.checked,
      placeholders: wordPlaceholders.checked,
    });
  }

  wordColorblindHints.addEventListener("change", () => {
    saveWordOptions();
    renderWordGame();
  });
  wordSwapKeys.addEventListener("change", () => {
    saveWordOptions();
    createWordKeyboard();
    renderWordGame();
  });
  wordPlaceholders.addEventListener("change", () => {
    saveWordOptions();
    renderWordGame();
  });

  document.getElementById("word-reset-stats").addEventListener("click", () => {
    if (!window.confirm("Reset Wordle statistics for every language and word length? This cannot be undone.")) {
      return;
    }
    try {
      for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
        const key = window.localStorage.key(index);
        if (key && key.startsWith("alone.word.stats.")) {
          window.localStorage.removeItem(key);
        }
      }
      window.localStorage.removeItem("alone.word.stats.v1");
    } catch (error) {
      console.error("Could not reset Wordle statistics.", error);
      wordStatus.textContent = "Could not reset statistics. Check browser storage permissions.";
      return;
    }
    renderWordStats();
    wordStatus.textContent = "Statistics reset.";
  });

  document.getElementById("word-stats-open").addEventListener("click", () => {
    renderWordStats();
    if (typeof wordStatsDialog.showModal === "function") {
      wordStatsDialog.showModal();
    }
  });

  loadWordGame({ language: wordLanguage });
})();
