// 3D 棋盤（three.js）：只看狀態畫圖，不改遊戲。模型來自 build_models.py → models/board.glb
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CSS = getComputedStyle(document.documentElement), G = Object.fromEntries([...'ABCDEF'].map(k => [k, CSS.getPropertyValue('--' + k).trim()]));
const HOT = '#e8382f', TOP = 0.16; // 棋盤面的高度
// 每張地圖的顏色與中央擺設：[模型, x, z, 大小, 轉角]
const LOOK = {
  tw: { sea: '#1592a0', ground: '#7cc46a', slab: '#0d5a62', props: [['mount1', -.75, -.75, .78], ['mount2', .6, -.9, .72, 1]], tree: 'tree', n: 16 },
  jp: { sea: '#4a7fc4', ground: '#a9cf7c', slab: '#2d3a6b', props: [['fuji', -.25, -.72, .72], ['tokyo', 1.25, -.55, .62]], tree: 'sakura', n: 16 },
  world: { sea: '#2b6fb0', ground: '#8fce8a', slab: '#5b3a78', props: [['globe', 0, -.6, .95]], tree: 'palm', n: 12 },
};

// 角落 1.6 見方，其他格 1×1.6；整圈 9.2 見方
const side = i => Math.floor(i / 7), corner = i => i % 7 === 0;
function spot(i) {
  const s = side(i), k = i % 7, a = k ? 3.5 - k : 3.8;
  return [V(a, 0, 3.8), V(-3.8, 0, a), V(-a, 0, -3.8), V(3.8, 0, -a)][s];
}
const dims = i => corner(i) ? [1.6, 1.6] : side(i) % 2 ? [1.6, 1] : [1, 1.6];
const inward = i => [V(0, 0, -1), V(1, 0, 0), V(0, 0, 1), V(-1, 0, 0)][side(i)];

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 120);
const hemi = new THREE.HemisphereLight('#ffffff', '#b9c7a8', 1.5), sun = new THREE.DirectionalLight('#fff1d6', 2.6);
sun.position.set(-5, 10, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 26 });
scene.add(hemi, sun);
const ctl = new OrbitControls(cam, canvas);
Object.assign(ctl, { enableDamping: true, enablePan: false, minDistance: 4, maxDistance: 34, maxPolarAngle: 1.35, minPolarAngle: .15 });

const M = {}; // 模型
// 景點擺在自己那格旁邊：後排放棋盤外側（不擋字），其他三邊放內側；縮放到同樣大小
function landmark(i, name) {
  const p = spot(i), n = inward(i), back = side(i) === 2, o = model(name), b = new THREE.Box3().setFromObject(o), z = b.getSize(V(0, 0, 0)), tight = side(i) === 0 || Math.abs(p.z) > 2.4, s = Math.min((tight && !back ? .74 : .95) / z.x, (tight && !back ? .74 : .9) / z.z, (back ? 1.3 : 1.15) / z.y);
  const d = back ? -1.3 : 1.36; // 前排往中間收一點，才不會和左右兩排撞在轉角
  return put(o, side(i) === 0 ? p.x * .74 : p.x + n.x * d, .13, p.z + n.z * d, s);
}
let board, state = null, me = 0, mapId = '', tiles = [], marks = [], tokens = [], dice = [], train = [], clouds = [], ready = false;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function model(name, color) {
  const o = M[name].clone();
  o.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    if (color && m.material.name === 'Owner') { m.material = m.material.clone(); m.material.color.set(color); }
  });
  return o;
}
const put = (o, x, y, z, s = 1, r = 0) => { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = r; return o; };
const flat = (geo, color, y, extra = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .9, ...extra })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m; };
function rounded(w, h, r, hole) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  if (hole) s.holes.push(new THREE.Path(rounded(w - hole * 2, h - hole * 2, Math.max(.01, r - hole)).getPoints(6)));
  return s;
}

