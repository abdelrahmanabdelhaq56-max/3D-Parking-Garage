// core.js - تجهيز WebGL ودوال رياضية صغيرة (من غير مكتبات خارجية)

let gl;          // سياق WebGL
const loc = {};  // أماكن متغيرات الشيدر

// ---------- دوال الرياضيات (مصفوفات 4x4 بترتيب الأعمدة) ----------

function identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

// ضرب مصفوفتين: result = a * b
function mul(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = sum;
    }
  }
  return out;
}

function translate(x, y, z) {
  const m = identity();
  m[12] = x; m[13] = y; m[14] = z;
  return m;
}

// تدوير حوالين المحور الرأسي (Y)
function rotY(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const m = identity();
  m[0] = c; m[2] = -s;
  m[8] = s; m[10] = c;
  return m;
}

// تدوير حوالين محور X (لرفع حواجز البوابة)
function rotX(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const m = identity();
  m[5] = c; m[6] = s;
  m[9] = -s; m[10] = c;
  return m;
}

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// مصفوفة الرؤية: الكاميرا في eye وبتبص على target و Y لفوق
function lookAt(eye, target) {
  const z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = normalize(cross([0, 1, 0], z));
  const y = cross(z, x);
  const m = identity();
  m[0] = x[0]; m[4] = x[1]; m[8]  = x[2];
  m[1] = y[0]; m[5] = y[1]; m[9]  = y[2];
  m[2] = z[0]; m[6] = z[1]; m[10] = z[2];
  m[12] = -dot(x, eye);
  m[13] = -dot(y, eye);
  m[14] = -dot(z, eye);
  return m;
}

// تحويل نقطة 3D لبكسلات على الشاشة (ترجع null لو ورا الكاميرا)
function project(viewProj, p, width, height) {
  const m = viewProj;
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w <= 0) return null;
  const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w;
  const y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w;
  return { x: (x * 0.5 + 0.5) * width, y: (0.5 - y * 0.5) * height };
}

// ---------- الشيدرز ----------
// كل مجسم عبارة عن صندوق: الـ vertex shader يكبّر مكعب وحدة بـ uSize
// وبعدين يحركه بـ uModel. والـ fragment shader يضيف إضاءة بسيطة.

const VERTEX_SHADER = `
  attribute vec3 aPos;
  attribute vec3 aNormal;
  uniform mat4 uViewProj;
  uniform mat4 uModel;
  uniform vec3 uSize;
  varying vec3 vNormal;
  void main() {
    vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
    gl_Position = uViewProj * uModel * vec4(aPos * uSize, 1.0);
  }`;

const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec3 vNormal;
  uniform vec3 uColor;
  void main() {
    vec3 n = normalize(vNormal);
    float sun = max(dot(n, normalize(vec3(0.3, 1.0, 0.5))), 0.0);     // الإضاءة الأساسية من فوق
    float fill = max(dot(n, normalize(vec3(-0.6, 0.2, -0.5))), 0.0);  // إضاءة خفيفة من الجنب
    gl_FragColor = vec4(uColor * (0.4 + 0.5 * sun + 0.15 * fill), 1.0);
  }`;

function compileShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

// ---------- المكعب (مشترك بين كل المجسمات) ----------

function makeCube() {
  const data = [];     // لكل رأس: x, y, z, nx, ny, nz
  const indices = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [1, -1]) {
      const n = [0, 0, 0]; n[axis] = sign;               // اتجاه الوش
      const u = [0, 0, 0]; u[(axis + 1) % 3] = 1;        // الاتجاه الأول للوش
      const v = [0, 0, 0]; v[(axis + 2) % 3] = 1;        // الاتجاه التاني للوش
      const first = data.length / 6;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        for (let i = 0; i < 3; i++) data.push((n[i] + a * u[i] + b * v[i]) * 0.5);
        data.push(...n);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(program, 'aPos');
  const aNormal = gl.getAttribLocation(program, 'aNormal');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(aNormal);
  gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 24, 12);
}

// ---------- الدوال العامة ----------

let program;

function initGL(canvas) {
  gl = canvas.getContext('webgl');
  if (!gl) {
    alert('WebGL is not supported in this browser.');
    throw new Error('No WebGL');
  }

  program = gl.createProgram();
  gl.attachShader(program, compileShader(gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);

  for (const name of ['uViewProj', 'uModel', 'uSize', 'uColor']) {
    loc[name] = gl.getUniformLocation(program, name);
  }

  makeCube();
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.03, 0.03, 0.05, 1);
}

function setViewProj(matrix) {
  gl.uniformMatrix4fv(loc.uViewProj, false, matrix);
}

// يرسم صندوق: model = المكان والتدوير، size = [x, y, z]، color = [r, g, b]
function box(model, size, color) {
  gl.uniformMatrix4fv(loc.uModel, false, model);
  gl.uniform3fv(loc.uSize, size);
  gl.uniform3fv(loc.uColor, color);
  gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
}
