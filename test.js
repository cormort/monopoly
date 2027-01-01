// node test.js：規則檢查＋整局模擬
const E = require('./engine.js'), assert = require('assert');
const start = (n = 3, human = true) => { E.newGame(Array.from({ length: n }, (_, i) => ({ name: 'P' + i, human })), 0); E.S.turn = E.S.first = 0; return E.S; };
const dice = (...d) => { E.rand = () => (d.length ? (d.shift() - 1) / 6 + 0.01 : 0.5); };
const run = () => { while (['moving', 'next'].includes(E.S.step) && E.S.phase === 'play') E.tick(); };
let s;
for (const [id, m] of Object.entries(E.MAPS)) {
  assert(E.useMap(id)); const n = k => m.tiles.filter(x => x.k === k).length;
  assert.deepEqual([m.tiles.length, n('land'), n('stop'), n('luck'), n('fate'), n('tax')], [40, 22, 4, 4, 4, 2], id);
  assert.deepEqual([0, 10, 20, 30].map(i => m.tiles[i].k), ['go', 'jail', 'rest', 'arrest']);
  if (id === 'tw') { const names = new Set(m.tiles.filter(x => x.k === 'land').map(x => x.name)); for (const c of ['臺北', '新北', '桃園', '臺中', '臺南', '高雄', '基隆', '新竹市', '嘉義市', '新竹縣', '苗栗', '彰化', '南投', '雲林', '嘉義縣', '屏東', '宜蘭', '花蓮', '臺東', '澎湖', '金門', '連江']) assert(names.has(c), `台灣地圖缺 ${c}`); }
  m.trips.forEach(([i, txt]) => assert(txt.includes(m.tiles[i].name), txt)); // 卡片說去哪就真的到哪
  assert.equal(Object.keys(m.groups).length, 6, id);
  for (const g of 'ABCDEF') assert(m.groups[g] && m.tiles.some(x => x.g === g));
  assert.deepEqual('ABCDEF'.split('').map(g => m.tiles.filter(x => x.g === g).length), [3, 3, 4, 4, 4, 4], id);
  for (const d of ['luck', 'fate']) E.CARDS[d].forEach((_, i) => assert(E.cardText(d, i)));
}
assert(!E.useMap('mars') && !E.useMap('constructor')); E.useMap('tw');
// 買地、收過路費、集滿同色加倍
s = start(); dice(1, 2); assert(!E.act(1, 'roll'), '沒輪到不能擲'); E.act(0, 'roll'); run(); assert.equal(s.step, 'buy'); E.act(0, 'buy');
assert.equal(s.own[3].by, 0); assert.equal(s.ps[0].cash, 14300); run(); assert.equal(s.turn, 1);
dice(2, 1); E.act(1, 'roll'); run(); assert.equal(s.ps[1].cash, 14930); assert.equal(s.ps[0].cash, 14370);
s.own[1] = { by: 0, lv: 0 }; s.own[4] = { by: 0, lv: 0 }; assert.equal(E.rentOf(3), 110);
// 經過起點領錢；停在自己的地可以蓋
s = start(); s.ps[0].pos = 39; s.own[3] = { by: 0, lv: 0 }; dice(1, 3); E.act(0, 'roll'); run(); assert.equal(s.ps[0].cash, 17000); assert.equal(s.step, 'build'); E.act(0, 'build'); assert.equal(s.own[3].lv, 1);
// 同點再擲；三次同點進看守所
s = start(); dice(2, 2); E.act(0, 'roll'); run(); E.act(0, 'pass'); E.act(1, 'nobid'); E.act(2, 'nobid'); run(); assert.equal(s.turn, 0); assert(s.doubles === 1);
s.doubles = 2; dice(1, 1); E.act(0, 'roll'); assert.equal(s.ps[0].jail, 1); assert.equal(s.ps[0].pos, 10); run(); assert.equal(s.turn, 1);
// 看守所：擲同點出來但不再擲；第三次失敗強制付錢
s.turn = 0; s.step = 'roll'; dice(3, 3); E.act(0, 'roll'); assert.equal(s.ps[0].jail, 0); assert(!s.again);
s = start(); Object.assign(s.ps[0], { pos: 10, jail: 3 }); dice(1, 2); E.act(0, 'roll'); assert.equal(s.ps[0].cash, 14500); assert.equal(s.ps[0].pos, 13);
// 欠錢要籌；籌到夠就自動付清，帳也對得上
s = start(); s.own[39] = { by: 1, lv: 4 }; s.own[36] = { by: 0, lv: 2 }; Object.assign(s.ps[0], { pos: 36, cash: 6400 }); dice(1, 2); E.act(0, 'roll'); run();
assert.equal(s.step, 'debt'); assert.equal(s.debt.amt, 8000); E.act(0, 'down', 39); E.act(0, 'roll'); assert.equal(s.ps[0].cash, 6400, '不能動別人的、也不能先擲骰'); E.act(0, 'down', 36); assert.equal(s.ps[0].cash, 7200); E.act(0, 'down', 36); assert.equal(s.step, 'next'); assert.equal(s.ps[0].cash, 0); assert.equal(s.ps[1].cash, 23000);
assert.equal(s.ps[0].book.rentOut, -8000); assert.equal(s.ps[1].book.rentIn, 8000); assert.equal(s.ps[0].book.sale, 1600);
// 存款、貸款也能拿來付
s = start(); s.own[39] = { by: 1, lv: 4 }; Object.assign(s.ps[0], { pos: 36, cash: 1000, save: 5000 }); dice(1, 2); E.act(0, 'roll'); run(); assert.equal(s.step, 'debt'); E.act(0, 'take', 5000); E.act(0, 'borrow', 9000); assert.equal(s.ps[0].cash, 6000, '超過額度不能借'); E.act(0, 'borrow', 5000); assert.equal(s.step, 'next'); assert.equal(s.ps[0].loan, 5000);
// 全部籌了也不夠就破產，地放回市場；只剩一人就結束
s = start(2); s.own[39] = { by: 1, lv: 4 }; s.own[1] = { by: 0, lv: 0 }; Object.assign(s.ps[0], { pos: 36, cash: 100, loan: 1000, tools: [0], free: 1, god: { k: 'luck', left: 4 } }); dice(1, 2); E.act(0, 'roll'); run();
assert(s.ps[0].out); assert(!s.own[1]); assert.equal(s.phase, 'end'); assert.equal(s.rank[0], 1); assert.equal(s.ps[1].cash, 15000 + 100 + 7000 + 420);
assert.deepEqual([s.ps[0].tools, s.ps[0].free, s.ps[0].god], [[], 0, null], '破產也要清掉道具、卡片和神明');
// 銀行：利息在經過起點時算；亂填的金額不理
s = start(); E.act(0, 'save', 10000); for (const n of [-5, 0, 99999, null, NaN]) for (const a of ['save', 'take', 'borrow', 'repay']) E.act(0, a, n); assert.equal(s.ps[0].cash, 5000); assert.equal(s.ps[0].save, 10000); E.act(0, 'borrow', 3000); E.act(1, 'borrow', 3000); assert.equal(s.ps[1].loan, 0, '不是你的回合');
assert.equal(E.worth(0), 15000); s.ps[0].pos = 39; dice(1, 3); E.act(0, 'roll'); assert.equal(s.ps[0].save, 10500); assert.equal(s.ps[0].cash, 8000 + 2000 - 300); assert.equal(s.ps[0].book.interest, 200);
s = start(); Object.assign(s.ps[0], { save: 90000, pos: 39 }); dice(1, 3); E.act(0, 'roll'); assert.equal(s.ps[0].save, 91000, '利息有上限');
s = start(); Object.assign(s.ps[0], { loan: 100000, cash: 0, pos: 39 }); dice(1, 3); E.act(0, 'roll'); assert.equal(s.ps[0].loan, 110000, '付不出利息就併入貸款');
// 典當：沒有過路費；贖回；賣給銀行
s = start(); s.own[3] = { by: 0, lv: 0 }; E.act(0, 'pawn', 3); assert.equal(s.ps[0].cash, 15350); assert.equal(E.rentOf(3), 0); assert.equal(E.worth(0), 15700); E.act(0, 'pawn', 3); assert.equal(s.ps[0].cash, 15350); E.act(0, 'redeem', 3); assert.equal(s.ps[0].cash, 14965); E.act(0, 'drop', 3); assert.equal(s.ps[0].cash, 15455); assert(!s.own[3]);
// 集滿同色才能遠端加蓋，一回合一棟
s = start(); s.own[1] = { by: 0, lv: 0 }; E.act(0, 'up', 1); assert.equal(s.own[1].lv, 0); s.own[3] = { by: 0, lv: 0 }; E.act(0, 'up', 1); assert.equal(s.own[1].lv, 0); s.own[4] = { by: 0, lv: 0 }; E.act(0, 'up', 1); E.act(0, 'up', 3); assert.deepEqual([s.own[1].lv, s.own[3].lv], [1, 0]);
// 收購：輪到地主決定，其他人不能代答；一回合一次
s = start(); s.own[3] = { by: 1, lv: 1 }; E.act(0, 'offer', 103); assert.equal(s.step, 'offer'); assert(!E.act(0, 'yes')); assert(!E.act(2, 'yes')); E.act(1, 'yes'); assert.equal(s.own[3].by, 0); assert.equal(s.ps[0].cash, 13425); assert.equal(s.ps[1].cash, 16575); assert.equal(s.step, 'roll');
s.own[1] = { by: 1, lv: 0 }; E.act(0, 'offer', 1); assert.equal(s.step, 'roll'); for (const n of [null, 999, -3, 2, 301]) { s.offered = false; E.act(0, 'offer', n); assert.equal(s.step, 'roll'); }
// 免付過路費卡
s = start(); s.own[39] = { by: 1, lv: 4 }; Object.assign(s.ps[0], { pos: 36, pass: 1 }); dice(1, 2); E.act(0, 'roll'); run(); assert.equal(s.ps[0].cash, 15000); assert.equal(s.ps[0].pass, 0);
// 道具卡：沒有的卡、亂填的對象都不理；一回合一張
s = start(); E.act(0, 'use', 0 + 50); assert(!s.blocks[5]); s.ps[0].tools = [0, 1, 2, 3, 4, 5]; s.own[3] = { by: 1, lv: 3 };
for (const n of [null, -1, NaN, 999990, 0 + 10 * 40, 1 + 10 * 5, 2, 4, 4 + 90, 5, 5 + 130]) E.act(0, 'use', n); assert.equal(s.ps[0].tools.length, 6, '無效的用法不會把卡用掉');
E.act(0, 'use', 0 + 10 * 2); assert(s.blocks[2]); E.act(0, 'use', 1 + 10 * 3); assert.equal(s.own[3].lv, 3, '一回合一張'); s.used = false; E.act(0, 'use', 1 + 10 * 3); assert.equal(s.own[3].lv, 2, '怪獸只拆一棟');
s.used = false; E.act(0, 'use', 4 + 10); assert.equal(s.ps[1].pos, 10); s.used = false; s.ps[2].cash = 0; E.act(0, 'use', 3); assert.equal(s.ps[2].cash, 10000);
dice(2, 3); E.act(0, 'roll'); assert.equal(s.ps[0].pos, 2, '被路障攔下'); assert.equal(s.steps, 2); assert(!s.blocks[2]);
s = start(); s.ps[0].tools = [2]; s.ps[0].pos = 3; s.own[3] = { by: 1, lv: 1 }; E.act(0, 'use', 2); assert.equal(s.own[3].by, 0); assert.equal(s.ps[0].cash, 13950); assert.equal(s.ps[1].cash, 16050);
s = start(); s.ps[0].tools = [2]; s.ps[0].pos = 3; s.own[3] = { by: 1, lv: 1, pawn: true };
E.act(0, 'use', 2); assert.equal(s.own[3].by, 1); assert.equal(s.ps[0].tools.length, 1, '典當中的地不能用購地卡');
s.own[3].pawn = false; assert(E.act(0, 'use', 2)); assert.equal(s.own[3].by, 0); assert.equal(s.own[3].lv, 1);
s = start(); s.ps[0].tools = [5]; E.act(0, 'use', 5 + 10 * 9); assert.equal(s.ps[0].pos, 9); assert(!s.again); assert.equal(s.step, 'moving');
// 操作參數必須是安全整數；字串、小數不能讓現金或存款變成非整數
s = start(); assert(!E.act(0, 'save', '100')); assert(!E.act(0, 'save', 1.5)); assert(!E.act(0, 'offer', '103')); assert(!E.act(0, 'use', '2')); assert.equal(s.ps[0].cash, 15000); assert.equal(s.ps[0].save, 0);
// 神明：經過就跟著走；財神半價、窮神兩倍、衰神不能買、福神多一棟、4 回合後離開
s = start(); s.god = { k: 'rich', t: 2 }; s.own[3] = { by: 1, lv: 4 }; dice(1, 2); E.act(0, 'roll'); run(); assert.equal(s.ps[0].cash, 15000 + 1000 - 700); assert(!s.god);
s.turn = 0; s.step = 'next'; s.ps[0].god.left = 1; E.tick(); assert.equal(s.ps[0].god, null);
s = start(); s.god = { k: 'poor', t: 2 }; s.own[3] = { by: 1, lv: 4 }; dice(1, 2); E.act(0, 'roll'); run(); assert.equal(s.ps[0].cash, 15000 - 600 - 2800);
s = start(); s.god = { k: 'bad', t: 2 }; s.ps[0].tools = [1]; dice(1, 2); E.act(0, 'roll'); E.tick(); assert.equal(s.step, 'bid', '衰神纏著買不了，改成拍賣'); assert.equal(s.ps[0].tools.length, 0);
s = start(); s.god = { k: 'luck', t: 2 }; s.own[3] = { by: 0, lv: 0 }; dice(1, 2); E.act(0, 'roll'); E.tick(); E.act(0, 'build'); assert.equal(s.own[3].lv, 2); assert.equal(s.ps[0].cash, 14650); assert.equal(s.ps[0].tools.length, 1);
// 衰神也不能靠卡片免費加蓋
{ const houseCard = E.CARDS.luck.findIndex(c => c.house); s = start(); s.own[3] = { by: 0, lv: 0, pawn: false }; s.ps[0].god = { k: 'bad', left: 4 }; s.step = 'card'; s.card = { deck: 'luck', i: houseCard }; E.act(0, 'ok'); assert.equal(s.own[3].lv, 0); s = start(); s.own[3] = { by: 0, lv: 0, pawn: false }; s.step = 'card'; s.card = { deck: 'luck', i: houseCard }; E.act(0, 'ok'); assert.equal(s.own[3].lv, 1); }
// 三種骰子：走的格數等於點數；一顆和 12 面沒有同點；看守所裡一律兩顆；亂填的當兩顆
for (const [kind, len, r, n] of [[1, 1, .99, 6], [1, 1, 0, 1], [12, 1, .99, 12], [12, 1, 0, 1], [2, 2, .99, 12], [undefined, 2, 0, 2], [null, 2, 0, 2], [7, 2, 0, 2]]) { s = start(); E.rand = () => r; E.act(0, 'roll', kind); assert.deepEqual([s.dice.length, s.ps[0].pos, s.again], [len, n, len === 2], `骰子 ${kind}`); assert.equal(s.dice.reduce((a, b) => a + b), n); }
for (const k of [1, 12]) { s = start(); Object.assign(s.ps[0], { pos: 10, jail: 1 }); dice(3, 3); E.act(0, 'roll', k); assert.deepEqual([s.die, s.ps[0].jail, s.ps[0].pos], [2, 0, 16]); }
// 遙控骰子：只能選 2 到 12 步，骰子點數、走的格數都要一樣
for (let x = 0; x <= 13; x++) { s = start(); s.ps[0].tools = [5]; E.act(0, 'use', 5 + 10 * x); const ok = x >= 2 && x <= 12; assert.deepEqual([s.ps[0].pos, s.ps[0].tools.length], ok ? [x, 0] : [0, 1], `${x} 步`); if (ok) assert(s.dice[0] + s.dice[1] === x && s.dice.every(d => d >= 1 && d <= 6), `${x} 步的骰子`); }
// 衰神也不能出價收購或使用購地卡
s = start(); s.ps[0].god = { k: 'bad', left: 4 }; s.own[3] = { by: 1, lv: 0, pawn: false }; E.act(0, 'offer', 103); assert.equal(s.offer, null); assert.equal(s.step, 'roll');
s = start(); s.ps[0].god = { k: 'bad', left: 4 }; s.ps[0].pos = 3; s.ps[0].tools = [2]; s.own[3] = { by: 1, lv: 0, pawn: false }; E.act(0, 'use', 2); assert.equal(s.own[3].by, 1); assert.equal(s.ps[0].tools.length, 1);
// 所有非角落格都被佔用或放路障時，神明不要硬挑不存在的格子而當掉
s = start(2); Object.assign(s, { turn: 1, first: 0, step: 'next', round: 3 }); s.ps[0].pos = 1; s.ps[1].pos = 2;
for (let i = 1; i < E.SIZE; i++) if (i % E.SIDE && i !== 1 && i !== 2) s.blocks[i] = true;
{ const seq = [0.5, 0.9]; E.rand = () => seq.shift() ?? 0.9; E.tick(); assert.equal(s.god, null); assert.equal(s.round, 4); } dice();
// 同一種神明一次只有一位：玩家身上有的不會再出現在路上，四種都有人跟就不出現；路上的神明待滿 4 輪離開
{ const round = () => { Object.assign(s, { turn: s.ps.length - 1, first: 0, step: 'next' }); E.tick(); };
  for (let r = 0; r < 1; r += .05) { s = start(); s.round = 3; s.ps[0].god = { k: 'rich', left: 4 }; s.ps[1].god = { k: 'bad', left: 4 }; const seq = [.5, r]; E.rand = () => seq.shift() ?? .5; round(); assert(['luck', 'poor'].includes(s.god.k)); }
  s = start(5); s.round = 3; ['rich', 'luck', 'poor', 'bad'].forEach((k, i) => { s.ps[i].god = { k, left: 4 }; }); E.rand = () => .5; round(); assert.equal(s.god, null);
  s = start(); s.round = 3; E.rand = () => .5; round(); for (let i = 0; i < 3; i++) { round(); assert(s.god, `第 ${i + 2} 輪還在`); } round(); assert.equal(s.god, null); } dice();
