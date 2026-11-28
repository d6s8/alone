"use strict";

(() => {
  const M = window.Game2048Mechanics;
  const boardEl = document.getElementById("nb-board");
  const scoreEl = document.getElementById("nb-score");
  const bestEl = document.getElementById("nb-best");
  const statusEl = document.getElementById("nb-status");
  const newGameBtn = document.getElementById("nb-new-game");
  const undoBtn = document.getElementById("nb-undo");
  const panel = document.getElementById("game-2048");
  const gameOverEl = document.getElementById("nb-gameover");
  const gameOverScoreEl = document.getElementById("nb-gameover-score");
  const SIZE = 4;
  const WIN_TILE = 2048;
  const BEST_KEY = "alone.2048.best.v1";
  const GAME_KEY = "alone.2048.game.v1";

  let grid = [];
  let score = 0;
  let best = readBest();
  let lost = false;
  let previous = null;

  const keyMap = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
  let touchStart = null;

  function readBest() {
    const value = readSavedValue(BEST_KEY);
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
  }

  function isSavedPosition(value) {
    return Number.isSafeInteger(value?.score) && value.score >= 0
      && Array.isArray(value.grid) && value.grid.length === SIZE
      && value.grid.every((row) => Array.isArray(row) && row.length === SIZE && row.every((tile) =>
        tile === 0 || (Number.isSafeInteger(tile) && tile >= 2 && 2 ** Math.floor(Math.log2(tile)) === tile),
      ))
      && value.grid.some((row) => row.some((tile) => tile > 0));
  }

  function saveGame() {
    writeSavedValue(GAME_KEY, { grid, score, previous });
  }

  function updateBest() {
    if (score > best) {
      best = score;
      writeSavedValue(BEST_KEY, best);
    }
  }

  function newGame() {
    grid = M.createGrid(SIZE);
    M.spawnTile(grid, Math.random);
    M.spawnTile(grid, Math.random);
    score = 0;
    previous = null;
    saveGame();
    render("Arrow keys or swipe.");
  }

  function render(message = "") {
    lost = !M.canMove(grid);
    statusEl.textContent = lost ? "Game over. Try again."
      : message || (M.hasWin(grid, WIN_TILE) ? "You reached 2048! Keep playing." : "");
    gameOverEl.hidden = !lost;
    gameOverScoreEl.textContent = String(score);
    undoBtn.disabled = !previous;
    boardEl.replaceChildren();
    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const tile = document.createElement("div");
        const value = grid[r][c];
        tile.className = value ? `nb-cell nb-tile nb-tile--${value}` : "nb-cell";
        if (value) tile.textContent = String(value);
        boardEl.append(tile);
      }
    }
  }

  function applyMove(direction) {
    if (lost || panel.hidden) return;
    const before = grid.map((row) => row.slice());
    let gained = 0;
    if (direction === "left") gained = M.moveLeft(grid);
    else if (direction === "right") gained = M.moveRight(grid);
    else if (direction === "up") gained = M.moveUp(grid);
    else if (direction === "down") gained = M.moveDown(grid);
    const moved = before.some((row, r) => grid[r].some((v, c) => v !== row[c]));
    if (!moved) return;
    previous = { grid: before, score };
    score += gained;
    M.spawnTile(grid, Math.random);
    saveGame();
    updateBest();
    render();
  }

  newGameBtn.addEventListener("click", newGame);
  undoBtn.addEventListener("click", () => {
    if (!previous) return;
    grid = previous.grid;
    score = previous.score;
    previous = null;
    saveGame();
    render("Move undone.");
  });

  document.addEventListener("keydown", (event) => {
    const direction = keyMap[event.key];
    if (!direction || panel.hidden || lost || event.repeat || event.altKey || event.ctrlKey || event.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    event.preventDefault();
    applyMove(direction);
  });

  boardEl.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.touches[0];
      if (touch) touchStart = { x: touch.clientX, y: touch.clientY };
    },
    { passive: true },
  );

  boardEl.addEventListener("touchend", (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const start = touchStart;
    touchStart = null;
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    applyMove(direction);
  });
  boardEl.addEventListener("touchcancel", () => { touchStart = null; });

  const saved = readSavedValue(GAME_KEY);
  if (isSavedPosition(saved)) {
    grid = saved.grid;
    score = saved.score;
    previous = isSavedPosition(saved.previous) ? saved.previous : null;
    updateBest();
    render();
  } else {
    newGame();
  }
})();
