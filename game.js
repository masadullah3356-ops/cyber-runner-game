// 3D Neon Cyber Runner — Lightweight Three.js WebGL Engine
const canvas = document.getElementById("game");
const blastGlow = document.getElementById("blastGlow");

const appShell = document.getElementById("appShell");
const hudBar = document.getElementById("hudBar");
const hudScore = document.getElementById("hudScore");
const hudSpeed = document.getElementById("hudSpeed");
const hudPilot = document.getElementById("hudPilot");
const hudBest = document.getElementById("hudBest");

const stateOverlay = document.getElementById("stateOverlay");
const stateCard = document.getElementById("stateCard");
const recordBadge = document.getElementById("recordBadge");
const overlayTitle = document.getElementById("overlayTitle");
const overlayDetail = document.getElementById("overlayDetail");
const startNameGroup = document.getElementById("startNameGroup");
const startNameInput = document.getElementById("startNameInput");
const startNameHint = document.getElementById("startNameHint");
const overlayBoardWrap = document.getElementById("overlayBoardWrap");
const overlayBestSummary = document.getElementById("overlayBestSummary");
const overlayLeaderboard = document.getElementById("overlayLeaderboard");
const overlayGamesCount = document.getElementById("overlayGamesCount");
const overlayLinkCsvBtn = document.getElementById("overlayLinkCsvBtn");
const overlayCsvStatus = document.getElementById("overlayCsvStatus");
const startBtn = document.getElementById("startBtn");
const resumeBtn = document.getElementById("resumeBtn");
const exitOverlayBtn = document.getElementById("exitOverlayBtn");

const menuModal = document.getElementById("menuModal");
const playerNameInput = document.getElementById("playerNameInput");
const clearSavedBtn = document.getElementById("clearSavedBtn");
const savedStatusHint = document.getElementById("savedStatusHint");
const menuCurrentScore = document.getElementById("menuCurrentScore");
const menuBestScore = document.getElementById("menuBestScore");
const menuRecordHolder = document.getElementById("menuRecordHolder");
const menuLeaderboard = document.getElementById("menuLeaderboard");
const menuGamesCount = document.getElementById("menuGamesCount");
const menuLinkCsvBtn = document.getElementById("menuLinkCsvBtn");
const menuCsvStatus = document.getElementById("menuCsvStatus");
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

// Game Constants
const BASE_SPEED = 5.0;
const MAX_SPEED = 16.5;
const WORLD_SPEED_MULT = 3.6;
const ROAD_HALF_WIDTH = 9.0;
const PLAYER_BOUND_X = 7.2;
const PYLON_SPACING = 12;
const PYLON_COUNT = 11;

// Game State (load saved name, best score, and Top 5 leaderboard from localStorage)
let state = "start"; // "start" | "playing" | "paused" | "menu" | "gameover"
let playerName = localStorage.getItem("playerName") || "Guest Pilot";
let score = 0;
let highScore = Number(localStorage.getItem("best")) || 0;
let topScores = loadTopScores();
let games = loadGames();
let lastRunResult = null;
let gameSpeed = BASE_SPEED;
let lastFrameTime = 0;
let exitedFullscreenViaButton = false;
let cameraShake = 0;
let blastGlowLife = 0;
let gameOverOverlayDelay = 0;

function loadTopScores() {
  try {
    const raw = localStorage.getItem("topScores");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(entry => entry && typeof entry.score === "number" && entry.score > 0)
          .map(entry => ({
            name: String(entry.name || "Guest Pilot").slice(0, 18),
            score: entry.score,
            id: entry.id || 0
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
      }
    }
  } catch (err) {
    // Ignore invalid JSON and fall back cleanly
  }
  // Preserve any existing single "best" score from earlier sessions
  if (highScore > 0) {
    return [{ name: playerName, score: highScore, id: 0 }];
  }
  return [];
}

function loadGames() {
  try {
    const raw = localStorage.getItem("games");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          row => row && typeof row.score === "number" && row.date
        );
      }
    }
  } catch (err) {
    // Ignore invalid JSON and start with empty history
  }
  // Seed "games" from any previously saved Top 5 records so nothing looks missing
  if (topScores.length > 0) {
    const migrated = topScores.map(entry => ({
      player: entry.name,
      speed: "",
      score: entry.score,
      date: entry.id > 0 ? new Date(entry.id).toISOString() : new Date().toISOString()
    }));
    localStorage.setItem("games", JSON.stringify(migrated));
    return migrated;
  }
  return [];
}