// 每塊地都有景點名稱，模型也真的在 board.glb 裡
{ const b = require('fs').readFileSync(__dirname + '/models/board.glb'), names = new Set(JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).nodes.map(n => n.name)); for (const m of Object.values(E.MAPS)) for (const x of m.tiles) if (x.k === 'land') assert(x.sight && names.has(x.mark), `${x.name} 缺景點模型 ${x.mark}`); }
// 每張地圖都有自己的配樂，也都列在離線快取裡
{ const fs = require('fs'), sw = fs.readFileSync(__dirname + '/sw.js', 'utf8'); for (const id of Object.keys(E.MAPS)) assert(fs.existsSync(`${__dirname}/audio/${id}.mp3`) && sw.includes(`./audio/${id}.mp3`), `${id} 缺配樂`); }
// 離線快取：Three.js 版本要和 index.html 一致；音檔只要求一段時要回 206
{ const fs = require('fs'), sw = fs.readFileSync(__dirname + '/sw.js', 'utf8'), ver = t => t.match(/three@[\d.]+/)[0], ctx = { self: { addEventListener() {}, location: {} }, Response, Request, Set, URL };
  assert.equal(ver(sw), ver(fs.readFileSync(__dirname + '/index.html', 'utf8'))); require('vm').runInNewContext(sw, ctx);
  const get = async r => { const x = await ctx.ranged(new Request('http://x/', { headers: r ? { range: r } : {} }), new Response('0123456789')); return [x.status, await x.text(), x.headers.get('content-range')]; };
  (async () => { for (const [r, want] of [['', [200, '0123456789', null]], ['bytes=0-1', [206, '01', 'bytes 0-1/10']], ['bytes=7-', [206, '789', 'bytes 7-9/10']], ['bytes=-3', [206, '789', 'bytes 7-9/10']], ['bytes=8-99', [206, '89', 'bytes 8-9/10']], ['bytes=10-', [416, '', 'bytes */10']]]) assert.deepEqual(await get(r), want, r); })(); }
