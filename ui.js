{
// ── 共用 ──
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COLORS = ['#34343c', '#b06a2c', '#1f5fd0', '#d98a0c', '#0f8577', '#7a3fd0'], TOKENS = ['黑熊', '珍奶', '藍鵲', '鳳梨', '機車', '天燈'];
const load = (k, d) => { try { return localStorage.getItem('huandao.' + k) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem('huandao.' + k, v); } catch (e) {} };
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 8);
const use = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
let ME = 0, L = { count: 4, limit: 20, names: [] };
let myId = load('id', ''); if (!myId) { myId = Math.random().toString(36).slice(2) + Date.now().toString(36); save('id', myId); }

// ── 音效 ──
let muted = load('mute', '') === '1', ac;
function beep(...notes) {
  if (muted) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    notes.forEach(([f, at, len = 0.09]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); });
  } catch (e) {}
}

// ── 推進遊戲：只有單機或房主會跑 ──
const IDLE = 60000; // 多人時真人這麼久沒動作，由電腦代走，免得整桌卡住
let timer;
function schedule() {
  clearTimeout(timer);
  if (S.phase !== 'play' || NET.role === 'client') return;
  if (needsTick()) timer = setTimeout(() => { tick(); changed(); }, S.step === 'moving' ? 650 + Math.abs(S.steps) * 170 : S.step === 'next' ? 700 : S.step === 'card' ? 2600 : 900);
  else if (NET.conns.size) timer = setTimeout(() => { say(`${cur().name} 太久沒動作，這一步由電腦代走。`); tick(true); changed(); }, IDLE);
}
function changed() { schedule(); netSync(); render(); }
function send(a, t) {
  if (NET.role === 'client') { if (NET.conn && NET.conn.open) NET.conn.send({ k: 'act', a, t }); return; }
  if (act(ME, a, t)) changed();
}

// ── 多人連線：房主的瀏覽器跑遊戲，其他人用 PeerJS（WebRTC）連進來，只送操作、只收狀態 ──
// ponytail: 只有 STUN、沒有 TURN，嚴格的公司／公部門網路可能連不上；要更穩再加 TURN 伺服器
const NET = { role: null, peer: null, conn: null, conns: new Map(), code: '', busy: false };
const PREFIX = 'huandao-room-', link = () => `${location.origin}${location.pathname}?room=${NET.code}`;
const lib = (src, get) => get() ? Promise.resolve(get()) : new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/' + src; s.onload = () => ok(get()); s.onerror = () => no(new Error('load')); document.head.append(s);
});
const loadPeer = () => lib('peerjs@1.5.4/dist/peerjs.min.js', () => window.Peer);
const error = m => { $('err').textContent = m || ''; };

