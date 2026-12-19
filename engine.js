// 環島大富翁規則引擎：不碰畫面也不碰網路。房主（或單機）跑這份，其他玩家只收狀態、只送操作
const GROUPS = { A: '離島', B: '東部', C: '南部', D: '中部', E: '北部', F: '臺北' };
const land = (name, g, price) => ({ k: 'land', name, g, price, cost: price / 2 });
const stop = name => ({ k: 'stop', name, price: 2000 });
const TILES = [
  { k: 'go', name: '起點' }, land('金門', 'A', 600), { k: 'fate', name: '命運' }, land('澎湖', 'A', 800), stop('臺鐵'), land('臺東', 'B', 1000), land('花蓮', 'B', 1200),
  { k: 'jail', name: '看守所' }, land('宜蘭', 'B', 1400), land('墾丁', 'C', 1600), { k: 'luck', name: '機會' }, land('高雄', 'C', 1800), land('臺南', 'C', 2000), stop('高鐵'),
  { k: 'rest', name: '逛夜市' }, land('阿里山', 'D', 2200), land('日月潭', 'D', 2200), { k: 'fate', name: '命運' }, land('臺中', 'D', 2400), land('新竹', 'E', 2600), land('桃園', 'E', 2600),
  { k: 'arrest', name: '被逮捕' }, land('淡水', 'E', 2800), { k: 'luck', name: '機會' }, stop('機場'), land('西門町', 'F', 3400), { k: 'tax', name: '繳稅' }, land('信義區', 'F', 4000),
];
const JAIL = 7, START_CASH = 15000, GO_PAY = 2000, TAX = 1500, BAIL = 500, MAX_LV = 4;
const RENT_X = [0.1, 0.4, 1, 1.8, 2.6]; // 過路費＝地價的幾倍，依房子數；4＝飯店
const LV_NAME = ['空地', '1 棟房子', '2 棟房子', '3 棟房子', '飯店'];
// 卡片：cash 向銀行收付、each 跟每位玩家收付、go 前進到某格、back 後退、fix 每棟房子的修繕費、jail、free
const CARDS = {
  luck: [
    { t: '發票中獎，領 2,000 元。', cash: 2000 }, { t: '股票配息，領 1,000 元。', cash: 1000 }, { t: '搭上高鐵，直達高鐵站。', go: 13 },
    { t: '回到起點，領 2,000 元。', go: 0 }, { t: '超速被拍到，罰 600 元。', cash: -600 }, { t: '臨時想去淡水看夕陽，前進到淡水。', go: 22 },
    { t: '走錯路，後退 3 格。', back: 3 }, { t: '酒駕被抓，直接進看守所。', jail: 1 }, { t: '拿到一張免費交保卡，需要時可以用。', free: 1 },
    { t: '房子要整修，每棟房子付 250 元，飯店付 1,000 元。', fix: 250 },
  ],
  fate: [
    { t: '今天你生日，每位玩家送你 300 元。', each: 300 }, { t: '你請大家喝珍奶，付給每位玩家 200 元。', each: -200 }, { t: '尾牙抽中大獎，領 1,500 元。', cash: 1500 },
    { t: '手機摔壞了，付 800 元修理。', cash: -800 }, { t: '颱風過後要修屋頂，每棟房子付 200 元，飯店付 800 元。', fix: 200 }, { t: '撿到錢包送回失主，收到 500 元謝禮。', cash: 500 },
    { t: '牙痛看醫生，付 500 元。', cash: -500 }, { t: '跟團去花蓮玩，前進到花蓮。', go: 6 }, { t: '拿到一張免費交保卡，需要時可以用。', free: 1 },
    { t: '定存到期，領 1,200 元。', cash: 1200 },
  ],
};
let S = { phase: 'lobby' };
let rand = Math.random;