// 電腦想集滿同色：先出 1.5 倍，被拒絕後隔幾輪加到 2 倍，現金不夠會先領存款
s = start(2, false); s.round = 9; s.own = { 1: { by: 0, lv: 0 }, 4: { by: 0, lv: 0 }, 3: { by: 1, lv: 0 } }; s.ps[0].cash = 4500; E.tick(); assert.equal(s.offer.price, 1050);
s = start(2, false); s.ps[0].pos = 3; s.ps[0].tools = [2]; s.ps[0].cash = 5000; s.own[3] = { by: 1, lv: 0, pawn: true }; dice(1, 2); E.tick(); assert.equal(s.step, 'moving'); assert.equal(s.ps[0].tools.length, 1);
s = start(2, false); s.round = 9; s.own = { 1: { by: 0, lv: 0 }, 4: { by: 0, lv: 0 }, 3: { by: 1, lv: 0 } }; s.ps[0].cash = 4500; s.ps[0].god = { k: 'bad', left: 4 }; dice(1, 2); E.tick(); assert.equal(s.offer, null); assert.equal(s.step, 'moving');
s = start(2, false); s.round = 9; s.own = { 1: { by: 0, lv: 0 }, 4: { by: 0, lv: 0 }, 3: { by: 1, lv: 0 } }; s.refused = { 3: 2 }; s.ps[0].cash = 1300; s.ps[0].save = 4000; E.tick(); assert.equal(s.ps[0].cash, 1400); E.tick(); assert.equal(s.offer.price, 1400); E.tick(); assert.equal(s.own[3].by, 0);
// 不管誰先走，每一輪大家都剛好走一次（不然先走的人會多一回合）
for (let first = 0; first < 3; first++) { s = start(); s.turn = s.first = first; s.limit = 2; const n = [0, 0, 0]; while (s.phase === 'play') { n[s.turn]++; s.step = 'next'; E.tick(); } assert.deepEqual(n, [2, 2, 2], `${first} 號先走`); }
// 每輪起點的人出局後，還是要能換下一位當起點；否則輪數、物價和上限都會卡住
s = start(3); s.limit = 2; s.turn = s.first = 0; s.step = 'next'; s.ps[0].out = true; E.tick(); assert.equal(s.first, 1); assert.equal(s.turn, 1); assert.equal(s.round, 2);
s.step = 'next'; E.tick(); s.step = 'next'; E.tick(); assert.equal(s.phase, 'end'); assert.equal(s.round, 2);
// 有輪數上限時，一次最多付 8,000 元（跟著窮神也一樣）；玩到剩一人沒有上限
for (const m of Object.keys(E.MAPS)) { E.newGame([{ name: 'a' }, { name: 'b' }], 20, m); E.S.round = 20; E.TILES.forEach((x, t) => { if (x.price) E.S.own[t] = { by: 0, lv: x.cost ? 4 : 0 }; }); const top = Math.max(...Object.keys(E.S.own).map(E.rentOf)); assert.equal(top, 8000, m); E.S.limit = 0; assert.equal(Math.max(...Object.keys(E.S.own).map(E.rentOf)), 24000); }
E.useMap('tw'); s = start(); Object.assign(s, { limit: 20, round: 20 }); s.own[39] = { by: 1, lv: 4 }; s.own[36] = { by: 1, lv: 0 }; Object.assign(s.ps[0], { pos: 36, god: { k: 'poor', left: 3 } }); dice(1, 2); E.act(0, 'roll'); run(); assert.equal(s.ps[0].cash, 7000);
// 車站不跟著物價漲
s = start(); s.own[5] = { by: 1, lv: 0 }; s.own[4] = { by: 1, lv: 1 }; const st0 = E.rentOf(5), ld0 = E.rentOf(4); s.round = 16; assert.equal(st0, 500); assert.equal(E.rentOf(5), 500); assert.equal(E.rentOf(4), ld0 * 2);
// 用卡片會留下特效資料給每個人的畫面
s = start(); s.ps[0].tools = [4, 0]; E.act(0, 'use', 4 + 10); assert.deepEqual(s.fx, { n: 1, k: 4, by: 0, t: 10, to: 1 }); E.act(0, 'use', 0 + 10 * 5); assert.equal(s.fx.n, 1, '沒用成就不放特效'); s.used = false; E.act(0, 'use', 0 + 10 * 5); assert.deepEqual(s.fx, { n: 2, k: 0, by: 0, t: 5, to: -1 });
// 物價上漲
s = start(); for (const [r, x] of [[10, 1], [11, 1.5], [15, 1.5], [16, 2]]) { s.round = r; assert.equal(E.inflation(), x); }
s = start(); Object.assign(s, { limit: 20, round: 20, turn: 2, step: 'next' }); E.tick(); assert.equal(s.phase, 'end'); assert(!s.log.some(l => /物價/.test(l.text)), '結束了就別再說漲價'); assert.equal(s.round, 20, '結束畫面停在最後一輪，過路費倍率才不會跳成下一級');
// 每張卡都跑一次
for (const deck of ['luck', 'fate']) E.CARDS[deck].forEach((c, i) => { s = start(); E.rand = () => 0.4; s.own[1] = { by: 0, lv: 2 }; s.ps[0].pos = deck === 'luck' ? 10 : 2; s.step = 'card'; s.card = { deck, i }; const tot = s.ps.reduce((a, p) => a + p.cash, 0);
  E.act(0, 'ok'); if (c.allTax) assert.equal(tot, 45000), assert.equal(s.ps.reduce((a, p) => a + p.cash, 0), 40500); else if (c.each || c.gap) assert.equal(s.ps.reduce((a, p) => a + p.cash, 0), tot, c.t); else if (c.cash) assert.equal(s.ps[0].cash, 15000 + c.cash); assert(['next', 'moving'].includes(s.step), c.t); });
