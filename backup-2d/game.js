// Part 1: 3D Perspective Grid & Starfighter Renderer
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const appShell = document.getElementById("appShell");
const overlayActions = document.getElementById("overlayActions");
const startBtn = document.getElementById("startBtn");
const resumeBtn = document.getElementById("resumeBtn");
const exitOverlayBtn = document.getElementById("exitOverlayBtn");

const menuModal = document.getElementById("menuModal");
const playerNameInput = document.getElementById("playerNameInput");
const speedSlider = document.getElementById("speedSlider");
const speedValueLabel = document.getElementById("speedValueLabel");
const speedDownBtn = document.getElementById("speedDownBtn");
const speedUpBtn = document.getElementById("speedUpBtn");
const menuResumeBtn = document.getElementById("menuResumeBtn");
const menuRestartBtn = document.getElementById("menuRestartBtn");
const menuExitBtn = document.getElementById("menuExitBtn");

const menuBtn = document.getElementById("menuBtn");
const pauseBtn = document.getElementById("pauseBtn");
const exitBtn = document.getElementById("exitBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");

const HORIZON_Y = canvas.height / 2;
const PROJ_SCALE = Math.round(canvas.height * 0.715); // ~400 for 560px height
const ROAD_HALF_WIDTH = 350;
const ROAD_FLOOR_Y = 140;
const SHIP_Z = 275;
const SHIP_SCALE = PROJ_SCALE / SHIP_Z;
const SHIP_SCREEN_Y = canvas.height - 76;
const BASE_SPEED = 5.0;
const MAX_SPEED = 16.5;

// Soft distant stars in the upper viewport.
const stars = Array.from({ length: 95 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * (HORIZON_Y - 14),
  r: 0.5 + Math.random() * 1.4,
  phase: Math.random() * Math.PI * 2,
  alpha: 0.22 + Math.random() * 0.42
}));

// Project any 3D (x, y, z) point onto our 2D canvas.
function project3D(x, y, z) {
  const scale = PROJ_SCALE / Math.max(z, 1);
  return {
    screenX: canvas.width / 2 + x * scale,
    screenY: HORIZON_Y + y * scale,
    scale: scale
  };
}