function netReset(msg) {
  const was = NET.role, peer = NET.peer;
  NET.peer = null;
  if (was === 'host') NET.conns.forEach((_, c) => c.open && c.send({ k: 'bye' }));
  if (was === 'client' && NET.conn && NET.conn.open) NET.conn.send({ k: 'bye' });
  setTimeout(() => peer && peer.destroy(), 500); // 晚半秒，讓「再見」送得到
  if (was === 'client') history.replaceState(null, '', location.pathname);
  if (was === 'host') NET.code = '';
  Object.assign(NET, { role: null, conn: null, busy: false }); NET.conns.clear();
  ME = 0; S = { phase: 'lobby' }; clearTimeout(timer); $('qr').innerHTML = '';
  error(msg); render();
}
async function netHost() {
  NET.busy = true; error(); render();
  let Peer; try { Peer = await loadPeer(); } catch (e) { return netReset('載入連線元件失敗，請檢查網路'); }
  const open = left => {
    NET.code = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
    const peer = NET.peer = new Peer(PREFIX + NET.code);
    peer.on('open', () => { Object.assign(NET, { busy: false, role: 'host' }); error(); render(); makeQr(); });
    peer.on('connection', onConnect);
    peer.on('disconnected', () => { if (NET.peer === peer && !peer.destroyed) peer.reconnect(); });
    peer.on('error', e => {
      if (NET.peer !== peer) return;
      if (e.type === 'unavailable-id' && left > 0) { peer.destroy(); return open(left - 1); }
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
  const meta = conn.metadata || {}; conn.uid = String(meta.id || ''); conn.who = cleanName(meta.name);
  conn.on('open', () => {
    conn.lastSeen = Date.now();
    let seat;
    if (S.phase === 'lobby') {
      const taken = new Set(NET.conns.values()); seat = [1, 2, 3, 4, 5].find(i => i < L.count && !taken.has(i));
    } else { // 同一台裝置斷線回來，坐回原位
      seat = S.ps.findIndex(p => conn.uid && p.uid === conn.uid);
      if (seat > 0) {
        NET.conns.forEach((s, c) => { if (s === seat) { NET.conns.delete(c); c.close(); } });
        if (!S.ps[seat].human) { S.ps[seat].human = true; if (S.phase === 'play') say(`${S.ps[seat].name} 回來了。`); }
      } else seat = null;
    }
    if (seat == null) { conn.send({ k: 'full', msg: S.phase === 'lobby' ? '房間滿了，請房主把總人數調高' : '遊戲已經開始，請等這局結束再加入' }); setTimeout(() => conn.close(), 800); return; }
    NET.conns.set(conn, seat); changed();
  });
  conn.on('data', m => {
    conn.lastSeen = Date.now();
    const seat = NET.conns.get(conn);
    if (!m || seat == null) return;
    if (m.k === 'bye') return onLeave(conn);
    if (m.k === 'act' && typeof m.a === 'string' && act(seat, m.a, Number.isInteger(m.t) ? m.t : null)) changed();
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
  const n = Array(L.count).fill(''); n[0] = cleanName($('name').value) || '房主';
  NET.conns.forEach((s, c) => { n[s] = c.who || `玩家 ${s + 1}`; });
  return n;
}
function netSync() {
  if (NET.role !== 'host') return;
  L.names = lobbyNames();
  // 裝置代號是回到座位的憑據，不能傳給別人
  const pub = S.ps ? { ...S, ps: S.ps.map(({ uid, ...p }) => p) } : S;
  NET.conns.forEach((seat, c) => c.open && c.send({ k: 'state', seat, S: pub, L }));
}
async function netJoin(code) {
  if (NET.busy || NET.role) return;
  NET.busy = true; NET.code = code; error(); render();
  let Peer; try { Peer = await loadPeer(); } catch (e) { return netReset('載入連線元件失敗，請檢查網路'); }
  const peer = NET.peer = new Peer();
  setTimeout(() => { if (NET.peer === peer && NET.busy) netReset('連不上房主的裝置。請重新整理再試，或換個網路（例如手機熱點）'); }, 20000);
  peer.on('open', () => {
    const conn = NET.conn = peer.connect(PREFIX + code, { reliable: true, metadata: { id: myId, name: cleanName($('name').value) } });
    let why = '';
    conn.on('open', () => { Object.assign(NET, { busy: false, role: 'client', lastSeen: Date.now() }); history.replaceState(null, '', `?room=${code}`); render(); });
    conn.on('data', m => {
      NET.lastSeen = Date.now();
      if (!m || typeof m !== 'object') return;
      if (m.k === 'bye') return netReset('房主關閉了房間');
      if (m.k === 'full') { why = String(m.msg); return; }
      if (m.k !== 'state' || !m.S || !m.L || !Number.isInteger(m.seat)) return;
      ME = m.seat; S = m.S; L = m.L; render();
    });
    conn.on('close', () => { if (NET.conn === conn) netReset(why || '連線中斷了，按「加入」可以回到原本的座位'); });
  });
  peer.on('error', e => { if (NET.peer === peer) netReset(e.type === 'peer-unavailable' ? `找不到房間 ${code}，請確認代碼` : '連線失敗：' + e.type); });
}
addEventListener('pagehide', () => { if (NET.role === 'client' && NET.conn.open) NET.conn.send({ k: 'bye' }); if (NET.role === 'host') NET.conns.forEach((_, c) => c.open && c.send({ k: 'bye' })); });
addEventListener('beforeunload', e => { if (S.phase === 'play' && NET.role !== 'client') e.preventDefault(); });
// 每 5 秒打招呼；75 秒沒消息才當斷線（背景分頁的計時器可能被放慢到一分鐘一次）
setInterval(() => {
  const now = Date.now();
  if (NET.role === 'host') NET.conns.forEach((_, c) => { if (now - c.lastSeen > 75000) { c.close(); onLeave(c); } else if (c.open) c.send({ k: 'ping' }); });
  if (NET.role === 'client') { if (now - NET.lastSeen > 75000) netReset('連線中斷了，按「加入」可以回到原本的座位'); else if (NET.conn.open) NET.conn.send({ k: 'ping' }); }
}, 5000);

// ── 大廳 ──
const pick = (id, opts, key) => {
  $(id).innerHTML = opts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('');
  $(id).onclick = e => { const v = e.target.dataset.v; if (v == null) return; L[key] = +v; save(key, v); changed(); };
};
pick('count', [2, 3, 4, 5, 6].map(n => [n, `${n} 人`]), 'count');
pick('limit', [[10, '10 輪'], [20, '20 輪'], [0, '剩一人']], 'limit');
L.count = +load('count', 4) || 4; L.limit = +load('limit', 20);
$('name').value = load('name', ''); $('name').oninput = () => { save('name', cleanName($('name').value)); if (NET.role === 'host') changed(); };
$('host').onclick = netHost; $('leave').onclick = () => netReset('');
$('join').onsubmit = e => { e.preventDefault(); const v = $('room-in').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length === 4) netJoin(v); else error('房間代碼是 4 個英數字'); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); $('copy').textContent = '已複製'; } catch (e) { prompt('複製這個連結', link()); } setTimeout(() => { $('copy').textContent = '複製邀請連結'; }, 2000); };
$('go-btn').onclick = start;
function start() {
  const names = lobbyNames(), bots = ['阿福', '小珍', '阿海', '美玉', '大樹', '天天'], uid = {}; let b = 0;
  NET.conns.forEach((s, c) => { uid[s] = c.uid; });
  if (NET.role !== 'host') names[0] = cleanName($('name').value) || '玩家';
  while (names.length < L.count) names.push('');
  newGame(names.map((n, i) => ({ name: n || `${bots[b++]}（電腦）`, human: i === 0 || uid[i] != null })), L.limit);
  S.ps.forEach((p, i) => { if (uid[i]) p.uid = uid[i]; });
  shown = []; beep([523, 0], [659, .1], [784, .2, .2]); changed();
}
function renderLobby() {
  const host = NET.role === 'host', client = NET.role === 'client', most = Math.max(1, ...NET.conns.values()) + 1;
  for (const [id, k] of [['count', 'count'], ['limit', 'limit']]) [...$(id).children].forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === L[k]); b.disabled = client || (id === 'count' && +b.dataset.v < most); });
  $('room').hidden = !NET.role; $('qr').hidden = client; $('code').textContent = NET.code;
  $('copy').hidden = client; $('multi').hidden = !!NET.role; $('name').disabled = client; $('host').disabled = NET.busy;
  $('host').textContent = NET.busy ? '連線中…' : '開房間找朋友玩';
  if (!NET.role && NET.code && !$('room-in').value) $('room-in').value = NET.code;
  const names = host ? lobbyNames() : L.names;
  $('who').textContent = NET.role ? `已入座：${names.filter(Boolean).join('、')}。${client ? '等房主開始遊戲。' : '朋友掃 QR code 或輸入代碼就能加入。'}` : '';
  $('go-btn').hidden = client; $('go-btn').disabled = NET.busy;
  $('go-btn').textContent = host ? '開始遊戲' : '自己跟電腦玩';
}

