// 3D 場景（scene.js）會把自己的功能掛進來；它載不到時遊戲照樣能用按鈕玩
const View = { sync() {}, fx() {}, camera() {}, busy: () => false, onTile() {}, onHop() {}, onHold() {}, onPet() {}, buddies() {}, ready() {}, fail() {} };
const TEST = new URLSearchParams(location.search).has('test'); // 電腦測試版：全部由電腦玩、可加速，棋盤用 flat.js
const PLAYER = ['#3d4150', '#b8702f', '#1f62d6', '#e3a012', '#12907f', '#7f45d6'];
const PIECES = ['🐻 黑熊', '🧋 珍奶', '🐦 藍鵲', '🍍 鳳梨', '🛵 機車', '🏮 天燈', '🐱 招財貓', '🐼 熊貓', '🐕 柴犬', '🥟 小籠包', '🐧 企鵝', '🚀 火箭']; // 第 n 個對應模型 t{n}
{
// ── 共用 ──
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const load = (k, d) => { try { return localStorage.getItem('huandao.' + k) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem('huandao.' + k, v); } catch (e) {} };
const cleanName = s => Array.from(String(s || '').replace(/\s+/g, ' ').trim()).slice(0, 8).join('');
let ME = 0, L = { count: 4, limit: 20, map: 'tw', tv: false, names: [] };
const tv = () => NET.role === 'host' && L.tv; // 這台只當大螢幕（平板接電視），不佔座位，大家用手機玩
let myId = load('id', ''); if (!myId) { myId = Math.random().toString(36).slice(2) + Date.now().toString(36); save('id', myId); }

// ── 音效 ──
let muted = load('mute', '') === '1', music = load('bgm', '1') === '1', ac, blocked = false;
// iPad／iPhone 的靜音模式會把網頁音效關掉；標明這是「播放」就不受影響（Safari 16.4 起）
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
// 配樂：Gemini 生成，每張地圖一首（頭尾已經接好，直接循環）
const bgm = new Audio(); bgm.loop = true; bgm.volume = 0.32; bgm.preload = 'none';
function playMusic() {
  const on = music && !TEST && (S.phase !== 'lobby' || tv()) && !document.hidden && !(NET.role === 'client' && L.tv), // 有大螢幕時音樂由它放，手機不要一起響
    src = `audio/${MAP}.mp3`;
  if (!bgm.src.endsWith(src)) bgm.src = src;
  bgm.volume = tv() ? 0.85 : 0.32; // 接電視要大聲一點
  const told = b => { if (b !== blocked) { blocked = b; labels(); } };
  if (on && bgm.paused) bgm.play().then(() => told(false), e => { if (e.name === 'NotAllowedError') told(true); }); // 瀏覽器要先有點擊才准播，下次點擊會再試
  if (!on) bgm.pause();
}
addEventListener('click', playMusic); // 觸控裝置只認 click，按下去的瞬間還不算
document.addEventListener('visibilitychange', playMusic);
function beep(...notes) {
  if (muted) return;
  try {
    ac ||= new AudioContext(); if (ac.state !== 'running') ac.resume(); // iOS 切走再回來是 interrupted
    notes.forEach(([f, at, len = 0.09]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(tv() ? 0.35 : 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); });
  } catch (e) {}
}

// ── 推進遊戲：只有單機或房主會跑 ──
const IDLE = 60000; // 多人時真人這麼久沒動作，由電腦代走，免得整桌卡住
let timer, idleAuto = null, speed = 1; // idleAuto＝這個座位目前由電腦接手這一回合；speed：1 倍、5 倍、0＝不等待
function schedule() {
  clearTimeout(timer);
  if (idleAuto && (idleAuto.id !== S.id || idleAuto.turn !== S.turn)) idleAuto = null;
  if (S.phase !== 'play' || NET.role === 'client' || S.paused || away()) return;
  const auto = !!idleAuto && actor().id === idleAuto.seat;
  if (needsTick() || auto) timer = setTimeout(() => { tick(auto); changed(); }, speed && 1 / speed * (S.step === 'moving' ? 1500 + Math.abs(S.steps) * 360 : S.step === 'next' ? 1500 : S.step === 'card' ? 4800 : 1700) + (speed && freshFx() && (fxOn || NET.conns.size) ? 2800 / speed : 0));
  else if (NET.conns.size) timer = setTimeout(() => { idleAuto = { id: S.id, turn: S.turn, seat: actor().id }; say(`${actor().name} 太久沒動作，這回合由電腦代走。`); tick(true); changed(); }, IDLE);
}
const away = () => !!S.wait || tv() && S.phase === 'play' && !S.ps.some(p => p.human); // 大螢幕模式下手機全斷線：停下來等，不讓電腦自己玩完
function changed() { if (NET.role !== 'client') ME = tv() || TEST ? -1 : 0; keep(); schedule(); netSync(); render(); }
// 每一步都存在這台裝置，重新整理或關掉後可以繼續；只有單機或房主存，玩完就清掉
function keep() {
  if (TEST || NET.role === 'client' || S.phase === 'lobby') return;
  save('game', S.phase === 'play' ? JSON.stringify({ S, code: NET.role === 'host' ? NET.code : '', tv: tv() }) : '');
}
function lastGame() { try { const g = JSON.parse(load('game', '')); return !TEST && g.S.phase === 'play' && Object.hasOwn(MAPS, g.S.map) ? g : null; } catch (e) { return null; } }
function resume(g) {
  S = g.S; useMap(S.map); Object.assign(L, { count: S.ps.length, limit: S.limit, map: S.map });
  S.ps.forEach(p => { if (p.pin) p.human = false; });
  S.wait = missing().length > 0; // 多人：先停下來等大家連回來，不讓電腦搶著代打
  changed();
}
const missing = () => S.ps.filter(p => p.pin && !p.human && !p.out);
function send(a, t) {
  if (NET.role === 'client') { if (NET.conn && NET.conn.open) NET.conn.send({ k: 'act', a, t }); return; }
  if (act(ME, a, t)) { if (idleAuto && idleAuto.seat === ME) idleAuto = null; changed(); }
}

// ── 多人連線：房主的瀏覽器跑遊戲，其他人用 PeerJS（WebRTC）連進來，只送操作、只收狀態 ──
// ponytail: 只有 STUN、沒有 TURN，嚴格的公司／公部門網路可能連不上；要更穩再加 TURN 伺服器
const NET = { role: null, peer: null, conn: null, conns: new Map(), code: '', pin: '', needPin: '', busy: false };
let rejoinTimer = 0, tries = 0, badPin = 0; // badPin＝上次有人輸錯重連數字的時間
const PREFIX = 'huandao-room-', link = () => `${location.origin}${location.pathname}?room=${NET.code}`;
const lib = (src, get) => get() ? Promise.resolve(get()) : new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/' + src; s.onload = () => ok(get()); s.onerror = () => no(new Error('load')); document.head.append(s);
});
const loadPeer = () => lib('peerjs@1.5.4/dist/peerjs.min.js', () => window.Peer);
const error = m => { $('err').textContent = m || ''; };