// Helper for drawing filled/stroked polygons cleanly.
function drawPoly(points, fill, stroke = null, lineWidth = 1) {
  ctx.beginPath();
  points.forEach((pt, i) => {
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  });
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

// Draw a realistic, 3D-shaded aerospace starfighter with roll & perspective.
function drawStarfighter(playerX, bank, time) {
  const shipX = canvas.width / 2 + playerX * SHIP_SCALE;
  const shipY = SHIP_SCREEN_Y;
  const flicker = 0.88 + 0.12 * Math.sin(time * 0.04);
  const speedRatio = Math.min(1, Math.max(0, (gameSpeed - 4) / (MAX_SPEED - 4)));
  const thrustLen = (18 + speedRatio * 24) * flicker;

  // Dynamic ground shadow & soft engine reflection on the highway deck.
  ctx.save();
  ctx.translate(shipX - bank * 5, shipY + 33);
  const shadowGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 62);
  shadowGrad.addColorStop(0, "rgba(2, 6, 23, 0.72)");
  shadowGrad.addColorStop(0.55, "rgba(14, 116, 144, 0.2)");
  shadowGrad.addColorStop(1, "rgba(7, 11, 20, 0)");
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 58, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ship hull & thrusters with 3D roll perspective.
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.scale(1.18, 1.18);
  ctx.rotate(bank * 0.18);

  const leftScale = 1 - Math.max(0, bank) * 0.18;
  const rightScale = 1 - Math.max(0, -bank) * 0.18;
  const leftDrop = -bank * 4.5;
  const rightDrop = bank * 4.5;
  const spineShift = bank * 3.2;

  // Dual afterburner plasma plumes (outer sky-blue plume + bright inner Mach core).
  for (const side of [-1, 1]) {
    const nozzleX = side * 12 + spineShift * 0.4;
    const nozzleY = 16 + (side < 0 ? leftDrop : rightDrop) * 0.25;

    const outerGrad = ctx.createLinearGradient(nozzleX, nozzleY, nozzleX, nozzleY + thrustLen);
    outerGrad.addColorStop(0, "rgba(56, 189, 248, 0.82)");
    outerGrad.addColorStop(0.45, "rgba(14, 165, 233, 0.4)");
    outerGrad.addColorStop(1, "rgba(14, 165, 233, 0)");

    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(nozzleX - 4.8, nozzleY);
    ctx.lineTo(nozzleX + 4.8, nozzleY);
    ctx.lineTo(nozzleX, nozzleY + thrustLen);
    ctx.closePath();
    ctx.fill();

    const coreGrad = ctx.createLinearGradient(nozzleX, nozzleY, nozzleX, nozzleY + thrustLen * 0.58);
    coreGrad.addColorStop(0, "rgba(240, 249, 255, 0.95)");
    coreGrad.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(nozzleX - 2.3, nozzleY);
    ctx.lineTo(nozzleX + 2.3, nozzleY);
    ctx.lineTo(nozzleX, nozzleY + thrustLen * 0.58);
    ctx.closePath();
    ctx.fill();
  }

  // Swept outer wings with brushed-titanium gradients (light shifts with bank).
  const leftWingGrad = ctx.createLinearGradient(-40, -10, -8, 22);
  leftWingGrad.addColorStop(0, bank > 0.1 ? "#1e293b" : "#475569");
  leftWingGrad.addColorStop(1, "#0f172a");

  const rightWingGrad = ctx.createLinearGradient(8, -10, 40, 22);
  rightWingGrad.addColorStop(0, bank < -0.1 ? "#1e293b" : "#334155");
  rightWingGrad.addColorStop(1, "#0b1120");

  drawPoly(
    [
      [-6 + spineShift * 0.3, -14],
      [-40 * leftScale, 14 + leftDrop],
      [-35 * leftScale, 22 + leftDrop],
      [-9, 14]
    ],
    leftWingGrad,
    "rgba(148, 163, 184, 0.35)",
    0.9
  );
  drawPoly(
    [
      [6 + spineShift * 0.3, -14],
      [40 * rightScale, 14 + rightDrop],
      [35 * rightScale, 22 + rightDrop],
      [9, 14]
    ],
    rightWingGrad,
    "rgba(148, 163, 184, 0.3)",
    0.9
  );

  // Subtle wing panel seams & wingtip stabilizer fins.
  ctx.strokeStyle = "rgba(45, 212, 191, 0.25)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-14, 1);
  ctx.lineTo(-29 * leftScale, 17 + leftDrop * 0.8);
  ctx.moveTo(14, 1);
  ctx.lineTo(29 * rightScale, 17 + rightDrop * 0.8);
  ctx.stroke();

  drawPoly(
    [[-36 * leftScale, 9 + leftDrop], [-41 * leftScale, 16 + leftDrop], [-36 * leftScale, 22 + leftDrop]],
    "#0f766e"
  );
  drawPoly(
    [[36 * rightScale, 9 + rightDrop], [41 * rightScale, 16 + rightDrop], [36 * rightScale, 22 + rightDrop]],
    "#0f766e"
  );

  // Wingtip navigation beacons (subtle, realistic).
  ctx.fillStyle = "rgba(94, 234, 212, 0.85)";
  ctx.beginPath();
  ctx.arc(-38 * leftScale, 16 + leftDrop, 1.4, 0, Math.PI * 2);
  ctx.arc(38 * rightScale, 16 + rightDrop, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Inner fuselage flanks + air intakes.
  const fuselageLeft = ctx.createLinearGradient(-18, -32, 0, 16);
  fuselageLeft.addColorStop(0, "#64748b");
  fuselageLeft.addColorStop(1, "#1e293b");

  const fuselageRight = ctx.createLinearGradient(0, -32, 18, 16);
  fuselageRight.addColorStop(0, "#475569");
  fuselageRight.addColorStop(1, "#0f172a");

  drawPoly(
    [[spineShift * 0.6, -34], [-18 * leftScale, 11 + leftDrop * 0.3], [-8, 17], [spineShift * 0.2, 13]],
    fuselageLeft,
    "rgba(203, 213, 225, 0.28)",
    0.8
  );
  drawPoly(
    [[spineShift * 0.6, -34], [18 * rightScale, 11 + rightDrop * 0.3], [8, 17], [spineShift * 0.2, 13]],
    fuselageRight,
    "rgba(148, 163, 184, 0.22)",
    0.8
  );

  // Twin recessed jet nozzles with metallic exhaust rings.
  drawPoly([[-16, 4], [-9.5, 4], [-8.5, 17], [-16.5, 17]], "#0b1120", "#475569", 1);
  drawPoly([[9.5, 4], [16, 4], [16.5, 17], [8.5, 17]], "#0b1120", "#475569", 1);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(-15, 15.5, 5.5, 1.6);
  ctx.fillRect(9.5, 15.5, 5.5, 1.6);

  // Raised dorsal spine with metallic specular edge.
  const spineGrad = ctx.createLinearGradient(-6, -35, 6, 14);
  spineGrad.addColorStop(0, "#94a3b8");
  spineGrad.addColorStop(0.55, "#475569");
  spineGrad.addColorStop(1, "#1e293b");

  drawPoly(
    [[spineShift * 0.7, -36], [-5.5 + spineShift * 0.4, 8], [spineShift * 0.2, 15], [5.5 + spineShift * 0.4, 8]],
    spineGrad,
    "rgba(94, 234, 212, 0.45)",
    0.9
  );

  // Curved tinted glass cockpit canopy with soft reflection arc.
  const canopyGrad = ctx.createLinearGradient(-4, -20, 5, 6);
  canopyGrad.addColorStop(0, "#38bdf8");
  canopyGrad.addColorStop(0.35, "#0369a1");
  canopyGrad.addColorStop(1, "#082f49");

  drawPoly(
    [[spineShift * 0.55, -20], [-5 + spineShift * 0.45, -2], [spineShift * 0.35, 6], [5 + spineShift * 0.45, -2]],
    canopyGrad,
    "rgba(125, 211, 252, 0.7)",
    0.9
  );
  ctx.strokeStyle = "rgba(224, 242, 254, 0.75)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1 + spineShift * 0.5, -15);
  ctx.quadraticCurveTo(-3.2 + spineShift * 0.45, -7, -1.8 + spineShift * 0.4, 1);
  ctx.stroke();

  ctx.restore();
}

// Draw glowing 3D cyber highway, depth pylons, and the starfighter.
function draw3DWorld(playerX, roadOffset, time = 0) {
  // 1. Deep atmospheric night-space gradient (easy on the eyes).
  const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 20);
  skyGrad.addColorStop(0, "#04070f");
  skyGrad.addColorStop(0.65, "#0a1222");
  skyGrad.addColorStop(1, "#12243d");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, HORIZON_Y);

  // Faint distant orbital planet rim & atmospheric horizon glow.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, HORIZON_Y);
  ctx.clip();

  const horizonGlow = ctx.createRadialGradient(
    canvas.width / 2, HORIZON_Y, 16,
    canvas.width / 2, HORIZON_Y, canvas.width * 0.52
  );
  horizonGlow.addColorStop(0, "rgba(20, 184, 166, 0.18)");
  horizonGlow.addColorStop(0.55, "rgba(37, 99, 235, 0.08)");
  horizonGlow.addColorStop(1, "rgba(7, 11, 20, 0)");
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, HORIZON_Y - 170, canvas.width, 190);

  // Subtle distant planetary arc behind the vanishing point.
  const planetGrad = ctx.createRadialGradient(
    canvas.width * 0.5, HORIZON_Y + 110, 40,
    canvas.width * 0.5, HORIZON_Y + 110, 210
  );
  planetGrad.addColorStop(0, "rgba(15, 23, 42, 0.5)");
  planetGrad.addColorStop(0.82, "rgba(30, 58, 95, 0.25)");
  planetGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = planetGrad;
  ctx.beginPath();
  ctx.arc(canvas.width / 2, HORIZON_Y + 115, 205, Math.PI, 0);
  ctx.fill();

  // Twinkling stars with gentle parallax drift.
  for (const s of stars) {
    const twinkle = s.alpha * (0.72 + 0.28 * Math.sin(time * 0.0022 + s.phase));
    ctx.fillStyle = `rgba(203, 213, 225, ${twinkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant dark ridge silhouette along the horizon for grounded scale.
  ctx.fillStyle = "#080f1d";
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.lineTo(canvas.width * 0.14, HORIZON_Y - 14);
  ctx.lineTo(canvas.width * 0.28, HORIZON_Y - 5);
  ctx.lineTo(canvas.width * 0.42, HORIZON_Y - 11);
  ctx.lineTo(canvas.width * 0.5, HORIZON_Y - 3);
  ctx.lineTo(canvas.width * 0.62, HORIZON_Y - 12);
  ctx.lineTo(canvas.width * 0.78, HORIZON_Y - 6);
  ctx.lineTo(canvas.width * 0.9, HORIZON_Y - 15);
  ctx.lineTo(canvas.width, HORIZON_Y - 4);
  ctx.lineTo(canvas.width, HORIZON_Y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. 3D Highway Floor surface clipped below the horizon.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HORIZON_Y, canvas.width, canvas.height - HORIZON_Y);
  ctx.clip();

  const floorGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, canvas.height);
  floorGrad.addColorStop(0, "#08101f");
  floorGrad.addColorStop(1, "#040811");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, HORIZON_Y, canvas.width, canvas.height - HORIZON_Y);

  // Highway deck surface with subtle central metallic sheen.
  const farLeft = project3D(-ROAD_HALF_WIDTH, ROAD_FLOOR_Y, 1400);
  const farRight = project3D(ROAD_HALF_WIDTH, ROAD_FLOOR_Y, 1400);
  const nearLeft = project3D(-ROAD_HALF_WIDTH, ROAD_FLOOR_Y, 160);
  const nearRight = project3D(ROAD_HALF_WIDTH, ROAD_FLOOR_Y, 160);

  const deckGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, canvas.height);
  deckGrad.addColorStop(0, "rgba(15, 23, 42, 0.35)");
  deckGrad.addColorStop(0.5, "rgba(15, 23, 42, 0.72)");
  deckGrad.addColorStop(1, "rgba(15, 23, 42, 0.9)");

  drawPoly(
    [
      [farLeft.screenX, farLeft.screenY],
      [farRight.screenX, farRight.screenY],
      [nearRight.screenX, nearRight.screenY],
      [nearLeft.screenX, nearLeft.screenY]
    ],
    deckGrad
  );

  // Subtle center-lane reflection strip.
  const centerNearL = project3D(-55, ROAD_FLOOR_Y, 160);
  const centerNearR = project3D(55, ROAD_FLOOR_Y, 160);
  const centerFarL = project3D(-55, ROAD_FLOOR_Y, 1200);
  const centerFarR = project3D(55, ROAD_FLOOR_Y, 1200);
  const sheenGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, canvas.height);
  sheenGrad.addColorStop(0, "rgba(20, 184, 166, 0)");
  sheenGrad.addColorStop(1, "rgba(20, 184, 166, 0.06)");
  drawPoly(
    [
      [centerFarL.screenX, centerFarL.screenY],
      [centerFarR.screenX, centerFarR.screenY],
      [centerNearR.screenX, centerNearR.screenY],
      [centerNearL.screenX, centerNearL.screenY]
    ],
    sheenGrad
  );

  // Perspective longitudinal lane lines fading smoothly into the horizon.
  for (let x = -280; x <= 280; x += 70) {
    const far = project3D(x, ROAD_FLOOR_Y, 1400);
    const near = project3D(x, ROAD_FLOOR_Y, 160);
    const isCenter = x === 0;
    const laneGrad = ctx.createLinearGradient(far.screenX, far.screenY, near.screenX, near.screenY);
    laneGrad.addColorStop(0, "rgba(37, 99, 235, 0)");
    laneGrad.addColorStop(1, isCenter ? "rgba(56, 189, 248, 0.28)" : "rgba(37, 99, 235, 0.24)");
    ctx.strokeStyle = laneGrad;
    ctx.lineWidth = isCenter ? 1.5 : 1.05;
    ctx.beginPath();
    ctx.moveTo(far.screenX, far.screenY);
    ctx.lineTo(near.screenX, near.screenY);
    ctx.stroke();
  }

  // Horizontal 3D grid ribs + elevated edge depth pylons rushing past.
  for (let z = 1200 - roadOffset; z > 160; z -= 100) {
    const left = project3D(-ROAD_HALF_WIDTH, ROAD_FLOOR_Y, z);
    const right = project3D(ROAD_HALF_WIDTH, ROAD_FLOOR_Y, z);
    const depthAlpha = Math.max(0.04, Math.min(0.42, 1 - z / 1280));

    ctx.strokeStyle = `rgba(59, 130, 246, ${depthAlpha.toFixed(2)})`;
    ctx.lineWidth = z < 420 ? 1.6 : 1.05;
    ctx.beginPath();
    ctx.moveTo(left.screenX, left.screenY);
    ctx.lineTo(right.screenX, right.screenY);
    ctx.stroke();

    // 3D vertical roadside pylons for true height & speed perception.
    for (const side of [-1, 1]) {
      const base = project3D(side * (ROAD_HALF_WIDTH + 16), ROAD_FLOOR_Y, z);
      const top = project3D(side * (ROAD_HALF_WIDTH + 22), ROAD_FLOOR_Y - 34, z);
      ctx.strokeStyle = `rgba(45, 212, 191, ${(depthAlpha * 0.75).toFixed(2)})`;
      ctx.lineWidth = Math.max(1, 2.2 * base.scale);
      ctx.beginPath();
      ctx.moveTo(base.screenX, base.screenY);
      ctx.lineTo(top.screenX, top.screenY);
      ctx.stroke();
    }
  }

  // Soft neon edge guide rails (layered glow without eye strain).
  for (const side of [-1, 1]) {
    const railFar = project3D(side * ROAD_HALF_WIDTH, ROAD_FLOOR_Y, 1400);
    const railNear = project3D(side * ROAD_HALF_WIDTH, ROAD_FLOOR_Y, 160);

    ctx.save();
    ctx.shadowColor = "rgba(45, 212, 191, 0.45)";
    ctx.shadowBlur = 10;
    ctx.strokeStyle = "rgba(45, 212, 191, 0.62)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(railFar.screenX, railFar.screenY);
    ctx.lineTo(railNear.screenX, railNear.screenY);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle peripheral speed streaks only when flying fast.
  if (state === "playing" && gameSpeed > 7) {
    const streakAlpha = Math.min(0.14, (gameSpeed - 7) * 0.018);
    ctx.strokeStyle = `rgba(148, 163, 184, ${streakAlpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const zHead = 180 + ((i * 190 + time * 0.9) % 700);
      const zTail = zHead + 90;
      const p1 = project3D(side * (420 + (i % 3) * 45), ROAD_FLOOR_Y - 25, zHead);
      const p2 = project3D(side * (420 + (i % 3) * 45), ROAD_FLOOR_Y - 25, zTail);
      ctx.beginPath();
      ctx.moveTo(p1.screenX, p1.screenY);
      ctx.lineTo(p2.screenX, p2.screenY);
      ctx.stroke();
    }
  }

  ctx.restore();

  // Subtle atmospheric horizon blend line.
  const horizonLineGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  horizonLineGrad.addColorStop(0, "rgba(30, 41, 59, 0)");
  horizonLineGrad.addColorStop(0.5, "rgba(45, 212, 191, 0.34)");
  horizonLineGrad.addColorStop(1, "rgba(30, 41, 59, 0)");
  ctx.strokeStyle = horizonLineGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.lineTo(canvas.width, HORIZON_Y);
  ctx.stroke();

  // 3. Draw the banked 3D starfighter.
  drawStarfighter(playerX, player.bank, time);
}