// 格面：靠內側是顏色帶（房子蓋在這裡），文字一律正對鏡頭，不跟著邊轉
function face(i, x) {
  const [w, h] = dims(i), U = 220, c = document.createElement('canvas'), g = c.getContext('2d'), s = side(i);
  c.width = w * U; c.height = h * U;
  g.fillStyle = x.g ? '#fffdf6' : corner(i) ? '#ffd9cf' : { luck: '#ffe9a8', fate: '#e6dbff', tax: '#dfe9ea' }[x.k] || '#d8f0f2'; g.fillRect(0, 0, c.width, c.height);
  let box = [0, 0, c.width, c.height];
  if (!corner(i)) {
    const b = .4 * U; g.fillStyle = x.g ? G[x.g] : 'rgba(13,47,51,.12)';
    if (s === 0) { g.fillRect(0, 0, c.width, b); box = [0, c.height - .62 * U, c.width, .62 * U]; }
    if (s === 2) { g.fillRect(0, c.height - b, c.width, b); box = [0, .5 * U, c.width, .62 * U]; }
    if (s === 1) { g.fillRect(c.width - b, 0, b, c.height); box = [0, 0, c.width - b, c.height]; }
    if (s === 3) { g.fillRect(0, 0, b, c.height); box = [b, 0, c.width - b, c.height]; }
  } else box = [0, c.height * .66, c.width, c.height * .3];
  g.fillStyle = '#0d2f33'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2, size = Math.min(74, (box[2] - 14) / x.name.length);
  g.font = `${size}px Huninn, "PingFang TC", "Microsoft JhengHei", sans-serif`;
  g.fillText(x.name, cx, cy - (x.price ? 22 : 0));
  if (x.price) { g.font = '40px Huninn, "PingFang TC", sans-serif'; g.fillStyle = '#3d6165'; g.fillText(x.price.toLocaleString('en-US'), cx, cy + 34); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function build(id) {
  if (board) { scene.remove(board); board.traverse(m => { if (m.userData.own) { [].concat(m.material).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); m.geometry.dispose(); } }); }
  const L = LOOK[id], X = MAPS[id].tiles; mapId = id; board = new THREE.Group(); tiles = []; marks = []; tokens = []; train = []; clouds = []; blocks = {}; gods = Array.from({ length: 7 }, () => ({})); // 0–5 跟著玩家的神明，6 在路上等人的
  scene.background = new THREE.Color(L.sea); scene.fog = new THREE.Fog(L.sea, 26, 60);
  const own = (m, shadow) => { m.userData.own = true; if (shadow) m.castShadow = true; board.add(m); return m; };
  own(flat(new THREE.PlaneGeometry(160, 160), L.sea, -.42));
  for (const [r, o] of [[10.6, .32], [11.5, .14]]) own(flat(new THREE.ShapeGeometry(rounded(r, r + 1.16, 1.6), 8), '#ffffff', -.41 + r / 5000, { transparent: true, opacity: o, depthWrite: false })).position.z = -.58;
  own(flat(new THREE.ShapeGeometry(rounded(9.5, 1.16, .3), 8), L.ground, .125)).position.z = -5.28;
  const slab = own(new THREE.Mesh(new THREE.ExtrudeGeometry(rounded(9.64, 10.8, .5), { depth: .46, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: L.slab, roughness: .6 })), 1); slab.rotation.x = -Math.PI / 2; slab.position.set(0, -.4, -.58); slab.receiveShadow = true;
  own(flat(new THREE.ShapeGeometry(rounded(5.94, 5.94, .35), 8), L.ground, .125));
  const plaza = own(flat(new THREE.CircleGeometry(1, 48), '#fff7e2', .13)); plaza.position.set(0, .13, .85); plaza.scale.set(1.1, .62, 1);
  own(flat(new THREE.ShapeGeometry(rounded(3.6, 3.6, .7, .11), 10), '#c9b48a', .134)); // 鐵軌
  // 格子
  X.forEach((x, i) => {
    const [w, h] = dims(i), p = spot(i), n = inward(i);
    const t = own(new THREE.Mesh(new THREE.BoxGeometry(w - .05, .1, h - .05), [0, 1, 2, 3, 4, 5].map(k => new THREE.MeshStandardMaterial(k === 2 ? { map: face(i, x), roughness: .75 } : { color: '#f1ead8' }))), 1);
    t.position.set(p.x, TOP - .05, p.z); t.receiveShadow = true; t.userData.i = i; tiles.push(t);
    const rim = own(flat(new THREE.ShapeGeometry(rounded(w - .06, h - .06, .06, .075), 3), '#fff', TOP + .006, { roughness: .6 })); rim.position.x = p.x; rim.position.z = p.z; rim.visible = false;
    const g = new THREE.Group(); board.add(g); marks.push({ rim, g, key: '' });
    const name = { go: 'gate', jail: 'jail', rest: 'market', arrest: 'siren', luck: 'qluck', fate: 'qfate', tax: 'tax', stop: x.m }[x.k];
    if (name) { const off = corner(i) ? V(0, 0, -.22) : n.clone().multiplyScalar(.52); board.add(put(model(name, HOT), p.x + off.x, TOP, p.z + off.z, corner(i) ? 1.15 : x.k === 'stop' && side(i) === 0 ? .78 : .58, name === 'ship' || name === 'plane' ? .5 : 0)); }
  });
  X.forEach((x, i) => x.mark && board.add(landmark(i, x.mark)));
  // 中央風景
  L.props.forEach(([m, x, z, s, r]) => board.add(put(model(m), x, .13, z, s, r || 0)));
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 0, tries = 0; k < L.n && tries < 900; tries++) { // 樹：避開鐵軌、廣場、湖和建築
    const x = rnd() * 3 - 1.5, z = rnd() * 3 - 1.5;
    if (Math.hypot(x / 1.25, (z - .85) / .8) < 1 || L.props.some(([m, a, b, s]) => Math.hypot(x - a, z - b) < s * ({ fuji: 1.4, mount1: 1.1, mount2: .95, globe: .6 }[m] || .5))) continue;
    board.add(put(model(L.tree), x, .13, z, .4 + rnd() * .3, rnd() * 6)); k++;
  }
  ['wagon', 'wagon', 'train'].forEach((m, k) => { const o = put(model(m), 0, .14, 0, .66); o.userData.lag = (2 - k) * .38; train.push(o); board.add(o); });
  for (let k = 0; k < 5; k++) { const c = put(model('cloud'), -9 + k * 4.6, 1.2 + k % 2 * .7, -9.2 - k % 3 * 1.5, 2 + k % 3 * .5); clouds.push(c); board.add(c); }
  dice = [0, 1].map(k => put(model('die'), -.36 + k * .72, .13 + .21, .85, .42)); dice.forEach(d => board.add(d));
  here = own(flat(new THREE.ShapeGeometry(rounded(1, 1, .08, .09), 3), HOT, TOP + .012, { emissive: HOT, emissiveIntensity: .5 })); here.visible = false;
  scene.add(board);
}
let here, blocks = {}, gods = []; const GOD_COLOR = { rich: '#f0b323', luck: '#e8382f', poor: '#6f7a80', bad: '#5a3d8a' };

