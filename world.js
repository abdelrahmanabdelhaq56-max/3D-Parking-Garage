// world.js - تخطيط الجراج (6 أماكن وطريق وحيطان وبوابات) ورسمه

const SLOT_X = [-5, 0, 5];   // 3 أعمدة
const ROW_Z = [-5.5, 5.5];   // صفين والطريق بينهم عند z = 0
const WALL_X = 10.2;         // مكان حيطة الدخول (شمال) وحيطة الخروج (يمين)

const COLOR = {
  ground: [0.05, 0.05, 0.07],
  floor: [0.62, 0.64, 0.67],
  road: [0.25, 0.27, 0.31],
  line: [0.95, 0.95, 0.95],
  wall: [0.8, 0.82, 0.84],
  entry: [0.18, 0.72, 0.38],
  exit: [0.95, 0.6, 0.12],
  free: [0.3, 0.75, 0.4],
  busy: [0.85, 0.25, 0.25],
  pole: [0.35, 0.37, 0.4],
  lamp: [1, 0.95, 0.6]
};

// ينشئ الـ6 أماكن: A1 B1 A2 B2 A3 B3 (A = الصف الخلفي، B = الأمامي)
function makeSlots() {
  const slots = [];
  SLOT_X.forEach((x, col) => {
    ROW_Z.forEach((z, row) => {
      slots.push({ name: 'AB'[row] + (col + 1), x, z, occupied: false, car: null });
    });
  });
  return slots;
}

// ---------- المشهد الثابت (مش بيتغير) ----------

const staticBoxes = [];

function addBox(x, y, z, sx, sy, sz, color, yaw = 0) {
  staticBoxes.push({ model: mul(translate(x, y, z), rotY(yaw)), size: [sx, sy, sz], color });
}

function buildWorld() {
  addBox(0, -0.1, 0, 90, 0.2, 60, COLOR.ground);   // الأرضية الخارجية
  addBox(0, 0.02, 0, 20, 0.04, 18, COLOR.floor);   // أرضية الجراج
  addBox(0, 0.04, 0, 52, 0.08, 6, COLOR.road);     // الطريق اللي في نص الجراج

  // خط متقطع في نص الطريق
  for (let x = -24; x <= 24; x += 2) addBox(x, 0.09, 0, 1, 0.04, 0.15, COLOR.line);

  // خطوط صفرا على جنبي الطريق بطوله كله
  for (const z of [-2.85, 2.85]) addBox(0, 0.09, z, 52, 0.04, 0.2, [1, 0.8, 0.1]);

  // خطوط بيضا بين أماكن الركن
  for (const z of ROW_Z) {
    for (const x of [-7.5, -2.5, 2.5, 7.5]) addBox(x, 0.06, z, 0.12, 0.08, 4.6, COLOR.line);
  }

  // حيطان عالية حوالين الجراج وفيها فتحة للطريق من كل ناحية
  for (const z of [-9.2, 9.2]) addBox(0, 1.2, z, 20.8, 2.4, 0.4, COLOR.wall);
  for (const side of [-1, 1]) {
    for (const z of [-6.2, 6.2]) addBox(side * WALL_X, 1.2, z, 0.4, 2.4, 6.4, COLOR.wall);
    // عمدان صغيرة شايلة دراع الحاجز
    for (const z of [-2.95, 2.95]) addBox(side * WALL_X, 0.6, z, 0.4, 1.2, 0.3, COLOR.pole);
  }

}

// يرسم الجراج: أرضية المكان خضرا لو فاضي وحمرا لو مشغول
function drawWorld(slots) {
  for (const b of staticBoxes) box(b.model, b.size, b.color);
  for (const s of slots) {
    box(translate(s.x, 0.055, s.z), [4.6, 0.03, 4.6], s.occupied ? COLOR.busy : COLOR.free);
  }
}

// ---------- حواجز البوابات (دراعين لكل بوابة) ----------

const gates = [{ x: -WALL_X, open: 0 }, { x: WALL_X, open: 0 }];   // 0 = مقفولة، 1 = مفتوحة

// البوابة تفتح لما عربية ماشية على الطريق تقرب منها
function updateGates(cars, dt) {
  for (const gate of gates) {
    const near = cars.some(c => (c.state === 'entering' || c.state === 'leaving') &&
      Math.abs(c.z) < 1.5 && c.x - gate.x > -6 && c.x - gate.x < 3);
    gate.open = Math.min(1, Math.max(0, gate.open + (near ? 2.2 : -2.2) * dt));
  }
}

function drawGates() {
  for (const gate of gates) {
    for (const dir of [-1, 1]) {
      const pivot = mul(translate(gate.x, 1, -dir * 2.95), rotX(-dir * gate.open * 1.48));
      for (let i = 0; i < 6; i++) {   // خطوط حمرا وبيضا
        const color = i % 2 ? COLOR.line : COLOR.busy;
        box(mul(pivot, translate(0, 0, dir * (i + 0.5) * 0.48)), [0.18, 0.18, 0.48], color);
      }
    }
  }
}