// Player input and movement.
const keys = {};
document.addEventListener("keydown", e => {
  // Let the player type freely when editing their name in the menu.
  if (document.activeElement === playerNameInput) {
    if (e.key === "Enter") {
      playerNameInput.blur();
    }
    return;
  }

  keys[e.key] = true;

  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
  }

  // Escape pauses/resumes during flight (and closes the menu if open).
  if (e.key === "Escape") {
    if (state === "playing" || state === "paused") {
      togglePause();
    } else if (state === "menu") {
      resumeFromMenu();
    }
    return;
  }

  // Space opens the Flight Menu while playing (not on the opening start screen).
  if (e.code === "Space" && (state === "playing" || state === "paused")) {
    e.preventDefault();
    openMenu();
    return;
  }

  if ((e.key === "p" || e.key === "P") && (state === "playing" || state === "paused")) {
    togglePause();
  }
});

document.addEventListener("keyup", e => {
  keys[e.key] = false;
});

let player = { x: 0, width: 68, speed: 7.5, bank: 0 };
function updatePlayer(frameStep = 1) {
  let steer = 0;
  if ((keys["ArrowLeft"] || keys["a"] || keys["A"]) && player.x > -280) {
    player.x = Math.max(-280, player.x - player.speed * frameStep);
    steer -= 1;
  }
  if ((keys["ArrowRight"] || keys["d"] || keys["D"]) && player.x < 280) {
    player.x = Math.min(280, player.x + player.speed * frameStep);
    steer += 1;
  }
  // Smoothly tilt the ship toward the steering direction.
  player.bank += (steer - player.bank) * (1 - Math.pow(0.82, frameStep));
}