// ── 狀態 → 畫面 ──
const FACES = { 1: V(0, 1, 0), 6: V(0, -1, 0), 2: V(0, 0, 1), 5: V(0, 0, -1), 3: V(1, 0, 0), 4: V(-1, 0, 0) };
const rest = (n, yaw) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromUnitVectors(FACES[n] || FACES[1], V(0, 1, 0)));
let rollKey = '', roll = null, gameId = null, mode = 'all', held = false, turnKey = '';
function sync(S, ME) {
  state = S.phase === 'lobby' ? null : S; me = ME;
  if (!ready) return;
  if (mapId !== MAP) build(MAP);
  if (!state) { tokens.forEach(t => board.remove(t.o)); tokens = []; marks.forEach(m => { m.g.clear(); m.key = ''; m.rim.visible = false; }); here.visible = false; gameId = null; Object.values(blocks).forEach(o => board.remove(o)); blocks = {}; gods.forEach(g => { if (g.o) board.remove(g.o); g.o = g.k = null; }); return; }
  if (!gameId) resize(); // 上方按鈕出現後重新量畫面
  if (gameId !== S.id) { gameId = S.id; tokens.forEach(t => board.remove(t.o)); tokens = []; rollKey = `${S.id}/${S.rollN}`; held = false; }
  while (tokens.length < S.ps.length) { const i = tokens.length, o = model('t' + i, PLAYER[i]); board.add(o); tokens.push({ o, at: S.ps[i].pos, path: [], k: 0, wait: 0, from: null }); }
  const rk = `${S.id}/${S.rollN}`;
  if (rk !== rollKey) { rollKey = rk; roll = { t: 0, q: S.dice.map((n, k) => rest(n, .35 - k * .6)), spin: [V(9, 5, 7), V(-8, 6, 9)] }; }
  else if (!roll) dice.forEach((d, k) => d.quaternion.copy(rest(S.dice[k], .35 - k * .6)));
  S.ps.forEach((p, i) => {
    const t = tokens[i], end = t.path.length ? t.path[t.path.length - 1].to : t.at;
    t.o.visible = !p.out;
    if (end === p.pos) return;
    const walk = i === S.turn && S.step === 'moving' && S.steps, n = Math.abs(S.steps);
    if (walk && (end + S.steps + 28) % 28 === p.pos) for (let k = 1; k <= n; k++) t.path.push({ to: (end + Math.sign(S.steps) * k + 28) % 28, d: .19, h: .32 });
    else t.path.push({ to: p.pos, d: .55, h: 1.4 }); // 進看守所或畫面跟不上：直接飛過去
    if (roll) t.wait = .95 - roll.t;
  });
  marks.forEach((m, i) => {
    const o = S.own[i], key = o ? `${o.by}/${o.lv}/${o.pawn}` : '';
    if (key === m.key) return;
    m.key = key; m.g.clear(); m.rim.visible = !!o; tiles[i].material[2].color.set(o && o.pawn ? '#8d9596' : '#ffffff');
    if (!o) return;
    m.rim.material.color.set(PLAYER[o.by]);
    const p = spot(i), n = inward(i), along = side(i) % 2 ? V(0, 0, 1) : V(1, 0, 0);
    const add = (name, a, s) => m.g.add(put(model(name, PLAYER[o.by]), p.x + n.x * .59 + along.x * a, TOP, p.z + n.z * .59 + along.z * a, s));
    const z = side(i) === 0 ? 1 : .72; // 前排以外縮小，才不會擋到地名
    if (o.lv === 4) add('hotel', 0, .88 * z); else if (o.lv) for (let k = 0; k < o.lv; k++) add('house', (k - (o.lv - 1) / 2) * .3, .8 * z); else add('flag', .3, .75);
  });
  for (const t in blocks) if (!S.blocks[t]) { board.remove(blocks[t]); delete blocks[t]; }
  for (const t in S.blocks) if (!blocks[t]) { const p = spot(+t), o = blocks[t] = put(model('block'), p.x, TOP, p.z, .95, side(+t) % 2 ? Math.PI / 2 : 0); board.add(o); }
  gods.forEach((g, k) => { const on = k < 6 ? S.ps[k] && S.ps[k].god && !S.ps[k].out && S.ps[k].god.k : S.god && S.god.k; if (g.k === on) return; if (g.o) board.remove(g.o); g.k = on; g.o = on ? put(model('god', GOD_COLOR[on]), 0, TOP, 0, .6) : null; if (g.o) board.add(g.o); });
  here.visible = S.phase === 'play';
  const tk = `${S.id}/${S.turns}`; if (tk !== turnKey) { turnKey = tk; if (mode === 'follow') held = false; }
}