// ── 棋盤 ──
const at = i => i < 8 ? [8, 8 - i] : i < 15 ? [15 - i, 1] : i < 22 ? [1, i - 13] : [i - 20, 8]; // [列, 欄]，從右下角順時針
const ICON = { go: 'go', luck: 'luck', fate: 'fate', tax: 'tax', jail: 'jail', arrest: 'arrest', rest: 'rest', stop: 'stop' };
const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
$('board').innerHTML = TILES.map((x, i) => { const [r, c] = at(i);
  return `<button class="tile ${x.k === 'land' ? '' : i % 7 ? 'spec' : 'corner'}" data-t="${i}" style="grid-area:${r}/${c};${x.g ? `--g:var(--${x.g})` : ''}">${x.g ? '<span class="band"></span>' : `<svg class="ic" aria-hidden="true"><use href="#${i === 24 ? 'plane' : ICON[x.k]}"/></svg>`}<span class="nm">${x.name}</span>${x.g ? `<span class="pr">${x.price.toLocaleString('en-US')}</span>` : ''}<span class="own" hidden></span></button>`; }).join('')
  + `<div id="mid"><svg aria-hidden="true"><use href="#scene"/></svg><div id="dice"></div><div id="say"><b id="title" aria-live="polite"></b><p id="sub"></p><div id="acts"></div></div></div>`;