// Game state: "start", "playing", "paused", "menu", or "gameover".
let state = "start";
let playerName = "Guest Pilot";
let score = 0;
let highScore = 0;
let gameSpeed = BASE_SPEED;
let roadOffset = 0;
let lastFrameTime = 0;
let items = [];
let particles = [];
let exitedFullscreenViaButton = false;

function createItems() {
  return [
    { x: -140, z: 900, type: "crystal" },
    { x: 120, z: 650, type: "asteroid" },
    { x: 0, z: 400, type: "crystal" }
  ];
}

function respawnItem(item) {
  item.z = 1000 + Math.random() * 160;
  item.x = Math.floor(Math.random() * 520) - 260;
}

function clearKeys() {
  for (const k of Object.keys(keys)) {
    keys[k] = false;
  }
}

function syncControlsUI() {
  if (state === "start") {
    overlayActions.classList.remove("hidden");
    menuModal.classList.add("hidden");
    startBtn.style.display = "inline-block";
    startBtn.textContent = "START GAME";
    resumeBtn.style.display = "none";
    exitOverlayBtn.style.display = "none";
    menuBtn.disabled = true;
    pauseBtn.disabled = true;
    pauseBtn.textContent = "Pause";
    exitBtn.disabled = true;
  } else if (state === "playing") {
    overlayActions.classList.add("hidden");
    menuModal.classList.add("hidden");
    menuBtn.disabled = false;
    pauseBtn.disabled = false;
    pauseBtn.textContent = "Pause";
    exitBtn.disabled = false;
  } else if (state === "paused") {
    overlayActions.classList.remove("hidden");
    menuModal.classList.add("hidden");
    startBtn.style.display = "none";
    resumeBtn.style.display = "inline-block";
    exitOverlayBtn.style.display = "inline-block";
    menuBtn.disabled = false;
    pauseBtn.disabled = false;
    pauseBtn.textContent = "Resume";
    exitBtn.disabled = false;
  } else if (state === "menu") {
    overlayActions.classList.add("hidden");
    menuModal.classList.remove("hidden");
    menuBtn.disabled = false;
    pauseBtn.disabled = true;
    exitBtn.disabled = false;
  } else if (state === "gameover") {
    overlayActions.classList.remove("hidden");
    menuModal.classList.add("hidden");
    startBtn.style.display = "inline-block";
    startBtn.textContent = "PLAY AGAIN";
    resumeBtn.style.display = "none";
    exitOverlayBtn.style.display = "inline-block";
    menuBtn.disabled = true;
    pauseBtn.disabled = true;
    pauseBtn.textContent = "Pause";
    exitBtn.disabled = false;
  }
}