function csvCell(value) {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const supportsAutoSave = typeof window.showSaveFilePicker === "function";
let serverAutoSave = false;
let csvFileHandle = null;
let csvStatusMessage = supportsAutoSave
  ? "Run start-server.ps1 for silent auto-save, or pick scores.csv once."
  : "Run start-server.ps1 to auto-save scores.csv automatically.";

function buildCsvContent() {
  const header = "player,speed,score,date";
  const rows = games.map(row =>
    [
      csvCell(row.player),
      csvCell(row.speed),
      csvCell(row.score),
      csvCell(row.date)
    ].join(",")
  );
  return [header, ...rows].join("\r\n");
}

function syncCsvStatusUI() {
  overlayCsvStatus.textContent = csvStatusMessage;
  menuCsvStatus.textContent = csvStatusMessage;

  for (const btn of [overlayLinkCsvBtn, menuLinkCsvBtn]) {
    if (serverAutoSave) {
      btn.disabled = false;
      btn.textContent = "✓ Auto-Save ON";
      btn.classList.add("linked");
    } else if (!supportsAutoSave) {
      btn.disabled = true;
      btn.textContent = "Chrome/Edge Only";
      btn.classList.remove("linked");
    } else if (csvFileHandle) {
      btn.disabled = false;
      btn.textContent = "✓ Auto-Save ON";
      btn.classList.add("linked");
    } else {
      btn.disabled = false;
      btn.textContent = "Link scores.csv";
      btn.classList.remove("linked");
    }
  }
}

async function checkServerAutoSave() {
  if (location.protocol !== "http:" && location.protocol !== "https:") {
    return;
  }
  try {
    const res = await fetch("/api/csv-status", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.ok) {
      serverAutoSave = true;
      if (games.length > 0) {
        await writeGamesToLinkedFile();
      } else {
        csvStatusMessage = "Auto-save ready → Session-08\\scores.csv ✓";
        syncCsvStatusUI();
      }
    }
  } catch (err) {
    // Server auto-save endpoint not available; keep manual Link fallback
  }
}

async function writeGamesToLinkedFile() {
  // Edge case 2: no games yet — never write an empty file
  if (games.length === 0) {
    csvStatusMessage = "No games yet. Play a round first!";
    syncCsvStatusUI();
    return;
  }
  if (serverAutoSave) {
    try {
      const res = await fetch("/api/save-scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ games })
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        csvStatusMessage = `Auto-saved Session-08\\scores.csv (${data.rows} ${data.rows === 1 ? "row" : "rows"}) ✓`;
      } else {
        csvStatusMessage = "Server failed to write scores.csv.";
      }
    } catch (err) {
      csvStatusMessage = "Server disconnected — restart start-server.ps1.";
    }
    syncCsvStatusUI();
    return;
  }

  if (!csvFileHandle) return;
  try {
    const writable = await csvFileHandle.createWritable();
    await writable.write(buildCsvContent());
    await writable.close();
    csvStatusMessage = `Auto-saved "${csvFileHandle.name}" (${games.length} ${games.length === 1 ? "row" : "rows"}) ✓`;
  } catch (err) {
    csvStatusMessage = "Write failed — click the button to re-link scores.csv.";
    csvFileHandle = null;
  }
  syncCsvStatusUI();
}

async function linkCsvFile() {
  if (games.length === 0) {
    csvStatusMessage = "No games yet. Play a round first!";
    syncCsvStatusUI();
    return;
  }
  if (serverAutoSave) {
    await writeGamesToLinkedFile();
    return;
  }
  if (!supportsAutoSave) return;
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: "scores.csv",
      types: [
        {
          description: "CSV file",
          accept: { "text/csv": [".csv"] }
        }
      ]
    });
    csvFileHandle = handle;
    await writeGamesToLinkedFile();
  } catch (err) {
    if (err && err.name === "AbortError") {
      return;
    }
    if (err && err.name === "SecurityError") {
      csvStatusMessage = "Blocked on file:// — run start-server.ps1 for silent auto-save.";
    } else {
      csvStatusMessage = "Could not link scores.csv. Please try again in Chrome/Edge.";
    }
    syncCsvStatusUI();
  }
}

// Session 8 pattern: record full run history, update Top 5 leaderboard, and save new best record
function saveBest(finalScore) {
  const previousBest = highScore;
  const entryId = Date.now();
  let isTopFive = false;

  // Save EVERY played game into "games" and auto-overwrite linked scores.csv
  games.push({
    player: playerName,
    speed: Number(gameSpeed.toFixed(1)),
    score: finalScore,
    date: new Date().toISOString()
  });
  localStorage.setItem("games", JSON.stringify(games));
  writeGamesToLinkedFile();

  if (finalScore > 0) {
    topScores.push({ name: playerName, score: finalScore, id: entryId });
    topScores.sort((a, b) => b.score - a.score);
    topScores = topScores.slice(0, 5);
    isTopFive = topScores.some(entry => entry.id === entryId);
    localStorage.setItem("topScores", JSON.stringify(topScores));
  }

  let isNewBest = false;
  if (finalScore > highScore) {
    highScore = finalScore;
    localStorage.setItem("best", highScore);
    isNewBest = true;
  }

  return { isNewBest, isTopFive, previousBest, entryId };
}

let player = { x: 0, speed: 12.5, bank: 0 };
const keys = {};

// ============================================================================
// 1. THREE.JS SCENE, RENDERER & EYE-FRIENDLY LIGHTING
// ============================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setSize(960, 560, false);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050914);
scene.fog = new THREE.FogExp2(0x060b16, 0.0135);

const camera = new THREE.PerspectiveCamera(52, 960 / 560, 0.1, 240);
camera.position.set(0, 4.1, 10.2);
camera.lookAt(0, 1.1, -24);

// Balanced studio + cyber lighting (crisp metallic shading without harsh glare)
const hemiLight = new THREE.HemisphereLight(0x94a3b8, 0x0b1729, 0.85);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.45);
keyLight.position.set(-10, 18, 12);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 1024;
keyLight.shadow.mapSize.height = 1024;
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 65;
keyLight.shadow.camera.left = -14;
keyLight.shadow.camera.right = 14;
keyLight.shadow.camera.top = 18;
keyLight.shadow.camera.bottom = -18;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.65);
rimLight.position.set(12, 6, -18);
scene.add(rimLight);

// ============================================================================
// 2. PROCEDURAL HIGHWAY, PYLONS, STARFIELD & DISTANT PLANET
// ============================================================================
function createHighwayTexture() {
  const texCanvas = document.createElement("canvas");
  texCanvas.width = 512;
  texCanvas.height = 512;
  const tctx = texCanvas.getContext("2d");

  // Dark brushed metallic deck
  tctx.fillStyle = "#0b1424";
  tctx.fillRect(0, 0, 512, 512);

  // Subtle central reflection sheen
  const centerGrad = tctx.createLinearGradient(0, 0, 512, 0);
  centerGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
  centerGrad.addColorStop(0.5, "rgba(30, 58, 95, 0.35)");
  centerGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
  tctx.fillStyle = centerGrad;
  tctx.fillRect(0, 0, 512, 512);

  // Longitudinal cyber lane lines
  for (let i = 1; i < 6; i++) {
    const x = (i / 6) * 512;
    const isCenter = i === 3;
    tctx.strokeStyle = isCenter ? "rgba(56, 189, 248, 0.35)" : "rgba(37, 99, 235, 0.25)";
    tctx.lineWidth = isCenter ? 3 : 2;
    tctx.beginPath();
    tctx.moveTo(x, 0);
    tctx.lineTo(x, 512);
    tctx.stroke();
  }

  // Horizontal grid crossbars
  for (let y = 0; y < 512; y += 128) {
    tctx.strokeStyle = "rgba(59, 130, 246, 0.36)";
    tctx.lineWidth = 2.5;
    tctx.beginPath();
    tctx.moveTo(0, y + 1);
    tctx.lineTo(512, y + 1);
    tctx.stroke();
  }

  const texture = new THREE.CanvasTexture(texCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 14);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

const highwayTexture = createHighwayTexture();
const roadGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 160);
const roadMat = new THREE.MeshStandardMaterial({
  map: highwayTexture,
  roughness: 0.42,
  metalness: 0.55
});
const roadMesh = new THREE.Mesh(roadGeo, roadMat);
roadMesh.rotation.x = -Math.PI / 2;
roadMesh.position.set(0, 0, -64);
roadMesh.receiveShadow = true;
scene.add(roadMesh);