const home = V(.2, 12.4, 10.6).normalize(), look = V(0, 0, 0), want = V(0, 0, 0), wantPos = V(0, 0, 0), corners = [V(-4.9, -.4, -6), V(4.9, -.4, -6), V(-4.7, 1.35, -5.3), V(4.7, 1.35, -5.3), V(-4.9, -.4, 4.9), V(4.9, -.4, 4.9), V(-4.9, .5, 4), V(4.9, .5, 4)];
let fitD = 16, shift = [0, 0, 1, 1], shifted = null;
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  // 地圖全貌：拉遠到整個棋盤都放得下，再平移到上方按鈕以外的空間正中央
  cam.clearViewOffset(); const c = cam.clone(), bar = document.getElementById('hud').hidden ? 0 : document.getElementById('hud').offsetHeight + 12, room = 1.94 - 2 * bar / h; let x0, x1, y0, y1;
  for (fitD = 9; fitD < 60; fitD += .25) {
    c.position.copy(home).multiplyScalar(fitD); c.lookAt(0, 0, 0); c.updateMatrixWorld(); const q = corners.map(p => p.clone().project(c));
    x0 = Math.min(...q.map(p => p.x)); x1 = Math.max(...q.map(p => p.x)); y0 = Math.min(...q.map(p => p.y)); y1 = Math.max(...q.map(p => p.y));
    if (x1 - x0 < 1.94 && y1 - y0 < room) break;
  }
  shift = [(x0 + x1) / 4 * w, -((y0 + y1) / 2 + bar / h) * h / 2, w, h]; shifted = null;
  ctl.maxDistance = fitD * 1.5; if (!held) snap = true;
}
let snap = true;
const railAt = s => { // 圓角方形軌道上的位置
  const a = 1.745, r = .65, L = 2 * (a - r), q = Math.PI / 2 * r, T = 4 * (L + q); s = (s % T + T) % T; const k = Math.floor(s / (L + q)), u = s - k * (L + q);
  let x, z, d; if (u < L) { x = a - r - u; z = a; d = 0; } else { const f = (u - L) / r; x = -(a - r) - Math.sin(f) * r; z = a - r + Math.cos(f) * r; d = f; }
  const c = Math.cos(k * Math.PI / 2), n = Math.sin(k * Math.PI / 2); return [x * c - z * n, x * n + z * c, -(d + k * Math.PI / 2) + Math.PI / 2];
};

