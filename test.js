// node test.js：規則檢查＋整局模擬
const E = require('./engine.js'), assert = require('assert');
const start = (n = 3, human = true) => { E.newGame(Array.from({ length: n }, (_, i) => ({ name: 'P' + i, human })), 0); E.S.turn = 0; return E.S; };
const dice = (...d) => { E.rand = () => (d.length ? (d.shift() - 1) / 6 + 0.01 : 0.5); };
const run = () => { while (['moving', 'next'].includes(E.S.step) && E.S.phase === 'play') E.tick(); };
let s;
assert.equal(E.TILES.length, 28);
// 買地、收過路費、集滿同色加倍
s = start(); dice(1, 2); assert(!E.act(1, 'roll'), '沒輪到不能擲'); E.act(0, 'roll'); run(); assert.equal(s.step, 'buy'); E.act(0, 'buy');
assert.equal(s.own[3].by, 0); assert.equal(s.ps[0].cash, 14200); run(); assert.equal(s.turn, 1);
dice(2, 1); E.act(1, 'roll'); run(); assert.equal(s.ps[1].cash, 14920); assert.equal(s.ps[0].cash, 14280);
s.own[1] = { by: 0, lv: 0 }; assert.equal(E.rentOf(3), 160);
// 經過起點領錢；停在自己的地可以蓋
s = start(); s.ps[0].pos = 27; s.own[2 + 1] = { by: 0, lv: 0 }; dice(1, 3); E.act(0, 'roll'); run(); assert.equal(s.ps[0].cash, 17000); assert.equal(s.step, 'build'); E.act(0, 'build'); assert.equal(s.own[3].lv, 1);
// 同點再擲；三次同點進看守所
s = start(); dice(2, 2); E.act(0, 'roll'); run(); E.act(0, 'pass'); run(); assert.equal(s.turn, 0); assert(s.doubles === 1);
s.doubles = 2; dice(1, 1); E.act(0, 'roll'); assert.equal(s.ps[0].jail, 1); assert.equal(s.ps[0].pos, 7); run(); assert.equal(s.turn, 1);
// 看守所：擲同點出來但不再擲；第三次失敗強制付錢
s.turn = 0; s.step = 'roll'; dice(3, 3); E.act(0, 'roll'); assert.equal(s.ps[0].jail, 0); assert(!s.again);
s = start(); Object.assign(s.ps[0], { pos: 7, jail: 3 }); dice(1, 2); E.act(0, 'roll'); assert.equal(s.ps[0].cash, 14500); assert.equal(s.ps[0].pos, 10);
// 欠錢要變賣；賣到夠就自動付清
s = start(); s.own[27] = { by: 1, lv: 4 }; s.own[25] = { by: 0, lv: 2 }; Object.assign(s.ps[0], { pos: 24, cash: 9000 }); dice(1, 2); E.act(0, 'roll'); run();
assert.equal(s.step, 'debt'); assert.equal(s.debt.amt, 10400); E.act(0, 'sell', 27); assert.equal(s.ps[0].cash, 9000, '不能賣別人的'); E.act(0, 'sell', 25); E.act(0, 'sell', 25); assert.equal(s.step, 'next'); assert.equal(s.ps[0].cash, 300); assert.equal(s.ps[1].cash, 25400);
// 變賣也不夠就破產，地放回市場；只剩一人就結束
s = start(2); s.own[27] = { by: 1, lv: 4 }; s.own[1] = { by: 0, lv: 0 }; Object.assign(s.ps[0], { pos: 24, cash: 100 }); dice(1, 2); E.act(0, 'roll'); run();
assert(s.ps[0].out); assert(!s.own[1]); assert.equal(s.phase, 'end'); assert.equal(s.rank[0], 1); assert.equal(s.ps[1].cash, 15400);
// 物價上漲
s = start(); for (const [r, x] of [[10, 1], [11, 1.5], [15, 1.5], [16, 2]]) { s.round = r; assert.equal(E.inflation(), x); }
s = start(); Object.assign(s, { limit: 20, round: 20, turn: 2, step: 'next' }); E.tick(); assert.equal(s.phase, 'end'); assert(!s.log.some(l => /物價/.test(l.text)), '結束了就別再說漲價');
// 每張卡都跑一次
for (const deck of ['luck', 'fate']) E.CARDS[deck].forEach((c, i) => { s = start(); E.rand = () => 0.4; s.own[1] = { by: 0, lv: 2 }; s.ps[0].pos = deck === 'luck' ? 10 : 2; s.step = 'card'; s.card = { deck, i }; const tot = s.ps.reduce((a, p) => a + p.cash, 0);
  E.act(0, 'ok'); if (c.each) assert.equal(s.ps.reduce((a, p) => a + p.cash, 0), tot, c.t); else if (c.cash) assert.equal(s.ps[0].cash, 15000 + c.cash); assert(['next', 'moving'].includes(s.step), c.t); });
// 全電腦整局：現金不會變負、會分出勝負
E.rand = Math.random;
for (const n of [2, 3, 4, 6]) { const R = [];
  let open = 0; const N = 300; for (let g = 0; g < N; g++) { s = start(n, false); let k = 0; while (s.phase === 'play' && k++ < 60000) { E.tick(); s.ps.forEach(p => assert(p.cash >= 0 && Number.isInteger(p.cash), 'cash ' + p.cash)); } if (s.phase === 'play') open++; R.push(s.round); }
  assert.equal(open, 0); R.sort((a, b) => a - b); console.log(`${n} 人：輪數中位 ${R[N / 2]}，九成在 ${R[N * .9]} 輪內，沒分出勝負 ${open}/${N}`); }
console.log('ok');