// Glowing neon edge rails
const railGeo = new THREE.CylinderGeometry(0.06, 0.06, 160, 8);
const railMat = new THREE.MeshStandardMaterial({
  color: 0x2dd4bf,
  emissive: 0x14b8a6,
  emissiveIntensity: 1.25,
  roughness: 0.2
});
for (const side of [-1, 1]) {
  const rail = new THREE.Mesh(railGeo, railMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(side * ROAD_HALF_WIDTH, 0.08, -64);
  scene.add(rail);
}

// 3D Roadside Pylons for strong depth & speed perception
const pylons = [];
const pylonPostGeo = new THREE.BoxGeometry(0.18, 1.35, 0.18);
const pylonPostMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  metalness: 0.7,
  roughness: 0.35
});
const pylonCapGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
const pylonCapMat = new THREE.MeshStandardMaterial({
  color: 0x5eead4,
  emissive: 0x14b8a6,
  emissiveIntensity: 1.1
});

for (let i = 0; i < PYLON_COUNT; i++) {
  const z = 6 - i * PYLON_SPACING;
  for (const side of [-1, 1]) {
    const pylonGroup = new THREE.Group();
    const post = new THREE.Mesh(pylonPostGeo, pylonPostMat);
    post.position.y = 0.67;
    const cap = new THREE.Mesh(pylonCapGeo, pylonCapMat);
    cap.position.y = 1.42;
    pylonGroup.add(post, cap);
    pylonGroup.position.set(side * (ROAD_HALF_WIDTH + 0.55), 0, z);
    scene.add(pylonGroup);
    pylons.push(pylonGroup);
  }
}

// Soft 3D Starfield
function createStarTexture() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const sctx = c.getContext("2d");
  const g = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(226, 232, 240, 1)");
  g.addColorStop(0.4, "rgba(148, 163, 184, 0.4)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

const starCount = 420;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  starPositions[i * 3] = (Math.random() - 0.5) * 180;
  starPositions[i * 3 + 1] = 4 + Math.random() * 65;
  starPositions[i * 3 + 2] = -20 - Math.random() * 160;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
const starMat = new THREE.PointsMaterial({
  size: 0.85,
  map: createStarTexture(),
  transparent: true,
  opacity: 0.78,
  depthWrite: false,
  fog: false
});
scene.add(new THREE.Points(starGeo, starMat));

// Distant planet peeking softly above the horizon
const planetMesh = new THREE.Mesh(
  new THREE.SphereGeometry(24, 32, 24),
  new THREE.MeshStandardMaterial({
    color: 0x0f1f3a,
    emissive: 0x0b2545,
    emissiveIntensity: 0.45,
    roughness: 0.88,
    metalness: 0.1,
    fog: false
  })
);
planetMesh.position.set(0, -13, -155);
scene.add(planetMesh);

// ============================================================================
// 3. PROCEDURAL 3D STARFIGHTER (PBR METAL + GLASS CANOPY + THRUSTERS)
// ============================================================================
function createWingGeometry(side) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.65);
  shape.lineTo(side * 1.45, -0.55);
  shape.lineTo(side * 1.32, -0.95);
  shape.lineTo(side * 0.22, -0.55);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.03
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

const shipGroup = new THREE.Group();
shipGroup.position.set(0, 1.05, 0);

const hullMat = new THREE.MeshStandardMaterial({
  color: 0x475569,
  metalness: 0.82,
  roughness: 0.26
});
const darkTrimMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  metalness: 0.75,
  roughness: 0.35
});
const accentMat = new THREE.MeshStandardMaterial({
  color: 0x14b8a6,
  emissive: 0x0d9488,
  emissiveIntensity: 0.55,
  metalness: 0.4,
  roughness: 0.25
});
const canopyMat = new THREE.MeshPhysicalMaterial({
  color: 0x082f49,
  metalness: 0.15,
  roughness: 0.06,
  clearcoat: 1.0,
  clearcoatRoughness: 0.06
});

// Sculpted central fuselage nose + core body
const noseMesh = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 10), hullMat);
noseMesh.rotation.x = -Math.PI / 2;
noseMesh.scale.set(1.15, 1, 0.58);
noseMesh.position.set(0, 0.02, -0.75);
noseMesh.castShadow = true;
shipGroup.add(noseMesh);

const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 1.35), darkTrimMat);
bodyMesh.position.set(0, 0, 0.35);
bodyMesh.castShadow = true;
shipGroup.add(bodyMesh);

// Dorsal spine ridge
const spineMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 1.45), hullMat);
spineMesh.position.set(0, 0.17, 0.25);
spineMesh.castShadow = true;
shipGroup.add(spineMesh);

// Tinted glass cockpit canopy
const canopyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), canopyMat);
canopyMesh.scale.set(0.85, 0.65, 2.2);
canopyMesh.position.set(0, 0.22, -0.2);
shipGroup.add(canopyMesh);

