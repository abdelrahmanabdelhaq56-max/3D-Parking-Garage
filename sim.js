// sim.js - منطق الركن: نلاقي مكان، ندخل، نركن، نخرج، نعيد

const START_X = -25;   // العربيات بتظهر برة بوابة الدخول
const END_X = 25;      // وتختفي برة بوابة الخروج

const sim = {
  slots: makeSlots(),
  cars: makeCars(),
  timers: [],
  message: ''
};

let messageTimer;

// يعرض رسالة قصيرة على اللوحة لفترة
function say(text) {
  sim.message = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { sim.message = ''; }, 2500);
}

function carsIn(state) {
  return sim.cars.filter(car => car.state === state);
}

// إضافة عربية: ندخّل عربية مستنية من بوابة الدخول لمكان فاضي
function addCar(target) {
  const car = sim.cars.find(c => c.state === 'idle');
  const slot = target || sim.slots.find(s => !s.car);   // المكان يتحجز أول ما عربية تتبعتله
  if (!car) return say('All cars are already in use');
  if (!slot) return say('No empty parking slot');

  // نسيب الطريق فاضي: مفيش عربية جديدة وفي واحدة خارجة أو لسه عند البوابة
  const gateBusy = sim.cars.some(c => c.state === 'entering' && c.x < -12);
  if (carsIn('leaving').length || gateBusy) return say('Road is busy, try again');

  slot.car = car;
  car.slot = slot;
  car.state = 'entering';
  car.x = START_X; car.z = 0; car.yaw = 0;
  const side = Math.sign(slot.z);   // المكان على أنهي ناحية من الطريق
  car.path = [
    { x: slot.x - 2, z: 0 },                    // تمشي على الطريق
    { x: slot.x, z: side * 2 },                 // تلف ناحية المكان
    { x: slot.x, z: slot.z, speed: 0.6 }        // تدخل المكان بالراحة
  ];
}

// خروج عربية: العربية الراكنة ترجع لورا وتخرج من بوابة الخروج
function removeCar(target) {
  if (carsIn('entering').length || carsIn('leaving').length) return say('Road is busy, try again');
  const car = target || carsIn('parked')[0];
  if (!car) return say('No parked car to remove');

  car.state = 'leaving';
  const side = Math.sign(car.slot.z);
  car.path = [
    { x: car.slot.x, z: side, back: true, speed: 0.6 },   // ترجع لورا من المكان
    { x: car.slot.x + 2.5, z: 0 },                        // تلف ناحية الخروج
    { x: END_X, z: 0 }                                    // تخرج من بوابة الخروج
  ];
}

// إعادة المحاكاة: نفضّي كل حاجة وبعدين الـ3 عربيات يدخلوا واحدة واحدة
function resetSim() {
  sim.timers.forEach(clearTimeout);
  sim.timers = [];
  for (const slot of sim.slots) { slot.car = null; slot.occupied = false; }
  for (const car of sim.cars) { car.state = 'idle'; car.slot = null; car.path = []; }

  // نحاول تاني لو الطريق مشغول (مثلاً لو التبويب كان مخفي)
  const tryAdd = () => {
    const waiting = carsIn('idle').length;
    if (!waiting) return;
    addCar();
    if (carsIn('idle').length === waiting) sim.timers.push(setTimeout(tryAdd, 1000));
  };
  sim.cars.forEach((car, i) => sim.timers.push(setTimeout(tryAdd, 400 + i * 2500)));
}

// بتتنادى كل فريم
function updateSim(dt) {
  updateGates(sim.cars, dt);
  for (const car of sim.cars) {
    if (car.state === 'entering' || car.state === 'leaving') moveCar(car, dt);

    // وصلت المكان: تركن والمكان يبقى مشغول
    if (car.state === 'entering' && car.path.length === 0) {
      car.state = 'parked';
      car.slot.occupied = true;
      car.yaw = car.slot.z < 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    if (car.state === 'leaving') {
      // خرجت من المكان: المكان يبقى فاضي
      if (car.slot && car.path[0] && !car.path[0].back) {
        car.slot.car = null;
        car.slot.occupied = false;
        car.slot = null;
      }
      // خرجت من البوابة: العربية بقت متاحة تاني
      if (car.path.length === 0) car.state = 'idle';
    }
  }
}
