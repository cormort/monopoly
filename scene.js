// 3D 棋盤（three.js）：只看狀態畫圖，不改遊戲。模型來自 build_models.py → models/board.glb、tokens.glb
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
  cn: { sea: '#23798b', ground: '#79ad5d', slab: '#7a3d31', props: [['mount1', -.78, -.78, .78], ['mount2', .62, -.9, .7, 1]], tree: 'tree', n: 16 },
  us: { sea: '#2d6f9f', ground: '#94b16d', slab: '#48526c', props: [['mount1', -.72, -.8, .78], ['mount2', .7, -.83, .69, 1]], tree: 'tree', n: 14 },
};

// 角落 1.6 見方，其他格 1×1.6；整圈依 SIDE 自動放大（10 格邊＝40 格、12.2 見方）
const HALF = (SIDE - 1) / 2, EDGE = HALF + .8, SPAN = EDGE * 2 + 1.6;
const side = i => Math.floor(i / SIDE), corner = i => i % SIDE === 0;
function spot(i) {
  const s = side(i), k = i % SIDE, a = k ? HALF + .5 - k : EDGE;
  return [V(a, 0, EDGE), V(-EDGE, 0, a), V(-a, 0, -EDGE), V(EDGE, 0, -a)][s];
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
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
scene.add(hemi, sun);
const ctl = new OrbitControls(cam, canvas);
Object.assign(ctl, { enableDamping: true, screenSpacePanning: false, touches: { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }, minDistance: 4, maxDistance: 34, maxPolarAngle: 1.35, minPolarAngle: .15 });

const M = {}, tinted = new WeakMap(); // 模型；tinted＝Owner 材質依顏色共用一份，避免每次蓋房都 clone
// 景點擺在自己那格旁邊：後排放棋盤外側（不擋字），其他三邊放內側；縮放到同樣大小
function landmark(i, name) {
  const p = spot(i), n = inward(i), back = side(i) === 2, o = model(name), b = new THREE.Box3().setFromObject(o), z = b.getSize(V(0, 0, 0)), tight = side(i) === 0 || Math.abs(p.z) > EDGE - 1.4, s = Math.min((tight && !back ? .74 : .95) / z.x, (tight && !back ? .74 : .9) / z.z, (back ? 1.3 : 1.15) / z.y);
  const d = back ? -1.3 : 1.36; // 前排往中間收一點，才不會和左右兩排撞在轉角
  return put(o, side(i) === 0 ? p.x * .82 : p.x + n.x * d, .13, p.z + n.z * d, s);
}
let board, state = null, me = 0, mapId = '', tiles = [], marks = [], tokens = [], dice = [], train = [], clouds = [], ready = false;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function model(name, color) {
  const o = M[name].clone();
  o.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    if (color && m.material.name === 'Owner') {
      let byColor = tinted.get(m.material);
      if (!byColor) { byColor = new Map(); tinted.set(m.material, byColor); }
      let mat = byColor.get(color);
      if (!mat) { mat = m.material.clone(); mat.color.set(color); byColor.set(color, mat); }
      m.material = mat;
    }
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
  endFx(); if (board) { scene.remove(board); board.traverse(m => { if (m.userData.own) { [].concat(m.material).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); m.geometry.dispose(); } }); }
  const L = LOOK[id], X = MAPS[id].tiles; mapId = id; board = new THREE.Group(); tiles = []; marks = []; tokens = []; train = []; clouds = []; blocks = {}; gods = Array.from({ length: 7 }, () => ({})); // 0–5 跟著玩家的神明，6 在路上等人的
  scene.background = new THREE.Color(L.sea); scene.fog = new THREE.Fog(L.sea, 34, 76);
  const own = (m, shadow) => { m.userData.own = true; if (shadow) m.castShadow = true; board.add(m); return m; };
  own(flat(new THREE.PlaneGeometry(180, 180), L.sea, -.42));
  for (const [r, o] of [[SPAN + 1.4, .32], [SPAN + 2.3, .14]]) own(flat(new THREE.ShapeGeometry(rounded(r, r + 1.16, 1.6), 8), '#ffffff', -.41 + r / 5000, { transparent: true, opacity: o, depthWrite: false })).position.z = -.58;
  own(flat(new THREE.ShapeGeometry(rounded(SPAN + .3, 1.16, .3), 8), L.ground, .125)).position.z = -(EDGE + 1.48);
  const slab = own(new THREE.Mesh(new THREE.ExtrudeGeometry(rounded(SPAN + .44, SPAN + 1.6, .5), { depth: .46, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: L.slab, roughness: .6 })), 1); slab.rotation.x = -Math.PI / 2; slab.position.set(0, -.4, -.58); slab.receiveShadow = true;
  own(flat(new THREE.ShapeGeometry(rounded(HALF * 2 - .06, HALF * 2 - .06, .35), 8), L.ground, .125));
  const plaza = own(flat(new THREE.CircleGeometry(1, 48), '#fff7e2', .13)); plaza.position.set(0, .13, .85); plaza.scale.set(1.1, .62, 1);
  own(flat(new THREE.ShapeGeometry(rounded(5.32, 5.32, .85, .11), 10), '#c9b48a', .134)); // 鐵軌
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
  dice = [0, 1].map(k => put(model('die'), -.36 + k * .72, .13 + .21, .85, .42)); dice.push(d12(own)); dice.forEach(d => board.add(d)); showDice();
  here = own(flat(new THREE.ShapeGeometry(rounded(1, 1, .08, .09), 3), HOT, TOP + .012, { emissive: HOT, emissiveIntensity: .5 })); here.visible = false;
  // 移動中的玩家頭上的箭頭：紅底白邊，永遠面向鏡頭、不會被建築擋住；原點在箭尖
  const pointer = (pts, color, order) => { const m = own(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, fog: false, toneMapped: false }))); m.renderOrder = order; return m; };
  arrow = pointer([[0, -.07], [.37, .34], [.17, .34], [.17, .68], [-.17, .68], [-.17, .34], [-.37, .34]], '#ffffff', 8);
  arrow.add(pointer([[0, 0], [.26, .29], [.12, .29], [.12, .63], [-.12, .63], [-.12, .29], [-.26, .29]], HOT, 9)); arrow.visible = false;
  scene.add(board);
}
let here, arrow, blocks = {}, gods = []; const GOD_COLOR = { rich: '#f0b323', luck: '#e8382f', poor: '#6f7a80', bad: '#5a3d8a' };