// Swept delta wings + teal wingtip accent fins
for (const side of [-1, 1]) {
  const wing = new THREE.Mesh(createWingGeometry(side), hullMat);
  wing.position.set(side * 0.2, -0.02, 0.12);
  wing.castShadow = true;
  shipGroup.add(wing);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.52), accentMat);
  fin.position.set(side * 1.52, 0.12, 0.72);
  fin.rotation.z = -side * 0.22;
  shipGroup.add(fin);
}

// Twin engine pods + glowing exhaust rings + dynamic plasma cones
const thrusterPlumes = [];
const nozzleGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.82, 12);
const ringGeo = new THREE.TorusGeometry(0.12, 0.024, 8, 16);
const ringMat = new THREE.MeshStandardMaterial({
  color: 0x7dd3fc,
  emissive: 0x38bdf8,
  emissiveIntensity: 1.6
});
const plumeGeo = new THREE.ConeGeometry(0.13, 1.25, 12);
const plumeMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.78,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});

for (const side of [-1, 1]) {
  const pod = new THREE.Mesh(nozzleGeo, darkTrimMat);
  pod.rotation.x = Math.PI / 2;
  pod.position.set(side * 0.36, 0.02, 0.72);
  pod.castShadow = true;
  shipGroup.add(pod);

  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(side * 0.36, 0.02, 1.13);
  shipGroup.add(ring);

  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.rotation.x = Math.PI / 2;
  plume.position.set(side * 0.36, 0.02, 1.72);
  shipGroup.add(plume);
  thrusterPlumes.push(plume);
}

// Real-time engine light reflecting onto the highway floor beneath the ship
const thrusterLight = new THREE.PointLight(0x38bdf8, 1.4, 9);
thrusterLight.position.set(0, -0.35, 1.4);
shipGroup.add(thrusterLight);

scene.add(shipGroup);

// ============================================================================
// 4. REAL 3D CRYSTALS, CRATERED ASTEROIDS & 3D PARTICLE BURSTS
// ============================================================================
function createAsteroidGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.08, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Deterministic hash by rounded coordinates keeps seams watertight
    const qx = Math.round(x * 100);
    const qy = Math.round(y * 100);
    const qz = Math.round(z * 100);
    const noise = Math.sin(qx * 0.13 + qy * 0.37 + qz * 0.71) * 0.18
                + Math.cos(qx * 0.41 - qy * 0.23 + qz * 0.19) * 0.11;
    const scale = 1 + noise;
    pos.setXYZ(i, x * scale, y * scale * 0.88, z * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

const crystalGeo = new THREE.OctahedronGeometry(0.82, 0);
crystalGeo.scale(0.85, 1.35, 0.85);
const crystalMat = new THREE.MeshPhysicalMaterial({
  color: 0x2dd4bf,
  emissive: 0x0d9488,
  emissiveIntensity: 0.75,
  roughness: 0.12,
  metalness: 0.2,
  clearcoat: 1.0,
  transparent: true,
  opacity: 0.92
});

const asteroidGeo = createAsteroidGeometry();
const asteroidMat = new THREE.MeshStandardMaterial({
  color: 0x7c5c49,
  emissive: 0x2a1208,
  emissiveIntensity: 0.4,
  roughness: 0.9,
  metalness: 0.08
});

let items = [];
function createItems() {
  for (const item of items) {
    scene.remove(item.mesh);
  }
  const initialSpecs = [
    { x: -3.6, z: -85, type: "crystal" },
    { x: 3.1, z: -55, type: "asteroid" },
    { x: 0, z: -30, type: "crystal" },
    { x: -1.8, z: -105, type: "asteroid" }
  ];

  return initialSpecs.map(spec => {
    const isCrystal = spec.type === "crystal";
    const mesh = new THREE.Mesh(
      isCrystal ? crystalGeo : asteroidGeo,
      isCrystal ? crystalMat : asteroidMat
    );
    mesh.castShadow = true;
    mesh.position.set(spec.x, isCrystal ? 1.25 : 1.15, spec.z);
    scene.add(mesh);
    return {
      x: spec.x,
      z: spec.z,
      type: spec.type,
      mesh,
      spinX: (Math.random() - 0.5) * 1.4,
      spinY: isCrystal ? 2.2 : (Math.random() - 0.5) * 1.6
    };
  });
}

function respawnItem(item) {
  item.z = -90 - Math.random() * 25;
  item.x = (Math.random() * 2 - 1) * 6.6;
  item.mesh.position.set(item.x, item.type === "crystal" ? 1.25 : 1.15, item.z);
}

// 3D Particle Sparks, Glowing Fireballs, Halos, Debris & Blast Flash
const particles = [];
const sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.28);
const debrisGeo = new THREE.TetrahedronGeometry(0.28, 0);
const shockwaveGeo = new THREE.RingGeometry(0.45, 0.78, 36);

function createGlowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const gctx = c.getContext("2d");
  const g = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255, 255, 255, 1)");
  g.addColorStop(0.25, "rgba(255, 210, 130, 0.85)");
  g.addColorStop(0.55, "rgba(251, 146, 60, 0.35)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const glowTexture = createGlowTexture();
const explosionLight = new THREE.PointLight(0xff8a2b, 0, 34);
explosionLight.position.set(0, 1.5, 0);
scene.add(explosionLight);

function spawnBurst(x, y, z, colorHex, count = 20) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95
    });
    const mesh = new THREE.Mesh(sparkGeo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const angle = Math.random() * Math.PI * 2;
    const speed = 2.5 + Math.random() * 6.5;
    particles.push({
      kind: "spark",
      mesh,
      vx: Math.cos(angle) * speed,
      vy: 1.5 + Math.random() * 4.5,
      vz: (Math.random() - 0.5) * 4,
      gravity: 9.8,
      life: 1,
      decay: 1.6,
      bounce: true
    });
  }
}