function netReset(msg) {
  const was = NET.role, peer = NET.peer;
  clearTimeout(rejoinTimer); rejoinTimer = 0;
  idleAuto = null;
  NET.peer = null;
  if (was === 'host') NET.conns.forEach((_, c) => c.open && c.send({ k: 'bye' }));
  if (was === 'client' && NET.conn && NET.conn.open) NET.conn.send({ k: 'bye' });
  setTimeout(() => peer && peer.destroy(), 500); // 晚半秒，讓「再見」送得到
  if (was === 'client') {
    history.replaceState(null, '', location.pathname);
    if (!msg) { save('lastRoom', ''); save('lastPin', ''); NET.pin = ''; NET.needPin = ''; NET.code = ''; tries = 0; }
  }
  if (was === 'host') { NET.code = ''; panelFold = false; }
  Object.assign(NET, { role: null, conn: null, busy: false }); NET.conns.clear();
  ME = 0; S = { phase: 'lobby' }; clearTimeout(timer); $('qr').innerHTML = '';
  error(msg); render();
}
async function netHost(big, game) { // game＝要繼續的上一局：沿用原本的房間代碼，大家按「加入」就能回來
  const old = game && game.code;
  clearTimeout(rejoinTimer); rejoinTimer = 0;
  NET.busy = true; L.tv = big; error(); render();
  let Peer; try { Peer = await loadPeer(); } catch (e) { return netReset('載入連線元件失敗，請檢查網路'); }
  const open = left => {
    NET.code = old && left ? old : Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
    const peer = NET.peer = new Peer(PREFIX + NET.code);
    peer.on('open', () => { Object.assign(NET, { busy: false, role: 'host' }); error(); if (game) { resume(game); game = null; } else changed(); makeQr(); });
    peer.on('connection', onConnect);
    peer.on('disconnected', () => { if (NET.peer === peer && !peer.destroyed) peer.reconnect(); });
    peer.on('error', e => {
      if (NET.peer !== peer) return;
      if (e.type === 'unavailable-id' && left > 0) { peer.destroy(); return old ? setTimeout(() => { if (NET.peer === peer) open(left - 1); }, 2000) : open(left - 1); } // 剛重新整理時，舊代碼要等一下才會釋出
      if (NET.role === 'host') return error('連線伺服器出了問題，新玩家可能暫時加不進來');
      netReset('建立房間失敗：' + e.type);
    });
  };
  open(3);
}
async function makeQr() {
  try { const q = (await lib('qrcode-generator@1.4.4/qrcode.js', () => window.qrcode))(0, 'M'); q.addData(link()); q.make(); $('qr').innerHTML = q.createSvgTag({ scalable: true, margin: 2 }); } catch (e) {} // 載不到就只用代碼
}
function onConnect(conn) {
  const meta = conn.metadata || {}; conn.uid = String(meta.id || ''); conn.who = cleanName(meta.name); conn.pin = String(meta.pin || '').replace(/\D/g, '').slice(0, 4); conn.piece = meta.piece;
  conn.on('open', () => {
    conn.lastSeen = Date.now();
    let seat, needPin = false, wait = false;
    const online = i => [...NET.conns.values()].includes(i);
    if (S.phase === 'lobby') {
      let old = null;
      if (conn.uid) NET.conns.forEach((s, c) => { if (c.uid === conn.uid) old = c; });
      if (old) { seat = NET.conns.get(old); NET.conns.delete(old); old.close(); }
      else { const taken = new Set(NET.conns.values()); seat = [0, 1, 2, 3, 4, 5].find(i => (i || tv()) && i < L.count && !taken.has(i)); }
    } else { // 同一台裝置斷線回來，或輸入 4 碼重連數字，坐回原位
      seat = S.ps.findIndex(p => conn.uid && p.uid === conn.uid);
      if (seat < 0 && conn.pin) { // 只能坐回斷線的座位；輸錯後 3 秒內不再比對，免得 4 碼被一路猜中
        wait = Date.now() - badPin < 3000;
        if (!wait) seat = S.ps.findIndex((p, i) => p.pin === conn.pin && !online(i));
        if (seat >= 0) { if (conn.uid) S.ps[seat].uid = conn.uid; } else if (!wait) badPin = Date.now();
      }
      if (seat >= 0) {
        NET.conns.forEach((s, c) => { if (s === seat) { NET.conns.delete(c); c.close(); } });
        if (!S.ps[seat].human) { S.ps[seat].human = true; if (S.phase === 'play') say(`${S.ps[seat].name} 回來了。`); }
        if (idleAuto && idleAuto.seat === seat) idleAuto = null;
        if (S.wait && !missing().length) S.wait = false;
      } else {
        seat = null;
        needPin = !!conn.pin || S.ps.some((p, i) => p.pin && !online(i));
      }
    }
    if (seat == null) {
      if (needPin) conn.send({ k: 'needPin', msg: wait ? '剛剛有人輸錯重連數字，請等幾秒再試' : conn.pin ? '重連數字不對，或那個座位還在線上。剛斷線的話，請等一分多鐘再試' : '遊戲已經開始，請輸入該座位的 4 碼重連數字' });
      else conn.send({ k: 'full', msg: S.phase === 'lobby' ? '房間滿了，請房主把總人數調高' : '遊戲已經開始，請等這局結束再加入' });
      setTimeout(() => conn.close(), 800);
      return;
    }
    NET.conns.set(conn, seat); changed();
  });
  conn.on('data', m => {
    conn.lastSeen = Date.now();
    const seat = NET.conns.get(conn);
    if (!m || seat == null) return;
    if (m.k === 'bye') return onLeave(conn);
    if (m.k === 'piece') { if (S.phase === 'lobby' && !takenBy(seat, m.v)) { conn.piece = m.v; changed(); } return; }
    if (m.k === 'act' && typeof m.a === 'string' && act(seat, m.a, Number.isSafeInteger(m.t) ? m.t : null)) {
      if (idleAuto && idleAuto.seat === seat) idleAuto = null;
      changed();
    }
  });
  conn.on('close', () => onLeave(conn)); conn.on('error', () => onLeave(conn));
}
function onLeave(conn) {
  const seat = NET.conns.get(conn);
  if (seat == null) return;
  NET.conns.delete(conn);
  if (S.phase === 'play' && S.ps[seat]) { S.ps[seat].human = false; say(`${S.ps[seat].name} 斷線了，先由電腦代打。`); }
  changed();
}
function lobbyNames() {
  const n = Array(L.count).fill(''); if (!tv()) n[0] = cleanName($('name').value) || '房主';
  NET.conns.forEach((s, c) => { n[s] = c.who || `玩家 ${s + 1}`; });
  return n;
}
// 每個座位用哪個棋子：先選先贏，沒選的用座位原本的；gone＝還沒連回來的人
function lobbyPieces(gone = []) {
  const n = Array(L.count).fill(null), set = (i, v) => { if (n[i] == null && PIECES[v] && Number.isInteger(v) && !n.includes(v)) n[i] = v; };
  if (!tv()) set(0, myPiece);
  NET.conns.forEach((s, c) => set(s, c.piece)); gone.forEach((p, i) => p && set(i, p.piece));
  n.forEach((_, i) => { set(i, i); PIECES.forEach((_, v) => set(i, v)); });
  return n;
}
const takenBy = (seat, v, pieces = lobbyPieces(), names = lobbyNames()) => pieces.some((x, i) => x === v && i !== seat && names[i]); // 被其他真人選走了
function netSync() {
  if (NET.role !== 'host') return;
  L.names = lobbyNames(); L.pieces = lobbyPieces();
  // 裝置代號與重連數字是回到座位的憑據、牌堆順序和拍賣出價是還沒公開的事，都不能傳給別人
  const pub = S.ps ? { ...S, deck: null, auction: S.auction && { ...S.auction, bids: null }, ps: S.ps.map(({ uid, pin, ...p }) => p) } : S;
  NET.conns.forEach((seat, c) => c.open && c.send({ k: 'state', seat, pin: S.ps && S.ps[seat] ? S.ps[seat].pin || '' : '', S: pub, L }));
}
// 手機鎖屏或換網路會斷線：畫面回到前景就自動連回原位，試 3 次
const LOST = '連線中斷了，按「加入」可以回到原本的座位';
function rejoin(code) {
  if (document.hidden) return document.addEventListener('visibilitychange', () => rejoin(code), { once: true });
  if (tries++ < 3) {
    clearTimeout(rejoinTimer);
    rejoinTimer = setTimeout(() => { rejoinTimer = 0; if (S.phase === 'lobby' && !NET.role && !NET.busy) netJoin(code); }, 1000);
  }
}
async function netJoin(code, left = 2, pin = '') {
  clearTimeout(rejoinTimer); rejoinTimer = 0;
  if (NET.busy || NET.role) return;
  NET.busy = true; NET.code = code; error(); render();
  let Peer; try { Peer = await loadPeer(); } catch (e) { return netReset('載入連線元件失敗，請檢查網路'); }
  const peer = NET.peer = new Peer();
  setTimeout(() => { // 配對訊息偶爾會漏掉：換一條新連線再試，都不行才放棄
    if (NET.peer !== peer || !NET.busy) return;
    if (!left) return netReset('連不上房主的裝置。請重新整理再試，或換個網路（例如手機熱點）');
    Object.assign(NET, { peer: null, conn: null, busy: false }); peer.destroy(); netJoin(code, left - 1, pin);
  }, 9000);
  peer.on('open', () => {
    const conn = NET.conn = peer.connect(PREFIX + code, { reliable: true, metadata: { id: myId, name: cleanName($('name').value), pin, piece: myPiece } });
    let why = '', askPin = false;
    conn.on('open', () => { tries = 0; NET.needPin = ''; Object.assign(NET, { busy: false, role: 'client', lastSeen: Date.now() }); history.replaceState(null, '', `?room=${code}`); render(); });
    conn.on('data', m => {
      NET.lastSeen = Date.now();
      if (!m || typeof m !== 'object') return;
      if (m.k === 'bye') return netReset('房主關閉了房間。如果房主回來繼續這局，按「加入」就能回到座位');
      if (m.k === 'needPin') { why = String(m.msg); askPin = true; return; }
      if (m.k === 'full') { why = String(m.msg); return; }
      if (m.k !== 'state' || !m.S || !m.L || !Number.isInteger(m.seat)) return;
      const map = m.S.map || m.L.map;
      if (!useMap(map)) return netReset('房主的遊戲版本不同，請重新整理再加入');
      save('lastRoom', code);
      if (m.pin) { NET.pin = String(m.pin); save('lastPin', NET.pin); }
      ME = m.seat; S = m.S; L = m.L; render();
    });
    conn.on('close', () => {
      if (NET.conn !== conn) return;
      if (askPin) { NET.needPin = code; NET.code = code; }
      netReset(why || LOST);
      if (askPin) { $('pin-in').focus(); return; }
      if (!why) rejoin(code);
    });
  });
  peer.on('error', e => { if (NET.peer === peer) netReset(e.type === 'peer-unavailable' ? `找不到房間 ${code}，請確認代碼` : '連線失敗：' + e.type); });
}
addEventListener('pagehide', () => { if (NET.role === 'client' && NET.conn?.open) NET.conn.send({ k: 'bye' }); if (NET.role === 'host') NET.conns.forEach((_, c) => c.open && c.send({ k: 'bye' })); });
addEventListener('beforeunload', e => { if (S.phase === 'play' && !TEST) e.preventDefault(); });
// 每 5 秒打招呼；75 秒沒消息才當斷線（背景分頁的計時器可能被放慢到一分鐘一次）
setInterval(() => {
  const now = Date.now();
  if (NET.role === 'host') NET.conns.forEach((_, c) => { if (now - c.lastSeen > 75000) { c.close(); onLeave(c); } else if (c.open) c.send({ k: 'ping' }); });
  if (NET.role === 'client') { if (now - NET.lastSeen > 75000) { const code = NET.code; netReset(LOST); rejoin(code); } else if (NET.conn?.open) NET.conn.send({ k: 'ping' }); }
}, 5000);