// 新事件的效果
{ const card = (k, v, set) => { for (const deck of ['luck', 'fate']) { const i = E.CARDS[deck].findIndex(c => c[k] === v); if (i < 0) continue; s = start(); E.rand = () => 0; s.ps[0].pos = 7; set?.(); s.step = 'card'; s.card = { deck, i }; E.act(0, 'ok'); return s.ps; } assert.fail(k); };
  const lands = () => { s.own[1] = { by: 0, lv: 0 }; s.own[3] = { by: 0, lv: 0 }; s.own[4] = { by: 1, lv: 0 }; };
  assert.equal(card('perLand', 200, lands)[0].cash, 15400); assert.equal(card('perLand', -150, lands)[0].cash, 14700); assert.equal(card('perLand', -150)[0].cash, 15000);
  card('perLand', -150, () => { lands(); s.ps[0].cash = 100; }); assert.equal(s.step, 'debt', '錢不夠要籌錢');
  assert.deepEqual(card('allCash', 1000, () => { s.ps[2].out = true; }).map(p => p.cash), [16000, 16000, 15000]);
  assert.equal(card('loanPct', 20, () => { s.ps[0].loan = 5000; })[0].loan, 4000);
  for (const [k, d] of [['rich', 1000], ['poor', -600], ['luck', 0], ['bad', 0]]) { const p = card('god', k, () => { s.god = { k: 'rich', t: 20 }; s.ps[1].god = { k, left: 2 }; })[0]; assert.deepEqual([p.god, p.cash, s.god && s.god.t, s.ps[1].god], [{ k, left: 4 }, 15000 + d, k === 'rich' ? null : 20, null]); }
  assert.deepEqual(card('swap', 1, () => { s.ps[1].jail = 1; s.ps[1].pos = 30; s.ps[2].pos = 12; }).map(p => p.pos), [12, 30, 7]); assert.equal(s.step, 'next');
  card('swap', 1, () => { s.ps[1].jail = s.ps[2].jail = 1; }); assert.equal(s.ps[0].pos, 7);
  assert.deepEqual(card('steal', 1, () => { s.ps[1].tools = [4]; }).map(p => p.tools), [[4], [], []]); assert.deepEqual(card('steal', 1, () => { s.ps[0].tools = [0, 0, 0, 0, 0]; s.ps[1].tools = [4]; })[1].tools, [4]);
  card('again', 1); E.tick(); assert.deepEqual([s.turn, s.step], [0, 'roll']);
  assert.deepEqual(card('amnesty', 1, () => { s.ps[2].jail = 2; }).map(p => p.jail), [0, 0, 0]); assert.equal(card('back', -3)[0].pos, 10); }