function triggerShipExplosion(x, y, z) {
  shipGroup.visible = false;
  cameraShake = 0.48;
  explosionLight.position.set(x, y + 0.6, z);
  explosionLight.intensity = 12.5;

  // Screen-space radial glow wash spreading across the entire viewport
  blastGlowLife = 1.0;
  const blastScreenX = 50 + (x / PLAYER_BOUND_X) * 28;
  blastGlow.style.setProperty("--blast-x", `${blastScreenX.toFixed(1)}%`);
  blastGlow.style.setProperty("--blast-y", "74%");

  // 1. Expanding luminous 3D bloom halo spreading outward
  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffb347,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.set(x, y + 0.25, z + 0.5);
  haloSprite.scale.set(2.5, 2.5, 1);
  scene.add(haloSprite);
  particles.push({
    kind: "halo",
    mesh: haloSprite,
    life: 1,
    decay: 1.4,
    startScale: 2.5,
    endScale: 24
  });

  // 2. Expanding ground shockwave ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfdba74,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ringMesh = new THREE.Mesh(shockwaveGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(x, 0.14, z);
  scene.add(ringMesh);
  particles.push({
    kind: "ring",
    mesh: ringMesh,
    life: 1,
    decay: 1.5,
    scaleRate: 18
  });

  // 3. Soft glowing additive fireball plumes expanding outward
  const fireColors = [0xfef08a, 0xfb923c, 0xef4444, 0xf97316];
  for (let i = 0; i < 18; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: fireColors[i % fireColors.length],
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(
      x + (Math.random() - 0.5) * 0.7,
      y + (Math.random() - 0.5) * 0.4,
      z + (Math.random() - 0.5) * 0.7
    );
    scene.add(sprite);

    const angle = Math.random() * Math.PI * 2;
    const speed = 1.6 + Math.random() * 5.8;
    particles.push({
      kind: "fire",
      mesh: sprite,
      vx: Math.cos(angle) * speed,
      vy: 1.8 + Math.random() * 4.8,
      vz: Math.sin(angle) * speed + Math.random() * 3.5,
      gravity: -1.6,
      life: 1,
      decay: 0.95 + Math.random() * 0.45,
      baseScale: 2.2 + Math.random() * 2.2
    });
  }

  // 4. High-velocity glowing sparks spreading across the highway & toward the screen
  const sparkColors = [0xfef08a, 0xfdba74, 0xf97316];
  for (let i = 0; i < 44; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: sparkColors[i % sparkColors.length],
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(sparkGeo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const angle = Math.random() * Math.PI * 2;
    const speed = 5.5 + Math.random() * 11.5;
    const rushCamera = i % 2 === 0 ? 4 + Math.random() * 10 : Math.sin(angle) * speed * 0.7;
    particles.push({
      kind: "spark",
      mesh,
      vx: Math.cos(angle) * speed,
      vy: 1.5 + Math.random() * 7.5,
      vz: rushCamera,
      gravity: 13.5,
      life: 1,
      decay: 1.05 + Math.random() * 0.45,
      bounce: true
    });
  }

  // 5. Spinning metallic hull debris shards
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0x475569 : 0x1e293b,
      emissive: 0x9a3412,
      emissiveIntensity: 0.85,
      metalness: 0.75,
      roughness: 0.35,
      transparent: true,
      opacity: 1
    });
    const mesh = new THREE.Mesh(debrisGeo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    const angle = Math.random() * Math.PI * 2;
    const speed = 3.5 + Math.random() * 7.0;
    particles.push({
      kind: "debris",
      mesh,
      vx: Math.cos(angle) * speed,
      vy: 3.0 + Math.random() * 5.8,
      vz: Math.sin(angle) * speed + 2,
      gravity: 13.0,
      life: 1,
      decay: 0.75,
      bounce: true
    });
  }
}

function clearParticles() {
  explosionLight.intensity = 0;
  cameraShake = 0;
  blastGlowLife = 0;
  blastGlow.style.opacity = "0";
  blastGlow.style.transform = "scale(0.25)";
  while (particles.length > 0) {
    const pt = particles.pop();
    scene.remove(pt.mesh);
    pt.mesh.material.dispose();
  }
}

function updateParticles(dt) {
  if (explosionLight.intensity > 0) {
    explosionLight.intensity = Math.max(0, explosionLight.intensity - 15 * dt);
  }
  if (cameraShake > 0) {
    cameraShake = Math.max(0, cameraShake - 0.95 * dt);
  }
  if (blastGlowLife > 0) {
    blastGlowLife = Math.max(0, blastGlowLife - 1.35 * dt);
    const progress = 1 - blastGlowLife;
    const scale = 0.25 + progress * 2.55;
    blastGlow.style.opacity = (blastGlowLife * 0.92).toFixed(3);
    blastGlow.style.transform = `scale(${scale.toFixed(3)})`;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life -= pt.decay * dt;
    if (pt.life <= 0) {
      scene.remove(pt.mesh);
      pt.mesh.material.dispose();
      particles.splice(i, 1);
      continue;
    }

    if (pt.kind === "halo") {
      const progress = 1 - pt.life;
      const s = pt.startScale + progress * (pt.endScale - pt.startScale);
      pt.mesh.scale.set(s, s, 1);
      pt.mesh.material.opacity = pt.life * 0.9;
      continue;
    }

    if (pt.kind === "ring") {
      const s = 1 + (1 - pt.life) * pt.scaleRate;
      pt.mesh.scale.setScalar(s);
      pt.mesh.material.opacity = pt.life * 0.9;
      continue;
    }

    pt.vy -= pt.gravity * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y += pt.vy * dt;
    pt.mesh.position.z += pt.vz * dt;

    if (pt.bounce && pt.mesh.position.y < 0.08) {
      pt.mesh.position.y = 0.08;
      pt.vy = Math.abs(pt.vy) * 0.42;
      pt.vx *= 0.82;
      pt.vz *= 0.82;
    }

    if (pt.kind === "fire") {
      const growth = pt.baseScale * (0.75 + (1 - pt.life) * 1.85);
      pt.mesh.scale.set(growth, growth, 1);
      pt.mesh.material.opacity = pt.life * 0.85;
    } else if (pt.kind === "debris") {
      pt.mesh.rotation.x += 8 * dt;
      pt.mesh.rotation.y += 10 * dt;
      pt.mesh.material.opacity = Math.min(1, pt.life * 1.5);
    } else {
      pt.mesh.rotation.x += 9 * dt;
      pt.mesh.rotation.y += 9 * dt;
      pt.mesh.material.opacity = pt.life;
      pt.mesh.scale.setScalar(Math.max(0.28, pt.life));
    }
  }
}