function syncSpeedControl() {
  const clamped = Math.max(4, Math.min(15, Math.round(gameSpeed * 2) / 2));
  speedSlider.value = String(clamped);
  speedValueLabel.textContent = `${gameSpeed.toFixed(1)}x`;
}

function setMenuSpeed(newSpeed) {
  gameSpeed = Math.max(4, Math.min(15, Math.round(newSpeed * 2) / 2));
  syncSpeedControl();
}

function startGame() {
  enableAudio();
  clearKeys();
  score = 0;
  gameSpeed = BASE_SPEED;
  player.x = 0;
  player.bank = 0;
  particles = [];
  items = createItems();
  lastFrameTime = 0;
  state = "playing";
  syncControlsUI();
}

function togglePause() {
  clearKeys();
  if (state === "playing") {
    state = "paused";
  } else if (state === "paused") {
    lastFrameTime = 0;
    state = "playing";
  }
  syncControlsUI();
}

function openMenu() {
  clearKeys();
  playerNameInput.value = playerName === "Guest Pilot" ? "" : playerName;
  syncSpeedControl();
  state = "menu";
  syncControlsUI();
}

function resumeFromMenu() {
  clearKeys();
  lastFrameTime = 0;
  state = "playing";
  syncControlsUI();
}

function exitToMenu() {
  clearKeys();
  score = 0;
  gameSpeed = BASE_SPEED;
  player.x = 0;
  player.bank = 0;
  particles = [];
  items = createItems();
  lastFrameTime = 0;
  state = "start";
  syncControlsUI();
}

