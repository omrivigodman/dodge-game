"use strict";

/* התחמק – לוגיקת המשחק (שלב 2, בלי Firebase) */

const W = 360;
const H = 540;
const PLAYER_R = 14;

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const timerEl = document.getElementById("timer");
const startBtn = document.getElementById("startBtn");

let player, balls, elapsed, spawnTimer, running, lastTs, target;

function resetState() {
  player = { x: W / 2, y: H - 80 };
  target = { x: player.x, y: player.y };
  balls = [];
  elapsed = 0;
  spawnTimer = 0;
}

/* קושי: ככל שעובר זמן, יותר כדורים והם מהירים יותר */
function spawnInterval() {
  return Math.max(0.25, 0.9 - elapsed * 0.02);
}
function ballSpeed() {
  return Math.min(420, 130 + elapsed * 6);
}

function spawnBall() {
  const r = 8 + Math.random() * 8;
  balls.push({
    x: r + Math.random() * (W - 2 * r),
    y: -r,
    r,
    vy: ballSpeed() * (0.8 + Math.random() * 0.4),
  });
}

function update(dt) {
  elapsed += dt;
  spawnTimer += dt;
  while (spawnTimer >= spawnInterval()) {
    spawnTimer -= spawnInterval();
    spawnBall();
  }

  /* הדמות עוקבת אחרי המצביע בצורה חלקה */
  player.x += (target.x - player.x) * Math.min(1, dt * 18);
  player.y += (target.y - player.y) * Math.min(1, dt * 18);

  for (const b of balls) b.y += b.vy * dt;
  balls = balls.filter((b) => b.y - b.r < H);

  for (const b of balls) {
    const dx = b.x - player.x;
    const dy = b.y - player.y;
    const hit = b.r + PLAYER_R - 3; /* פגיעה מתחשבת מעט בשחקן */
    if (dx * dx + dy * dy < hit * hit) return endGame();
  }
  timerEl.textContent = elapsed.toFixed(2);
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#ef4444";
  for (const b of balls) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#3b82f6";
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
}

function loop(ts) {
  if (!running) return;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  update(dt);
  draw();
  if (running) requestAnimationFrame(loop);
}

function startGame() {
  resetState();
  running = true;
  startBtn.hidden = true;
  lastTs = performance.now();
  requestAnimationFrame(loop);
}

function endGame() {
  running = false;
  timerEl.textContent = elapsed.toFixed(2);
  startBtn.textContent = "שחק שוב";
  startBtn.hidden = false;
}

/* שליטה בעכבר ובמגע */
function moveTarget(e) {
  const rect = canvas.getBoundingClientRect();
  target.x = Math.max(PLAYER_R, Math.min(W - PLAYER_R, ((e.clientX - rect.left) / rect.width) * W));
  target.y = Math.max(PLAYER_R, Math.min(H - PLAYER_R, ((e.clientY - rect.top) / rect.height) * H));
}
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  if (running) moveTarget(e);
});
canvas.addEventListener("pointermove", (e) => {
  if (running && (e.buttons || e.pointerType === "touch")) moveTarget(e);
});

startBtn.addEventListener("click", startGame);

resetState();
draw();