// 遊戲中或開著房間時不讓螢幕自動關閉；房主的裝置一休眠，整個房間就斷了
let lock = null, wakePending = null;
const wantsAwake = () => !document.hidden && !!(NET.role || S.phase === 'play');
async function keepAwake() {
  if (!wantsAwake()) { const held = lock; lock = null; if (held) held.release(); return; }
  if (lock || wakePending || !navigator.wakeLock) return;
  wakePending = navigator.wakeLock.request('screen');
  try {
    const next = await wakePending;
    if (!wantsAwake()) { next.release(); return; }
    lock = next; next.onrelease = () => { if (lock === next) lock = null; };
  } catch (e) {
    lock = null;
  } finally {
    wakePending = null;
  }
}
document.addEventListener('visibilitychange', keepAwake);

// ── 大廳 ──
const pick = (id, opts, key) => {
  $(id).innerHTML = opts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('');
  $(id).onclick = e => { const v = e.target.dataset.v; if (v == null) return; L[key] = key === 'map' ? v : +v; if (key === 'map') useMap(v); save(key, v); changed(); };
};
pick('count', [2, 3, 4, 5, 6].map(n => [n, `${n} 人`]), 'count');
pick('map', Object.entries(MAPS).map(([k, m]) => [k, m.name]), 'map');
pick('iq', [[0, '簡單'], [1, '普通'], [2, '聰明']], 'iq');
pick('limit', [[10, '10 輪'], [20, '20 輪'], [0, '剩一人']], 'limit');
L.count = +load('count', 4) || 4; L.limit = +load('limit', 20); L.iq = +load('iq', 1); L.map = useMap(load('map', 'tw')) ? MAP : 'tw';
$('name').value = load('name', ''); $('name').oninput = () => { save('name', cleanName($('name').value)); if (NET.role === 'host') changed(); };
let myPiece = load('piece', '') === '' ? null : +load('piece', '');
$('piece').innerHTML = PIECES.map((t, v) => `<button type="button" data-v="${v}">${t}</button>`).join('');
$('piece').onclick = e => { const v = e.target.dataset.v; if (v == null) return; myPiece = +v; save('piece', v); if (NET.role !== 'client') changed(); else if (NET.conn?.open) NET.conn.send({ k: 'piece', v: myPiece }); };
$('host').onclick = () => netHost(false); $('host-tv').onclick = () => netHost(true); $('leave').onclick = () => ask(NET.role === 'host' ? '要關閉房間嗎？' : '要離開房間嗎？', NET.role === 'host' ? '已經加入的人都會斷線，要重新掃碼。' : '要再加入得重新掃碼或輸入代碼。', NET.role === 'host' ? '關閉房間' : '離開', () => netReset(''));
$('join').onsubmit = e => { e.preventDefault(); const v = $('room-in').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length === 4) netJoin(v, 2, NET.needPin === v ? $('pin-in').value.replace(/\D/g, '').slice(0, 4) : ''); else error('房間代碼是 4 個英數字'); };
$('pin-form').onsubmit = e => { e.preventDefault(); const code = $('room-in').value.toUpperCase().replace(/[^A-Z0-9]/g, '') || NET.needPin, pin = $('pin-in').value.replace(/\D/g, '').slice(0, 4); if (code.length !== 4) return error('房間代碼是 4 個英數字'); if (pin.length !== 4) return error('重連數字是 4 個數字'); netJoin(code, 2, pin); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = '已複製'; } catch (e) { prompt('複製這個連結', link()); } setTimeout(() => { $('copy').textContent = '複製邀請連結'; }, 2000); };
$('go-btn').onclick = () => lastGame() ? ask('要開新的一局嗎？', '上一局還沒玩完，開新局後就不能繼續了。', '開新局', start) : start();
$('resume').onclick = () => { const g = lastGame(); if (!g) return; if (g.code) netHost(g.tv, g); else resume(g); };
function start() {
  const names = lobbyNames(), bots = ['阿福', '小珍', '阿海', '美玉', '大樹', '天天'], uid = {}; let b = 0;
  NET.conns.forEach((s, c) => { uid[s] = c.uid; });
  const gone = NET.role === 'host' && S.ps ? S.ps.map((p, i) => p.pin && uid[i] == null ? p : null) : []; // 再玩一局時還沒連回來的人：座位和重連數字都留著
  gone.forEach((p, i) => { if (p) names[i] = p.name; });
  if (TEST) names.fill(''); else if (NET.role !== 'host') names[0] = cleanName($('name').value) || '玩家';
  while (names.length < L.count) names.push('');
  // 每個電腦隨機分到一種個性，四種都用過才重複
  const moods = MOODS.map((_, i) => i).slice(1).sort(() => Math.random() - .5);
  newGame(names.map((n, i) => ({ iq: n ? 1 : L.iq, mood: n ? 0 : moods[b % moods.length], name: n || `${bots[b++]}（電腦）`, human: (i === 0 && !tv() && !TEST) || uid[i] != null })), L.limit, L.map);
  // 電腦從剩下的棋子隨機挑，每局不一樣
  const pieces = lobbyPieces(gone), bot = i => !S.ps[i].human && !gone[i], left = PIECES.map((_, v) => v).filter(v => !pieces.some((x, i) => x === v && !bot(i))).sort(() => Math.random() - .5);
  S.ps.forEach((p, i) => { p.piece = bot(i) ? left.pop() : pieces[i]; });
  const usedPins = new Set(gone.map(p => p?.pin)), makePin = () => { let v; do { v = String(1000 + Math.floor(Math.random() * 9000)); } while (usedPins.has(v)); usedPins.add(v); return v; };
  S.ps.forEach((p, i) => { if (uid[i]) { p.uid = uid[i]; p.pin = makePin(); } else if (gone[i]) { p.uid = gone[i].uid; p.pin = gone[i].pin; } });
  const cpu = S.ps.filter(p => p.mood); if (cpu.length) say(`電腦的個性：${cpu.map(p => `${p.name.replace('（電腦）', '')}${MOODS[p.mood].name}`).join('、')}。`);
  beep([523, 0], [659, .1], [784, .2, .2]); changed();
}
function renderLobby() {
  const host = NET.role === 'host', client = NET.role === 'client', most = Math.max(1, ...NET.conns.values()) + 1;
  for (const [id, k] of [['count', 'count'], ['limit', 'limit'], ['map', 'map'], ['iq', 'iq']]) [...$(id).children].forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === String(L[k])); b.disabled = client || (id === 'count' && +b.dataset.v < most); });
  const pieces = client ? L.pieces : lobbyPieces(), pn = client ? L.names : host ? lobbyNames() : []; $('piece').parentElement.hidden = tv() || TEST || !pieces; // 舊版房主沒有 pieces
  if (pieces) [...$('piece').children].forEach((b, v) => { b.setAttribute('aria-pressed', pieces[ME] === v); b.disabled = takenBy(ME, v, pieces, pn); });
  $('room').hidden = !NET.role; $('qr').hidden = client; $('code').textContent = NET.code;
  $('qr').dataset.code = NET.code; $('name').parentElement.hidden = tv() || TEST; $('host-tv').disabled = NET.busy;
  $('copy').hidden = client; $('multi').hidden = !!NET.role || TEST; $('name').disabled = client; $('host').disabled = NET.busy;
  $('host').textContent = NET.busy ? '連線中…' : '開房間找朋友玩';
  const lastRoom = load('lastRoom', '');
  if (!NET.role && (NET.code || lastRoom) && !$('room-in').value) $('room-in').value = NET.code || lastRoom;
  $('pin-form').hidden = !!NET.role || !NET.needPin;
  if (!$('pin-form').hidden && !$('pin-in').value && lastRoom === NET.needPin) $('pin-in').value = load('lastPin', '');
  const names = host ? lobbyNames() : L.names;
  $('who').textContent = NET.role ? `${names.some(Boolean) ? `已入座：${names.filter(Boolean).join('、')}。` : '還沒有人加入。'}${client ? '等房主開始遊戲。' : tv() ? '用手機掃 QR code 加入，到齊後按「開始遊戲」。' : '朋友掃 QR code 或輸入代碼就能加入。'}` : '';
  const g = NET.role ? null : lastGame(); $('resume').hidden = !g; $('resume').disabled = NET.busy;
  if (g) $('resume').textContent = `繼續上一局（${MAPS[g.S.map].name}・第 ${+g.S.round} 輪${g.code ? '・多人' : ''}）`;
  $('go-btn').hidden = client; $('go-btn').disabled = NET.busy || (tv() && !NET.conns.size);
  $('go-btn').textContent = TEST ? '開始測試' : host ? '開始遊戲' : '自己跟電腦玩';
}