// 全電腦整局：現金不會變負、會分出勝負
E.rand = Math.random;
for (const map of Object.keys(E.MAPS)) for (const n of map === 'tw' ? [2, 3, 4, 6] : [4]) { E.useMap(map); const R = [];
  let open = 0; const N = 150; let offers = 0, loans = 0; for (let g = 0; g < N; g++) { s = start(n, false); let k = 0; while (s.phase === 'play' && k++ < 60000) { E.tick(); const gods = [s.god, ...s.ps.map(p => p.god)].filter(Boolean).map(g => g.k); assert.equal(new Set(gods).size, gods.length, '同一種神明只能有一位'); s.ps.forEach(p => assert(p.cash >= 0 && p.save >= 0 && p.loan >= 0 && Number.isInteger(p.cash + p.save + p.loan), JSON.stringify(p))); } if (s.phase === 'play') open++; if (s.log.some(l => /成交/.test(l.text))) offers++; if (s.log.some(l => /借了/.test(l.text))) loans++; R.push(s.round); }
  assert.equal(open, 0); R.sort((a, b) => a - b); console.log(`${E.MAPS[map].name} ${n} 人：輪數中位 ${R[N / 2]}，九成在 ${R[N * .9]} 輪內，沒分出勝負 ${open}/${N}；最後 120 則紀錄裡有成交的 ${offers} 局、有貸款的 ${loans} 局`); }