// ============================================================================
// 5. INPUT, MENU, FULLSCREEN & RETRO AUDIO
// ============================================================================
document.addEventListener("keydown", e => {
  if (document.activeElement === playerNameInput || document.activeElement === startNameInput) {
    if (e.key === "Enter") {
      document.activeElement.blur();
    }
    return;
  }

  keys[e.key] = true;

  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
  }

  if (e.key === "Escape") {
    if (state === "playing" || state === "paused") {
      togglePause();
    } else if (state === "menu") {
      resumeFromMenu();
    }
    return;
  }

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

function clearKeys() {
  for (const k of Object.keys(keys)) {
    keys[k] = false;
  }
}

function renderLeaderboard(listEl, highlightId = null) {
  listEl.innerHTML = "";
  if (topScores.length === 0) {
    const empty = document.createElement("li");
    empty.className = "lb-empty";
    empty.textContent = "No records yet — play to set #1!";
    listEl.appendChild(empty);
    return;
  }

  topScores.forEach((entry, index) => {
    const li = document.createElement("li");
    li.className = `lb-row rank-${index + 1}`;
    if (highlightId && entry.id === highlightId) {
      li.classList.add("highlight");
    }

    const rank = document.createElement("span");
    rank.className = "lb-rank";
    rank.textContent = `#${index + 1}`;

    const name = document.createElement("span");
    name.className = "lb-name";
    name.textContent = entry.name;

    const pts = document.createElement("span");
    pts.className = "lb-score";
    pts.textContent = String(entry.score).padStart(4, "0");

    li.append(rank, name, pts);
    listEl.appendChild(li);
  });
}

function updateHUD() {
  hudScore.textContent = String(score).padStart(4, "0");
  hudSpeed.textContent = `${gameSpeed.toFixed(1)}x`;
  hudPilot.textContent = playerName.slice(0, 16);
  // Display live best while keeping `highScore` unchanged until saveBest(score) at game over
  const displayBest = state === "playing" ? Math.max(highScore, score) : highScore;
  hudBest.textContent = String(displayBest).padStart(4, "0");

  // Keep menu snapshot & start pilot hint synced
  menuCurrentScore.textContent = String(score).padStart(4, "0");
  menuBestScore.textContent = String(highScore).padStart(4, "0");
  menuRecordHolder.textContent = topScores.length > 0 ? topScores[0].name : "—";
  overlayBestSummary.textContent = `Best: ${String(highScore).padStart(4, "0")}`;
  startNameHint.textContent = `Current pilot: ${playerName} (blank keeps saved name)`;

  // Keep game count & auto-save CSV button synced with full history ("games")
  const countLabel = `${games.length} ${games.length === 1 ? "game" : "games"} saved`;
  overlayGamesCount.textContent = countLabel;
  menuGamesCount.textContent = countLabel;
  syncCsvStatusUI();
}

function syncSpeedControl() {
  const clamped = Math.max(4, Math.min(15, Math.round(gameSpeed * 2) / 2));
  speedSlider.value = String(clamped);
  speedValueLabel.textContent = `${gameSpeed.toFixed(1)}x`;
}

function setMenuSpeed(newSpeed) {
  gameSpeed = Math.max(4, Math.min(15, Math.round(newSpeed * 2) / 2));
  syncSpeedControl();
  updateHUD();
}

function syncControlsUI() {
  updateHUD();

  if (state === "start") {
    hudBar.classList.add("hidden");
    stateOverlay.classList.remove("hidden");
    stateCard.classList.add("has-board");
    menuModal.classList.add("hidden");
    recordBadge.classList.add("hidden");
    startNameGroup.classList.remove("hidden");
    overlayBoardWrap.classList.remove("hidden");
    overlayTitle.textContent = "3D CYBER RUNNER";
    overlayDetail.textContent = "Collect crystals • Avoid asteroids";
    renderLeaderboard(overlayLeaderboard);
    startBtn.classList.remove("hidden");
    startBtn.textContent = "START GAME";
    resumeBtn.classList.add("hidden");
    exitOverlayBtn.classList.add("hidden");
    menuBtn.disabled = true;
    pauseBtn.disabled = true;
    pauseBtn.textContent = "Pause";
    exitBtn.disabled = true;
  } else if (state === "playing") {
    hudBar.classList.remove("hidden");
    stateOverlay.classList.add("hidden");
    menuModal.classList.add("hidden");
    menuBtn.disabled = false;
    pauseBtn.disabled = false;
    pauseBtn.textContent = "Pause";
    exitBtn.disabled = false;
  } else if (state === "paused") {
    hudBar.classList.remove("hidden");
    stateOverlay.classList.remove("hidden");
    stateCard.classList.remove("has-board");
    menuModal.classList.add("hidden");
    recordBadge.classList.add("hidden");
    startNameGroup.classList.add("hidden");
    overlayBoardWrap.classList.add("hidden");
    overlayTitle.textContent = "PAUSED";
    overlayDetail.textContent = `${playerName}  •  SCORE: ${score}  |  BEST: ${highScore}`;
    startBtn.classList.add("hidden");
    resumeBtn.classList.remove("hidden");
    exitOverlayBtn.classList.remove("hidden");
    menuBtn.disabled = false;
    pauseBtn.disabled = false;
    pauseBtn.textContent = "Resume";
    exitBtn.disabled = false;
  } else if (state === "menu") {
    hudBar.classList.remove("hidden");
    stateOverlay.classList.add("hidden");
    menuModal.classList.remove("hidden");
    renderLeaderboard(menuLeaderboard);
    menuBtn.disabled = false;
    pauseBtn.disabled = true;
    exitBtn.disabled = false;
  } else if (state === "gameover") {
    hudBar.classList.remove("hidden");
    if (gameOverOverlayDelay > 0) {
      stateOverlay.classList.add("hidden");
    } else {
      stateOverlay.classList.remove("hidden");
    }
    stateCard.classList.add("has-board");
    menuModal.classList.add("hidden");
    startNameGroup.classList.add("hidden");
    overlayBoardWrap.classList.remove("hidden");

    if (lastRunResult && lastRunResult.isNewBest) {
      recordBadge.textContent = "★ NEW RECORD!";
      recordBadge.className = "record-badge";
      overlayDetail.textContent = `SCORE: ${score}  |  PREV BEST: ${lastRunResult.previousBest}`;
    } else if (lastRunResult && lastRunResult.isTopFive) {
      recordBadge.textContent = "★ TOP 5 RECORD!";
      recordBadge.className = "record-badge top5";
      overlayDetail.textContent = `SCORE: ${score}  |  BEST: ${highScore}`;
    } else {
      recordBadge.classList.add("hidden");
      overlayDetail.textContent = `SCORE: ${score}  |  BEST: ${highScore}`;
    }

    overlayTitle.textContent = "RUN TERMINATED";
    renderLeaderboard(overlayLeaderboard, lastRunResult ? lastRunResult.entryId : null);
    startBtn.classList.remove("hidden");
    startBtn.textContent = "PLAY AGAIN";
    resumeBtn.classList.add("hidden");
    exitOverlayBtn.classList.remove("hidden");
    menuBtn.disabled = true;
    pauseBtn.disabled = true;
    pauseBtn.textContent = "Pause";
    exitBtn.disabled = false;
  }
}

// Edge case 1: empty / odd names. Commas would break the CSV's 4 columns.
function cleanName(raw) {
  return (raw || "").replaceAll(/[,\r\n]/g, " ").replace(/\s+/g, " ").trim();
}

function applyPlayerName(rawValue, hintEl) {
  const cleaned = cleanName(rawValue);
  if (cleaned) {
    playerName = cleaned;
    localStorage.setItem("playerName", playerName);
    if (hintEl) hintEl.textContent = `Saved "${playerName}" to localStorage.`;
  } else {
    // Blank, spaces-only or comma-only input keeps the previously saved name
    playerName = localStorage.getItem("playerName") || "Guest Pilot";
    if (hintEl) hintEl.textContent = `Keeping saved name: "${playerName}".`;
  }
}

function startGame() {
  if (state === "start") {
    applyPlayerName(startNameInput.value, startNameHint);
    startNameInput.value = "";
  }
  enableAudio();
  clearKeys();
  clearParticles();
  shipGroup.visible = true;
  gameOverOverlayDelay = 0;
  lastRunResult = null;
  score = 0;
  gameSpeed = BASE_SPEED;
  player.x = 0;
  player.bank = 0;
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
  playerNameInput.value = "";
  const savedName = localStorage.getItem("playerName");
  savedStatusHint.textContent = savedName
    ? `Saved: "${savedName}" — leave blank to keep it.`
    : "Enter a name to save in localStorage.";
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
  clearParticles();
  shipGroup.visible = true;
  gameOverOverlayDelay = 0;
  lastRunResult = null;
  score = 0;
  gameSpeed = BASE_SPEED;
  player.x = 0;
  player.bank = 0;
  startNameInput.value = "";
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

  if (!isFull && !exitedFullscreenViaButton && state === "playing") {
    clearKeys();
    state = "paused";
    syncControlsUI();
  }
  exitedFullscreenViaButton = false;
});