// ── 遊戲介面 ──
View.onTile = t => { if (S.phase !== 'lobby') openSheet('deed', t); };
View.onHop = t => beep([420 + t * 13, 0, .05]);
View.onPet = k => beep([[880, 0], [587, 0], [330, 0]][k], [[1175, .09, .14], [784, .09, .14], [440, .09, .14]][k]);
View.ready = () => { $('loading').hidden = true; View.buddies(fxOn); View.sync(S, ME); };
View.fail = () => { $('loading').textContent = '3D 棋盤載入失敗，重新整理試試；沒有棋盤也能用按鈕玩'; };
$('acts').onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'again') start(); else if (a.dataset.a === 'manual') send('auto', 0); else if (a.dataset.a === 'pause') pause(); else if (a.dataset.a === 'nowait') { S.wait = false; changed(); } else if (a.dataset.a === 'lobby') backToLobby(); else if (a.dataset.a === 'raise') openSheet('land'); else if (a.dataset.a === 'browse') openSheet('shop'); else if (a.dataset.a === 'bank') openSheet('bank'); else send(a.dataset.a, +a.dataset.n || undefined); };
// 暫停：只有單機或房主能按；大家都不能操作，電腦也停下來，直到按「繼續」
function pause() { if (NET.role === 'client' || S.phase !== 'play') return; S.paused = !S.paused; changed(); }
$('pause').onclick = pause;
function backToLobby() { if (NET.role === 'client') return netReset(''); if (!TEST) save('game', ''); S = { phase: 'lobby' }; changed(); }

const autoOn = () => !!(S.ps && S.ps[ME] && S.ps[ME].auto && !S.ps[ME].out); // 我正交給電腦代玩
// 現在輪到誰、發生什麼事、可以按什麼
function status() {
  const p = cur(), bot = autoOn(), mine = actor().id === ME && !bot, x = TILES[p.pos], n = esc(p.name), b = (a, t, go, off, n) => `<button data-a="${a}" ${n ? `data-n="${n}"` : ''} class="${go ? 'go' : ''}" ${off ? 'disabled' : ''}>${t}</button>`;
  if (S.paused && S.phase === 'play') return ['遊戲暫停中', NET.role === 'client' ? '房主按「繼續」就會接著玩。' : '休息一下，按「繼續」接著玩。', NET.role === 'client' ? '' : b('pause', '繼續', 1)];
  if (S.wait) return ['等玩家連回來', NET.role === 'client' ? '房主在等其他人回來，到齊就會繼續。' : `還沒回來：${missing().map(p => esc(p.name)).join('、')}。請他們在手機上按「加入」，房間代碼是 ${NET.code}。`, NET.role === 'client' || !S.ps.some(p => p.human) ? '' : b('nowait', '不等了，先由電腦代打', 1)];
  if (away()) return ['等玩家連回來', '所有手機都斷線了，遊戲先暫停。重新打開手機上的遊戲就會繼續。', ''];
  if (S.phase === 'end') return [`${esc(S.ps[S.rank[0]].name)} 獲勝！`, S.rank.map((i, k) => `${k + 1}. ${esc(S.ps[i].name)} ${S.ps[i].out ? '破產' : money(worth(i))}`).join('<br>'), NET.role === 'client' ? '' : b('again', '再玩一局', 1) + b('lobby', '回大廳改設定')];
  const last = S.log.filter(l => l.by === S.turn).slice(-1)[0], news = last ? esc(last.text) : '', back = bot ? b('manual', '換我自己玩') : '';
  if (S.step === 'offer') { const o = S.offer; if (o.give != null) { const g = TILES[o.give], left = TILES[o.t], q = `${esc(S.ps[o.from].name)}想用${swapText(o)}，換${mine ? '你' : ` ${esc(S.ps[o.to].name)} `}的${left.name}`, n = (who, t, plus) => TILES[t].g ? `${GROUPS[TILES[t].g]} ${holds(who, t) + plus}／${groupOf(t).length}` : '車站多一個', same = g.g && g.g === left.g ? 0 : 1; return mine ? ['有人想跟你換地', `${q}。${g.name}值 ${money(landWorth(o.give))}，${left.name}值 ${money(landWorth(o.t))}。換完你有${n(ME, o.give, same)}，對方有${n(o.from, o.t, same)}。`, b('yes', '換', 1) + b('no', '不換')] : ['等地主決定', `${q}。`, back]; }
    const q = `${esc(S.ps[o.from].name)}出價 ${money(o.price)}，想買${TILES[o.t].name}`; return mine ? ['有人想買你的地', `${q}。這塊地現在值 ${money(landWorth(o.t))}，過路費 ${money(rentOf(o.t))}。`, b('yes', '賣', 1) + b('no', '不賣')] : ['等地主決定', `${q}。`, back]; }
  if (S.step === 'bid') { const t = S.auction.t, y = TILES[t], all = y.g ? groupOf(t).length : 0; return mine ? [`拍賣${y.name}`, `地價 ${money(y.price)}，你有 ${money(S.ps[ME].cash)}。${all ? `${GROUPS[y.g]}你有 ${holds(ME, t)}／${all} 塊。` : ''}每人暗中出一次價，最高的買走。`, BIDS.map((_, i) => b('bid', money(bidPay(t, i + 1)), 1, S.ps[ME].cash < bidPay(t, i + 1), i + 1)).join('') + b('nobid', '不出價')] : [`拍賣${y.name}`, `等 ${esc(actor().name)} 出價。大家的價錢最後一起公開。`, back]; }
  if (S.step === 'card') return [S.card.deck === 'luck' ? '抽到機會' : '抽到命運', cardText(S.card.deck, S.card.i), mine ? b('ok', '知道了', 1) : back];
  if (!mine) return [bot && S.turn === ME ? '輪到你（電腦代玩中）' : `輪到${!p.human && p.mood && MOODS[p.mood] ? n.replace('（電腦）', `（電腦・${MOODS[p.mood].name}）`) : n}`, S.step === 'debt' ? `錢不夠付 ${money(S.debt.amt)}，正在籌錢` : news, back];
  if (S.step === 'roll' && p.jail) return ['你在看守所', `擲出同點就能出來，第 ${+p.jail} 次機會。第三次沒擲中要付 ${money(BAIL)}。`, b('roll', '擲骰子', 1) + b('bail', `付 ${money(BAIL)} 出來`, 0, p.cash < BAIL) + (p.free ? b('free', '用免費交保卡') : '')];
  if (S.step === 'roll') return [S.doubles ? '同點，再擲一次！' : '輪到你了', p.quest ? `任務：${questText(p.quest)}，獎勵：${palGift(p.quest.k)}。含這回合還有 ${+p.quest.left} 回合。` : S.ps[ME].tools.length && !S.used ? '擲骰前可以用道具卡，或管理地產和銀行。' : '擲骰前可以先管理地產和銀行。', b('roll', '擲 1 顆', 1, 0, 1) + b('roll', '擲 2 顆', 1, 0, 2) + b('roll', '12 面骰', 1, 0, 12)];
  if (S.step === 'buy') return [`要買${x.name}嗎？`, `地價 ${money(x.price)}，買完剩 ${money(p.cash - x.price)}。別人走到要付你 ${money(rentAt(p.pos, 0, false, ownedBy(ME).filter(t => TILES[t].k === 'stop').length + 1))}。`, b('buy', '買下', 1) + b('pass', '不買')];
  if (S.step === 'shop') return ['道具商店', `${x.k === 'rest' ? news : `路過商店，可以買一張，再處理${x.name}${S.own[p.pos] && S.own[p.pos].by !== ME && rentOf(p.pos) ? `，過路費 ${money(rentOf(p.pos))}` : ''}。`}你有 ${money(p.cash)}，道具卡 ${p.tools.length}／${HAND} 張。`, b('browse', '看看賣什麼', 1) + b('pass', '不買了')];
  if (S.step === 'build') { const o = S.own[p.pos]; return [`${x.name}要${o.lv === MAX_LV - 1 ? '蓋飯店' : '加蓋房子'}嗎？`, `費用 ${money(x.cost)}，過路費 ${money(rentOf(p.pos))} → ${money(rentAt(p.pos, o.lv + 1, fullSet(p.pos), 0))}。`, b('build', '蓋', 1) + b('pass', '先不要')]; }
  if (S.step === 'debt') return [`還差 ${money(S.debt.amt - p.cash)}`, `要付 ${money(S.debt.amt)}。領存款、貸款、典當或賣地都可以，籌到就自動付清。`, b('raise', '處理地產', 1) + b('bank', '去銀行')];
  return [S.step === 'moving' ? '前進中' : '', news, ''];
}