const tmp = V(0, 0, 0), qa = new THREE.Quaternion(), clock = new THREE.Clock();
let time = 0;
function slot(i) { // 同一格多人時排開；站在外側，不擋房子
  const t = tokens[i], mates = tokens.filter((o, k) => o.at === t.at && !o.path.length && !state.ps[k].out), k = mates.indexOf(t), n = mates.length, p = spot(t.at), v = inward(t.at), c = corner(t.at);
  const out = c ? [0, .12] : side(t.at) === 0 ? [.06, 0] : [-.5, 0], s = n > 1 ? .5 : .66; let a = 0, b = 0;
  if (n > 1) { const cols = Math.min(3, n); a = (k % 3 - (cols - 1) / 2) * .31; b = Math.floor(k / 3) * .3 - (n > 3 ? .15 : 0); }
  const flip = side(t.at) % 2;
  return [p.x + v.x * out[0] + (flip ? b : a), p.z + v.z * out[0] + out[1] + (flip ? a : b), s];
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, clock.getDelta()); time += dt;
  if (!still) {
    train.forEach(o => { const [x, z, r] = railAt(time * .9 - o.userData.lag); o.position.set(x, .14, z); o.rotation.y = r + Math.PI; });
    clouds.forEach((c, k) => { c.position.x += dt * (.1 + k * .02); if (c.position.x > 12) c.position.x = -12; });
  }
  if (roll) {
    roll.t += still ? 1 : dt; const f = Math.min(1, roll.t / .9), e = 1 - (1 - f) ** 3;
    dice.forEach((d, k) => {
      d.position.set(-.36 + k * .72 + (1 - e) * (k ? 1.6 : 2.1), .34 + Math.abs(Math.cos(f * Math.PI * 2.5)) * (1 - f) ** 1.3 * 1.9, .85 + (1 - e) * (1.1 - k * .7));
      const s = roll.spin[k], a = (1 - e); qa.setFromEuler(new THREE.Euler(s.x * a, s.y * a, s.z * a)); d.quaternion.copy(qa).multiply(roll.q[k]);
    });
    if (f >= 1) { dice.forEach((d, k) => d.quaternion.copy(roll.q[k])); roll = null; }
  }
  let focus = null;
  if (state) {
    tokens.forEach((t, i) => {
      if (t.wait > 0) { t.wait -= dt; } else if (t.path.length) {
        const s = t.path[0]; if (!t.from) t.from = t.o.position.clone();
        t.k += dt / s.d; const p = spot(s.to), f = Math.min(1, t.k);
        t.o.position.set(t.from.x + (p.x - t.from.x) * f, TOP + Math.sin(f * Math.PI) * s.h, t.from.z + (p.z - t.from.z) * f); t.o.scale.setScalar(.66);
        if (f >= 1) { t.at = s.to; t.path.shift(); t.k = 0; t.from = null; View.onHop(t.at); }
        return;
      }
      if (t.path.length) return;
      const [x, z, s] = slot(i), active = i === state.turn && state.phase === 'play', ease = Math.min(1, dt * 10);
      t.o.position.x += (x - t.o.position.x) * (t.placed ? ease : 1); t.o.position.z += (z - t.o.position.z) * (t.placed ? ease : 1); t.placed = true;
      t.o.position.y = TOP + (active && !still ? Math.abs(Math.sin(time * 4)) * .09 : 0); t.o.scale.setScalar(s);
    });
    gods.forEach((g, k) => { if (!g.o) return; const y = TOP + .08 + Math.sin(time * 3 + k) * .06; if (k === 6) { const p = spot(state.god.t); g.o.position.set(p.x, y, p.z); } else { const q = tokens[k].o.position; g.o.position.set(q.x + .27, q.y + y - TOP + .1, q.z - .2); g.o.scale.setScalar(.45); } });
    const a = tokens[state.turn]; focus = a && a.o.position;
    if (here.visible && a) { const p = spot(a.at), [w, h] = dims(a.at); here.position.x = p.x; here.position.z = p.z; here.scale.set(w, h, 1); here.material.emissiveIntensity = .4 + Math.sin(time * 5) * .3; }
  }
  // 鏡頭：全景、跟隨；自己拖過就不再自動移動，直到按鏡頭鈕
  if (!state && !still) { const a = time * .12; wantPos.set(Math.sin(a) * .62, .72, Math.cos(a) * .62).normalize().multiplyScalar(fitD * 1.02); want.set(0, 0, 0); }
  else if (mode === 'follow' && focus) { want.set(focus.x * .8, 0, focus.z * .8); wantPos.copy(home).multiplyScalar(Math.max(6.5, fitD * .46)).add(want); }
  else { want.set(0, 0, 0); wantPos.copy(home).multiplyScalar(fitD); }
  if (!held) { const e = snap ? 1 : 1 - Math.exp(-dt * 3.2); ctl.target.lerp(want, e); cam.position.lerp(wantPos, e); snap = false; }
  const full = !!state && mode === 'all'; if (full !== shifted) { shifted = full; const [x, y, w, h] = shift; if (full) cam.setViewOffset(w, h, x, y, w, h); else cam.clearViewOffset(); }
  ctl.update(); renderer.render(scene, cam);
}