const money = n => `${(Number(n) || 0).toLocaleString('en-US')} 元`;
const alive = () => S.ps.filter(p => !p.out);
const cur = () => S.ps[S.turn];
const ownedBy = i => Object.keys(S.own).map(Number).filter(t => S.own[t].by === i);
const say = (text, by = null) => { S.log.push({ text, by }); if (S.log.length > 120) S.log.shift(); };
const fullSet = t => TILES[t].g && TILES.every((x, i) => x.g !== TILES[t].g || (S.own[i] && S.own[i].by === S.own[t].by));
const worth = i => S.ps[i].cash + ownedBy(i).reduce((s, t) => s + TILES[t].price + S.own[t].lv * (TILES[t].cost || 0), 0);
const sellable = i => ownedBy(i).reduce((s, t) => s + TILES[t].price / 2 + S.own[t].lv * (TILES[t].cost || 0) / 2, 0);
function rentAt(t, lv, full, stops) { return TILES[t].k === 'stop' ? 500 * 2 ** (stops - 1) : Math.round(TILES[t].price * RENT_X[lv] / 10) * 10 * (full ? 2 : 1); }
// 第 11 輪起每 5 輪漲一次（+50%），不然錢一直變多，玩到剩一人會拖上百輪
const inflation = () => 1 + 0.5 * Math.max(0, Math.floor((S.round - 6) / 5));
const rentOf = t => inflation() * rentAt(t, S.own[t].lv, fullSet(t), ownedBy(S.own[t].by).filter(x => TILES[x].k === 'stop').length);

// list: [{ name, human }]；limit: 幾輪後結算，0＝玩到只剩一人
function newGame(list, limit) {
  S = { phase: 'play', id: rand(), step: 'roll', turn: Math.floor(rand() * list.length), round: 1, limit, own: {}, dice: [1, 1], rollN: 0, doubles: 0, again: false, card: null, debt: null, steps: 0, log: [], turns: 0,
    ps: list.map((p, id) => ({ id, name: p.name, human: p.human, pos: 0, cash: START_CASH, jail: 0, free: 0, out: false })) };
  say(`遊戲開始，每人 ${money(START_CASH)}。${cur().name} 先走。`);
}

function walk(p, n) {
  const to = (p.pos + n + 28) % 28;
  if (n > 0 && p.pos + n >= 28) { p.cash += GO_PAY; say(`${p.name} 經過起點，領 ${money(GO_PAY)}。`, p.id); }
  p.pos = to;
  S.steps = n;
  S.step = 'moving';
}
function toJail(p, why) {
  Object.assign(p, { pos: JAIL, jail: 1 });
  S.again = false; S.steps = 0; S.step = 'next';
  say(`${p.name} ${why}，進了看守所。`, p.id);
}
// to：玩家編號、-1 銀行、-2 平分給其他玩家
function charge(amt, to, why) {
  const p = cur();
  say(`${p.name} ${why}，要付 ${money(amt)}。`, p.id);
  S.debt = { amt, to };
  if (p.cash >= amt) return payDebt();
  if (p.cash + sellable(p.id) < amt) return bankrupt();
  S.step = 'debt';
}
function give(amt, to) {
  if (to >= 0) S.ps[to].cash += amt;
  if (to === -2) { const o = alive().filter(p => p.id !== S.turn); o.forEach(p => { p.cash += Math.floor(amt / o.length); }); }
}
function payDebt() {
  const { amt, to } = S.debt;
  cur().cash -= amt; give(amt, to);
  S.debt = null; S.step = 'next';
}
function bankrupt() {
  const p = cur(), got = p.cash + sellable(p.id);
  give(got, S.debt.to); // 所有家當折現給債主，地回到銀行
  ownedBy(p.id).forEach(t => delete S.own[t]);
  Object.assign(p, { cash: 0, out: true, jail: 0 });
  S.debt = null; S.again = false; S.step = 'next';
  say(`${p.name} 付不出來，破產出局。名下的地重新開放購買。`, p.id);
}