function updateFullscreenButton() {
  const isFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
  fullscreenBtn.textContent = isFull ? "Exit Fullscreen" : "Fullscreen";
}

function toggleFullscreen() {
  const isFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (!isFull) {
    const request = appShell.requestFullscreen || appShell.webkitRequestFullscreen;
    if (request) request.call(appShell);
  } else {
    exitedFullscreenViaButton = true;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) exit.call(document);
  }
}

document.addEventListener("fullscreenchange", () => {
  const isFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
  updateFullscreenButton();

  // If the user pressed Esc to leave native fullscreen while playing, pause the game too.
  if (!isFull && !exitedFullscreenViaButton && state === "playing") {
    clearKeys();
    state = "paused";
    syncControlsUI();
  }
  exitedFullscreenViaButton = false;
});

document.addEventListener("webkitfullscreenchange", updateFullscreenButton);

playerNameInput.addEventListener("input", () => {
  const trimmed = playerNameInput.value.trim();
  playerName = trimmed || "Guest Pilot";
});

speedSlider.addEventListener("input", () => {
  setMenuSpeed(parseFloat(speedSlider.value));
});

speedDownBtn.addEventListener("click", () => {
  speedDownBtn.blur();
  setMenuSpeed(gameSpeed - 0.5);
});

speedUpBtn.addEventListener("click", () => {
  speedUpBtn.blur();
  setMenuSpeed(gameSpeed + 0.5);
});

startBtn.addEventListener("click", () => {
  startBtn.blur();
  startGame();
});

resumeBtn.addEventListener("click", () => {
  resumeBtn.blur();
  togglePause();
});

pauseBtn.addEventListener("click", () => {
  pauseBtn.blur();
  togglePause();
});

menuBtn.addEventListener("click", () => {
  menuBtn.blur();
  if (state === "menu") resumeFromMenu();
  else openMenu();
});

menuResumeBtn.addEventListener("click", () => {
  menuResumeBtn.blur();
  resumeFromMenu();
});

menuRestartBtn.addEventListener("click", () => {
  menuRestartBtn.blur();
  startGame();
});