// ── 狀態 → 畫面 ──
const FACES = { 1: V(0, 1, 0), 6: V(0, -1, 0), 2: V(0, 0, 1), 5: V(0, 0, -1), 3: V(1, 0, 0), 4: V(-1, 0, 0) };
const rest = (n, yaw) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromUnitVectors(FACES[n] || FACES[1], V(0, 1, 0)));
// 12 面骰：每一面貼一張數字；D12[n - 1]＝第 n 面，用它的方向把它轉到正上方
const D12 = [], R12 = .5;
function d12(own) {
  const body = own(new THREE.Mesh(new THREE.DodecahedronGeometry(R12), new THREE.MeshStandardMaterial({ color: '#6d35c4', roughness: .35, flatShading: true })), 1), at = body.geometry.attributes.position; D12.length = 0;
  for (let i = 0; i < at.count; i += 9) { // 每面三個三角形、九個頂點
    const [a, b, c] = [0, 1, 2].map(k => V(0, 0, 0).fromBufferAttribute(at, i + k)), n = b.sub(a).cross(c.sub(a)).normalize(), num = D12.length + 1;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.font = '84px Huninn, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 64, 68); if (num === 6 || num === 9) g.fillRect(44, 106, 40, 7);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const face = own(new THREE.Mesh(new THREE.PlaneGeometry(R12 * 1.05, R12 * 1.05), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })));
    face.quaternion.setFromUnitVectors(V(0, 0, 1), n); face.position.copy(n).multiplyScalar(n.dot(a) + .004); body.add(face); D12.push(face);
  }
  return body;
}
let kind = 2; // 現在用哪種骰子：1、2 或 12
const live = () => kind === 12 ? [dice[2]] : kind === 1 ? [dice[0]] : [dice[0], dice[1]];
const dieX = k => kind === 2 ? -.36 + k * .72 : 0, dieY = () => kind === 12 ? .13 + R12 * .7947 : .34;
const lie = (n, k) => kind === 12 && D12[n - 1] ? new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2).multiply(D12[n - 1].quaternion.clone().invert()) : rest(n, .35 - k * .6);
function showDice() { const on = live(); dice.forEach(d => { d.visible = on.includes(d); }); on.forEach((d, k) => d.position.set(dieX(k), dieY(), .85)); }
let rollKey = '', roll = null, gameId = null, mode = 'all', solo = false, held = false, turnKey = '';
const hold = v => { if (held !== v) { held = v; View.onHold(v); } };
function sync(S, ME) {
  state = S.phase === 'lobby' ? null : S; me = ME;
  if (!ready) return;
  wake();
  if (mapId !== MAP) build(MAP);
  if (!state) { seen = null; endFx(); tokens.forEach(t => board.remove(t.o)); tokens = []; marks.forEach(m => { m.g.clear(); m.key = ''; m.rim.visible = false; }); here.visible = arrow.visible = false; gameId = null; Object.values(blocks).forEach(o => board.remove(o)); blocks = {}; gods.forEach(g => { if (g.o) board.remove(g.o); g.o = g.k = null; }); return; }
  if (!gameId) resize(); // 上方按鈕出現後重新量畫面
  if (gameId !== S.id) { gameId = S.id; tokens.forEach(t => board.remove(t.o)); tokens = []; rollKey = `${S.id}/${S.rollN}`; hold(false); }
  while (tokens.length < S.ps.length) { const i = tokens.length, t = 't' + S.ps[i].piece, o = model(M[t] ? t : 't' + i, PLAYER[i]); board.add(o); tokens.push({ o, tall: new THREE.Box3().setFromObject(o).max.y, at: S.ps[i].pos, path: [], k: 0, wait: 0, from: null }); }
  const rk = `${S.id}/${S.rollN}`;
  if (kind !== (S.die || 2)) { kind = S.die || 2; roll = null; showDice(); }
  if (kind === 12) D12.forEach((f, i) => f.material.color.set(i === S.dice[0] - 1 ? '#ffd23f' : '#a184dc')); // 擲出的數字標亮，才不會看成側面的
  if (rk !== rollKey) { rollKey = rk; roll = { t: 0, q: S.dice.map(lie), spin: [V(9, 5, 7), V(-8, 6, 9)] }; }
  else if (!roll) live().forEach((d, k) => d.quaternion.copy(lie(S.dice[k], k)));
  S.ps.forEach((p, i) => {
    const t = tokens[i], end = t.path.length ? t.path[t.path.length - 1].to : t.at;
    t.o.visible = !p.out;
    if (end === p.pos) return;
    const walk = i === S.turn && S.step === 'moving' && S.steps, n = Math.abs(S.steps);
    if (walk && (end + S.steps + SIZE) % SIZE === p.pos) for (let k = 1; k <= n; k++) t.path.push({ to: (end + Math.sign(S.steps) * k + SIZE) % SIZE, d: .35, h: .32 });
    else t.path.push({ to: p.pos, d: .55, h: 1.4 }); // 進看守所或畫面跟不上：直接飛過去
    if (roll) t.wait = .95 - roll.t;
    if (fx) t.wait = Math.max(t.wait, HIT + .3 - fx.t); // 先看完卡片特效再走
  });
  marks.forEach((m, i) => {
    const o = S.own[i], key = o ? `${o.by}/${o.lv}/${o.pawn}` : '';
    if (key === m.key || (fx && fx.k === 1 && fx.at === i && !fx.hit)) return;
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
  here.visible = S.phase === 'play'; petWatch(S);
  const tk = `${S.id}/${S.turns}`; if (tk !== turnKey) { turnKey = tk; if (mode === 'follow' && S.turn === ME) hold(false); } // 別人的回合不打斷正在看地圖的人
}

const home = V(.2, 12.4, 10.6).normalize(), look = V(0, 0, 0), want = V(0, 0, 0), wantPos = V(0, 0, 0), corners = [V(-(EDGE + 1.1), -.4, -(EDGE + 2.2)), V(EDGE + 1.1, -.4, -(EDGE + 2.2)), V(-(EDGE + .9), 1.35, -(EDGE + 1.5)), V(EDGE + .9, 1.35, -(EDGE + 1.5)), V(-(EDGE + 1.1), -.4, EDGE + 1.1), V(EDGE + 1.1, -.4, EDGE + 1.1), V(-(EDGE + 1.1), .5, EDGE + .2), V(EDGE + 1.1, .5, EDGE + .2)];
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
const railAt = (s, a = 2.6) => { // 圓角方形軌道上的位置
  const r = .8, L = 2 * (a - r), q = Math.PI / 2 * r, T = 4 * (L + q); s = (s % T + T) % T; const k = Math.floor(s / (L + q)), u = s - k * (L + q);
  let x, z, d; if (u < L) { x = a - r - u; z = a; d = 0; } else { const f = (u - L) / r; x = -(a - r) - Math.sin(f) * r; z = a - r + Math.cos(f) * r; d = f; }
  const c = Math.cos(k * Math.PI / 2), n = Math.sin(k * Math.PI / 2); return [x * c - z * n, x * n + z * c, -(d + k * Math.PI / 2) + Math.PI / 2];
};

// ── 小夥伴 ──：在鐵軌和景點之間的走道繞圈散步，每台裝置各走各的；輪到發任務的那隻（S.pal）會走到那一格等人
// models/buddies.webp 是 3 列角色（貓、藥丸、青蛙）× 5 欄姿勢（走 A、走 B、跳、開心、打盹），都面向右邊
const PET = [{ v: .5, hop: .2, nap: .3, words: ['喵～', '辛苦了', '♪', '♥'] }, { v: .62, hop: .35, nap: .1, words: ['加油！', '快到了', '♪', '♥'] }, { v: .55, hop: .5, nap: .15, words: ['呱♪', '跳跳！', '♥'] }];
const PATH = 3.08, LAP = 4 * (2 * (PATH - .8) + Math.PI / 2 * .8), any = a => a[Math.floor(Math.random() * a.length)];
const gapTo = (a, b) => ((b - a) % LAP + LAP * 1.5) % LAP - LAP / 2; // 沿走道從 a 到 b 最短要走多少，負的是反方向
let pets = [], petsOn = true, seen = null;
function makePets(img) {
  pets = PET.map((kind, k) => {
    const map = img.clone(), cv = document.createElement('canvas'), o = new THREE.Group(); cv.width = 256; cv.height = 96; map.repeat.set(.2, 1 / 3);
    const sprite = (map, w, h, y, top) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: !top })); m.scale.set(w, h, 1); m.center.y = 0; m.position.y = y; if (top) m.renderOrder = 7; o.add(m); return m; };
    const body = sprite(map, .9, .9, .14), note = new THREE.CanvasTexture(cv); note.colorSpace = THREE.SRGBColorSpace;
    const shade = flat(new THREE.CircleGeometry(.24, 20), '#0d2f33', .138, { transparent: true, opacity: .22, depthWrite: false }); shade.position.z = -.1; shade.receiveShadow = false; o.add(shade);
    const bubble = sprite(note, 1, .375, 1.05, true); bubble.visible = false; scene.add(o);
    return { ...kind, k, o, body, shade, bubble, cv, s: LAP * (k + .5) / 3, dir: k % 2 ? 1 : -1, act: 'walk', t: 1 + k, len: 1, say: 0, met: 0, goal: null, word: '', post: -1, out: 0 };
  });
}
const petOn = p => !still && petsOn || p.post >= 0 || p.out > 0; // 關掉特效或減少動態時不散步，但發任務的還是要看得到
const pathNear = q => { let to = 0, best = 99; for (let s = 0; s < LAP; s += .2) { const [x, z] = railAt(s, PATH), d = Math.hypot(x - q.x, z - q.z); if (d < best) { best = d; to = s; } } return to; };
const postAt = i => { const q = spot(i), n = inward(i), d = side(i) === 2 ? 1.15 : .5; return [q.x + n.x * d, q.z + n.z * d]; }; // 站在格子靠內側、後排站到格子外，不擋地名
function petSay(p, text, sec = 1.6) {
  if (p.act !== 'cheer' && !p.out && p.o.position.z < -2.4) return; // 走在後排時不閒聊，泡泡才不會蓋住地名
  const g = p.cv.getContext('2d'); g.clearRect(0, 0, 256, 96); g.font = '46px Huninn, "PingFang TC", "Microsoft JhengHei", sans-serif'; const w = Math.min(248, g.measureText(text).width + 48);
  g.fillStyle = '#fff'; g.strokeStyle = '#0d2f33'; g.lineWidth = 5; g.beginPath(); g.roundRect(128 - w / 2, 8, w, 76, 38); g.fill(); g.stroke();
  g.fillStyle = '#0d2f33'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 48); p.bubble.material.map.needsUpdate = true; p.say = sec;
}
const petDo = (p, act, t) => { p.act = act; p.t = p.len = t; };
function petCheer(p, text) { p.goal = null; petDo(p, 'cheer', 2.4); petSay(p, text, 2.4); }
// 最近的那隻跑到這一格旁邊道賀
function petRun(i, text) {
  const to = pathNear(spot(i)), p = pets.filter(p => p.post < 0 && !p.out).sort((a, b) => Math.abs(gapTo(a.s, to)) - Math.abs(gapTo(b.s, to)))[0]; if (!p) return; p.goal = to; p.word = text; petDo(p, 'run', 9);
}
// 比對前後兩次狀態，看剛剛發生了什麼值得反應的事；剛開局或中途加入只記下來
function petWatch(S) {
  const was = seen, now = seen = { id: S.id, roll: S.rollN, end: S.phase === 'end', out: S.ps.filter(p => p.out).length, lv: TILES.map((_, i) => S.own[i] ? S.own[i].lv : -1), quest: S.errand ? S.errand.n : 0 };
  if (!was || was.id !== now.id || !pets.length || !petsOn || still) return;
  if (now.end && !was.end) return pets.forEach(p => petCheer(p, any(['恭喜！', '好玩！', '♥'])));
  if (now.out > was.out) pets.forEach(p => petCheer(p, '辛苦了'));
  if (now.quest !== was.quest) return petCheer(pets[S.errand.k], S.errand.done ? '完成！' : '拜託你了');
  const i = now.lv.findIndex((v, i) => v > was.lv[i]); if (i >= 0) return petRun(i, now.lv[i] === 4 ? '飯店耶！' : now.lv[i] ? '蓋好了！' : '恭喜！');
  if (now.roll !== was.roll) { const idle = pets.filter(p => p.act !== 'run' && p.act !== 'cheer' && p.post < 0); if (idle.length) { const p = any(idle); petDo(p, 'hop', .6); petSay(p, '加油！'); } }
}
function stepPets(dt) {
  const pal = state && state.phase === 'play' && state.pal;
  pets.forEach(p => {
    const want = pal && pal.k === p.k ? pal.t : -1; if (want !== p.post && !p.out) p.post = want; // 換地方時先回到走道，再走過去
    p.o.visible = petOn(p); if (!p.o.visible) return;
    const stay = p.post >= 0 && want === p.post;
    if (still) { p.out = stay ? 1 : 0; if (stay) p.s = pathNear(spot(p.post)); }
    else if (stay && !p.out && p.act !== 'cheer') { const s = pathNear(spot(p.post)), d = gapTo(p.s, s); if (Math.abs(d) < .05) { p.out = .001; petDo(p, 'walk', 1); } else if (p.act !== 'run' || p.goal !== s) { p.goal = s; p.word = ''; petDo(p, 'run', 9); } }
    else if (p.out) p.out = THREE.MathUtils.clamp(p.out + (stay ? dt : p.act === 'cheer' ? 0 : -dt) * 1.2, 0, 1);
    p.t -= dt; p.say -= dt; p.met -= dt; let hop = 0, pose = 0, go = 0;
    if (p.act === 'run') { const d = gapTo(p.s, p.goal); p.dir = Math.sign(d) || 1; go = Math.min(Math.abs(d), 5 * dt); if (Math.abs(d) < .05) { if (p.word) petCheer(p, p.word); else petDo(p, 'walk', 1); } }
    else if (p.t <= 0) { // 接下來做什麼：大多在走，偶爾跳一下、打招呼、打盹
      const r = Math.random();
      if (p.act !== 'walk') petDo(p, 'walk', 2 + Math.random() * 3); else if (r < p.hop) petDo(p, 'hop', .6); else if (r < p.hop + .2) { petDo(p, 'wave', 1.8); if (!p.out) petSay(p, any(p.words)); } else if (r < p.hop + .2 + p.nap && !p.out) { petDo(p, 'nap', 4); petSay(p, 'z z z', 3.5); } else { petDo(p, 'walk', 3); if (r > .85) p.dir *= -1; }
    }
    if ((p.act === 'walk' || p.act === 'hop') && !p.out) go = p.v * dt;
    if (p.act === 'hop') { const f = 1 - p.t / p.len; hop = Math.max(0, 4 * f * (1 - f)) * .4; }
    if (p.act === 'cheer') hop = Math.abs(Math.sin(p.t * 7)) * .22;
    if (p.act === 'run' || p.act === 'cheer') wake();
    p.s = (p.s + p.dir * go + LAP) % LAP;
    if (p.out > 0 && p.out < 1) wake();
    pose = { hop: 2, cheer: hop > .12 ? 2 : 3, wave: 3, nap: 4 }[p.act] ?? (p.out === 1 ? 3 : Math.floor(time * (p.act === 'run' ? 10 : 4)) % 2);
    const [x, z] = railAt(p.s, PATH), [nx, nz] = railAt(p.s + p.dir * .1, PATH), side = tmp.set(nx - x, 0, nz - z).dot(rightward.setFromMatrixColumn(cam.matrixWorld, 0)); // 往畫面左邊走就把圖翻過來
    if (Math.abs(side) > .03) p.left = side < 0;
    p.body.material.map.repeat.x = p.left ? -.2 : .2; p.body.material.map.offset.set((pose + (p.left ? 1 : 0)) / 5, (2 - p.k) / 3);
    const [tx, tz] = p.out ? postAt(p.post) : [x, z], up = p.out * (TOP - .125); p.o.position.set(x + (tx - x) * p.out, up, z + (tz - z) * p.out);
    if (p.out === 1 && p.say < -2) petSay(p, '任務！'); // 說完停 2 秒，泡泡後面的字才看得到
    p.body.scale.setScalar(.9 - p.out * .22); p.body.position.y = .14 + hop; p.shade.scale.setScalar(1 - hop); p.bubble.visible = p.say > 0; p.bubble.position.y = 1.02 - p.out * .22 + hop; const big = mode === 'all' ? 1.5 : 1; p.bubble.scale.set(big, big * .375, 1);
  });
  pets.forEach((a, i) => pets.slice(i + 1).forEach(b => { // 遇到了打聲招呼，各自回頭走
    if (a.met > 0 || b.met > 0 || [a, b].some(p => p.act === 'run' || p.act === 'cheer') || Math.abs(gapTo(a.s, b.s)) > .9) return;
    const d = Math.sign(gapTo(a.s, b.s)) || 1; a.dir = -d; b.dir = d; for (const p of [a, b]) { p.met = 6; petDo(p, 'hop', .6); petSay(p, any(['♥', '嗨！', '♪'])); }
  }));
}

