"use strict";

(() => {
  const width = 480;
  const height = 320;
  const inset = 20;
  const ballRadius = 6;
  const relayRadius = 13;
  const exitRadius = 20;
  const epsilon = 1e-8;

  const levels = [
    { start: [82, 208], relays: [[218, 156]], exit: [376, 96], bounceLimit: 0, hintDegrees: -21 },
    { start: [80, 222], relays: [[213, 270]], exit: [377, 138], bounceLimit: 1, hintDegrees: 39 },
    { start: [388, 239], relays: [[277, 148], [86, 48]], exit: [97, 166], bounceLimit: 2, hintDegrees: -141 },
    { start: [278, 226], relays: [[194, 243], [69, 47]], exit: [96, 188], bounceLimit: 3, hintDegrees: 123 },
    { start: [105, 220], relays: [[233, 133], [418, 33], [327, 152]], exit: [145, 275], bounceLimit: 2, hintDegrees: -34 },
    { start: [298, 236], relays: [[387, 140], [353, 93], [200, 258]], exit: [47, 177], bounceLimit: 3, hintDegrees: -47 },
    { start: [82, 92], relays: [[177, 134], [423, 277], [223, 234]], exit: [187, 70], bounceLimit: 3, hintDegrees: 24 },
    { start: [365, 156], relays: [[220, 114], [74, 42], [336, 73]], exit: [196, 185], bounceLimit: 3, hintDegrees: -164 },
    { start: [222, 184], relays: [[256, 115], [384, 188], [412, 157], [311, 90]], exit: [240, 236], bounceLimit: 4, hintDegrees: -64 },
    { start: [194, 120], relays: [[249, 196], [382, 222], [419, 58], [306, 138]], exit: [118, 203], bounceLimit: 4, hintDegrees: 54 },
    { start: [351, 233], relays: [[289, 105], [165, 188], [56, 189], [48, 58], [123, 138]], exit: [285, 132], bounceLimit: 5, hintDegrees: -116 },
    { start: [342, 233], relays: [[262, 105], [135, 138], [88, 169], [225, 90], [316, 236]], exit: [418, 200], bounceLimit: 5, hintDegrees: -122 },
  ];

  function ray(angle) {
    return [Math.cos(angle), Math.sin(angle)];
  }

  function advance([x, y], [dx, dy], distance) {
    return [x + dx * distance, y + dy * distance];
  }

  function distanceToWall(position, direction, size) {
    if (Math.abs(direction) < epsilon) return Infinity;
    const edge = direction > 0 ? size - inset : inset;
    return Math.max(0, (edge - position) / direction);
  }

  function wallDistances([x, y], [dx, dy]) {
    return [distanceToWall(x, dx, width), distanceToWall(y, dy, height)];
  }

  function aimPoint(start, angle) {
    const direction = ray(angle);
    return advance(start, direction, Math.min(...wallDistances(start, direction)));
  }

  // First distance at which the ball's path overlaps a circle on this leg.
  function circleEntry([x, y], [dx, dy], [cx, cy], radius, length, after = 0) {
    const forward = (cx - x) * dx + (cy - y) * dy;
    const cross = (cx - x) * dy - (cy - y) * dx;
    if (Math.abs(cross) > radius) return Infinity;
    const halfChord = Math.sqrt(radius ** 2 - cross ** 2);
    const entry = Math.max(after, forward - halfChord);
    return entry <= Math.min(length, forward + halfChord) ? entry : Infinity;
  }

  function planShot(level, angle) {
    const direction = ray(angle);
    const points = [{ position: level.start, distance: 0 }];
    const litAt = level.relays.map(() => Infinity);
    const bounceAt = [];
    let position = level.start;
    let distance = 0;
    let won = false;

    while (true) {
      const [toVertical, toHorizontal] = wallDistances(position, direction);
      const length = Math.min(toVertical, toHorizontal);

      level.relays.forEach((relay, index) => {
        if (litAt[index] !== Infinity) return;
        litAt[index] = distance + circleEntry(position, direction, relay, relayRadius + ballRadius, length);
      });

      const unlock = Math.max(0, ...litAt) - distance;
      const exitAt = circleEntry(position, direction, level.exit, exitRadius, length, Math.max(0, unlock));
      won = exitAt !== Infinity;
      const travelled = won ? exitAt : length;
      position = advance(position, direction, travelled);
      distance += travelled;
      points.push({ position, distance });

      // The final leg can still reach the exit with zero bounces left.
      if (won || bounceAt.length === level.bounceLimit) break;
      bounceAt.push(distance);

      // A corner reflects both components and uses one bounce.
      if (toVertical <= length + epsilon) direction[0] *= -1;
      if (toHorizontal <= length + epsilon) direction[1] *= -1;
    }

    return { points, litAt, bounceAt, distance, won };
  }

  function positionAt(points, distance) {
    const end = points.findIndex((point, index) => index > 0 && point.distance > distance);
    if (end === -1) return points.at(-1).position;
    const from = points[end - 1];
    const to = points[end];
    const fraction = (distance - from.distance) / (to.distance - from.distance);
    return from.position.map((coordinate, index) => coordinate + (to.position[index] - coordinate) * fraction);
  }

  window.LaunchBallMechanics = {
    levels, width, height, inset, ballRadius, relayRadius, exitRadius, aimPoint, planShot, positionAt,
  };
})();
