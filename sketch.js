// 향 연기
// 향 끝에서 매 프레임 한 줄(row)의 점을 내보내고, 이웃한 row 를 실처럼 이어 그린다.
// 여러 가닥이 같은 흐름장을 조금씩 어긋나게 타면서 얇은 막처럼 접히고 풀린다.

const THREADS = 30; // 연기 가닥 수
const LIFE = 380; // 연기가 사라지기까지의 시간 (60fps 프레임 기준)
const RISE = 1.9; // 상승 속도
const SWIRL = 5.2; // 위쪽에서 휘감기는 세기
const NOISE_SCALE = 0.0052; // 소용돌이 크기 (작을수록 크게 휜다)
const SEGMENT = 5; // 한 번에 이어 그리는 row 수 (짧으면 이음매가 점처럼 보인다)
const SMOKE_RGB = '205, 214, 228';

let rows = []; // 오래된 것부터 { id, age, x, y, wx, wy }
let nextId = 0;
let time = 0;
let unit = 1; // 화면 높이 900px 기준 배율
let tip;
let base;

function setup() {
  createCanvas(windowWidth, windowHeight);
  noiseDetail(2, 0.4);
  resetScene();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  resetScene();
}

function resetScene() {
  unit = height / 900;
  base = { x: width / 2 - 14 * unit, y: height * 0.92 };
  tip = { x: width / 2, y: height * 0.68 };
  rows = [];
  // 첫 화면부터 연기가 피어 있도록 미리 돌려 둔다
  for (let i = 0; i < LIFE; i++) advanceSmoke(1);
}

function draw() {
  advanceSmoke(min(deltaTime / (1000 / 60), 2.5));
  blowWithPointer();

  drawBackground();
  drawIncense();
  drawSmoke();
}

function advanceSmoke(dt) {
  time += dt;
  const damping = pow(0.965, dt);
  const swayNow = (noise(time * 0.006, 50) - 0.5) * 0.7;

  for (const row of rows) {
    row.age += dt;
    for (let i = 0; i < THREADS; i++) {
      // 화면 크기와 무관하게 같은 모양이 나오도록 기준 좌표로 계산한다
      const x = (row.x[i] - tip.x) / unit;
      const h = max((tip.y - row.y[i]) / unit, 0);

      // 갓 나온 연기는 곧게 오르고(층류), 높이 오를수록 흐트러진다(난류)
      const turbulence = pow(min(h / 420, 1), 1.5) * SWIRL;
      const [cx, cy] = curl(x, h, i);
      const sway = swayNow * min(h / 150, 1);

      row.x[i] += (cx * turbulence + sway + row.wx[i]) * unit * dt;
      row.y[i] += (cy * turbulence * 0.55 - RISE + row.wy[i]) * unit * dt;
      row.wx[i] *= damping;
      row.wy[i] *= damping;
    }
  }

  while (rows.length && rows[0].age > LIFE) rows.shift();
  emit();
}

function emit() {
  const row = {
    id: nextId++,
    age: 0,
    x: new Float32Array(THREADS),
    y: new Float32Array(THREADS),
    wx: new Float32Array(THREADS), // 바람에 밀리는 속도
    wy: new Float32Array(THREADS),
  };
  // 막이 천천히 돌면서 피어오르는 것처럼 폭을 바꾼다
  const spread = 1.6 + sin(time * 0.021) * 1.1;
  for (let i = 0; i < THREADS; i++) {
    row.x[i] = tip.x + map(i, 0, THREADS - 1, -spread, spread) * unit;
    row.y[i] = tip.y;
  }
  rows.push(row);
}

// 노이즈의 회전(curl)을 속도로 쓰면 뭉치거나 비지 않고 공기처럼 흐른다
function curl(x, h, thread) {
  const e = 0.04;
  const nx = x * NOISE_SCALE + 100;
  const ny = (h - time * RISE * 0.75) * NOISE_SCALE + 10000;
  const nz = time * 0.0022 + thread * 0.006;
  const n = noise(nx, ny, nz);
  return [(noise(nx, ny + e, nz) - n) / e, (noise(nx + e, ny, nz) - n) / e];
}