// ── 地產、銀行、地契、紀錄面板 ──
let sheet = null, sheetHtml = '', bankOp = 'save', bankAmt = null;
const sheetEl = $('sheet');
// 離開前先問一次；預設停在「繼續」，誤按 Enter 或點旁邊都不會離開
const askEl = $('ask'); let onYes = null;
function ask(title, text, yes, fn) { onYes = fn; $('ask-t').textContent = title; $('ask-p').textContent = text; $('ask-yes').textContent = yes; if (!askEl.open) askEl.showModal(); $('ask-no').focus(); }
askEl.onclick = e => { const go = e.target.id === 'ask-yes'; if (!go && e.target !== askEl && e.target.id !== 'ask-no') return; askEl.close(); if (go) onYes(); };
// 用卡片的特效：中間亮出卡片，棋盤上的動作交給 scene.js
const FX = [ // 名稱、顏色、圖案、說明、音效
  ['路障卡', '#e06a00', '<path d="M8 24h48v14H8z" fill="#fff"/><path d="M12 38 22 24h9L21 38zM31 38l10-14h9L40 38z"/><path d="M16 38v14M48 38v14" stroke="#fff" stroke-width="5"/>', f => `擋在${TILES[f.t].name}`, [[220, .75, .12], [110, .85, .25]]],
  ['怪獸卡', '#2f8f3e', '<path d="M14 26 10 8l13 9h18L54 8l-4 18v16q0 12-12 12H26q-12 0-12-12z" fill="#fff"/><circle cx="25" cy="30" r="4"/><circle cx="39" cy="30" r="4"/><path d="M21 42h22l-4 6-4-4-3 4-3-4-4 4z"/>', f => `踩爛${TILES[f.t].name}的一棟房子`, [[70, .8, .3], [60, 1.3, .35]]],
  ['購地卡', '#1f62d6', '<path d="M12 8h34l8 8v40H12z" fill="#fff"/><path d="M20 20h20M20 29h24M20 38h12" stroke="currentColor" stroke-width="4"/><circle cx="43" cy="45" r="8"/>', f => `強制買下${TILES[f.t].name}`, [[523, .7], [784, .85, .2]]],
  ['均富卡', '#b07a00', '<path d="M32 10v42M14 18h36M22 54h20" stroke="#fff" stroke-width="5"/><path d="M4 36 14 18l10 18a10 8 0 0 1-20 0zM40 36l10-18 10 18a10 8 0 0 1-20 0z" fill="#fff"/>', () => '所有人的現金平分', [[988, .7], [1175, .8], [1319, .9], [1568, 1, .2]]],
  ['陷害卡', '#a01830', '<rect x="10" y="10" width="44" height="44" rx="5" fill="#fff"/><path d="M20 10v44M32 10v44M44 10v44" stroke="currentColor" stroke-width="5"/>', f => `${S.ps[f.to].name}進看守所`, [[740, .6, .16], [554, .8, .16], [740, 1, .16], [554, 1.2, .16]]],
  ['遙控骰子', '#7f45d6', '<rect x="14" y="20" width="36" height="36" rx="8" fill="#fff"/><circle cx="24" cy="30" r="4"/><circle cx="40" cy="46" r="4"/><circle cx="32" cy="38" r="4"/><path d="M32 20V6M22 10q10-8 20 0" stroke="#fff" stroke-width="4" fill="none"/>', f => `走到${TILES[f.t].name}`, [[660, .6], [880, .7], [1320, .8, .16]]],
  ['免付過路費卡', '#0d7f72', '<path d="M32 6 54 14v18q0 18-22 26Q10 50 10 32V14z" fill="#fff"/><path d="m21 32 8 8 15-17" stroke="currentColor" stroke-width="6" fill="none"/>', f => `${TILES[f.t].name}的過路費不用付`, [[587, .6], [880, .75, .25]]],
  ['免費交保卡', '#b8702f', '<circle cx="20" cy="32" r="12" fill="#fff"/><circle cx="20" cy="32" r="5"/><path d="M32 32h26M48 32v10M56 32v10" stroke="#fff" stroke-width="6"/>', () => '離開看守所', [[440, .6], [660, .7], [880, .8, .2]]],
  ['拍賣成交', '#c2410c', '<path d="m12 24 16-16 16 16-16 16z" fill="#fff"/><path d="m36 32 20 20" stroke="#fff" stroke-width="8"/><path d="M6 52h28" stroke="#fff" stroke-width="7"/>', f => `${money(f.to)}標到${TILES[f.t].name}`, [[330, .5, .08], [330, .7, .08], [784, .9, .25]]],
  ['最後衝刺', '#d3261d', '<path d="M36 4 12 36h16l-4 24 28-34H35z" fill="#fff"/>', () => '過路費、起點獎金、任務獎金都加倍', [[523, .4], [659, .5], [784, .6], [1047, .7, .3]]],
];
let fxId = null, fxN = 0, fxTimer, fxOn = load('fx', '1') === '1'; // 特效開關只管這台裝置
const freshFx = () => !!S.fx && S.id === fxId && S.fx.n !== fxN;
function playFx() {
  const el = $('fx'), f = S.fx;
  if (fxId !== S.id) { fxId = S.id; fxN = f ? f.n : 0; el.hidden = true; return; } // 中途加入：之前用過的卡不重播
  if (!freshFx()) return;
  fxN = f.n; const d = FX[f.k]; if (!d || !S.ps[f.by] || speed !== 1 || !fxOn) return;
  el.style.setProperty('--k', d[1]);
  el.innerHTML = `<div><svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">${d[2]}</svg><b>${d[0]}</b><p>${f.k === 9 ? `剩 ${SPRINT} 輪` : esc(S.ps[f.by].name)}<br>${esc(d[3](f))}</p></div>`;
  el.hidden = false; clearTimeout(fxTimer); fxTimer = setTimeout(() => { el.hidden = true; }, 2800);
  beep([880, 0, .06], [1320, .07, .1], ...d[4].map(([hz, at, len]) => [hz, at + .45, len])); View.fx(f); // 翻卡一聲，落到棋盤上再一聲
}
function openSheet(kind, t) { sheet = { kind, t }; sheetHtml = ''; bankAmt = null; if (kind === 'bank') bankOp = S.step === 'debt' ? (S.ps[ME].save ? 'take' : 'borrow') : 'save'; renderSheet(); if (!sheetEl.open) sheetEl.showModal(); }
const closeSheet = () => { sheet = null; if (sheetEl.open) sheetEl.close(); };
sheetEl.onclose = () => { sheet = null; };
sheetEl.onclick = e => {
  if (e.target === sheetEl) return closeSheet();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.x != null) return closeSheet();
  if (b.dataset.tile != null) return openSheet('deed', +b.dataset.tile);
  if (b.dataset.op) { bankOp = b.dataset.op; bankAmt = null; return renderSheet(); }
  if (b.dataset.bank) { const n = Math.round(bankAmt); bankAmt = null; return send(bankOp, n); }
  if (b.dataset.swap) { const v = id => +sheetEl.querySelector(id).value, n = v('#swap-give') + 100 * +b.dataset.swap + 10000 * v('#swap-cash'); closeSheet(); return send('swap', n); }
  if (b.dataset.to != null) return openSheet('swap', +b.dataset.to);
  if (b.dataset.use) { const i = +b.dataset.use, pick = sheetEl.querySelector(`[data-pick="${i}"]`), n = i + 10 * (pick ? +pick.value : 0); closeSheet(); return send('use', n); }
  if (b.dataset.do) send(b.dataset.do, +b.dataset.n);
};
sheetEl.oninput = e => { if (e.target.id !== 'amt') return; const m = +e.target.max; bankAmt = Math.min(m, +e.target.value); $('amt-n').textContent = money(bankAmt); $('amt-go').disabled = !bankAmt; };
const can = a => S.phase === 'play' && !S.paused && actor().id === ME && !autoOn() && (ALLOWED[S.step] || []).includes(a);
const gcol = t => TILES[t].g ? `var(--${TILES[t].g})` : '#6fa5aa';
const swapLots = () => ownedBy(ME).filter(t => !S.own[t].pawn);
// 這塊地現在能做的事；做不到的說明原因，不要只給灰色按鈕
function lotOps(t) {
  const o = S.own[t], x = TILES[t], p = S.ps[ME], b = (a, n, txt, off, why) => `<button data-do="${a}" data-n="${n}" ${off ? `disabled title="${why || ''}"` : ''}>${txt}${off && why ? `（${why}）` : ''}</button>`;
  if (!o || !p || p.out) return '';
  if (o.by !== ME) {
    if (!can('offer')) return '';
    if (hasGod(p, 'bad')) return '<span class="note">被衰神纏著，不能買地</span>';
    if (o.pawn) return '<span class="note">典當中，不能收購</span>'; if (S.offered) return '<span class="note">這回合已經出過價</span>';
    return OFFER_X.map((m, k) => b('offer', t + 100 * k, `出價 ${money(landWorth(t) * m)}`, p.cash < landWorth(t) * m, '現金不夠')).join('') + (swapLots().length && !hasGod(S.ps[o.by], 'bad') ? `<button data-to="${t}">用我的地交換</button>` : '');
  }
  const r = [];
  if (can('up') && canBuild(t) && fullSet(t)) r.push(b('up', t, `加蓋 ${money(x.cost)}`, S.built || p.cash < x.cost, S.built ? '這回合蓋過了' : '現金不夠'));
  if (can('down') && o.lv) r.push(b('down', t, `拆一棟，拿回 ${money(x.cost / 2)}`));
  if (can('pawn') && !o.lv && !o.pawn) r.push(b('pawn', t, `典當，拿 ${money(pawnPay(t))}`));
  if (can('redeem') && o.pawn) r.push(b('redeem', t, `贖回 ${money(redeemCost(t))}`, p.cash < redeemCost(t), '現金不夠'));
  if (can('drop') && !o.lv) r.push(b('drop', t, `賣掉，拿 ${money(resale(t))}`));
  return r.join('');
}
const lot = t => { const o = S.own[t], x = TILES[t]; return `<div class="lot" style="--g:${gcol(t)}"><div><span class="name">${x.name}</span> <span class="note">${o.by === ME ? '' : esc(S.ps[o.by].name) + '・'}${o.pawn ? '典當中' : x.cost ? LV_NAME[o.lv] : '車站'}${o.by === ME && x.g && fullSet(t) ? '・已集滿' : ''}</span></div><div>${o.pawn ? '收不到過路費' : `過路費 ${money(rentOf(t))}`}</div><div class="ops">${lotOps(t)}</div></div>`; };
const head = (title, g) => `<div class="dh ${g ? 'w' : ''}" style="${g ? `--g:${g}` : ''}"><h2 id="sheet-t">${title}</h2><button data-x>關閉</button></div><div class="db">`;
const when = () => !S.ps[ME] || S.phase !== 'play' || S.ps[ME].out ? '' : S.step === 'debt' && S.turn === ME ? `<p class="err">還差 ${money(S.debt.amt - S.ps[ME].cash)}，籌到就自動付清。</p>` : can('save') ? '' : `<p class="note">${S.paused ? '遊戲暫停中，按「繼續」後才能操作。' : autoOn() ? '電腦代玩中，按「換我自己玩」才能操作。' : '輪到你、擲骰子之前才能操作，現在先看看。'}</p>`;
// 這張道具卡現在能用在哪些對象：[值, 顯示文字]
function toolPicks(i) {
  const p = S.ps[ME], far = t => `${TILES[t].name}（前方 ${(t - p.pos + SIZE) % SIZE} 格）`, all = TILES.map((x, t) => t).sort((a, b) => (a - p.pos + SIZE) % SIZE - (b - p.pos + SIZE) % SIZE);
  return [() => all.filter(t => !S.blocks[t] && !S.ps.some(o => !o.out && o.pos === t)).map(t => [t, far(t)]),
    () => Object.keys(S.own).map(Number).filter(t => S.own[t].by !== ME && S.own[t].lv).sort((a, b) => rentOf(b) - rentOf(a)).map(t => [t, `${S.ps[S.own[t].by].name}的${TILES[t].name}（${LV_NAME[S.own[t].lv]}）`]),
    () => { const o = S.own[p.pos]; return o && o.by !== ME && !o.pawn && !hasGod(p, 'bad') && p.cash >= landWorth(p.pos) ? [[0, `${TILES[p.pos].name}，${money(landWorth(p.pos))}`]] : []; }, () => [[0, '']],
    () => S.ps.filter(o => o.id !== ME && !o.out && !o.jail).map(o => [o.id, o.name]), () => p.jail ? [] : Array.from({ length: 11 }, (_, k) => [k + 2, `${k + 2} 步，到${TILES[(p.pos + k + 2) % SIZE].name}`])][i]();
}
const SHEETS = {
  shop() {
    const p = S.ps[ME];
    return head('道具商店') + `<p>你有 ${money(p.cash)}，道具卡 ${p.tools.length}／${HAND} 張。${TILES[p.pos].k === 'rest' ? '' : '路過限買一張。'}</p>${TOOLS.map((t, i) => { const n = p.tools.filter(x => x === i).length; return `<div class="lot" style="--g:var(--hot)"><div><span class="name">${t.name}</span><div class="note">${t.t}${n ? `（已有 ${n} 張）` : ''}</div></div><div></div><div class="ops"><button data-do="shop" data-n="${i + 1}" ${p.cash < t.cost ? 'disabled' : ''}>${money(t.cost)}${p.cash < t.cost ? '（現金不夠）' : ''}</button></div></div>`; }).join('')}<button class="go" data-do="pass" style="width:100%;margin-top:14px">${TILES[p.pos].k === 'rest' ? '買好了' : '不買了'}</button></div>`;
  },
  tool() {
    const p = S.ps[ME], ok = can('use') && !S.used, god = p.god && GODS[p.god.k];
    return head('道具卡') + when() + (S.used && S.turn === ME ? '<p class="note">這回合已經用過一張。</p>' : '') + (god ? `<p>${god.name}跟著你，還有 ${+p.god.left} 回合：${god.t}</p>` : '')
      + (p.tools.map((i, k) => { const t = TOOLS[i], to = toolPicks(i); return `<div class="lot" style="--g:var(--hot)"><div><span class="name">${t.name}</span><div class="note">${t.t}</div></div><div></div><div class="ops">${p.tools.indexOf(i) < k ? '<span class="note">同一張，先用上面那張</span>' : !to.length ? '<span class="note">現在沒有可以用的對象</span>' : `${t.need ? `<select data-pick="${i}" aria-label="${t.name}的對象">${to.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</select>` : to[0][1] ? `<span class="note">${to[0][1]}</span>` : ''}<button class="go" data-use="${i}" ${ok ? '' : 'disabled'}>使用</button>`}</div></div>`; }).join('') || `<p class="note">還沒有道具卡。停在${TILES[SIDE * 2].name}會送一張，經過時也能買；抽到卡片或遇到福神都能拿到。</p>`)
      + `<p class="note" style="margin-top:12px">擲骰子前可以用，每回合一張，最多帶 ${HAND} 張。</p></div>`;
  },
  swap(t) {
    const o = S.own[t], ok = can('swap') && !S.offered && o && o.by !== ME && !o.pawn, foe = o && S.ps[o.by], set = (who, x) => TILES[x].g ? `${GROUPS[TILES[x].g]} ${holds(who, x)}／${groupOf(x).length}` : '車站', lots = swapLots();
    if (!ok || !lots.length) return head('交換土地') + when() + '<p class="note">現在不能交換這塊地。</p></div>';
    const cash = SWAP_CASH.map((c, k) => [c, k]).filter(([c]) => S.ps[ME].cash >= c && foe.cash >= -c).sort((a, b) => b[0] - a[0]);
    return head('交換土地') + `<p>想要 ${esc(foe.name)} 的${TILES[t].name}，值 ${money(landWorth(t))}。你目前有${set(ME, t)}。</p>
      <label class="lab" for="swap-give">拿哪塊地去換（房子一起給）</label><select id="swap-give" style="width:100%">${lots.map(x => `<option value="${x}">${TILES[x].name}，值 ${money(landWorth(x))}（你有${set(ME, x)}，對方 ${TILES[x].g ? holds(foe.id, x) : 0} 塊）</option>`).join('')}</select>
      <label class="lab" for="swap-cash" style="margin-top:10px">補多少錢</label><select id="swap-cash" style="width:100%">${cash.map(([c, k]) => `<option value="${k}" ${c ? '' : 'selected'}>${c > 0 ? `我補 ${money(c)}` : c ? `對方補我 ${money(-c)}` : '不用補錢'}</option>`).join('')}</select>
      <button class="go" data-swap="${t}" style="width:100%;margin-top:14px">問對方要不要換</button><p class="note" style="margin-top:8px">出價收購和交換，每回合合計一次。</p></div>`;
  },
  land() {
    const mine = ownedBy(ME), others = Object.keys(S.own).map(Number).filter(t => S.own[t].by !== ME), free = TILES.map((x, i) => i).filter(i => TILES[i].price && !S.own[i]);
    const sets = Object.entries(GROUPS).map(([g, n]) => [g, n, TILES.filter(x => x.g === g).length, mine.filter(t => TILES[t].g === g).length]).filter(e => e[3]);
    return head('地產管理') + when() + `<div class="big"><div>持有<b>${mine.length} 塊</b></div><div>地產價值<b>${money(mine.reduce((s, t) => s + landWorth(t), 0))}</b></div><div>還能籌到<b>${money(canRaise(ME))}</b></div></div>
      ${sets.length ? `<p class="note">同色進度：${sets.map(([, n, all, got]) => `${n} ${got}／${all}`).join('、')}</p>` : ''}
      <h3>我的地</h3>${mine.map(lot).join('') || '<p class="note">還沒有地。走到沒人的地就能買。</p>'}
      ${others.length ? `<h3>別人的地</h3>${others.sort((a, b) => S.own[a].by - S.own[b].by || a - b).map(lot).join('')}` : ''}
      ${free.length ? `<h3>還沒賣出的地</h3><p class="note">${free.map(i => `${TILES[i].name} ${TILES[i].price.toLocaleString('en-US')}`).join('、')}</p>` : ''}</div>`;
  },
  bank() {
    const p = S.ps[ME], OPS = { save: ['存錢', p.cash], take: ['領錢', p.save], borrow: ['貸款', credit(p)], repay: ['還款', Math.min(p.cash, p.loan)] }, max = OPS[bankOp][1], ok = can(bankOp) && max > 0;
    if (bankAmt == null || bankAmt > max) bankAmt = bankOp === 'repay' ? max : Math.min(max, S.step === 'debt' ? Math.ceil((S.debt.amt - p.cash) / 100) * 100 : Math.round(max / 200) * 100);
    const rows = Object.entries(BOOK).map(([k, n]) => [n, p.book[k] || 0]).filter(e => e[1]), top = Math.max(1, ...rows.map(e => Math.abs(e[1])));
    return head('銀行') + when() + `<div class="big"><div>現金<b>${money(p.cash)}</b></div><div>存款<b>${money(p.save)}</b></div><div>貸款<b>${money(p.loan)}</b></div></div>
      <div class="pick" role="group" aria-label="銀行業務">${Object.entries(OPS).map(([k, [n]]) => `<button data-op="${k}" aria-pressed="${k === bankOp}">${n}</button>`).join('')}</div>
      <div class="bank"><input type="range" id="amt" aria-label="金額" min="0" max="${max}" step="100" value="${bankAmt}" ${ok ? '' : 'disabled'}><span id="amt-n">${money(bankAmt)}</span></div>
      <button class="go" id="amt-go" data-bank="1" style="width:100%" ${ok && bankAmt ? '' : 'disabled'}>${OPS[bankOp][0]}</button>
      <p class="note" style="margin-top:8px">經過起點時：存款加 ${SAVE_RATE * 100}% 利息（最多 ${money(SAVE_MAX)}），貸款付 ${LOAN_RATE * 100}% 利息。貸款額度共 ${money(LOAN_MAX)}。</p>
      <h3>收支明細</h3>${rows.length ? `<table class="bars">${rows.map(([n, v]) => `<tr><td>${n}</td><td><div class="bar ${v < 0 ? 'neg' : ''}" style="width:${Math.max(2, Math.abs(v) / top * 100)}%"></div></td><td>${v > 0 ? '+' : ''}${money(v)}</td></tr>`).join('')}</table>` : '<p class="note">還沒有收支。</p>'}
      <h3>淨資產走勢</h3>${chart()}</div>`;
  },
  deed(t) {
    const x = TILES[t], o = S.own[t], pal = S.pal && S.pal.t === t ? `<p>${PALS[S.pal.k].name}在這裡等人，經過就接到任務，完成的獎勵：${palGift(S.pal.k)}。</p>` : '';
    if (!x.price) return head(x.name) + pal + `<p>${{ go: `經過或停在這裡領 ${money(GO_PAY * boost())}，同時結算存款和貸款利息。`, jail: '路過沒事。被關時要擲出同點、付保釋金或用交保卡才能離開。', rest: '經過時可以在道具商店買一張卡；停在這裡送一張，還能買好幾張。', arrest: '停在這裡會被送進看守所。', tax: `停在這裡要繳 ${money(TAX)}。`, luck: '停在這裡抽一張機會卡。', fate: '停在這裡抽一張命運卡。' }[x.k]}</p></div>`;
    const full = !!o && !!x.g && fullSet(t), n = o ? ownedBy(o.by).filter(y => TILES[y].k === 'stop').length : 0;
    const rows = x.k === 'stop' ? [1, 2, 3].map(k => [`擁有 ${k} 個車站`, rentAt(t, 0, 0, k), o && n === k]) : LV_NAME.map((nm, lv) => [nm, rentAt(t, lv, full, 0), o && o.lv === lv]);
    return head(x.name, gcol(t)) + pal + (x.sight ? `<p>景點：${x.sight}</p>` : '') + `<p>${x.g ? `${GROUPS[x.g]}・` : ''}地價 ${money(x.price)}${x.cost ? `・蓋一棟 ${money(x.cost)}` : ''}</p><p>${o ? `地主：${esc(S.ps[o.by].name)}${full ? '（集滿同色，過路費多五成）' : ''}${o.pawn ? '（典當中，不收過路費）' : ''}` : '還沒有人買'}</p>
      <table>${rows.map(([a, b, now]) => `<tr class="${now ? 'now' : ''}"><td>${a}${now ? '（目前）' : ''}</td><td>${money(b)}</td></tr>`).join('')}</table>${o ? `<div class="lot" style="border:0;--g:transparent"><div class="ops">${lotOps(t)}</div></div>` : ''}</div>`;
  },
  log() { return head('紀錄') + `<div class="log">${logHtml([...S.log].reverse())}</div></div>`; },
};
// 每輪結束時各玩家的淨資產
function chart() {
  const h = [...S.hist, ...(S.phase === 'play' ? [S.ps.map(p => worth(p.id))] : [])], W = 520, H = 170, max = Math.max(1, ...h.flat()), x = k => 8 + k / Math.max(1, h.length - 1) * (W - 16), y = v => H - 8 - Math.max(0, v) / max * (H - 30);
  return `<svg id="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="各玩家每輪的淨資產"><path d="M8 ${H - 8}H${W - 8}" stroke="#b9d3d2"/>${S.ps.map((p, i) => `<polyline fill="none" vector-effect="non-scaling-stroke" stroke="${PLAYER[i]}" stroke-width="${i === ME ? 4 : 2}" points="${h.map((v, k) => `${x(k).toFixed(1)},${y(Number(v[i]) || 0).toFixed(1)}`).join(' ')}"/>`).join('')}</svg>
    <div class="key">${S.ps.map((p, i) => `<span><i style="--o:${PLAYER[i]}"></i>${esc(p.name)} ${money(worth(i))}</span>`).join('')}</div>`;
}
const logHtml = l => l.map(e => `<p style="${PLAYER[e.by] ? `--o:${PLAYER[e.by]}` : ''}">${esc(e.text)}</p>`).join('');
function renderSheet() {
  if (!sheet) return;
  if (sheet.kind === 'shop' && !can('shop')) return closeSheet();
  const html = SHEETS[sheet.kind](sheet.t);
  if (html === sheetHtml) return; // 沒變就不重畫，拉到一半的金額和焦點才不會跳掉
  const top = sheetEl.querySelector('.db')?.scrollTop || 0;
  sheetEl.innerHTML = sheetHtml = html; sheetEl.querySelector('.db').scrollTop = top;
}