// 電腦用道具卡：聰明的用遙控骰子躲開前面的飯店，普通的只拿來搶好地；簡單的亂用，但不會卡住
{ const run = q => { s = start(2, false); s.ps[0].iq = q; E.rand = () => 0.5; s.round = 9; s.ps[0].cash = 5000; s.ps[0].tools = [5]; E.TILES.forEach((x, i) => { if (x.price) s.own[i] = { by: 1, lv: x.cost ? 4 : 0 }; }); E.tick(); return s.ps[0].tools.length; }; assert.equal(run(2), 0); assert.equal(run(1), 1); E.rand = Math.random; }
// 簡單、普通的電腦：空地還多時留 10,000 現金、不到 4,500 就先領存款；空地剩 6 塊以下照舊
for (const [iq, cash, save, sold, want] of [[1, 15000, 0, 0, [10000, 5000]], [1, 4400, 9000, 0, [9400, 4000]], [0, 4400, 3000, 0, [7400, 0]], [1, 4400, 9000, 20, [4400, 9000]], [1, 15000, 0, 20, [6000, 9000]], [2, 15000, 0, 0, [6000, 9000]]]) {
  s = start(2, false); E.rand = () => .9; E.TILES.map((x, i) => i).filter(i => E.TILES[i].price).slice(0, sold).forEach(i => { s.own[i] = { by: 1, lv: 0 }; }); Object.assign(s.ps[0], { iq, cash, save }); E.tick(); assert.deepEqual([s.ps[0].cash, s.ps[0].save], want, `智商 ${iq}、現金 ${cash}、賣掉 ${sold} 塊`); } E.rand = Math.random;
// 聰明的缺現金時先領存款，沒有存款才借錢
for (const [save, want] of [[9000, [7000, 4000, 0]], [0, [7000, 0, 5000]]]) { s = start(2, false); Object.assign(s.ps[0], { iq: 2, cash: 2000, save }); E.tick(); assert.deepEqual([s.ps[0].cash, s.ps[0].save, s.ps[0].loan], want); }
// 每種智商配每種個性都玩得完（不會卡在借了又還、存了又領），聰明的贏普通的、普通的贏簡單的
{ const play = (seats, limit) => { E.newGame(seats.map(([iq, mood]) => ({ name: 'x', human: false, iq, mood })), limit); s = E.S; for (let k = 0; s.phase === 'play' && k < 60000; k++) E.tick(); assert.equal(s.phase, 'end', JSON.stringify(seats)); return s.rank[0]; };
  for (const q of [0, 1, 2]) E.MOODS.forEach((_, m) => { for (let g = 0; g < 12; g++) play([[q, m], [2, g % 5], [g % 3, 0], [q, m]], g % 2 ? 0 : 20); });
  for (const hi of [1, 2]) { let win = 0; for (let g = 0; g < 100; g++) win += play([[hi, 0], [hi - 1, 0], [hi, 0], [hi - 1, 0]], 0) % 2 === 0; assert(win > 60, `智商 ${hi} 只贏 ${win}%`); } }
// 暫停中誰都不能操作，繼續後照常
s = start(); s.paused = true; assert(!E.act(0, 'roll')); assert.equal(s.step, 'roll'); s.paused = false; assert(E.act(0, 'roll'));
// 電腦代玩：不用輪到自己就能開關；開著時電腦幫真人走，關掉就停下來等；電腦、出局的人和亂填的座位不能開
s = start(3); assert(E.act(1, 'auto', 1)); assert(!E.act(1, 'auto', 1), '已經開了'); assert(!E.needsTick()); assert(E.act(0, 'auto', 1)); assert(E.needsTick()); { const n = s.rollN; for (let k = 0; k < 5; k++) E.tick(); assert(s.rollN > n, '電腦要幫他擲骰'); }
s = start(3); E.act(0, 'auto', 1); E.act(0, 'auto', 0); { const n = s.rollN; assert(!E.needsTick()); E.tick(); assert.equal(s.rollN, n); }
s.ps[1].out = true; s.ps[2].human = false; for (const i of [-1, 1, 2, 9]) assert(!E.act(i, 'auto', 1));
s = start(3); s.ps.forEach((_, i) => E.act(i, 'auto', 1)); for (let k = 0; s.phase === 'play' && k < 60000; k++) E.tick(); assert.equal(s.phase, 'end');
// 狀態列的增減和原因：每一步都要和現金實際的變動對得上，而且說得出原因
s = start(); dice(1, 2); E.act(0, 'roll'); run(); E.act(0, 'buy'); assert.deepEqual([s.ps[0].last.d, s.ps[0].last.why], [-700, ['買' + E.TILES[3].name]]);
run(); dice(2, 1); E.act(1, 'roll'); run(); for (const [i, d] of [[1, -70], [0, 70]]) assert.deepEqual([s.ps[i].last.d, s.ps[i].last.why], [d, [E.TILES[3].name + '過路費']]);
E.rand = Math.random; for (const m of Object.keys(E.MAPS)) { E.useMap(m); for (let g = 0; g < 8; g++) { s = start(4, false); for (let k = 0; s.phase === 'play' && k < 60000; k++) { const was = s.ps.map(p => p.cash); E.tick(); s.ps.forEach((p, i) => { if (p.out) return; const l = p.last && p.last.k === s.mv ? p.last : { d: 0, why: [] }; assert.equal(p.cash - was[i], l.d, JSON.stringify(l)); assert(l.why.every(w => typeof w === 'string' && w && w.length <= 12 && !/undefined/.test(w)), JSON.stringify(l)); }); } } }
// 拍賣：不買的地其他人各暗中出一次價，最高的買走；同價時下一個輪到的人優先
{ const auction = n => { s = start(n); dice(1, 2); E.act(0, 'roll'); run(); E.act(0, 'pass'); assert.equal(s.step, 'bid'); return s; };
  auction(4); assert(!E.act(0, 'bid', 5), '不買的人不能出價'); assert(!E.act(2, 'bid', 5), '還沒輪到'); for (const k of [null, 0, 6, -1]) { E.act(1, 'bid', k); assert.equal(s.auction.left[0], 1); }
  E.act(1, 'bid', 2); E.act(2, 'bid', 4); E.act(3, 'bid', 4); assert.equal(s.step, 'next'); assert.equal(s.own[3].by, 2); assert.deepEqual(s.ps.map(p => p.cash), [15000, 15000, 14230, 15000]); assert.equal(s.auction, null); run(); assert.equal(s.turn, 1, '拍賣完照原本順序');
  auction(3); E.act(1, 'nobid'); E.act(2, 'nobid'); assert(!s.own[3]); assert.equal(s.step, 'next');
  s = start(3); s.ps[1].cash = 340; s.ps[2].god = { k: 'bad', left: 4 }; dice(1, 2); E.act(0, 'roll'); run(); E.act(0, 'pass'); assert.equal(s.step, 'next', '沒有人能出價就直接過');
  s = start(3); s.ps[0].cash = 100; dice(1, 2); E.act(0, 'roll'); E.tick(); assert.equal(s.step, 'bid', '錢不夠買也拍賣'); E.act(1, 'bid', 5); E.act(2, 'nobid'); assert.equal(s.ps[1].cash, 14020);
  s = start(3); s.ps[0].god = { k: 'bad', left: 4 }; s.ps[1].quest = { k: 0, q: 'buy', left: 4 }; dice(1, 2); E.act(0, 'roll'); E.tick(); assert.equal(s.step, 'bid'); E.act(1, 'bid', 1); E.act(2, 'nobid'); assert.equal(s.ps[1].quest, null); assert.equal(s.ps[1].cash, 15000 - 350 + 1500);
  auction(3); s.ps[1].human = false; assert(E.needsTick(), '出價時斷線由電腦接手'); E.tick(); assert.equal(s.auction.left[0], 2); E.tick(true); assert.equal(s.step, 'next'); dice(); }