document.addEventListener("webkitfullscreenchange", updateFullscreenButton);

startNameInput.addEventListener("input", () => {
  applyPlayerName(startNameInput.value, startNameHint);
  updateHUD();
});

playerNameInput.addEventListener("input", () => {
  applyPlayerName(playerNameInput.value, savedStatusHint);
  updateHUD();
});

clearSavedBtn.addEventListener("click", () => {
  clearSavedBtn.blur();
  // Edge case 4: ask first — deleting cannot be undone
  if (!confirm("Delete all scores, best score and saved name? This cannot be undone.")) {
    return;
  }
  localStorage.removeItem("playerName");
  localStorage.removeItem("best");
  localStorage.removeItem("topScores");
  localStorage.removeItem("games");
  playerName = "Guest Pilot";
  highScore = 0;
  topScores = [];
  games = [];
  lastRunResult = null;
  playerNameInput.value = "";
  startNameInput.value = "";
  savedStatusHint.textContent = csvFileHandle
    ? "Cleared browser data (linked scores.csv was left untouched)."
    : "Cleared saved name, best score, and full history.";
  renderLeaderboard(menuLeaderboard);
  renderLeaderboard(overlayLeaderboard);
  updateHUD();
});

overlayLinkCsvBtn.addEventListener("click", () => {
  overlayLinkCsvBtn.blur();
  linkCsvFile();
});