// ── 用卡片的特效 ──：路障從天而降、怪獸踩房子、金幣飛向每個人，其他是光柱和彩屑；特效只加在畫面上，播完就清掉
const FX_COLOR = ['#ff8a1f', '#49b85a', '#3f86ff', '#ffc933', '#ff3b4e', '#a66bff', '#25d0b8', '#ffb35c', '#ff8a4c', '#ff4a3d'], HIT = 1.3, FX_LEN = 2.8;
let fx = null;
function endFx() { if (!fx) return; scene.remove(fx.g); fx.g.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); if (fx.k === 0 && blocks[fx.at]) blocks[fx.at].position.y = TOP; fx = null; }
function monster(g) {
  const part = (geo, color, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .7 })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); };
  const ball = r => new THREE.SphereGeometry(r, 16, 12), cone = (r, h) => new THREE.ConeGeometry(r, h, 10);
  part(ball(.5), '#49b85a', 0, .72, 0, 1, 1.1, .9); part(ball(.34), '#d9f0b5', 0, .62, .22, 1, 1.1, .7);
  for (const s of [-1, 1]) { part(ball(.2), '#2f8f3e', s * .27, .16, .08, 1, .8, 1.4); part(ball(.14), '#49b85a', s * .5, .75, .12); part(cone(.1, .34), '#ffcb3d', s * .24, 1.36, 0); part(ball(.13), '#ffffff', s * .18, 1.02, .38); part(ball(.06), '#0d2f33', s * .18, 1.02, .5); }
  part(new THREE.BoxGeometry(.32, .07, .06), '#0d2f33', 0, .8, .46);
}
function startFx(f) {
  if (!ready || still || !state) return;
  endFx(); const g = new THREE.Group(), c = FX_COLOR[f.k], all = f.k === 3, p = all ? V(0, 0, .85) : spot(f.t), n = all ? V(0, 0, 0) : inward(f.t), glow = o => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  if (f.k === 1) { p.x += n.x * .59; p.z += n.z * .59; }
  const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40), glow(.9)); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, TOP + .04, p.z); g.add(ring);
  const beam = f.k === 2 || f.k > 3 ? new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 5, 24, 1, true), glow(.4)) : null; if (beam) { beam.position.set(p.x, TOP + 2.5, p.z); g.add(beam); }
  const goals = all ? state.ps.map((q, i) => q.out ? null : spot(tokens[i] ? tokens[i].at : q.pos)).filter(Boolean) : [];
  const bits = Array.from({ length: all ? goals.length * 10 : 34 }, (_, k) => {
    const coin = all || f.k === 2, a = Math.random() * 6.28, v = 1 + Math.random() * 1.6;
    const o = new THREE.Mesh(coin ? new THREE.CylinderGeometry(.13, .13, .04, 14) : new THREE.BoxGeometry(.13, .13, .13), new THREE.MeshStandardMaterial({ color: coin ? '#ffc933' : f.k === 1 ? ['#c9583c', '#f3e3c3', '#8a5a3a'][k % 3] : k % 3 ? c : '#ffffff', emissive: coin ? '#7a5200' : '#000000', roughness: .4 }));
    o.visible = false; g.add(o); return { o, v: V(Math.cos(a) * v, 3 + Math.random() * 2.6, Math.sin(a) * v), lag: all ? Math.floor(k / goals.length) * .06 : 0, to: all ? goals[k % goals.length] : null, s: 4 + Math.random() * 8 };
  });
  let beast = null; if (f.k === 1) { beast = new THREE.Group(); monster(beast); g.add(beast); }
  scene.add(g); fx = { k: f.k, at: f.t, t: 0, g, p, ring, beam, bits, beast, hit: false };
}
function stepFx(dt) {
  fx.t += dt; const u = fx.t - HIT, drop = fx.t < HIT ? (1 - (fx.t / HIT) ** 2) * 7 : 0;
  if (u >= 0 && !fx.hit) { fx.hit = true; sync(state, me); } // 怪獸踩到的瞬間房子才不見
  fx.ring.visible = u > 0; fx.ring.scale.setScalar(.3 + Math.max(0, u) * 1.9); fx.ring.material.opacity = Math.max(0, .9 - u * 1.1);
  if (fx.beam) { fx.beam.material.opacity = .42 * Math.min(1, fx.t / .5) * Math.max(0, Math.min(1, (FX_LEN - fx.t) / .7)); fx.beam.scale.set(1 + Math.sin(fx.t * 12) * .06, 1, 1 + Math.sin(fx.t * 12) * .06); }
  if (fx.k === 0 && blocks[fx.at]) blocks[fx.at].position.y = TOP + drop + (u > 0 ? Math.abs(Math.sin(u * 9)) * .5 * Math.exp(-u * 5) : 0);
  if (fx.beast) { const hop = u > 0 && u < .5 ? Math.sin(u / .5 * Math.PI) * .8 : 0, up = u > .8 ? (u - .8) ** 2 * 16 : 0, sq = u > 0 && u < .8 ? 1 - .25 * Math.exp(-(u % .5) * 9) : 1; fx.beast.position.set(fx.p.x, TOP + drop + hop + up, fx.p.z); fx.beast.scale.set(1.15 * (2 - sq), 1.15 * sq, 1.15 * (2 - sq)); }
  for (const b of fx.bits) {
    const t = u - b.lag; b.o.visible = t > 0 && t < 1.35; if (!b.o.visible) continue;
    if (b.to) { const f = Math.min(1, t / .75); b.o.position.set(fx.p.x + (b.to.x - fx.p.x) * f, TOP + .1 + Math.sin(f * Math.PI) * 2.4, fx.p.z + (b.to.z - fx.p.z) * f); b.o.visible = f < 1; }
    else b.o.position.set(fx.p.x + b.v.x * t, Math.max(TOP + .05, TOP + .2 + b.v.y * t - 5.2 * t * t), fx.p.z + b.v.z * t);
    b.o.rotation.set(t * b.s, t * b.s * .7, 0);
  }
  if (fx.t > FX_LEN) endFx();
}