// 마우스나 손가락을 움직이면 바람이 인다
function blowWithPointer() {
  const limit = 40 * unit;
  const dx = constrain(mouseX - pmouseX, -limit, limit) / unit;
  const dy = constrain(mouseY - pmouseY, -limit, limit) / unit;
  if (dx === 0 && dy === 0) return;

  const radius = 90 * unit;
  for (const row of rows) {
    for (let i = 0; i < THREADS; i++) {
      const d2 = (row.x[i] - mouseX) ** 2 + (row.y[i] - mouseY) ** 2;
      const force = exp(-d2 / (radius * radius)) * 0.05;
      row.wx[i] += dx * force;
      row.wy[i] += dy * force;
    }
  }
}

function drawSmoke() {
  const ctx = drawingContext;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  let start = 0;
  while (start < rows.length - 1) {
    // 구간 경계를 row 에 고정해야 연기가 흐를 때 깜빡이지 않는다
    const end = min(start + SEGMENT - (rows[start].id % SEGMENT), rows.length - 1);
    drawSegment(ctx, start, end);
    start = end;
  }
  ctx.restore();
}

function drawSegment(ctx, start, end) {
  const { age } = rows[start];
  const life = min(age / LIFE, 1);
  const fade = min(age / 14, 1) * pow(1 - life, 1.35);
  if (fade < 0.01) return;

  // 가닥이 모여 있는 아래쪽은 겹쳐서 하얗게 타므로 옅게 그린다
  const density = lerp(0.045, 0.17, min(age / 170, 1));
  ctx.strokeStyle = `rgba(${SMOKE_RGB}, ${density * fade})`;
  ctx.lineWidth = (0.8 + life * 2.4) * unit;
  // 가닥마다 따로 stroke 해야 겹친 부분이 밝아진다
  for (let i = 0; i < THREADS; i++) strokeThread(ctx, i, start, end);

  // 막 주변에 옅게 번지는 연무
  ctx.strokeStyle = `rgba(${SMOKE_RGB}, ${0.012 * fade})`;
  ctx.lineWidth = (5 + life * 34) * unit;
  for (let i = 0; i < THREADS; i += 6) strokeThread(ctx, i, start, end);
}

function strokeThread(ctx, i, start, end) {
  ctx.beginPath();
  ctx.moveTo(rows[start].x[i], rows[start].y[i]);
  for (let r = start + 1; r <= end; r++) ctx.lineTo(rows[r].x[i], rows[r].y[i]);
  ctx.stroke();
}

function drawBackground() {
  background(11, 10, 12);
  glow(width / 2, height * 0.6, height * 0.65, '70, 58, 62', 0.28);
}

function drawIncense() {
  const ember = 0.75 + noise(time * 0.03, 900) * 0.5;

  // 받침
  noStroke();
  fill(30, 26, 27);
  ellipse(base.x, base.y + 5 * unit, 170 * unit, 24 * unit);
  fill(47, 41, 41);
  ellipse(base.x, base.y, 170 * unit, 22 * unit);
  fill(24, 20, 21);
  ellipse(base.x, base.y, 16 * unit, 4 * unit);

  // 향대
  strokeCap(ROUND);
  stroke(104, 74, 54);
  strokeWeight(4 * unit);
  line(base.x, base.y, tip.x, tip.y);

  // 재와 불씨
  const at = (t) => [lerp(tip.x, base.x, t), lerp(tip.y, base.y, t)];
  stroke(150, 142, 138);
  line(...at(0), ...at(0.045));
  stroke(255, 92 * ember, 34);
  line(...at(0.03), ...at(0.05));
  glow(...at(0.04), 46 * unit, '255, 96, 36', 0.42 * ember);
}

function glow(x, y, radius, rgb, alpha) {
  const ctx = drawingContext;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}
