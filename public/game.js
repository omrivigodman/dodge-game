/* התחמק – משחק, מסכים, שיא אישי ושמירת תוצאות ב-Firebase */
import { ensureUser, saveScore, loadTopScores } from "./firebase.js";

const W = 360;
const H = 540;
const PLAYER_R = 14;
const NICK_MIN = 2;
const NICK_MAX = 20;

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");
const screens = { start: $("screen-start"), end: $("screen-end"), board: $("screen-board") };
const hud = $("hud");
const timerEl = $("timer");

let player, balls, elapsed, spawnTimer, running, lastTs, target;
let nickname = localStorage.getItem("dodge.nick") || "";
let lastScreen = "start";

/* ---------- מסכים ---------- */
function show(name) {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
  if (name !== "board") lastScreen = name;
  hud.hidden = name !== null && name !== "game";
}
function showGame() {
  for (const el of Object.values(screens)) el.hidden = true;
  hud.hidden = false;
}

/* ---------- מצב המשחק ---------- */
function resetState() {
  player = { x: W / 2, y: H - 80 };
  target = { x: player.x, y: player.y };
  balls = [];
  elapsed = 0;
  spawnTimer = 0;
  timerEl.textContent = "0.00";
}

/* קושי: ככל שעובר זמן, יותר כדורים והם מהירים יותר */
const spawnInterval = () => Math.max(0.25, 0.9 - elapsed * 0.02);
const ballSpeed = () => Math.min(420, 130 + elapsed * 6);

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
  const k = Math.min(1, dt * 18); /* עקיבה חלקה אחרי המצביע */
  player.x += (target.x - player.x) * k;
  player.y += (target.y - player.y) * k;

  for (const b of balls) b.y += b.vy * dt;
  balls = balls.filter((b) => b.y - b.r < H);

  for (const b of balls) {
    const dx = b.x - player.x;
    const dy = b.y - player.y;
    const hit = b.r + PLAYER_R - 3;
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
  showGame();
  lastTs = performance.now();
  requestAnimationFrame(loop);
}

/* ---------- סיום משחק ושיא אישי ---------- */
function endGame() {
  running = false;
  draw();
  const time = Math.round(elapsed * 100) / 100;
  const best = Math.max(time, Number(localStorage.getItem("dodge.best")) || 0);
  localStorage.setItem("dodge.best", String(best));
  $("finalTime").textContent = time.toFixed(2);
  $("bestTime").textContent = best.toFixed(2);
  $("saveStatus").textContent = "";
  show("end");
  onGameOver(time);
}

/* שמירת התוצאה ב-Firestore, עם הודעת מצב לשחקן */
async function onGameOver(time) {
  const status = $("saveStatus");
  status.textContent = "שומר תוצאה...";
  try {
    await saveScore(nickname, time);
    status.textContent = "התוצאה נשמרה ✓";
  } catch (err) {
    console.error(err);
    status.textContent = "לא הצלחנו לשמור את התוצאה.";
  }
}

/* ---------- כינוי ---------- */
function validNickname(value) {
  const v = value.trim().replace(/\s+/g, " ");
  return v.length >= NICK_MIN && v.length <= NICK_MAX ? v : null;
}
function tryStart() {
  const nick = validNickname($("nickname").value);
  const err = $("nickError");
  if (!nick) {
    err.textContent = `הכינוי צריך להכיל ${NICK_MIN} עד ${NICK_MAX} תווים.`;
    err.hidden = false;
    return;
  }
  err.hidden = true;
  nickname = nick;
  localStorage.setItem("dodge.nick", nick);
  startGame();
}

/* ---------- לוח מובילים ---------- */
async function showBoard() {
  const list = $("boardList");
  const status = $("boardStatus");
  list.textContent = "";
  status.textContent = "טוען...";
  show("board");
  try {
    const top = await loadTopScores();
    const me = (await ensureUser()).uid;
    status.textContent = top.length ? "" : "עוד אין תוצאות. תהיה הראשון!";
    for (const row of top) {
      const li = document.createElement("li");
      if (row.uid === me) li.className = "me";
      const name = document.createElement("span");
      name.textContent = row.nickname; /* textContent – מונע הזרקת HTML מכינוי */
      const time = document.createElement("span");
      time.textContent = Number(row.time).toFixed(2);
      li.append(name, time);
      list.append(li);
    }
  } catch (err) {
    console.error(err);
    status.textContent = "לא הצלחנו לטעון את הלוח.";
  }
}

/* ---------- שליטה בעכבר ובמגע ---------- */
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

/* ---------- כפתורים ---------- */
$("startBtn").addEventListener("click", tryStart);
$("nickname").addEventListener("keydown", (e) => e.key === "Enter" && tryStart());
$("againBtn").addEventListener("click", startGame);
$("toBoardBtn").addEventListener("click", showBoard);
$("endBoardBtn").addEventListener("click", showBoard);
$("backBtn").addEventListener("click", () => show(lastScreen));

ensureUser().catch((err) => console.error("כניסה אנונימית נכשלה", err));

$("nickname").value = nickname;
resetState();
draw();
show("start");