function landOn() {
  const p = cur(), t = p.pos, x = TILES[t], o = S.own[t];
  S.step = 'next';
  if (x.price && !o) {
    if (p.cash >= x.price) S.step = 'buy';
    else say(`${p.name} 到了${x.name}，錢不夠買。`, p.id);
  } else if (x.price && o.by === p.id) {
    if (x.k === 'land' && o.lv < MAX_LV && p.cash >= x.cost) S.step = 'build';
  } else if (x.price) charge(rentOf(t), o.by, `走到 ${S.ps[o.by].name} 的${x.name}`);
  else if (x.k === 'tax') charge(TAX, -1, '要繳稅');
  else if (x.k === 'arrest') toJail(p, '被逮捕');
  else if (CARDS[x.k]) {
    S.card = { deck: x.k, i: Math.floor(rand() * CARDS[x.k].length) };
    S.step = 'card';
    say(`${p.name} 抽到${x.name}：${CARDS[x.k][S.card.i].t}`, p.id);
  }
}
function useCard() {
  const p = cur(), c = CARDS[S.card.deck][S.card.i], others = alive().filter(o => o !== p);
  S.card = null; S.step = 'next';
  if (c.cash > 0) p.cash += c.cash;
  else if (c.cash) charge(-c.cash, -1, '依卡片');
  else if (c.each > 0) others.forEach(o => { const n = Math.min(o.cash, c.each); o.cash -= n; p.cash += n; });
  else if (c.each) charge(-c.each * others.length, -2, '請大家喝珍奶');
  else if (c.go != null) walk(p, (c.go - p.pos + 28) % 28);
  else if (c.back) walk(p, -c.back);
  else if (c.jail) toJail(p, '酒駕被抓');
  else if (c.free) p.free++;
  else if (c.fix) { const n = ownedBy(p.id).reduce((s, t) => s + S.own[t].lv, 0) * c.fix; if (n) charge(n, -1, '要修房子'); else say(`${p.name} 還沒有房子，不用付。`, p.id); }
}
function finish(why) {
  S.phase = 'end';
  S.rank = S.ps.map(p => p.id).sort((a, b) => S.ps[a].out - S.ps[b].out || worth(b) - worth(a));
  say(`${why}${S.ps[S.rank[0]].name} 獲勝！`, S.rank[0]);
}
function nextTurn() {
  if (alive().length < 2) return finish('');
  S.turns++;
  if (S.again && !cur().out) { S.again = false; S.step = 'roll'; return; }
  S.doubles = 0; S.again = false;
  do {
    S.turn = (S.turn + 1) % S.ps.length;
    if (S.turn === 0) { const was = inflation(); S.round++; if (inflation() > was && !(S.limit && S.round > S.limit)) say(`第 ${S.round} 輪，物價上漲！過路費變成原價的 ${inflation()} 倍。`); }
  } while (cur().out);
  if (S.limit && S.round > S.limit) return finish(`${S.limit} 輪結束，`);
  S.step = 'roll';
}