const PLAZA = V(0, 0, .85); // 擲骰子的地方
const tmp = V(0, 0, 0), rightward = V(0, 0, 0), qa = new THREE.Quaternion(), clock = new THREE.Clock();
let time = 0, drawn = 0, moved = 0; // 上次重畫、上次有動靜的時間
const wake = () => { moved = performance.now(); };
ctl.addEventListener('change', wake); // 鏡頭移動、拖曳、縮放
function slot(i) { // 同一格多人時排開；站在外側，不擋房子
  const t = tokens[i], mates = tokens.filter((o, k) => o.at === t.at && !o.path.length && !state.ps[k].out), k = mates.indexOf(t), n = mates.length, p = spot(t.at), v = inward(t.at), c = corner(t.at);
  const out = c ? [0, .12] : side(t.at) === 0 ? [.06, 0] : [-.5, 0], s = n > 1 ? .5 : .66; let a = 0, b = 0;
  if (n > 1) { const cols = Math.min(3, n); a = (k % 3 - (cols - 1) / 2) * .31; b = Math.floor(k / 3) * .3 - (n > 3 ? .15 : 0); }
  const flip = side(t.at) % 2;
  return [p.x + v.x * out[0] + (flip ? b : a), p.z + v.z * out[0] + out[1] + (flip ? a : b), s];
}
function frame(now = performance.now()) {
  requestAnimationFrame(frame);
  // 省電：有動靜時最多每秒 60 次，大廳 30 次，等人操作時 20 次（間隔各少幾毫秒，免得剛好差一點就漏畫）
  const busy = roll || fx || now - moved < 300 || tokens.some(t => t.path.length);
  if (now - drawn < (!state ? 29 : busy ? 12 : 46)) return;
  drawn = now;
  const dt = Math.min(.1, clock.getDelta()); time += dt;
  if (!still) {
    train.forEach(o => { const [x, z, r] = railAt(time * .9 - o.userData.lag); o.position.set(x, .14, z); o.rotation.y = r + Math.PI; });
    clouds.forEach((c, k) => { c.position.x += dt * (.1 + k * .02); if (c.position.x > 12) c.position.x = -12; });
  }
  if (roll) {
    roll.t += still ? 1 : dt; const f = Math.min(1, roll.t / .9), e = 1 - (1 - f) ** 3;
    live().forEach((d, k) => {
      d.position.set(dieX(k) + (1 - e) * (k ? 1.6 : 2.1), dieY() + Math.abs(Math.cos(f * Math.PI * 2.5)) * (1 - f) ** 1.3 * 1.9, .85 + (1 - e) * (1.1 - k * .7));
      const s = roll.spin[k], a = (1 - e); qa.setFromEuler(new THREE.Euler(s.x * a, s.y * a, s.z * a)); d.quaternion.copy(qa).multiply(roll.q[k]);
    });
    if (f >= 1) { live().forEach((d, k) => d.quaternion.copy(roll.q[k])); roll = null; }
  }
  if (fx) stepFx(dt);
  stepPets(dt);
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
    const a = tokens[state.turn]; arrow.visible = !!a && a.o.visible && (state.step === 'moving' || a.path.length > 0);
    if (arrow.visible) { const q = a.o.position; arrow.scale.setScalar(mode === 'all' ? 1.2 : .65); arrow.quaternion.copy(cam.quaternion); arrow.position.set(q.x, q.y + a.tall * a.o.scale.y, q.z).add(V(0, .14 + (still ? 0 : Math.abs(Math.sin(time * 5)) * .14), 0).applyQuaternion(cam.quaternion)); }
    focus = a && a.o.position;
    if (solo) focus = roll ? PLAZA : fx ? fx.p : state.step === 'roll' ? PLAZA : focus; // 單機：先看骰子，擲完再移到走棋的人；用卡片時看特效
    if (here.visible && a) { const p = spot(a.at), [w, h] = dims(a.at); here.position.x = p.x; here.position.z = p.z; here.scale.set(w, h, 1); here.material.emissiveIntensity = .4 + Math.sin(time * 5) * .3; }
  }
  // 鏡頭：全景、跟隨；自己拖過就不再自動移動，直到按鏡頭鈕
  if (!state && !still) { const a = time * .12; wantPos.set(Math.sin(a) * .62, .72, Math.cos(a) * .62).normalize().multiplyScalar(fitD * 1.02); want.set(0, 0, 0); }
  else if (mode === 'follow' && focus) { want.set(focus.x * .8, 0, focus.z * (focus === PLAZA ? 1 : .8)); wantPos.copy(home).multiplyScalar(Math.max(6.5, fitD * .46)).add(want); }
  else { want.set(0, 0, 0); wantPos.copy(home).multiplyScalar(fitD); }
  if (!held) { const e = snap ? 1 : 1 - Math.exp(-dt * 3.2); ctl.target.lerp(want, e); cam.position.lerp(wantPos, e); snap = false; }
  else { const t = ctl.target, x = THREE.MathUtils.clamp(t.x, -EDGE, EDGE) - t.x, z = THREE.MathUtils.clamp(t.z, -EDGE, EDGE) - t.z; t.x += x; t.z += z; cam.position.x += x; cam.position.z += z; } // 不會拖到棋盤外面
  const full = !!state && mode === 'all'; if (full !== shifted) { shifted = full; const [x, y, w, h] = shift; if (full) cam.setViewOffset(w, h, x, y, w, h); else cam.clearViewOffset(); }
  ctl.update(); renderer.render(scene, cam);
}