menuExitBtn.addEventListener("click", () => {
  menuExitBtn.blur();
  exitToMenu();
});

exitBtn.addEventListener("click", () => {
  exitBtn.blur();
  exitToMenu();
});

exitOverlayBtn.addEventListener("click", () => {
  exitOverlayBtn.blur();
  exitToMenu();
});

fullscreenBtn.addEventListener("click", () => {
  fullscreenBtn.blur();
  toggleFullscreen();
});

// Zero-dependency Retro Arcade Sound Generator (reuses one AudioContext)
let audioCtx = null;
function enableAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playTone(freq, duration) {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sawtooth";
  osc.frequency.value = freq; // 740 Hz = crystal pickup | 120 Hz = asteroid crash
  gain.gain.value = 0.15; // Keeps volume comfortable
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function spawnBurst(x, y, color, count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 4.5;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      color
    });
  }
}

function updateAndDrawParticles(frameStep = 1) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * frameStep;
    pt.y += pt.vy * frameStep;
    pt.life -= 0.04 * frameStep;
    if (pt.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = pt.life * 0.85;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 2.8 * pt.life, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function check3DCollision(item, previousZ) {
  const inDepthZone = item.z < 305 && previousZ > 245;
  const horizontalHit = Math.abs(item.x - player.x) < 46;
  return inDepthZone && horizontalHit;
}

function drawItems(time = 0) {
  // Draw far objects before near ones for proper 3D overlap.
  const sorted = [...items].sort((a, b) => b.z - a.z);

  for (const item of sorted) {
    if (item.z < 160) continue;
    const p = project3D(item.x, ROAD_FLOOR_Y, item.z);
    const size = Math.max(6, 26 * p.scale);
    const fadeIn = Math.min(1, (1150 - item.z) / 220);

    ctx.save();
    ctx.globalAlpha = Math.max(0.15, fadeIn);

    // Ground contact shadow on the highway floor directly beneath the object.
    ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
    ctx.beginPath();
    ctx.ellipse(p.screenX, p.screenY + size * 0.32, size * 0.72, size * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(p.screenX, p.screenY - size * 0.55);

    if (item.type === "crystal") {
      const spin = 0.62 + 0.38 * Math.abs(Math.sin(time * 0.003));
      const bob = Math.sin(time * 0.005 + item.x) * 3 * p.scale;
      ctx.translate(0, bob);
      ctx.scale(spin, 1);

      ctx.shadowColor = "rgba(45, 212, 191, 0.42)";
      ctx.shadowBlur = Math.min(14, 7 * p.scale);

      // Shaded 3D diamond crystal with glowing core.
      drawPoly(
        [[0, -size * 1.4], [size * 0.72, 0], [0, size * 1.4], [-size * 0.72, 0]],
        "#0d9488",
        "rgba(153, 246, 228, 0.72)",
        1
      );
      ctx.shadowBlur = 0;
      drawPoly([[0, -size * 1.4], [0, size * 0.15], [-size * 0.72, 0]], "#5eead4");
      drawPoly([[0, -size * 1.4], [size * 0.72, 0], [0, size * 0.15]], "#14b8a6");
      drawPoly([[0, size * 0.15], [size * 0.72, 0], [0, size * 1.4]], "#115e59");
      drawPoly(
        [[0, -size * 0.55], [size * 0.24, 0], [0, size * 0.55], [-size * 0.24, 0]],
        "rgba(204, 251, 241, 0.45)"
      );
    } else {
      ctx.rotate(time * 0.0012 + item.x * 0.01);
      ctx.shadowColor = "rgba(249, 115, 22, 0.28)";
      ctx.shadowBlur = Math.min(10, 5 * p.scale);

      // Directional 3D-lit space rock gradient + subtle craters.
      const rockGrad = ctx.createRadialGradient(
        -size * 0.3, -size * 0.35, size * 0.1,
        0, 0, size * 1.05
      );
      rockGrad.addColorStop(0, "#9c7a61");
      rockGrad.addColorStop(0.5, "#5a4235");
      rockGrad.addColorStop(1, "#241914");

      drawPoly(
        [
          [-size * 0.72, -size * 0.78],
          [size * 0.2, -size * 0.96],
          [size * 0.88, -size * 0.35],
          [size * 0.94, size * 0.42],
          [size * 0.18, size * 0.92],
          [-size * 0.68, size * 0.68],
          [-size * 0.95, -size * 0.1]
        ],
        rockGrad,
        "rgba(251, 146, 60, 0.5)",
        1
      );
      ctx.shadowBlur = 0;

      // Subtle shaded craters for realistic rock surface.
      ctx.fillStyle = "rgba(30, 20, 16, 0.55)";
      ctx.beginPath();
      ctx.ellipse(-size * 0.22, -size * 0.18, size * 0.22, size * 0.15, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(size * 0.32, size * 0.24, size * 0.17, size * 0.12, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawHudPill(x, y, w, h, label, value, accentColor) {
  ctx.fillStyle = "rgba(15, 23, 42, 0.74)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(label, x + 14, y + 18);

  ctx.fillStyle = accentColor;
  ctx.font = "bold 19px Consolas, 'Courier New', monospace";
  ctx.fillText(value, x + 14, y + 41);
}

function drawHUD() {
  drawHudPill(20, 16, 134, 52, "SCORE", String(score).padStart(4, "0"), "#5eead4");
  drawHudPill(164, 16, 122, 52, "SPEED", gameSpeed.toFixed(1) + "x", "#38bdf8");
  drawHudPill(canvas.width - 376, 16, 208, 52, "PILOT", playerName.slice(0, 16), "#e2e8f0");
  drawHudPill(canvas.width - 158, 16, 138, 52, "BEST", String(highScore).padStart(4, "0"), "#fbbf24");
}

function drawOverlay(title, detail = "") {
  ctx.fillStyle = "rgba(5, 8, 17, 0.58)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cardW = 520;
  const cardH = 216;
  const cardX = (canvas.width - cardW) / 2;
  const cardY = (canvas.height - cardH) / 2;

  ctx.fillStyle = "rgba(11, 18, 34, 0.9)";
  ctx.strokeStyle = "rgba(45, 212, 191, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#2dd4bf";
  ctx.font = "bold 36px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(title, canvas.width / 2, cardY + 62);

  if (detail) {
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "16px Consolas, 'Courier New', monospace";
    ctx.fillText(detail, canvas.width / 2, cardY + 104);
  }
}

function updateGame(dt, frameStep) {
  // Natural asymptotic acceleration: ramps smoothly early on and tapers near MAX_SPEED.
  const acceleration = (MAX_SPEED - gameSpeed) * 0.015;
  gameSpeed = Math.min(MAX_SPEED, gameSpeed + acceleration * dt);

  for (let item of items) {
    const previousZ = item.z;
    item.z -= gameSpeed * frameStep; // Rush closer to the player!

    if (check3DCollision(item, previousZ)) {
      const burstX = canvas.width / 2 + player.x * SHIP_SCALE;
      if (item.type === "crystal") {
        score += 10;
        highScore = Math.max(highScore, score);
        // Subtle momentum boost that tapers cleanly with speed.
        gameSpeed = Math.min(MAX_SPEED, gameSpeed + (MAX_SPEED - gameSpeed) * 0.005);
        playTone(740, 0.12); // Bright crystal chime
        spawnBurst(burstX, SHIP_SCREEN_Y, "#5eead4", 16);
        respawnItem(item);
      } else {
        playTone(120, 0.35); // Deep crash sound
        spawnBurst(burstX, SHIP_SCREEN_Y, "#fb923c", 26);
        state = "gameover";
        syncControlsUI();
        break;
      }
    } else if (item.z < 180) {
      respawnItem(item);
    }
  }
}

function gameLoop(time = 0) {
  const dt = lastFrameTime ? Math.min((time - lastFrameTime) / 1000, 0.05) : 1 / 60;
  lastFrameTime = time;
  const frameStep = dt * 60;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (state === "start") {
    roadOffset = (roadOffset + 2.5 * frameStep) % 100;
    draw3DWorld(0, roadOffset, time);
    drawOverlay("3D CYBER RUNNER", `PILOT: ${playerName}  •  Avoid Asteroids`);
  } else if (state === "playing") {
    updatePlayer(frameStep);
    roadOffset = (roadOffset + gameSpeed * frameStep) % 100;
    updateGame(dt, frameStep);

    draw3DWorld(player.x, roadOffset, time);
    drawItems(time);
    updateAndDrawParticles(frameStep);
    drawHUD();
  } else if (state === "paused") {
    draw3DWorld(player.x, roadOffset, time);
    drawItems(time);
    drawHUD();
    drawOverlay("PAUSED", `${playerName}  •  SCORE: ${score}  |  BEST: ${highScore}`);
  } else if (state === "menu") {
    draw3DWorld(player.x, roadOffset, time);
    drawItems(time);
    drawHUD();
  } else if (state === "gameover") {
    draw3DWorld(player.x, roadOffset, time);
    drawItems(time);
    updateAndDrawParticles(frameStep);
    drawOverlay("RUN TERMINATED", `${playerName}  •  SCORE: ${score}  |  BEST: ${highScore}`);
  }

  requestAnimationFrame(gameLoop);
}

items = createItems();
syncControlsUI();
updateFullscreenButton();
requestAnimationFrame(gameLoop);
