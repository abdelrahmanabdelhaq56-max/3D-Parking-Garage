// car.js - شكل العربية (مبني من صناديق) وحركتها بين النقط

const CAR_SPEED = 6;
const CAR_COLORS = [
  [0.9, 0.2, 0.2],    // أحمر
  [0.2, 0.45, 0.95],  // أزرق
  [0.98, 0.8, 0.15]   // أصفر
];

// الحالة: 'idle' (مش في المشهد)، 'entering' داخلة، 'parked' راكنة، 'leaving' خارجة
function makeCars() {
  return CAR_COLORS.map(color => ({
    color, x: 0, z: 0, yaw: 0, state: 'idle', slot: null, path: []
  }));
}

// يرسم جزء من العربية بالنسبة لمكان جسمها
function carPart(carMatrix, x, y, z, size, color) {
  box(mul(carMatrix, translate(x, y, z)), size, color);
}

// العربية وشها ناحية +X في إحداثياتها
function drawCar(car) {
  if (car.state === 'idle') return;
  const m = mul(translate(car.x, 0.08, car.z), rotY(car.yaw));
  const dark = [0.1, 0.1, 0.12];
  const glass = [0.55, 0.75, 0.9];

  carPart(m, 0, 0.5, 0, [3.4, 0.55, 1.8], car.color);          // الجسم السفلي
  carPart(m, -0.15, 0.97, 0, [1.9, 0.4, 1.5], glass);          // الشبابيك
  carPart(m, -0.15, 1.2, 0, [1.7, 0.08, 1.55], car.color);     // السقف
  carPart(m, 1.75, 0.35, 0, [0.15, 0.25, 1.7], dark);          // الإكصدام الأمامي
  carPart(m, -1.75, 0.35, 0, [0.15, 0.25, 1.7], dark);         // الإكصدام الخلفي
  for (const x of [-1.05, 1.05]) {
    for (const z of [-0.85, 0.85]) {
      carPart(m, x, 0.3, z, [0.7, 0.6, 0.3], dark);                    // الكاوتش
      carPart(m, x, 0.3, z, [0.35, 0.35, 0.34], [0.75, 0.75, 0.78]);   // مركز العجلة
    }
  }
  for (const z of [-0.6, 0.6]) {
    carPart(m, 1.71, 0.58, z, [0.06, 0.15, 0.35], [1, 1, 0.8]);        // الكشافات الأمامية
    carPart(m, -1.71, 0.58, z, [0.06, 0.15, 0.35], [0.9, 0.1, 0.1]);   // اللمبات الخلفية
  }
}

// يحرك العربية ناحية أول نقطة. النقطة ممكن يكون فيها back:true
// (ترجع لورا من غير لف) أو speed:0.6 (تمشي أبطأ).
function moveCar(car, dt) {
  const target = car.path[0];
  if (!target) return;

  const dx = target.x - car.x;
  const dz = target.z - car.z;
  const dist = Math.hypot(dx, dz);
  let step = CAR_SPEED * dt * (target.speed || 1);

  if (!target.back) {
    // تلف بنعومة ناحية اتجاه الحركة، وتهدي في الملفات الحادة
    let diff = Math.atan2(-dz, dx) - car.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    step *= Math.max(0.25, Math.cos(diff));
    car.yaw += diff * Math.min(1, dt * 8);
  }

  if (dist <= step) {
    car.x = target.x;
    car.z = target.z;
    car.path.shift();   // وصلت للنقطة
  } else {
    car.x += (dx / dist) * step;
    car.z += (dz / dist) * step;
  }
}