menuLinkCsvBtn.addEventListener("click", () => {
  menuLinkCsvBtn.blur();
  linkCsvFile();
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

startBtn.addEventListener("click", () => { startBtn.blur(); startGame(); });
resumeBtn.addEventListener("click", () => { resumeBtn.blur(); togglePause(); });
pauseBtn.addEventListener("click", () => { pauseBtn.blur(); togglePause(); });
menuBtn.addEventListener("click", () => {
  menuBtn.blur();
  if (state === "menu") resumeFromMenu();
  else openMenu();
});
menuResumeBtn.addEventListener("click", () => { menuResumeBtn.blur(); resumeFromMenu(); });
menuRestartBtn.addEventListener("click", () => { menuRestartBtn.blur(); startGame(); });
menuExitBtn.addEventListener("click", () => { menuExitBtn.blur(); exitToMenu(); });
exitBtn.addEventListener("click", () => { exitBtn.blur(); exitToMenu(); });
exitOverlayBtn.addEventListener("click", () => { exitOverlayBtn.blur(); exitToMenu(); });
fullscreenBtn.addEventListener("click", () => { fullscreenBtn.blur(); toggleFullscreen(); });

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
  gain.gain.value = 0.15;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playExplosionRumble() {
  if (!audioCtx) return;
  const duration = 0.55;
  const bufferSize = Math.floor(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.18));
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(520, audioCtx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(90, audioCtx.currentTime + duration);

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.32, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  noise.start();
}

// ============================================================================
// 6. GAMEPLAY UPDATE & RENDER LOOP
// ============================================================================
function updatePlayer(dt) {
  let steer = 0;
  if ((keys["ArrowLeft"] || keys["a"] || keys["A"]) && player.x > -PLAYER_BOUND_X) {
    player.x = Math.max(-PLAYER_BOUND_X, player.x - player.speed * dt);
    steer -= 1;
  }
  if ((keys["ArrowRight"] || keys["d"] || keys["D"]) && player.x < PLAYER_BOUND_X) {
    player.x = Math.min(PLAYER_BOUND_X, player.x + player.speed * dt);
    steer += 1;
  }

  // Smooth exponential banking interpolation
  player.bank += (steer - player.bank) * (1 - Math.exp(-10 * dt));
}

function updateEnvironmentScroll(dt, speedUnits, time) {
  // Texture repeat is 14 over 160 world units -> 14 / 160 repeats per unit
  highwayTexture.offset.y = (highwayTexture.offset.y + speedUnits * dt * (14 / 160)) % 1;

  const span = PYLON_COUNT * PYLON_SPACING;
  for (const pylon of pylons) {
    pylon.position.z += speedUnits * dt;
    if (pylon.position.z > 8) {
      pylon.position.z -= span;
    }
  }

  // Animate thruster cones & subtle under-ship glow
  const speedRatio = Math.min(1, Math.max(0, (gameSpeed - 4) / (MAX_SPEED - 4)));
  const flicker = 0.9 + 0.1 * Math.sin(time * 0.045);
  const plumeLen = (0.75 + speedRatio * 0.95) * flicker;
  for (const plume of thrusterPlumes) {
    plume.scale.set(1, plumeLen, 1);
    plume.position.z = 1.15 + 0.625 * plumeLen;
  }
  thrusterLight.intensity = 1.1 + speedRatio * 0.9;
}

function updateShipVisual(time) {
  shipGroup.position.x = player.x;
  shipGroup.position.y = 1.05 + Math.sin(time * 0.004) * 0.06;
  shipGroup.rotation.z = -player.bank * 0.42;
  shipGroup.rotation.y = -player.bank * 0.08;

  // Dynamic chase camera smoothly tracks ship laterally with subtle horizon tilt
  camera.position.x += (player.x * 0.38 - camera.position.x) * 0.12;
  camera.position.y = 4.1;
  camera.lookAt(player.x * 0.22, 1.1, -24);
  camera.rotateZ(-player.bank * 0.032);
}

function check3DCollision(item, previousZ) {
  const inDepthZone = previousZ <= 0.9 && item.z >= -1.1;
  const horizontalHit = Math.abs(item.x - player.x) < 1.35;
  return inDepthZone && horizontalHit;
}

function updateGame(dt, time) {
  // Natural asymptotic acceleration: starts gentle, ramps up smoothly toward MAX_SPEED
  const acceleration = (MAX_SPEED - gameSpeed) * 0.015;
  gameSpeed = Math.min(MAX_SPEED, gameSpeed + acceleration * dt);

  const speedUnits = gameSpeed * WORLD_SPEED_MULT;
  updateEnvironmentScroll(dt, speedUnits, time);

  for (const item of items) {
    const previousZ = item.z;
    item.z += speedUnits * dt;
    item.mesh.position.z = item.z;

    if (item.type === "crystal") {
      item.mesh.rotation.y += item.spinY * dt;
      item.mesh.position.y = 1.25 + Math.sin(time * 0.004 + item.x) * 0.12;
    } else {
      item.mesh.rotation.x += item.spinX * dt;
      item.mesh.rotation.y += item.spinY * dt;
    }

    if (check3DCollision(item, previousZ)) {
      if (item.type === "crystal") {
        score += 10;
        gameSpeed = Math.min(MAX_SPEED, gameSpeed + (MAX_SPEED - gameSpeed) * 0.005);
        playTone(740, 0.12);
        spawnBurst(player.x, 1.15, 0, 0x5eead4, 18);
        respawnItem(item);
      } else {
        item.mesh.visible = false;
        playTone(120, 0.35);
        playExplosionRumble();
        triggerShipExplosion(player.x, 1.1, 0);
        lastRunResult = saveBest(score);
        gameOverOverlayDelay = 0.8;
        state = "gameover";
        syncControlsUI();
        break;
      }
    } else if (item.z > 11) {
      respawnItem(item);
    }
  }

  updateHUD();
}

function gameLoop(time = 0) {
  const dt = lastFrameTime ? Math.min((time - lastFrameTime) / 1000, 0.05) : 1 / 60;
  lastFrameTime = time;

  if (state === "start") {
    updateEnvironmentScroll(dt, 9.0, time);
    updateShipVisual(time);
  } else if (state === "playing") {
    updatePlayer(dt);
    updateGame(dt, time);
    updateShipVisual(time);
    updateParticles(dt);
  } else if (state === "gameover") {
    updateParticles(dt);
    if (gameOverOverlayDelay > 0) {
      gameOverOverlayDelay -= dt;
      if (gameOverOverlayDelay <= 0) {
        gameOverOverlayDelay = 0;
        syncControlsUI();
      }
    }
    if (cameraShake > 0) {
      camera.position.x = player.x * 0.38 + (Math.random() - 0.5) * cameraShake;
      camera.position.y = 4.1 + (Math.random() - 0.5) * cameraShake * 0.7;
    } else {
      camera.position.x = player.x * 0.38;
      camera.position.y = 4.1;
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(gameLoop);
}

items = createItems();
syncControlsUI();
updateFullscreenButton();
checkServerAutoSave();
requestAnimationFrame(gameLoop);