$('board').onclick = e => { const a = e.target.closest('[data-a]'), t = e.target.closest('[data-t]'); if (a) onAct(a.dataset.a); else if (t) showDeed(+t.dataset.t); };
function onAct(a) {
  if (a === 'again') return start();
  if (a === 'lobby') return backToLobby();
  send(a);
}
function backToLobby() { if (NET.role === 'client') return netReset(''); S = { phase: 'lobby' }; changed(); }

// 棋子一格一格走到定位
let shown = [], walker;
function stepTokens() {
  let more = false;
  S.ps.forEach((p, i) => {
    if (shown[i] == null) shown[i] = p.pos;
    if (shown[i] === p.pos) return;
    const far = (p.pos - shown[i] + 28) % 28, active = i === S.turn && S.step === 'moving' && S.steps;
    shown[i] = !active ? p.pos : S.steps < 0 ? (shown[i] + 27) % 28 : (shown[i] + 1) % 28;
    if (active && far) beep([440 + shown[i] * 12, 0, .05]);
    if (shown[i] !== p.pos) more = true;
  });
  placeTokens();
  walker = more ? setTimeout(stepTokens, 170) : null;
}
function placeTokens() {
  S.ps.forEach((p, i) => {
    let el = $('tok' + i);
    if (!el) { el = document.createElement('div'); el.id = 'tok' + i; el.className = 'tok'; el.innerHTML = use('t' + i); $('board').append(el); }
    el.hidden = p.out; el.classList.toggle('turn', i === S.turn && S.phase === 'play');
    const mates = S.ps.filter(q => !q.out && shown[q.id] === shown[i]).map(q => q.id), k = mates.indexOf(i), [r, c] = at(shown[i]), one = mates.length === 1;
    el.style.left = `${(c - 1) * 12.5 + (one ? 3 : .2 + (k % 3) * 2.9)}%`; el.style.top = `${(r - 1) * 12.5 + (TILES[shown[i]].g ? 6 - (k > 2 ? 3 : 0) : .3 + (k > 2 ? 3 : 0))}%`; // 地的名字在上面，其他格的名字在下面，都別蓋到
  });
  document.querySelectorAll('.tok').forEach(el => { if (+el.id.slice(3) >= S.ps.length) el.remove(); });
}
function showDeed(t) {
  const x = TILES[t], o = S.own && S.own[t], d = $('deed'), mult = inflation();
  if (!x.price) return;
  const full = o && fullSet(t), n = o ? ownedBy(o.by).filter(y => TILES[y].k === 'stop').length : 1;
  const rows = x.k === 'stop' ? [1, 2, 3].map(k => [`擁有 ${k} 個車站`, rentAt(t, 0, 0, k) * mult, o && n === k]) : LV_NAME.map((nm, lv) => [nm, rentAt(t, lv, full, 0) * mult, o && o.lv === lv]);
  const canSell = o && o.by === ME && S.turn === ME && S.step === 'debt';
  d.style.setProperty('--g', x.g ? `var(--${x.g})` : 'var(--sun)');
  d.innerHTML = `<h2 class="${x.g ? 'w' : ''}">${x.name}</h2><div><p>${x.g ? `${GROUPS[x.g]}・` : ''}地價 ${money(x.price)}${x.cost ? `・蓋一棟 ${money(x.cost)}` : ''}</p><p>${o ? `地主：${esc(S.ps[o.by].name)}${full ? '（集滿同色，過路費加倍）' : ''}` : '還沒有人買'}</p>
    <table>${rows.map(([a, b, now]) => `<tr class="${now ? 'now' : ''}"><td>${a}${now ? '（目前）' : ''}</td><td>${money(b)}</td></tr>`).join('')}</table>
    ${canSell ? `<button class="go" id="sell">${o.lv ? `拆賣一棟，拿回 ${money(x.cost / 2)}` : `賣掉，拿回 ${money(x.price / 2)}`}</button><p>&nbsp;</p>` : ''}<button id="close">關閉</button></div>`;
  d.querySelector('#close').onclick = () => d.close();
  if (canSell) d.querySelector('#sell').onclick = () => { d.close(); send('sell', t); };
  if (!d.open) d.showModal();
}
$('deed').onclick = e => { if (e.target === $('deed')) $('deed').close(); };

