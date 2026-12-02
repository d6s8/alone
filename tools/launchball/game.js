"use strict";

(() => {
  const M = window.LaunchBallMechanics;
  const panel = document.getElementById("game-launchball");
  const board = document.getElementById("launch-board");
  const levelSelect = document.getElementById("launch-level");
  const hintButton = document.getElementById("launch-hint");
  const retryButton = document.getElementById("launch-retry");
  const nextButton = document.getElementById("launch-next");
  const status = document.getElementById("launch-status");
  const relaysLabel = document.getElementById("launch-relays");
  const bouncesLabel = document.getElementById("launch-bounces");
  const context = board.getContext("2d");
  const saveKey = "alone.launchball.cleared.v1";
  const speed = 500;

  if (!context) {
    status.textContent = board.textContent.trim();
    hintButton.disabled = true;
    retryButton.disabled = true;
    levelSelect.disabled = true;
    return;
  }

  const scale = Math.min(window.devicePixelRatio || 1, 2);
  board.width = M.width * scale;
  board.height = M.height * scale;
  context.scale(board.width / M.width, board.height / M.height);

  const saved = readSavedValue(saveKey);
  let cleared = Number.isInteger(saved) && saved >= 0 && saved <= M.levels.length ? saved : 0;
  let levelIndex = Math.min(cleared, M.levels.length - 1);
  let phase = "ready";
  let pointer = null;
  let aim = 0;
  let showAim = false;
  let hint = null;
  let shot = null;
  let frame = 0;

  const levelOptions = M.levels.map((_, index) => {
    const option = new Option(String(index + 1), String(index));
    levelSelect.add(option);
    return option;
  });

  function updateLevels() {
    levelOptions.forEach((option, index) => {
      option.disabled = index > cleared;
      option.textContent = index < cleared ? `${index + 1} ✓` : String(index + 1);
    });
    levelSelect.value = String(levelIndex);
  }

  function circle([x, y], radius, { fill, stroke, weight = 1 }) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
    if (stroke) {
      context.lineWidth = weight;
      context.strokeStyle = stroke;
      context.stroke();
    }
  }

  function drawRoom() {
    const wall = M.inset - M.ballRadius;
    context.fillStyle = "#141a22";
    context.fillRect(0, 0, M.width, M.height);
    context.fillStyle = "#191f29";
    context.fillRect(wall, wall, M.width - 2 * wall, M.height - 2 * wall);
    context.fillStyle = "#303c4d";
    for (let x = 30; x < M.width - wall; x += 20) {
      for (let y = 30; y < M.height - wall; y += 20) context.fillRect(x, y, 2, 2);
    }
    context.lineWidth = 2;
    context.strokeStyle = "#516078";
    context.strokeRect(wall, wall, M.width - 2 * wall, M.height - 2 * wall);
  }

  function drawExit([x, y], unlocked) {
    const color = unlocked ? "#8ac8b5" : "#8491a6";
    context.setLineDash(unlocked ? [] : [4, 4]);
    circle([x, y], M.exitRadius, { fill: "#141a22", stroke: color, weight: 2 });
    context.setLineDash([]);

    context.strokeStyle = color;
    context.lineWidth = 2;
    context.beginPath();
    if (unlocked) {
      context.moveTo(x - 6, y);
      context.lineTo(x + 6, y);
      context.moveTo(x + 1, y - 5);
      context.lineTo(x + 6, y);
      context.lineTo(x + 1, y + 5);
    } else {
      context.rect(x - 5, y - 1, 10, 7);
      context.moveTo(x - 3, y - 1);
      context.lineTo(x - 3, y - 4);
      context.arc(x, y - 4, 3, Math.PI, 0);
      context.lineTo(x + 3, y - 1);
    }
    context.stroke();
  }

  function drawGuide(start, end, color, dash, markerRadius) {
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.setLineDash(dash);
    context.beginPath();
    context.moveTo(...start);
    context.lineTo(...end);
    context.stroke();
    context.setLineDash([]);
    circle(end, markerRadius, { stroke: color, weight: 2 });
  }

  function draw(distance = 0) {
    const level = M.levels[levelIndex];
    let activeRelays = 0;
    drawRoom();
    level.relays.forEach((relay, index) => {
      const active = shot?.litAt[index] <= distance;
      if (active) activeRelays += 1;
      const color = active ? "#8ac8b5" : "#86b6de";
      circle(relay, M.relayRadius, { fill: active ? "#3c6258" : "#243447", stroke: color, weight: 2 });
      circle(relay, active ? 5 : 3, { fill: color });
    });
    drawExit(level.exit, activeRelays === level.relays.length);

    if (phase === "ready") {
      if (hint) drawGuide(level.start, hint.target, "#86b6de", [2, 6], 9);
      if (showAim && aim !== hint?.angle) {
        drawGuide(level.start, M.aimPoint(level.start, aim), "#e8ad76", [4, 7], 4);
      }
    }

    if (shot) {
      for (let offset = 48; offset > 0; offset -= 8) {
        if (distance < offset) continue;
        const opacity = 0.6 - offset / 100;
        circle(M.positionAt(shot.points, distance - offset), 4, { fill: `rgba(232, 173, 118, ${opacity})` });
      }
    }
    const position = shot ? M.positionAt(shot.points, distance) : level.start;
    circle(position, M.ballRadius + 4, { stroke: "#e8ad7666" });
    circle(position, M.ballRadius, { fill: "#f1bc8a" });

    const count = `relays ${activeRelays}/${level.relays.length}`;
    if (relaysLabel.textContent !== count) relaysLabel.textContent = count;
    const used = shot ? shot.bounceAt.filter((at) => at <= distance).length : 0;
    const bouncesLeft = String(level.bounceLimit - used);
    if (bouncesLabel.textContent !== bouncesLeft) bouncesLabel.textContent = bouncesLeft;
  }

  function clearPointer() {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    if (board.hasPointerCapture(id)) board.releasePointerCapture(id);
  }

  function reset(index = levelIndex) {
    cancelAnimationFrame(frame);
    clearPointer();
    levelIndex = index;
    aim = 0;
    showAim = document.activeElement === board;
    hint = null;
    hintButton.setAttribute("aria-pressed", "false");
    hintButton.disabled = false;
    shot = null;
    phase = "ready";
    nextButton.disabled = true;
    status.textContent = "Ready to launch.";
    updateLevels();
    draw();
  }

  function finish() {
    const { won } = shot;
    phase = won ? "won" : "miss";
    if (!won) {
      hintButton.disabled = false;
      hintButton.setAttribute("aria-pressed", "false");
      status.textContent = "Bounce limit reached. Try a new angle.";
      return;
    }
    if (cleared <= levelIndex) {
      cleared = levelIndex + 1;
      writeSavedValue(saveKey, cleared);
      updateLevels();
    }
    const finalLevel = levelIndex === M.levels.length - 1;
    nextButton.disabled = finalLevel;
    status.textContent = finalLevel ? "All levels cleared!" : "Exit reached. Next level unlocked.";
  }

  function launch() {
    if (phase !== "ready") return;
    phase = "rolling";
    hintButton.disabled = true;
    hintButton.setAttribute("aria-pressed", "false");
    status.textContent = "Ball in motion…";
    shot = M.planShot(M.levels[levelIndex], aim);
    const start = performance.now();

    function tick(now) {
      if (panel.hidden) {
        reset();
        return;
      }
      const distance = Math.min(shot.distance, Math.max(0, now - start) * speed / 1000);
      draw(distance);
      if (distance < shot.distance) frame = requestAnimationFrame(tick);
      else finish();
    }

    draw();
    frame = requestAnimationFrame(tick);
  }

  function setPointerAim(event) {
    const bounds = board.getBoundingClientRect();
    const [x, y] = M.levels[levelIndex].start;
    const pointerX = (event.clientX - bounds.left) * M.width / bounds.width;
    const pointerY = (event.clientY - bounds.top) * M.height / bounds.height;
    const dx = pointerX - x;
    const dy = pointerY - y;
    if (Math.hypot(dx, dy) < M.ballRadius * 2) return false;
    const onHint = hint && Math.hypot(pointerX - hint.target[0], pointerY - hint.target[1]) <= 22;
    aim = onHint ? hint.angle : Math.atan2(dy, dx);
    showAim = true;
    draw();
    return true;
  }

  board.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary || pointer !== null) return;
    if (phase === "miss") reset();
    if (phase !== "ready") return;
    pointer = event.pointerId;
    board.focus({ preventScroll: true });
    board.setPointerCapture(pointer);
    setPointerAim(event);
  });

  board.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointer) setPointerAim(event);
  });

  board.addEventListener("pointerup", (event) => {
    if (event.pointerId !== pointer) return;
    const aimed = setPointerAim(event);
    clearPointer();
    if (aimed) launch();
  });

  function cancelAim(event) {
    if (event.pointerId !== pointer) return;
    clearPointer();
    showAim = false;
    draw();
  }

  board.addEventListener("pointercancel", cancelAim);
  board.addEventListener("lostpointercapture", cancelAim);

  board.addEventListener("focus", () => {
    if (phase !== "ready") return;
    showAim = true;
    draw();
  });

  board.addEventListener("blur", () => {
    if (phase !== "ready" || pointer !== null) return;
    showAim = false;
    draw();
  });

  board.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const shoot = event.key === "Enter" || event.key === " ";
    const retry = event.key.toLowerCase() === "r";
    if (!direction && !shoot && !retry) return;
    event.preventDefault();
    if (retry) {
      reset();
      return;
    }
    if (pointer !== null || (shoot && event.repeat)) return;
    if (phase === "miss") {
      const previousAim = aim;
      reset();
      aim = previousAim;
    }
    if (phase !== "ready") return;
    if (shoot) launch();
    else {
      aim += direction * Math.PI / (event.shiftKey ? 720 : 90);
      showAim = true;
      draw();
    }
  });

  levelSelect.addEventListener("change", () => reset(Number(levelSelect.value)));
  hintButton.addEventListener("click", () => {
    if (phase === "miss") reset();
    if (phase !== "ready") return;
    if (hint) {
      hint = null;
    } else {
      const level = M.levels[levelIndex];
      aim = level.hintDegrees * Math.PI / 180;
      hint = { angle: aim, target: M.planShot(level, aim).points[1].position };
    }
    hintButton.setAttribute("aria-pressed", String(Boolean(hint)));
    status.textContent = hint ? "Tap the blue ring to launch, or focus the board and press Enter." : "Ready to launch.";
    draw();
  });
  retryButton.addEventListener("click", () => {
    reset();
    board.focus();
  });
  nextButton.addEventListener("click", () => {
    reset(levelIndex + 1);
    board.focus();
  });

  new MutationObserver(() => {
    if (panel.hidden && (phase === "rolling" || pointer !== null)) reset();
  }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });

  reset();
})();