const ACTS = {
  roll(p) {
    S.dice = [0, 0].map(() => 1 + Math.floor(rand() * 6)); S.rollN++;
    const n = S.dice[0] + S.dice[1], same = S.dice[0] === S.dice[1];
    if (p.jail) {
      if (!same && p.jail < 3) { p.jail++; S.step = 'next'; return say(`${p.name} 擲出 ${S.dice.join('、')}，不是同點，繼續待在看守所。`, p.id); }
      if (!same) {
        // 第三次還沒擲出同點：強制付保釋金再走
        p.jail = 0;
        if (p.cash < BAIL && p.cash + sellable(p.id) >= BAIL) while (p.cash < BAIL) ACTS.sell(p, cheapest(p.id));
        if (p.cash < BAIL) { S.debt = { amt: BAIL, to: -1 }; return bankrupt(); }
        p.cash -= BAIL;
        say(`${p.name} 關滿三次，付 ${money(BAIL)} 出來。`, p.id);
      } else { p.jail = 0; say(`${p.name} 擲出同點，離開看守所！`, p.id); }
    } else if (same) {
      if (++S.doubles === 3) return toJail(p, '連續三次擲出同點');
      S.again = true;
    }
    say(`${p.name} 擲出 ${S.dice.join('、')}，走 ${n} 步${S.again ? '，同點可以再擲一次' : ''}。`, p.id);
    walk(p, n);
  },
  bail(p) { if (!p.jail || p.cash < BAIL) return; p.cash -= BAIL; p.jail = 0; say(`${p.name} 付 ${money(BAIL)} 保釋金。`, p.id); },
  free(p) { if (!p.jail || !p.free) return; p.free--; p.jail = 0; say(`${p.name} 用掉免費交保卡。`, p.id); },
  buy(p) {
    const x = TILES[p.pos];
    p.cash -= x.price; S.own[p.pos] = { by: p.id, lv: 0 }; S.step = 'next';
    say(`${p.name} 花 ${money(x.price)} 買下${x.name}${fullSet(p.pos) ? `，集滿${GROUPS[x.g]}，過路費加倍` : ''}。`, p.id);
  },
  build(p) {
    const x = TILES[p.pos], o = S.own[p.pos];
    p.cash -= x.cost; o.lv++; S.step = 'next';
    say(`${p.name} 在${x.name}${o.lv === MAX_LV ? '蓋了飯店' : `蓋到 ${o.lv} 棟房子`}，過路費變成 ${money(rentOf(p.pos))}。`, p.id);
  },
  pass(p) { S.step = 'next'; },
  ok() { useCard(); },
  sell(p, t) {
    const o = S.own[t], x = TILES[t];
    if (!o || o.by !== p.id) return;
    if (o.lv) { o.lv--; p.cash += x.cost / 2; say(`${p.name} 拆賣${x.name}的一棟房子，拿回 ${money(x.cost / 2)}。`, p.id); }
    else { delete S.own[t]; p.cash += x.price / 2; say(`${p.name} 賣掉${x.name}，拿回 ${money(x.price / 2)}。`, p.id); }
    if (S.debt && p.cash >= S.debt.amt) payDebt();
  },
};
const ALLOWED = { roll: ['roll', 'bail', 'free'], buy: ['buy', 'pass'], build: ['build', 'pass'], card: ['ok'], debt: ['sell'] };
// 唯一的操作入口：不是輪到的人、不是這一步能做的事，一律不理
function act(seat, a, t) {
  if (S.phase !== 'play' || seat !== S.turn || !(ALLOWED[S.step] || []).includes(a)) return false;
  ACTS[a](cur(), t);
  return true;
}

// ── 電腦玩家 ──
const cheapest = i => ownedBy(i).sort((a, b) => (S.own[a].lv ? 1 : 0) - (S.own[b].lv ? 1 : 0) || rentOf(a) - rentOf(b))[0];
function aiMove() {
  const p = cur(), x = TILES[p.pos];
  if (S.step === 'roll') {
    if (p.jail && p.free) return act(p.id, 'free');
    // 還有很多空地時趕快出來買地；後期外面都是別人的飯店，待著比較安全
    if (p.jail && p.cash > 3000 && TILES.filter((y, i) => y.price && !S.own[i]).length > 6) return act(p.id, 'bail');
    return act(p.id, 'roll');
  }
  if (S.step === 'buy') {
    const mates = TILES.filter((y, i) => y.g && y.g === x.g && i !== p.pos), key = mates.some(y => S.own[TILES.indexOf(y)]);
    return act(p.id, p.cash - x.price >= (key ? 400 : 1200) ? 'buy' : 'pass');
  }
  if (S.step === 'build') return act(p.id, p.cash - x.cost >= 1500 ? 'build' : 'pass');
  if (S.step === 'debt') return act(p.id, 'sell', cheapest(p.id));
  return act(p.id, 'ok');
}
// 不用人決定的步驟
const AUTO = { moving: landOn, next: nextTurn };
const needsTick = () => S.phase === 'play' && (!!AUTO[S.step] || !cur().human);
function tick(force) {
  if (S.phase !== 'play') return;
  if (AUTO[S.step]) AUTO[S.step]();
  else if (force || !cur().human) aiMove();
}
if (typeof module !== 'undefined') module.exports = { TILES, CARDS, act, tick, newGame, rentOf, worth, inflation, needsTick, get S() { return S; }, set S(v) { S = v; }, set rand(f) { rand = f; } };