// 中央：現在輪到誰、發生什麼事、可以按什麼
function prompt_() {
  const p = cur(), mine = S.turn === ME, x = TILES[p.pos], n = esc(p.name), b = (a, t, go, off) => `<button data-a="${a}" class="${go ? 'go' : ''}" ${off ? 'disabled' : ''}>${t}</button>`;
  if (S.phase === 'end') return [`${esc(S.ps[S.rank[0]].name)} 獲勝！`, S.rank.map((i, k) => `${k + 1}. ${esc(S.ps[i].name)} ${S.ps[i].out ? '破產' : money(worth(i))}`).join('<br>'), NET.role === 'client' ? '' : b('again', '再玩一局', 1) + b('lobby', '回大廳改設定')];
  const last = S.log.filter(l => l.by === S.turn).slice(-1)[0], news = last ? esc(last.text) : '';
  if (S.step === 'card') return [S.card.deck === 'luck' ? '機會' : '命運', CARDS[S.card.deck][S.card.i].t, mine ? b('ok', '知道了', 1) : ''];
  if (!mine) return [`輪到 ${n}`, S.step === 'debt' ? `錢不夠付 ${money(S.debt.amt)}，正在賣地籌錢` : news, ''];
  if (S.step === 'roll' && p.jail) return ['你在看守所', `擲出同點就能出來，第 ${+p.jail} 次機會（共 3 次，第三次沒擲中要付 ${money(BAIL)}）`, b('roll', '擲骰子', 1) + b('bail', `付 ${money(BAIL)} 出來`, 0, p.cash < BAIL) + (p.free ? b('free', '用免費交保卡') : '')];
  if (S.step === 'roll') return [S.doubles ? '同點，再擲一次！' : '輪到你了', '', b('roll', '擲骰子', 1)];
  if (S.step === 'buy') return [`要買${x.name}嗎？`, `地價 ${money(x.price)}，買完剩 ${money(p.cash - x.price)}。別人走到要付你 ${money(inflation() * rentAt(p.pos, 0, false, ownedBy(ME).filter(t => TILES[t].k === 'stop').length + 1))}。`, b('buy', '買下', 1) + b('pass', '不買')];
  if (S.step === 'build') { const o = S.own[p.pos]; return [`${x.name}要${o.lv === MAX_LV - 1 ? '蓋飯店' : '加蓋房子'}嗎？`, `費用 ${money(x.cost)}，過路費 ${money(rentOf(p.pos))} → ${money(inflation() * rentAt(p.pos, o.lv + 1, fullSet(p.pos), 0))}。`, b('build', '蓋', 1) + b('pass', '先不要')]; }
  if (S.step === 'debt') return [`要付 ${money(S.debt.amt)}，還差 ${money(S.debt.amt - p.cash)}`, '點棋盤上你的地，選擇拆房子或賣地。', ''];
  return ['', news, ''];
}
let lastRoll = 0, lastLog = '', lastActs = '', lastTurnKey = '';
function renderGame() {
  if (lastRoll !== S.id + '/' + S.rollN) {
    lastRoll = S.id + '/' + S.rollN;
    $('dice').innerHTML = S.dice.map(d => `<div class="die" role="img" aria-label="${+d}">${Array.from({ length: 9 }, (_, i) => `<i class="${(PIPS[d] || []).includes(i) ? d === 1 || d === 4 ? 'r' : '' : 'n'}"></i>`).join('')}</div>`).join('');
    $('dice').classList.remove('rolling'); void $('dice').offsetWidth;
    if (S.rollN) { $('dice').classList.add('rolling'); beep([200, 0, .04], [260, .08, .04], [220, .16, .04]); }
  }
  document.querySelectorAll('.tile').forEach((el, i) => {
    const o = S.own[i], own = el.querySelector('.own'), band = el.querySelector('.band');
    el.classList.toggle('mine', !!o); own.hidden = !o; if (o) el.style.setProperty('--o', COLORS[o.by]);
    el.classList.toggle('here', S.phase === 'play' && i === cur().pos && ['buy', 'build'].includes(S.step));
    if (band) band.innerHTML = !o ? '' : o.lv === MAX_LV ? '<i class="hs hotel"></i>' : '<i class="hs"></i>'.repeat(Math.max(0, Math.min(3, o.lv)));
    el.setAttribute('aria-label', TILES[i].name + (o ? `，地主 ${S.ps[o.by].name}，${LV_NAME[o.lv]}` : ''));
  });
  const [title, sub, acts] = prompt_();
  $('title').innerHTML = title; $('title').hidden = !title; $('sub').innerHTML = sub;
  if (acts !== lastActs) $('acts').innerHTML = lastActs = acts; // 沒變就不重畫，鍵盤焦點才不會跑掉
  const key = `${S.id}/${S.turns}`; if (key !== lastTurnKey) { lastTurnKey = key; if (S.turn === ME && S.phase === 'play') beep([659, 0], [880, .1, .15]); }
  $('round').textContent = `第 ${Math.min(S.round, S.limit || Infinity)} 輪${S.limit ? `／共 ${S.limit} 輪` : ''}${inflation() > 1 ? `・過路費 ×${inflation()}` : ''}`;
  $('ps').innerHTML = S.ps.map((p, i) => `<div class="pl ${i === S.turn && S.phase === 'play' ? 'turn' : ''} ${p.out ? 'out' : ''}" style="--o:${COLORS[i]}">${use('t' + i)}<div><div class="n">${esc(p.name)}${i === ME ? '（你）' : ''}</div><small>${p.out ? '破產' : `${ownedBy(i).length} 塊地・總資產 ${money(worth(i))}`}${p.jail ? '・在看守所' : ''}${p.free ? `・交保卡 ${+p.free}` : ''}</small></div><div class="c">${p.out ? '' : money(p.cash)}</div></div>`).join('');
  const logKey = `${S.id}/${S.log.length}/${S.log.length && S.log[S.log.length - 1].text}`;
  if (logKey !== lastLog) { lastLog = logKey; $('log').innerHTML = S.log.map(l => `<p style="${l.by != null && COLORS[l.by] ? `--o:${COLORS[l.by]}` : ''}">${esc(l.text)}</p>`).join(''); $('log').scrollTop = 1e9; }
  if (!walker) stepTokens();
}
function render() {
  const play = S.phase !== 'lobby';
  if ($('game').hidden === play) scrollTo(0, 0);
  $('lobby').hidden = play; $('game').hidden = !play;
  if (play) renderGame(); else { clearTimeout(walker); walker = null; shown = []; if ($('deed').open) $('deed').close(); renderLobby(); }
}
const showMute = () => { $('mute').textContent = muted ? '聲音：關' : '聲音：開'; };
$('mute').onclick = () => { muted = !muted; save('mute', muted ? '1' : ''); showMute(); };
$('quit').onclick = () => { if (S.phase === 'end' || confirm(NET.role === 'client' ? '要離開嗎？你的位子會由電腦接手。' : '要結束這局回到大廳嗎？')) backToLobby(); };
showMute(); render();
const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// 掃碼進來：已經有名字就直接加入，沒有就先填名字
if (room.length === 4) { NET.code = room; $('room-in').value = room; if (load('name', '')) netJoin(room); else { error('填好名字再按「加入」'); $('name').focus(); } }
}