// 交換土地：輪到對方決定；房子跟著走、補的錢對得上；無效的提議不理，也不算用掉這回合的機會
{ const swap = (x, y, k = 0) => x + 100 * y + 10000 * k, set = () => { s = start(); s.own[3] = { by: 0, lv: 2, pawn: false }; s.own[6] = { by: 1, lv: 0, pawn: false }; return s; };
  set(); E.act(0, 'swap', swap(3, 6, 1)); assert.equal(s.step, 'offer'); assert(!E.act(0, 'yes')); assert(!E.act(2, 'yes')); E.act(1, 'yes'); assert.deepEqual([s.own[3], s.own[6]], [{ by: 1, lv: 2, pawn: false }, { by: 0, lv: 0, pawn: false }]); assert.deepEqual(s.ps.map(p => p.cash), [14500, 15500, 15000]); assert.equal(s.step, 'roll'); assert.equal(s.turn, 0);
  E.act(0, 'swap', swap(6, 3)); assert.equal(s.step, 'roll', '一回合一次');
  set(); E.act(0, 'swap', swap(3, 6, 6)); E.act(1, 'yes'); assert.deepEqual(s.ps.map(p => p.cash), [17000, 13000, 15000]);
  set(); E.act(0, 'swap', swap(3, 6)); E.act(1, 'no'); assert.deepEqual([s.own[3].by, s.own[6].by, s.step], [0, 1, 'roll']);
  for (const [n, f] of [[swap(6, 3)], [swap(3, 3)], [swap(3, 9)], [swap(3, 6, 7)], [-1], [null], [1e9], [swap(3, 6), () => { s.own[3].pawn = true; }], [swap(3, 6), () => { s.own[6].pawn = true; }], [swap(3, 6, 1), () => { s.ps[0].cash = 400; }], [swap(3, 6, 4), () => { s.ps[1].cash = 400; }], [swap(3, 6), () => { s.ps[0].god = { k: 'bad', left: 4 }; }], [swap(3, 6), () => { s.ps[1].god = { k: 'bad', left: 4 }; }]]) { set(); if (f) f(); E.act(0, 'swap', n); assert.equal(s.step, 'roll', String(n)); assert(!s.offered); }
  // 兩邊各差一塊：電腦會主動提出，對方電腦也會答應，兩邊都集滿
  s = start(2, false); s.ps.forEach(p => Object.assign(p, { cash: 5000, iq: 1 })); [[1, 0], [3, 0], [4, 1], [6, 1], [8, 1], [9, 0]].forEach(([t, by]) => { s.own[t] = { by, lv: 0, pawn: false }; }); E.rand = () => .5; E.tick(); assert.equal(s.step, 'offer'); E.tick(); assert.deepEqual([1, 3, 4, 6, 8, 9].map(t => s.own[t].by), [0, 0, 0, 1, 1, 1]); dice(); }
// 道具商店：停在休息格先送一張，再花錢挑；拿滿或買不起就自動離開
{ const shop = (cash, tools = []) => { s = start(); Object.assign(s.ps[0], { pos: 17, cash, tools }); dice(1, 2); E.act(0, 'roll'); E.tick(); return s.ps[0]; }; let p = shop(5000);
  assert.equal(s.step, 'shop'); assert.equal(p.tools.length, 1); assert(!E.act(1, 'shop', 1)); for (const n of [0, 7, -1, null]) E.act(0, 'shop', n); assert.equal(p.cash, 5000);
  E.act(0, 'shop', 2); assert.equal(p.cash, 3500); assert.equal(p.tools[1], 1); assert.equal(s.step, 'shop'); E.act(0, 'shop', 4); E.act(0, 'shop', 4); assert.equal(p.cash, 1500, '錢不夠不能買'); E.act(0, 'pass'); assert.equal(s.step, 'next'); assert.equal(s.auction, undefined, '離開商店不會開拍賣');
  p = shop(5000, [0, 0, 0]); E.act(0, 'shop', 1); assert.equal(p.tools.length, 5); assert.equal(s.step, 'next', '拿滿就離開'); shop(5000, [0, 0, 0, 0]); assert.equal(s.step, 'next'); shop(499); assert.equal(s.step, 'next');
  p = shop(1000); E.act(0, 'shop', 1); assert.equal(s.step, 'shop'); E.act(0, 'shop', 1); assert.equal(s.step, 'next'); assert.equal(p.cash, 0);
  // 只是經過：不送卡，逛完接著處理落點；經過前方其他格不會開店
  const by = (cash, tools = []) => { s = start(); Object.assign(s.ps[0], { pos: 18, cash, tools }); s.own[21] = { by: 1, lv: 0, pawn: false }; dice(1, 2); E.act(0, 'roll'); E.tick(); return s.ps[0]; };
  p = by(5000); assert.equal(s.step, 'shop'); assert.deepEqual([p.pos, p.tools.length], [21, 0]); E.act(0, 'shop', 1); assert.equal(s.step, 'next', '經過限買一張'); assert.equal(p.cash, 5000 - 500 - 220); assert.equal(s.ps[1].cash, 15220);
  p = by(5000, [0, 0, 0, 0, 0]); assert.equal(s.step, 'next', '卡片滿了直接處理落點'); assert.equal(p.cash, 4780);
  p = by(5000); s.own = {}; E.act(0, 'pass'); assert.equal(s.step, 'buy'); E.act(0, 'pass'); assert.equal(s.step, 'bid', '落點不買照樣拍賣'); s = start(); dice(1, 2); E.act(0, 'roll'); E.tick(); assert.equal(s.step, 'buy'); }