// 點格子看地契；手指拖曳是移動地圖、兩指縮放，滑鼠拖曳是轉鏡頭
const ray = new THREE.Raycaster(); let down = null, before = false;
canvas.addEventListener('pointerdown', e => { if (e.isPrimary) before = held; down = e.isPrimary ? [e.clientX, e.clientY] : null; }, true); // 要比 OrbitControls 早一步，記下按之前的狀態
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
  hold(before); // 只是點一下，不算拖過
  const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
  const pal = ray.intersectObjects(pets.filter(petOn).map(p => p.body))[0]; if (pal) { const p = pets.find(p => p.body === pal.object); if (p.out) return View.onTile(p.post); petCheer(p, any(p.words)); return View.onPet(p.k); }
  const hit = ray.intersectObjects(tiles)[0]; if (hit) View.onTile(hit.object.userData.i);
});
ctl.addEventListener('start', () => { if (state) hold(true); });
new ResizeObserver(resize).observe(canvas);

Object.assign(View, {
  sync, fx: startFx,
  buddies(on) { petsOn = on; },
  camera(m, alone) { mode = m; solo = alone; hold(false); },
  landmarks: () => MAPS[MAP].tiles.filter(x => x.mark && !M[x.mark]).map(x => x.mark), // 測試用：缺模型的景點
  screen(i) { const p = spot(i).setY(TOP).project(cam), r = canvas.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; }, // 測試用
  pets: () => pets.map(p => { const v = p.body.getWorldPosition(V(0, 0, 0)); v.y += .4; v.project(cam); const r = canvas.getBoundingClientRect(); return { act: p.act, out: p.out, say: p.say > 0, on: p.o.visible, x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }), // 測試用
  busy: () => !!roll || !!fx || tokens.some(t => t.path.length),
});
const names = Object.values(MAPS).flatMap(m => m.tiles.map(t => t.name)).join('') + '0123456789,';
Promise.all([new GLTFLoader().loadAsync('models/board.glb'), new GLTFLoader().loadAsync('models/tokens.glb').catch(() => null), Promise.race([document.fonts.load('40px Huninn', names), new Promise(r => setTimeout(r, 4000))]).catch(() => {}), new THREE.TextureLoader().loadAsync('models/buddies.webp').catch(() => null)])
  .then(([g, more, , img]) => { if (img) { img.colorSpace = THREE.SRGBColorSpace; makePets(img); } [...g.scene.children, ...(more ? more.scene.children : [])].forEach(o => { M[o.name] = o; o.position.set(0, 0, 0); }); ready = true; resize(); View.ready(); frame(); })
  .catch(e => { console.error(e); View.fail(); });