// 點格子看地契；拖曳是轉鏡頭
const ray = new THREE.Raycaster(); let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
  const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
  const hit = ray.intersectObjects(tiles)[0]; if (hit) View.onTile(hit.object.userData.i);
});
ctl.addEventListener('start', () => { if (state) held = true; });
new ResizeObserver(resize).observe(canvas);

Object.assign(View, {
  sync,
  camera(m) { mode = m; held = false; },
  landmarks: () => MAPS[MAP].tiles.filter(x => x.mark && !M[x.mark]).map(x => x.mark), // 測試用：缺模型的景點
  screen(i) { const p = spot(i).setY(TOP).project(cam), r = canvas.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; }, // 測試用
  busy: () => !!roll || tokens.some(t => t.path.length),
});
const names = Object.values(MAPS).flatMap(m => m.tiles.map(t => t.name)).join('') + '0123456789,';
Promise.all([new GLTFLoader().loadAsync('models/board.glb'), Promise.race([document.fonts.load('40px Huninn', names), new Promise(r => setTimeout(r, 4000))]).catch(() => {})])
  .then(([g]) => { [...g.scene.children].forEach(o => { M[o.name] = o; o.position.set(0, 0, 0); }); ready = true; resize(); View.ready(); frame(); })
  .catch(e => { console.error(e); View.fail(); });
