// app.js - التحكم في الكاميرا واللوحة والأزرار والحلقة الرئيسية

const canvas = document.getElementById('gl');
const el = id => document.getElementById(id);

initGL(canvas);
buildWorld();

// ---------- الكاميرا (بتلف حوالين مركز الجراج) ----------

const cam = { yaw: 0.35, pitch: 0.85, dist: window.innerWidth > 600 ? 36 : 56 };   // أبعد على الموبايل

function clampCamera() {
  cam.pitch = Math.min(1.45, Math.max(0.15, cam.pitch));
  cam.dist = Math.min(60, Math.max(12, cam.dist));
}

const pointers = new Map();   // الماوس أو الصوابع اللي بتلمس دلوقتي
let lastPinch = 0;

function pinchDistance() {
  if (pointers.size !== 2) return 0;
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}

canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  lastPinch = pinchDistance();
});

canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x;
  const dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;

  if (pointers.size === 1) {            // صباع واحد أو سحب بالماوس: تدوير
    cam.yaw -= dx * 0.008;
    cam.pitch += dy * 0.008;
  } else if (pointers.size === 2) {     // صباعين: تقريب وتبعيد
    const d = pinchDistance();
    if (d > 0 && lastPinch > 0) cam.dist *= lastPinch / d;
    lastPinch = d;
  }
  clampCamera();
});

function endPointer(e) {
  pointers.delete(e.pointerId);
  lastPinch = pinchDistance();
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// عجلة الماوس: تقريب
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  cam.dist *= 1 + e.deltaY * 0.001;
  clampCamera();
}, { passive: false });

// ---------- لوحة المعلومات ----------

const chips = sim.slots.map(() => {
  const chip = document.createElement('div');
  el('slot-list').appendChild(chip);
  return chip;
});

// نحدّث الصفحة بس لو القيمة اتغيرت فعلاً
function setValue(node, prop, value) {
  if (node[prop] !== value) node[prop] = value;
}

function updateDashboard() {
  const occupied = sim.slots.filter(s => s.occupied).length;
  setValue(el('total-slots'), 'textContent', sim.slots.length);
  setValue(el('empty'), 'textContent', sim.slots.length - occupied);
  setValue(el('occupied'), 'textContent', occupied);
  setValue(el('total-cars'), 'textContent', sim.cars.length);

  // العربية تتحسب "جوه" لما تبقى بين البوابتين
  const inside = sim.cars.filter(c => c.state !== 'idle' && Math.abs(c.x) < WALL_X).length;
  setValue(el('inside'), 'textContent', inside);
  setValue(el('message'), 'textContent', sim.message);

  sim.slots.forEach((s, i) => {
    setValue(chips[i], 'className', 'slot ' + (s.occupied ? 'busy' : 'free'));
    setValue(chips[i], 'textContent', s.name + (s.occupied ? ': Occupied' : ': Empty'));
  });
}

el('btn-add').onclick = () => addCar();
el('btn-remove').onclick = () => removeCar();
el('btn-reset').onclick = resetSim;

// ---------- دوس على عربية تخرج، ودوس على مكان فاضي تملاه ----------

let lastViewProj, press;

// هل نقطة الشاشة جوه الموقف زي ما الكاميرا شايفاه؟
function hitSlot(slot, x, y) {
  const height = slot.occupied ? 0.8 : 0.06;   // نصوّب على جسم العربية أو على الأرض
  const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => project(
    lastViewProj, [slot.x + a * 2.3, height, slot.z + b * 2.3], canvas.clientWidth, canvas.clientHeight));
  if (pts.includes(null)) return false;
  const sides = pts.map((p, i) => {
    const q = pts[(i + 1) % 4];
    return (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
  });
  return sides.every(s => s >= 0) || sides.every(s => s <= 0);
}

canvas.addEventListener('pointerdown', e => {
  press = pointers.size === 1 ? { x: e.clientX, y: e.clientY } : null;
});

canvas.addEventListener('pointerup', e => {
  // الدوسة هي ضغطة من غير حركة (غير كده تبقى سحب للكاميرا)
  if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) return;
  const slot = sim.slots.find(s => hitSlot(s, e.clientX, e.clientY));
  if (!slot) return;
  if (!slot.car) addCar(slot);
  else if (slot.car.state === 'parked') removeCar(slot.car);
});

// ---------- الرسم والحلقة الرئيسية ----------

function render() {
  // نظبط دقة الرسم على مقاس الشاشة
  const ratio = window.devicePixelRatio || 1;
  const w = Math.round(canvas.clientWidth * ratio);
  const h = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const eye = [
    cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw),
    cam.dist * Math.sin(cam.pitch),
    cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw)
  ];
  const projection = perspective(Math.PI / 4, w / h, 0.5, 200);
  if (canvas.clientWidth > 600) projection[8] = -0.25;   // شاشة عريضة: نزق المشهد يمين بعيد عن اللوحة
  const viewProj = mul(projection, lookAt(eye, [0, 0, 0]));
  setViewProj(viewProj);
  lastViewProj = viewProj;

  drawWorld(sim.slots);
  sim.cars.forEach(drawCar);
  drawGates();
}

let lastTime = 0;
function frame(time) {
  const dt = Math.min((time - lastTime) / 1000, 0.05);   // الثواني من آخر فريم
  lastTime = time;
  updateSim(dt);
  updateDashboard();
  render();
  requestAnimationFrame(frame);
}

resetSim();                  // البداية: الـ3 عربيات يدخلوا واحدة واحدة
requestAnimationFrame(frame);