// 最後三輪衝刺：過路費、起點和任務獎金加倍，一次最多付的上限不變；剩一人的局沒有衝刺
{ s = start(2); Object.assign(s, { limit: 10, round: 7 }); s.own[3] = { by: 1, lv: 0, pawn: false }; s.own[5] = { by: 1, lv: 0, pawn: false }; s.own[39] = { by: 1, lv: 4, pawn: false }; assert.deepEqual([3, 5].map(E.rentOf), [70, 500]);
  E.rand = () => .5; s.turn = 1; s.step = 'next'; E.tick(); assert.deepEqual([s.round, s.fx.k], [8, 9]); assert.deepEqual([3, 5, 39].map(E.rentOf), [140, 1000, 8000]); const n = s.fx.n; s.turn = 1; s.step = 'next'; E.tick(); assert.deepEqual([s.round, s.fx.n], [9, n], '只宣布一次');
  s.pal = null; s.turn = 0; s.step = 'roll'; Object.assign(s.ps[0], { pos: 39, quest: { k: 0, q: 'go', left: 4 } }); dice(1, 1); E.act(0, 'roll'); assert.equal(s.ps[0].cash, 15000 + 4000 + 3000);
  s.limit = 0; assert.equal(E.rentOf(3), 70); dice(); }
// 小夥伴的任務：經過就接到，一次一個；完成有獎勵，4 回合沒完成就取消，不罰錢
{ const quest = (q, k = 0, more = {}) => { s = start(); s.ps[0].quest = { k, q, left: 4, ...more }; return s.ps[0]; }; let p;
  s = start(); s.pal = { k: 1, t: 2, left: 3 }; dice(1, 2); E.act(0, 'roll'); p = s.ps[0]; assert(p.quest && p.quest.k === 1 && p.quest.left === 4); assert.equal(s.pal, null); assert.equal(s.errand.done, false);
  p = quest('go'); s.pal = { k: 1, t: 2, left: 3 }; dice(1, 2); E.act(0, 'roll'); assert(s.pal, '手上有任務就不再接'); assert.equal(p.quest.q, 'go');
  p = quest('buy'); dice(1, 2); E.act(0, 'roll'); run(); E.act(0, 'buy'); assert.equal(p.quest, null); assert.equal(p.cash, 15000 - 700 + 1500); assert(s.errand.done);
  p = quest('go'); p.pos = 39; dice(1, 1); E.act(0, 'roll'); assert.equal(p.cash, 18500);
  p = quest('stop'); dice(2, 3); E.act(0, 'roll'); E.tick(); assert.equal(p.quest, null); assert.equal(s.step, 'buy');
  p = quest('card'); dice(1, 1); E.act(0, 'roll'); E.tick(); assert.equal(p.quest, null); assert.equal(s.step, 'card');
  p = quest('group', 0, { g: 'A' }); dice(1, 2); E.act(0, 'roll'); E.tick(); assert.equal(p.quest, null);
  p = quest('group', 0, { g: 'B' }); dice(1, 2); E.act(0, 'roll'); E.tick(); assert(p.quest, '不是那一區不算');
  p = quest('tool', 1); p.tools = [0]; dice(); E.act(0, 'use', 20); assert.equal(p.quest, null); assert.equal(p.tools.length, 1);
  p = quest('tool', 1); p.tools = [0, 0, 0, 0, 0, 0]; dice(); E.act(0, 'use', 20); assert.equal(p.cash, 16500, '卡片滿了改領獎金');
  p = quest('build', 2); for (const t of [1, 3, 4]) s.own[t] = { by: 0, lv: 0, pawn: false }; E.act(0, 'up', 1); assert.equal(p.quest, null); assert.deepEqual([1, 3, 4].map(t => s.own[t].lv), [2, 0, 0], '青蛙多蓋一棟在現在最值錢的地');
  p = quest('go', 2); p.pos = 39; dice(1, 1); E.act(0, 'roll'); assert.equal(p.cash, 18500, '沒有地可以蓋就領獎金');
  p = quest('stop'); p.quest.left = 1; s.step = 'next'; E.tick(); assert.equal(p.quest, null); assert.equal(p.cash, 15000); assert(s.pal, '沒人在等就會出來一隻');
  E.rand = Math.random; for (const m of Object.keys(E.MAPS)) { E.useMap(m); for (let g = 0; g < 10; g++) { s = start(4, false); for (let k = 0; s.phase === 'play' && k < 60000; k++) { E.tick(); if (s.pal) assert(s.pal.t % 10 && s.pal.left > 0); s.ps.forEach(p => { if (p.quest) assert(!p.out && p.quest.left > 0 ); }); assert(!/undefined/.test(s.log[s.log.length - 1].text)); } } } E.useMap('tw'); }
// 存檔再讀回來，遊戲照樣能玩到結束
E.useMap('tw'); s = start(4, false); for (let k = 0; E.S.phase === 'play' && k < 60000; k++) { E.S = JSON.parse(JSON.stringify(E.S)); E.tick(); } assert.equal(E.S.phase, 'end');
console.log('ok');