let lastRoll = '', lastLog = '', lastActs = '', lastTurn = '', lastCash = [], lastPs = '', lastCard = '', lastErrand = '';
function renderGame() {
  const rk = `${S.id}/${S.rollN}`; if (rk !== lastRoll) { if (S.rollN) beep([200, .1, .04], [260, .35, .04], [220, .6, .04], [180, .8, .05]); lastRoll = rk; }
  const [title, sub, acts] = status();
  $('title').innerHTML = title; $('sub').innerHTML = sub; if (acts !== lastActs) $('acts').innerHTML = lastActs = acts;
  const tk = `${S.id}/${S.turns}/${actor().id}`; if (tk !== lastTurn) { lastTurn = tk; lastCash = lastCash.id === S.id ? lastCash : []; if (S.phase === 'play' && actor().id === ME && !autoOn()) { beep([659, 0], [880, .1, .15]); if (sheet) renderSheet(); } }
  const c = $('card'), ck = S.step === 'card' ? `${S.id}/${S.turns}/${S.log.length}/${S.card.i}` : ''; c.hidden = !ck;
  if (ck && ck !== lastCard) { c.style.setProperty('--k', S.card.deck === 'luck' ? '#e8382f' : '#6d35c4'); c.children[0].textContent = S.card.deck === 'luck' ? '機會' : '命運'; c.children[1].textContent = cardText(S.card.deck, S.card.i); c.children[2].textContent = S.card.deck === 'luck' ? '?' : '!'; beep([523, 0], [784, .09, .16]); }
  lastCard = ck;
  const ek = S.errand ? `${S.id}/${S.errand.n}` : S.id; if (ek !== lastErrand && lastErrand && S.errand && S.errand.n) beep(...(S.errand.done ? [[784, .1], [988, .2], [1319, .3, .2]] : [[659, .1], [784, .2, .12]])); lastErrand = ek;
  const self = S.ps[ME]; $('b-auto').hidden = !self; $('b-auto').disabled = !self || self.out || S.phase !== 'play'; $('b-auto').setAttribute('aria-pressed', String(autoOn()));
  $('b-tool').textContent = `道具 ${S.ps[ME] ? S.ps[ME].tools.length : 0}`;
  $('round').textContent = `第 ${Math.min(S.round, S.limit || Infinity)}${S.limit ? `／${S.limit}` : ''} 輪${sprint() ? `・衝刺 ×${inflation() * boost()}` : inflation() > 1 ? `・過路費 ×${inflation()}` : ''}${NET.role && NET.code ? `・房間 ${NET.code}` : ''}`;
  // 現金有變就出聲；差額和原因由規則那邊記在 p.last，顯示到下一次變動為止
  if (lastCash.id !== S.id) lastCash = Object.assign(S.ps.map(p => p.cash), { id: S.id });
  S.ps.forEach((p, i) => { const l = lastCash[i]; if (p.cash !== l) { lastCash[i] = p.cash; if (i === ME) beep(p.cash > l ? [988, 0] : [247, 0], p.cash > l ? [1319, .08, .14] : [196, .1, .16]); } });
  const ps = S.ps.map((p, i) => { const d = p.last ? +p.last.d : 0; return `<div class="pl ${i === S.turn && S.phase === 'play' ? 'turn' : ''} ${p.out ? 'out' : ''}" style="--o:${PLAYER[i]}"><div><div class="n">${esc(p.name.replace('（電腦）', ''))}${i === ME ? '（你）' : ''}</div><small>${p.human ? p.auto ? '電腦代玩・' : '' : `電腦・${p.mood && MOODS[p.mood] ? `${MOODS[p.mood].name}・` : ''}`}${p.out ? '破產' : `${ownedBy(i).length} 塊地・淨資產 ${money(worth(i))}`}${p.save ? `・存款 ${money(p.save)}` : ''}${p.loan ? `・貸款 ${money(p.loan)}` : ''}${p.free ? `・交保卡 ${+p.free}` : ''}${p.pass ? `・免過路費 ${+p.pass}` : ''}${p.tools.length ? `・道具 ${p.tools.length}` : ''}${NET.role === 'client' && i === ME && NET.pin ? `・重連碼 ${esc(NET.pin)}` : ''}</small>${NET.role === 'host' && p.pin && !p.human && !p.out ? `<small class="flag">斷線・重連碼 ${esc(p.pin)}</small>` : ''}${p.god ? `<small class="flag">${GODS[p.god.k].name}跟著，剩 ${+p.god.left} 回合</small>` : ''}${p.quest ? `<small class="flag">任務<span class="wide">：${questText(p.quest)}</span>，剩 ${+p.quest.left} 回合</small>` : ''}${p.jail ? '<small class="flag">在看守所</small>' : ''}</div><div class="c">${p.out ? '破產' : money(p.cash)}</div>${d && !p.out ? `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString('en-US')} ${esc(p.last.why.join('、'))}</span>` : ''}</div>`; }).join('');
  if (ps !== lastPs) $('ps').innerHTML = lastPs = ps;
  const logKey = `${S.id}/${S.log.length}/${S.log.length && S.log[S.log.length - 1].text}`;
  if (logKey !== lastLog) { lastLog = logKey; $('log').innerHTML = logHtml(S.log); $('log').scrollTop = 1e9; }
  renderSheet();
}
let panelFold = false;
function render() {
  const play = S.phase !== 'lobby', canFold = NET.role === 'host' && (play || tv()), folded = canFold && panelFold;
  if (document.body.classList.contains('lobby') === play) scrollTo(0, 0);
  document.body.className = (play ? 'game' : 'lobby') + (tv() ? ' tv' : '') + (TEST ? ' test' : '') + (folded ? ' fold' : ''); keepAwake();
  $('fold').hidden = !canFold; $('fold').textContent = folded ? '展開面板' : '收合面板'; $('fold').setAttribute('aria-expanded', String(!folded));
  $('pause').hidden = S.phase !== 'play' || NET.role === 'client'; $('pause').textContent = S.paused ? '繼續' : '暫停';
  $('bgm').hidden = play ? NET.role === 'client' && L.tv : !tv();
  $('setup').hidden = $('logo').hidden = play; $('play').hidden = $('round').hidden = $('cam').hidden = $('mute').hidden = $('fx-btn').hidden = $('quit').hidden = !play;
  if (play) { playFx(); renderGame(); } else { $('fx').hidden = true; fxId = null; $('card').hidden = true; closeSheet(); renderLobby(); }
  syncCam(); View.sync(S, ME); playMusic();
}
// 房主的畫面固定看整張地圖（常拿來投影給大家看）；其他人可以切成跟著棋子，單機沒選過就先用跟隨
let camMode = load('cam', ''), camNow = '', dragged = false; View.onHold = v => { dragged = v; labels(); };
const cam = () => NET.role === 'host' ? 'all' : camMode || (NET.role ? 'all' : 'follow');
function syncCam() { if (camNow !== cam() + NET.role) { camNow = cam() + NET.role; View.camera(cam(), !NET.role); labels(); } }
const labels = () => { $('fx-btn').textContent = `特效：${fxOn ? '開' : '關'}`; $('mute').textContent = `音效：${muted ? '關' : '開'}`; $('bgm').textContent = music && blocked ? '點這裡開音樂' : `音樂：${music ? '開' : '關'}`; $('cam').textContent = TEST ? `速度：${speed ? `${speed} 倍` : '最快'}` : NET.role === 'host' ? '看全圖' : dragged ? `回到${cam() === 'all' ? '全景' : '跟隨'}` : `鏡頭：${cam() === 'all' ? '全景' : '跟隨'}`; };
$('fx-btn').onclick = () => { fxOn = !fxOn; save('fx', fxOn ? '1' : ''); View.buddies(fxOn); if (!fxOn) $('fx').hidden = true; labels(); };
$('fold').onclick = () => { panelFold = !panelFold; render(); };
$('mute').onclick = () => { muted = !muted; save('mute', muted ? '1' : ''); labels(); };
// 全螢幕：舊版 iPad 只認 webkit 開頭的名稱；iPhone 的瀏覽器不支援，就不顯示按鈕
const page = document.documentElement, isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
$('full').hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
$('full').onclick = async () => { try { await (isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (page.requestFullscreen || page.webkitRequestFullscreen).call(page)); } catch (e) {} };
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { $('full').textContent = isFull() ? '離開全螢幕' : '全螢幕'; });
$('bgm').onclick = () => { if (music && blocked) return; music = !music; save('bgm', music ? '1' : ''); labels(); playMusic(); };
$('cam').onclick = () => { if (TEST) { speed = { 1: 5, 5: 0, 0: 1 }[speed]; labels(); return schedule(); } if (NET.role === 'host') return View.camera('all'); if (dragged) return View.camera(cam(), !NET.role); camMode = cam() === 'all' ? 'follow' : 'all'; save('cam', camMode); labels(); camNow = ''; syncCam(); };
$('b-land').onclick = () => openSheet('land'); $('b-tool').onclick = () => openSheet('tool'); $('b-bank').onclick = () => openSheet('bank'); $('b-log').onclick = () => openSheet('log'); $('b-auto').onclick = () => send('auto', autoOn() ? 0 : 1);
$('quit').onclick = () => { const c = NET.role === 'client'; if (TEST || (S.phase === 'end' && !c)) return backToLobby(); ask(c ? '要離開嗎？' : '要結束這局嗎？', S.phase === 'end' ? '離開後要重新掃碼才能再加入。' : c ? '你的位子會由電腦接手。' : NET.role ? '所有人都會回到大廳，這局不會保留。' : '會回到大廳，這局不會保留。', c ? '離開' : '結束這局', backToLobby); };
const ready0 = View.ready; View.ready = () => { ready0(); camNow = ''; syncCam(); };
if (TEST) Object.assign($('mode'), { href: './', textContent: '回到一般版（3D）' });
labels(); render();
const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// 掃碼進來：已經有名字就直接加入，沒有就先填名字
if (room.length === 4 && !TEST) { NET.code = room; $('room-in').value = room; if (load('name', '')) netJoin(room); else { error('填好名字再按「加入」'); $('name').focus(); } }
}
