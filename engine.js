// 環島大富翁規則引擎：不碰畫面也不碰網路。房主（或單機）跑這份，其他玩家只收狀態、只送操作
// sight＝這塊地的代表景點，mark＝它在 models/board.glb 裡的模型
const land = (name, g, price, sight, mark) => ({ k: 'land', name, g, price, cost: price / 2, sight, mark });
const stop = (name, m = 'station') => ({ k: 'stop', name, price: 2000, m });
const LUCK = { k: 'luck', name: '機會' }, FATE = { k: 'fate', name: '命運' }, TAXES = { k: 'tax', name: '繳稅' };
const GO = { k: 'go', name: '起點' }, CELL = { k: 'jail', name: '看守所' }, COP = { k: 'arrest', name: '被逮捕' }, rest = name => ({ k: 'rest', name });
// 每張地圖都是 40 格（每邊 10 格，四個角固定在 0、10、20、30）；trips 是卡片裡「前往某地」的三個目的地
const SIDE = 10, SIZE = SIDE * 4;
const MAPS = {
  tw: {
    name: '台灣環島', groups: { A: '離島', B: '東部', C: '南部', D: '中部', E: '桃竹苗中', F: '北北桃基' },
    tiles: [GO, land('金門', 'A', 600, '莒光樓', 'juguang'), FATE, land('連江', 'A', 700, '東湧燈塔', 'dongyong'), land('澎湖', 'A', 800, '雙心石滬', 'weir'), stop('臺鐵'), land('臺東', 'B', 1000, '三仙台八拱橋', 'sanxian'), LUCK, land('花蓮', 'B', 1200, '太魯閣', 'taroko'), land('宜蘭', 'B', 1400, '龜山島', 'turtle'),
      CELL, land('屏東', 'C', 1500, '鵝鑾鼻燈塔', 'light'), FATE, land('高雄', 'C', 1800, '龍虎塔', 'dragon'), land('臺南', 'C', 2000, '赤崁樓', 'chihkan'), stop('高鐵'), land('嘉義縣', 'C', 2000, '阿里山小火車', 'alishan'), LUCK, land('嘉義市', 'D', 2100, '射日塔', 'sunshot'), land('雲林', 'D', 2200, '西螺大橋', 'xiluo'),
      rest('逛夜市'), land('南投', 'D', 2200, '慈恩塔', 'cien'), FATE, land('彰化', 'D', 2300, '八卦山大佛', 'buddha'), land('臺中', 'E', 2400, '高美濕地', 'gaomei'), stop('捷運'), land('苗栗', 'E', 2500, '龍騰斷橋', 'longteng'), TAXES, land('新竹縣', 'E', 2600, '內灣吊橋', 'neiwan'), land('新竹市', 'E', 2700, '東門城', 'eastgate'),
      COP, land('桃園', 'F', 2800, '石門水庫', 'shimen'), LUCK, land('基隆', 'F', 3000, '基隆港塔', 'keelung'), FATE, stop('機場', 'plane'), land('新北', 'F', 3200, '紅毛城', 'redfort'), TAXES, LUCK, land('臺北', 'F', 4000, '臺北 101', 'tower')],
    trips: [[15, '搭上高鐵，直達高鐵站。'], [36, '臨時想看夕陽，前進到新北。'], [8, '跟團去太魯閣，前進到花蓮。']],
  },
  jp: {
    name: '日本列島', groups: { A: '南國', B: '西日本', C: '關西', D: '中部', E: '北日本', F: '首都圈' },
    tiles: [GO, land('那霸', 'A', 600, '首里城', 'shuri'), FATE, land('鹿兒島', 'A', 700, '櫻島火山', 'sakurajima'), land('熊本', 'A', 800, '熊本城', 'kumamoto'), stop('博多站'), land('福岡', 'B', 1000, '福岡塔', 'fukuoka'), LUCK, land('長崎', 'B', 1200, '眼鏡橋', 'megane'), land('廣島', 'B', 1400, '嚴島神社大鳥居', 'itsuku'),
      CELL, land('岡山', 'C', 1500, '岡山城', 'okayama'), FATE, land('神戶', 'C', 1800, '神戶港塔', 'kobe'), land('大阪', 'C', 2000, '大阪城', 'osaka'), stop('新大阪站'), land('京都', 'C', 2000, '金閣寺', 'kinkaku'), LUCK, land('奈良', 'D', 2100, '東大寺', 'nara'), land('名古屋', 'D', 2200, '名古屋城', 'nagoya'),
      rest('泡溫泉'), land('金澤', 'D', 2200, '兼六園石燈籠', 'kotoji'), FATE, land('富士山', 'D', 2300, '忠靈塔', 'pagoda'), land('松本', 'E', 2400, '松本城', 'matsumoto'), stop('大宮站'), land('仙台', 'E', 2500, '伊達政宗騎馬像', 'date'), TAXES, land('函館', 'E', 2600, '五稜郭塔', 'goryo'), land('札幌', 'E', 2700, '時計台', 'tokei'),
      COP, land('橫濱', 'F', 2800, '橫濱摩天輪', 'yokohama'), LUCK, land('淺草', 'F', 3000, '雷門', 'kaminari'), FATE, stop('成田機場', 'plane'), land('新宿', 'F', 3200, '東京都廳', 'shinjuku'), TAXES, LUCK, land('銀座', 'F', 4000, '和光鐘樓', 'wako')],
    trips: [[15, '搭上新幹線，直達新大阪站。'], [29, '想吃海鮮，前進到札幌。'], [16, '跟團去賞楓，前進到京都。']],
  },
  world: {
    name: '世界之旅', groups: { A: '東南亞', B: '亞洲', C: '南半球', D: '南歐', E: '歐洲', F: '大都會' },
    tiles: [GO, land('曼谷', 'A', 600, '鄭王廟', 'arun'), FATE, land('峇里島', 'A', 700, '天空之門', 'bali'), land('新加坡', 'A', 800, '濱海灣金沙', 'sands'), stop('郵輪', 'ship'), land('阿格拉', 'B', 1000, '泰姬瑪哈陵', 'taj'), LUCK, land('首爾', 'B', 1200, 'N 首爾塔', 'namsan'), land('杜拜', 'B', 1400, '哈里發塔', 'burj'),
      CELL, land('開羅', 'C', 1500, '金字塔', 'cairo'), FATE, land('開普敦', 'C', 1800, '桌山', 'table'), land('雪梨', 'C', 2000, '雪梨歌劇院', 'opera'), stop('機場', 'plane'), land('里約', 'C', 2000, '基督像', 'christ'), LUCK, land('雅典', 'D', 2100, '帕德嫩神殿', 'parthenon'), land('羅馬', 'D', 2200, '競技場', 'colosseum'),
      rest('度假村'), land('威尼斯', 'D', 2200, '聖馬可鐘樓', 'venice'), FATE, land('巴塞隆納', 'D', 2300, '聖家堂', 'sagrada'), land('維也納', 'E', 2400, '普拉特摩天輪', 'riesen'), stop('東方快車'), land('柏林', 'E', 2500, '布蘭登堡門', 'branden'), TAXES, land('阿姆斯特丹', 'E', 2600, '風車村', 'amsterdam'), land('巴黎', 'E', 2700, '艾菲爾鐵塔', 'eiffel'),
      COP, land('倫敦', 'F', 2800, '大笨鐘', 'clock'), LUCK, land('多倫多', 'F', 3000, 'CN 塔', 'toronto'), FATE, stop('太空港', 'plane'), land('舊金山', 'F', 3200, '金門大橋', 'sf'), TAXES, LUCK, land('紐約', 'F', 4000, '自由女神', 'liberty')],
    trips: [[15, '趕上班機，直達機場。'], [29, '想看鐵塔，前進到巴黎。'], [14, '跟團去看歌劇院，前進到雪梨。']],
  },
  cn: {
    name: '中國大陸', groups: { A: '華南', B: '西南', C: '華中', D: '西北', E: '北方', F: '華東' },
    tiles: [GO, land('桂林', 'A', 600, '象鼻山', 'elephant'), FATE, land('深圳', 'A', 700, '平安金融中心', 'pingan'), land('廣州', 'A', 800, '廣州塔', 'canton'), stop('高鐵'), land('昆明', 'B', 1000, '石林', 'stoneforest'), LUCK, land('成都', 'B', 1200, '大熊貓基地', 'panda'), land('重慶', 'B', 1400, '洪崖洞', 'hongya'),
      CELL, land('長沙', 'C', 1500, '橘子洲', 'orangeisle'), FATE, land('武漢', 'C', 1800, '黃鶴樓', 'yellowcrane'), land('洛陽', 'C', 2000, '龍門石窟', 'longmen'), stop('動車'), land('張家界', 'C', 2000, '天門山', 'tianmen'), LUCK, land('西安', 'D', 2100, '兵馬俑', 'terracotta'), land('蘭州', 'D', 2200, '中山橋', 'zhongshan'),
      rest('逛廟會'), land('敦煌', 'D', 2200, '莫高窟', 'mogao'), FATE, land('烏魯木齊', 'D', 2300, '天山天池', 'tianshan'), land('天津', 'E', 2400, '天津之眼', 'tianjin'), stop('地鐵'), land('瀋陽', 'E', 2500, '瀋陽故宮', 'shenyang'), TAXES, land('哈爾濱', 'E', 2600, '聖索菲亞教堂', 'sofia'), land('北京', 'E', 2700, '萬里長城', 'greatwall'),
      COP, land('南京', 'F', 2800, '中山陵', 'sunyatsen'), LUCK, land('蘇州', 'F', 3000, '拙政園', 'humblegarden'), FATE, stop('機場', 'plane'), land('杭州', 'F', 3200, '西湖', 'westlake'), TAXES, LUCK, land('上海', 'F', 4000, '東方明珠', 'orientalpearl')],
    trips: [[15, '搭上動車，直奔下一站。'], [36, '想去西湖走走，前進到杭州。'], [8, '想看大熊貓，前進到成都。']],
  },
  us: {
    name: '美國', groups: { A: '太平洋岸', B: '陽光地帶', C: '國家公園', D: '西南', E: '中西部', F: '東岸' },
    tiles: [GO, land('西雅圖', 'A', 600, '太空針塔', 'needle'), FATE, land('波特蘭', 'A', 700, '胡德山', 'mount1'), land('舊金山', 'A', 800, '金門大橋', 'sf'), stop('太平洋鐵路', 'train'), land('洛杉磯', 'B', 1000, '好萊塢標誌', 'hollywood'), LUCK, land('聖地牙哥', 'B', 1200, '中途島號博物館', 'midway'), land('檀香山', 'B', 1400, '鑽石頭山', 'diamond'),
      CELL, land('大峽谷', 'C', 1500, '大峽谷', 'grandcanyon'), FATE, land('黃石公園', 'C', 1800, '老忠實噴泉', 'geyser'), land('優勝美地', 'C', 2000, '半圓丘', 'halfdome'), stop('地鐵'), land('洛磯山', 'C', 2000, '洛磯山脈', 'rockies'), LUCK, land('拉斯維加斯', 'D', 2100, '歡迎招牌', 'vegas'), land('鳳凰城', 'D', 2200, '索諾蘭沙漠', 'saguaro'),
      rest('逛市集'), land('丹佛', 'D', 2200, '紅岩公園', 'redrocks'), FATE, land('鹽湖城', 'D', 2300, '鹽湖城聖殿', 'temple'), land('芝加哥', 'E', 2400, '雲門', 'bean'), stop('州際公路'), land('聖路易斯', 'E', 2500, '大拱門', 'arch'), TAXES, land('達拉斯', 'E', 2600, '留尼旺塔', 'reunion'), land('休士頓', 'E', 2700, '太空中心', 'rocket'),
      COP, land('華盛頓', 'F', 2800, '國會大廈', 'capitol'), LUCK, land('波士頓', 'F', 3000, '芬威球場', 'fenway'), FATE, stop('機場', 'plane'), land('費城', 'F', 3200, '自由鐘', 'bell'), TAXES, LUCK, land('紐約', 'F', 4000, '自由女神', 'liberty')],
    trips: [[5, '搭上太平洋鐵路，展開橫貫之旅。'], [39, '想去自由女神，前進到紐約。'], [8, '想去海邊看看，前進到聖地牙哥。']],
  },
};
let MAP = 'tw', TILES = MAPS.tw.tiles, GROUPS = MAPS.tw.groups;
// 換地圖；收到不認得的代號（例如房主版本比較新）回 false
function useMap(id) { if (!Object.hasOwn(MAPS, id)) return false; MAP = id; TILES = MAPS[id].tiles; GROUPS = MAPS[id].groups; return true; }
const cardText = (deck, i) => { const c = CARDS[deck][i]; return c.trip == null ? c.t : MAPS[MAP].trips[c.trip][1]; };
const JAIL = SIDE, START_CASH = 15000, GO_PAY = 2000, TAX = 1500, BAIL = 500, MAX_LV = 4;
const RENT_X = [0.1, 0.35, 0.8, 1.4, 2], SET_X = 1.5; // SET_X＝同色集滿再乘
const RENT_TOP = 8000; // 有輪數上限的局，一次最多付這麼多：集滿、飯店、物價、窮神疊起來會到五萬，踩一次就出局
const cap = n => S.limit ? Math.min(RENT_TOP, n) : n;
// 過路費＝地價的幾倍，依房子數；4＝飯店
const LV_NAME = ['空地', '1 棟房子', '2 棟房子', '3 棟房子', '飯店'];
// 銀行：存款和貸款都在經過起點時算利息。現金才能買地，所以存太多會錯過好地
const SAVE_MAX = 1000; // 每次利息上限；不設的話複利會滾到沒人破產，局面永遠收不掉
const SAVE_RATE = 0.05, LOAN_RATE = 0.1, LOAN_MAX = 8000;
const PAWN = 0.5, REDEEM = 0.55, RESALE = 0.7; // 典當拿回、贖回要付、賣給銀行拿回，都是地價的幾倍
const OFFER_X = [1, 1.5, 2]; // 向別人收購時的出價倍數
const SWAP_CASH = [0, 500, 1000, 2000, -500, -1000, -2000]; // 交換土地時提出的人補給對方多少，負的是要對方補
const PASS_MIN = 1000; // 免付過路費卡在過路費滿這個數字時自動使用
const BOOK = { salary: '起點獎金', rentIn: '收過路費', rentOut: '付過路費', estate: '買地蓋屋', sale: '賣地典當', interest: '利息', card: '機會命運', shop: '買道具卡', tax: '稅金保釋金' };
// 卡片：cash 向銀行收付、each 跟每位玩家收付、go 前進到某格、trip 前往地圖的目的地、back 後退、fix 每棟房子的修繕費、near 最近的車站、
// cashPct／savePct 現金或存款按比例增減、house 免費加蓋、quake 房子倒一棟、gap 最有錢的補貼最沒錢的、tool 道具卡、allSave／allTax／shock 影響所有人的新聞、jail、free、pass、
// perLand 每塊地收付、allCash 每人都領、loanPct 貸款減幾成、god 神明跟著你、swap 跟隨機一人換位置、steal 抽走別人一張道具卡、again 再擲一次、amnesty 放出看守所的人
// 新卡一律加在最後面：存檔裡的牌堆記的是編號
const CARDS = {
  luck: [
    { t: '發票中獎，領 2,000 元。', cash: 2000 }, { t: '股票配息，領 1,000 元。', cash: 1000 }, { trip: 0 },
    { t: '回到起點。', go: 0 }, { t: '超速被拍到，罰 600 元。', cash: -600 }, { trip: 1 },
    { t: '走錯路，後退 3 格。', back: 3 }, { t: '酒駕被抓，直接進看守所。', jail: 1 }, { t: '拿到一張免費交保卡，需要時可以用。', free: 1 },
    { t: '房子要整修，每棟房子付 250 元，飯店付 1,000 元。', fix: 250 }, { t: '拿到免付過路費卡，過路費滿 1,000 元時自動使用。', pass: 1 },
    { t: '趕車！前進到最近的車站。', near: 1 }, { t: '建商送你一棟房子，蓋在你最貴的地上。', house: 1 }, { t: '銀行週年慶，存款多給你一成。', savePct: 10 },
    { t: '路邊抽獎，拿到一張道具卡。', tool: 1 }, { t: '好友送你一張道具卡。', tool: 1 },
    { t: '信用卡被盜刷，付 1,200 元。', cash: -1200 }, { t: '兼差賺外快，領 800 元。', cash: 800 },
    { t: '新聞：政府普發現金，每個人領 1,000 元。', allCash: 1000 }, { t: '去廟裡拜拜，財神跟著你回家。', god: 'rich' }, { t: '精神特別好，可以再擲一次骰子。', again: 1 },
    { t: '地主聯誼會發紅包，每塊地領 200 元。', perLand: 200 }, { t: '坐過站了，跟隨機一位玩家交換位置。', swap: 1 }, { t: '手氣真好，從別人手上抽走一張道具卡。', steal: 1 },
    { t: '銀行推出紓困，你的貸款少兩成。', loanPct: 20 }, { t: '一路綠燈，前進 3 格。', back: -3 }, { t: '網購買太多，付 900 元。', cash: -900 }, { t: '賣掉二手物品，領 700 元。', cash: 700 },
  ],
  fate: [
    { t: '今天你生日，每位玩家送你 300 元。', each: 300 }, { t: '你請大家喝珍奶，付給每位玩家 200 元。', each: -200 }, { t: '尾牙抽中大獎，領 1,500 元。', cash: 1500 },
    { t: '手機摔壞了，付 800 元修理。', cash: -800 }, { t: '颱風過後要修屋頂，每棟房子付 200 元，飯店付 800 元。', fix: 200 }, { t: '撿到錢包送回失主，收到 500 元謝禮。', cash: 500 },
    { t: '牙痛看醫生，付 500 元。', cash: -500 }, { trip: 2 }, { t: '拿到一張免費交保卡，需要時可以用。', free: 1 },
    { t: '定存到期，領 1,200 元。', cash: 1200 }, { t: '皮夾掉了，損失兩成現金。存在銀行的沒事。', cashPct: -20 }, { t: '大地震！你最貴的房子倒了一棟。', quake: 1 },
    { t: '現金最多的人，補貼現金最少的人 1,000 元。', gap: 1000 }, { t: '阿嬤包紅包給你，領 600 元。', cash: 600 }, { t: '拿到免付過路費卡，過路費滿 1,000 元時自動使用。', pass: 1 },
    { t: '新聞：銀行加發利息，每個人的存款多一成。', allSave: 10 }, { t: '新聞：全面查稅，每個人繳現金的一成。', allTax: 10 }, { t: '新聞：發生地震，有一區的房子各倒一棟。', shock: 1 },
    { t: '睡過頭，後退 2 格。', back: 2 },
    { t: '地價稅單來了，每塊地付 150 元。', perLand: -150 }, { t: '踩到狗大便，衰神纏上你了。', god: 'bad' }, { t: '投資失利，窮神找上門。', god: 'poor' }, { t: '扶老人過馬路，福神跟著你。', god: 'luck' },
    { t: '新聞：大赦，看守所裡的人全部釋放。', amnesty: 1 }, { t: '搭錯車，跟隨機一位玩家交換位置。', swap: 1 }, { t: '朋友結婚，包 600 元紅包。', cash: -600 },
    { t: '冷氣壞了，付 1,000 元換新。', cash: -1000 }, { t: '投稿得獎，領 900 元。', cash: 900 }, { t: '跟團旅遊撿到便宜，前進到最近的車站。', near: 1 },
  ],
};
// 道具卡：擲骰前用，每回合一張，最多拿 5 張。need＝要指定什麼，cost＝在商店賣多少
const TOOLS = [
  { name: '路障卡', cost: 500, t: '放在任一格，第一個經過的人會被攔下來。', need: 'tile' },
  { name: '怪獸卡', cost: 1500, t: '拆掉別人一塊地上的兩棟房子。', need: 'house' },
  { name: '購地卡', cost: 1200, t: '站在別人的地上時，照現在的價值強制買下來。', need: '' },
  { name: '均富卡', cost: 2000, t: '所有玩家的現金加起來平分。存款不算。', need: '' },
  { name: '陷害卡', cost: 1000, t: '指定一位玩家進看守所。', need: 'player' },
  { name: '遙控骰子', cost: 800, t: '指定這次要走 2 到 12 步。', need: 'steps' },
];
const HAND = 5;
// 神明：第 4 輪起出現在路上，待 4 輪沒人遇到就離開；經過就會跟著你 4 回合。同一種神明，路上和玩家身上合計只會有一位
const GODS = {
  rich: { name: '財神', t: '送你 1,000 元，過路費打對折。' }, luck: { name: '福神', t: '送你一張道具卡，蓋房子多送一棟。' },
  poor: { name: '窮神', t: '分給每位玩家 300 元，過路費要付兩倍。' }, bad: { name: '衰神', t: '弄丟一張道具卡，不能買地也不能蓋房子。' },
};
const GOD_TURNS = 4;
// 小夥伴的任務：路上隨時有一隻在等人，經過就接到一個任務，4 回合內完成有獎勵，沒完成不罰。一個人一次只接一個
const PALS = [{ name: '小橘貓', gift: '' }, { name: '小藥丸', gift: '一張道具卡' }, { name: '青蛙', gift: '免費加蓋一棟' }];
const PAL_ROUNDS = 3, QUEST_TURNS = 4, QUEST_CASH = 1500; // 等 3 輪沒人經過就換地方
// ok＝接到時來不來得及做到；near＝前方 20 格內有沒有這種格子
const near = (p, f) => { for (let n = 1; n <= 20; n++) if (f((p.pos + n) % SIZE)) return true; return false; };
const QUESTS = {
  buy: { t: () => '買到一塊地', ok: p => !hasGod(p, 'bad') && near(p, t => TILES[t].price && !S.own[t] && p.cash >= TILES[t].price) },
  build: { t: () => '蓋一棟房子', ok: p => !hasGod(p, 'bad') && ownedBy(p.id).some(t => canBuild(t) && p.cash >= TILES[t].cost && (fullSet(t) || near(p, x => x === t))) },
  go: { t: () => '經過起點', ok: p => p.pos >= SIZE - 20 },
  tool: { t: () => '用一張道具卡', ok: p => p.tools.length > 0 },
  stop: { t: () => '停在任何一個車站', ok: p => near(p, t => TILES[t].k === 'stop') },
  card: { t: () => '停在機會或命運', ok: p => near(p, t => !!CARDS[TILES[t].k]) },
  group: { t: q => `停在${GROUPS[q.g]}的任何一塊地`, ok: () => true },
};
const palGift = k => PALS[k].gift || money(QUEST_CASH * boost()); // 小橘貓給現金，衝刺時加倍
const questText = q => QUESTS[q.q].t(q);
let S = { phase: 'lobby' };
let rand = Math.random;

const money = n => `${(Number(n) || 0).toLocaleString('en-US')} 元`;
const alive = () => S.ps.filter(p => !p.out);
const cur = () => S.ps[S.turn];
const actor = () => (S.step === 'offer' ? S.ps[S.offer.to] : S.step === 'bid' ? S.ps[S.auction.left[0]] : cur()); // 現在該誰決定；有人出價收購時是地主，拍賣時是輪到出價的人
// 現金只能從這裡進出，順便記帳
const gain = (p, n, cat, why) => { note(p, n, why); p.book[cat] = (p.book[cat] || 0) + n; };
// 現金增減，連同原因留給畫面顯示；同一步裡的多筆合在一起（S.mv＝第幾步）
function note(p, n, why) {
  if (!n) return;
  if (!p.last || p.last.k !== S.mv) p.last = { k: S.mv, d: 0, why: [] };
  p.cash += n; p.last.d += n; if (!p.last.why.includes(why)) p.last.why.push(why);
}
const ownedBy = i => { const out = []; for (const t in S.own) if (S.own[t].by === i) out.push(Number(t)); return out; };
const say = (text, by = null) => { S.log.push({ text, by }); if (S.log.length > 120) S.log.shift(); };
const fullSet = t => TILES[t].g && TILES.every((x, i) => x.g !== TILES[t].g || (S.own[i] && S.own[i].by === S.own[t].by));
const landWorth = t => TILES[t].price + S.own[t].lv * (TILES[t].cost || 0);
const pawnPay = t => TILES[t].price * PAWN, redeemCost = t => Math.round(TILES[t].price * REDEEM);
const resale = t => Math.round(TILES[t].price * RESALE) - (S.own[t].pawn ? pawnPay(t) : 0);
const credit = p => Math.max(0, LOAN_MAX - p.loan);
const worth = i => S.ps[i].cash + S.ps[i].save - S.ps[i].loan + ownedBy(i).reduce((s, t) => s + landWorth(t) - (S.own[t].pawn ? pawnPay(t) : 0), 0);
// 最多還能籌到多少：存款＋還能借的＋拆房子、賣地
const canRaise = i => S.ps[i].save + credit(S.ps[i]) + ownedBy(i).reduce((s, t) => s + resale(t) + S.own[t].lv * (TILES[t].cost || 0) / 2, 0);
const canBuild = t => { const o = S.own[t], x = TILES[t]; return !!x.cost && o.lv < MAX_LV && !o.pawn; };
// 第 11 輪起每 5 輪漲一次（+50%），不然錢一直變多，玩到剩一人會拖上百輪
// 剛用掉的卡，畫面拿來放特效：k 0–5 是道具卡，6 免付過路費、7 免費交保、8 拍賣成交、9 最後衝刺；t 哪一格、to 對誰（拍賣是成交價）；n 遞增，各家畫面用它分辨放過了沒
const effect = (k, by, t, to = -1) => { S.fx = { n: (S.fx ? S.fx.n : 0) + 1, k, by, t, to }; };
const inflation = () => 1 + 0.5 * Math.max(0, Math.floor((S.round - 6) / 5));
// 有輪數上限的局，最後三輪衝刺：過路費（含車站）、起點獎金、任務獎金都加倍
const SPRINT = 3, sprint = () => !!S.limit && S.round > S.limit - SPRINT, boost = () => sprint() ? 2 : 1;
// 踩到要付多少（含集滿、物價、衝刺與上限，取到十位數）；車站不用蓋房子，所以不跟著物價漲
function rentAt(t, lv, full, stops) { return TILES[t].k === 'stop' ? 500 * 2 ** (stops - 1) * boost() : cap(Math.round(TILES[t].price * RENT_X[lv] * (full ? SET_X : 1) * inflation() * boost() / 10) * 10); }
const rentOf = t => S.own[t].pawn ? 0 : rentAt(t, S.own[t].lv, fullSet(t), ownedBy(S.own[t].by).filter(x => TILES[x].k === 'stop').length);

// list: [{ name, human }]；limit: 幾輪後結算，0＝玩到只剩一人
function newGame(list, limit, map = MAP) {
  useMap(map);
  S = { phase: 'play', id: rand(), map, step: 'roll', turn: Math.floor(rand() * list.length), round: 1, limit, own: {}, dice: [1, 1], die: 2, rollN: 0, mv: 0, doubles: 0, again: false, card: null, debt: null, steps: 0, log: [], turns: 0, built: false, offer: null, offered: false, used: false, blocks: {}, god: null, refused: {}, deck: { luck: [], fate: [] }, hist: [list.map(() => START_CASH)],
    ps: list.map((p, id) => ({ id, name: p.name, human: p.human, iq: p.iq ?? 1, mood: p.mood ?? 0, pos: 0, cash: START_CASH, save: 0, loan: 0, book: {}, jail: 0, free: 0, pass: 0, tools: [], god: null, out: false })) };
  S.first = S.turn; // 輪到先走的人才算新的一輪，大家回合數才一樣
  say(`遊戲開始，每人 ${money(START_CASH)}。${cur().name} 先走。`);
}

function passGo(p) {
  gain(p, GO_PAY * boost(), 'salary', '經過起點'); questHit(p, 'go');
  const got = Math.min(SAVE_MAX, Math.round(p.save * SAVE_RATE)), due = Math.round(p.loan * LOAN_RATE);
  p.save += got;
  if (got) p.book.interest = (p.book.interest || 0) + got;
  if (p.cash >= due) { if (due) gain(p, -due, 'interest', '貸款利息'); } else { p.loan += due; p.book.interest = (p.book.interest || 0) - due; }
  say(`${p.name} 經過起點，領 ${money(GO_PAY * boost())}${got ? `，存款利息 ${money(got)}` : ''}${due ? `，貸款利息付 ${money(due)}` : ''}。`, p.id);
}
function walk(p, n) {
  const d = Math.sign(n); let k = 0;
  S.step = 'moving'; S.shopping = false;
  while (k < Math.abs(n)) {
    k++; p.pos = (p.pos + d + SIZE) % SIZE;
    if (d > 0 && p.pos === 0) passGo(p);
    if (TILES[p.pos].k === 'rest') S.shopping = true; // 走完先逛商店，再處理落點
    if (S.god && S.god.t === p.pos) { const k = S.god.k; S.god = null; meetGod(p, k); }
    if (S.pal && S.pal.t === p.pos && !p.quest) meetPal(p);
    if (S.blocks[p.pos]) { delete S.blocks[p.pos]; say(`${p.name} 撞上${TILES[p.pos].name}的路障，停了下來。`, p.id); break; }
  }
  S.steps = k * d;
}
function getTool(p, i = Math.floor(rand() * TOOLS.length)) {
  if (p.tools.length >= HAND) return say(`${p.name} 的道具卡滿了，沒辦法再拿。`, p.id);
  p.tools.push(i); say(`${p.name} 拿到${TOOLS[i].name}。`, p.id);
}
function meetGod(p, k) {
  // 抽卡請來的神明若已在路上或別人身上，就從那裡過來
  if (S.god && S.god.k === k) S.god = null;
  S.ps.forEach(o => { if (o !== p && hasGod(o, k)) { o.god = null; say(`${GODS[k].name}離開了 ${o.name}。`, o.id); } });
  p.god = { k, left: GOD_TURNS };
  say(`${p.name} 遇到${GODS[k].name}！${GODS[k].t}`, p.id);
  if (k === 'rich') gain(p, 1000, 'card', '財神');
  if (k === 'luck') getTool(p);
  if (k === 'poor') alive().filter(o => o !== p).forEach(o => { const n = Math.min(300, p.cash); gain(p, -n, 'card', '窮神'); gain(o, n, 'card', '窮神'); });
  if (k === 'bad' && p.tools.length) say(`${p.name} 弄丟了${TOOLS[p.tools.splice(Math.floor(rand() * p.tools.length), 1)[0]].name}。`, p.id);
}
// 沒人在等的時候，下一隻小夥伴出來；三隻輪流
function spawnPal() {
  if (S.pal) return;
  const free = TILES.map((x, i) => i).filter(i => i % SIDE && !S.blocks[i] && !(S.god && S.god.t === i) && !S.ps.some(p => !p.out && p.pos === i));
  if (!free.length) return;
  S.palN = (S.palN || 0) + 1; S.pal = { k: S.palN % PALS.length, t: free[Math.floor(rand() * free.length)], left: PAL_ROUNDS };
  say(`${PALS[S.pal.k].name}在${TILES[S.pal.t].name}等人接任務。`);
}
// 任務有進展，畫面拿來讓小夥伴反應：done＝完成，不然是剛接到
const errand = (k, by, done) => { S.errand = { n: (S.errand ? S.errand.n : 0) + 1, k, by, done }; };
function meetPal(p) {
  const k = S.pal.k, all = Object.keys(QUESTS).filter(q => QUESTS[q].ok(p)), q = all[Math.floor(rand() * all.length)];
  const g = TILES[(p.pos + 5 + Math.floor(rand() * 10)) % SIZE].g || 'F'; S.pal = null;
  p.quest = { k, q, left: QUEST_TURNS }; if (q === 'group') p.quest.g = g;
  errand(k, p.id, false); say(`${p.name} 接到${PALS[k].name}的任務：${QUEST_TURNS} 回合內${questText(p.quest)}，獎勵：${palGift(k)}。`, p.id);
}
// 做了一件事，看看是不是任務要的；t＝停在哪一格
function questHit(p, did, t) {
  const q = p.quest; if (!q || q.q !== did || (did === 'group' && TILES[t].g !== q.g)) return;
  p.quest = null; errand(q.k, p.id, true); say(`${p.name} 完成${PALS[q.k].name}的任務！`, p.id);
  const lot = q.k === 2 && !hasGod(p, 'bad') ? ownedBy(p.id).sort((a, b) => landWorth(b) - landWorth(a)).find(canBuild) : null;
  if (lot != null) { S.own[lot].lv++; say(`${p.name} 的${TILES[lot].name}免費加蓋一棟。`, p.id); }
  else if (q.k === 1 && p.tools.length < HAND) getTool(p);
  else { const n = QUEST_CASH * boost(); gain(p, n, 'card', '任務獎金'); say(`${p.name} 領到任務獎金 ${money(n)}。`, p.id); } // 沒地方蓋、卡片滿了也改領獎金
}
const hasGod = (p, k) => !!p.god && p.god.k === k;
function toJail(p, why) {
  Object.assign(p, { pos: JAIL, jail: 1 });
  S.again = false; S.steps = 0; S.step = 'next';
  say(`${p.name} ${why}，進了看守所。`, p.id);
}
// to：玩家編號、-1 銀行、-2 平分給其他玩家
function charge(amt, to, why, cat, tag) { // tag＝狀態列上的短原因
  const p = cur();
  if (cat === 'rentOut' && hasGod(p, 'rich')) { amt = Math.round(amt / 2); why = `靠財神打對折，${why}`; }
  if (cat === 'rentOut' && hasGod(p, 'poor')) { amt = cap(amt * 2); why = `被窮神害得付兩倍，${why}`; }
  if (cat === 'rentOut' && p.pass && amt >= PASS_MIN) { p.pass--; effect(6, p.id, p.pos); S.step = 'next'; return say(`${p.name} ${why}，用掉免付過路費卡，省下 ${money(amt)}。`, p.id); }
  say(`${p.name} ${why}，要付 ${money(amt)}。`, p.id);
  S.debt = { amt, to, cat, tag };
  if (p.cash >= amt) return payDebt();
  if (p.cash + canRaise(p.id) < amt) return bankrupt();
  S.step = 'debt';
}
function give(amt, to, cat, tag) {
  const inCat = cat === 'rentOut' ? 'rentIn' : cat;
  if (to >= 0) gain(S.ps[to], amt, inCat, tag);
  if (to === -2) { const o = alive().filter(p => p.id !== S.turn); o.forEach(p => gain(p, Math.floor(amt / o.length), inCat, tag)); }
}
function payDebt() {
  const { amt, to, cat, tag } = S.debt;
  gain(cur(), -amt, cat, tag); give(amt, to, cat, tag);
  S.debt = null; S.step = 'next';
}
function bankrupt() {
  const p = cur();
  give(p.cash + canRaise(p.id), S.debt.to, S.debt.cat, S.debt.tag); // 所有家當折現給債主，地回到銀行
  ownedBy(p.id).forEach(t => delete S.own[t]);
  Object.assign(p, { cash: 0, save: 0, loan: 0, tools: [], free: 0, pass: 0, god: null, quest: null, out: true, jail: 0 });
  S.debt = null; S.again = false; S.step = 'next';
  say(`${p.name} 付不出來，破產出局。名下的地重新開放購買。`, p.id);
}
// 籌一次錢：先領存款，再典當、貸款，最後才拆房子、賣地
function raiseOnce(p, need) {
  const mine = ownedBy(p.id).sort((a, b) => landWorth(a) - landWorth(b)), pawn = mine.find(t => !S.own[t].lv && !S.own[t].pawn), house = mine.find(t => S.own[t].lv);
  if (p.save) return ACTS.take(p, Math.min(p.save, need));
  if (pawn != null) return ACTS.pawn(p, pawn);
  if (credit(p)) return ACTS.borrow(p, Math.min(credit(p), Math.ceil(need / 1000) * 1000));
  if (house != null) return ACTS.down(p, house);
  ACTS.drop(p, mine[0]);
}

function landOn() {
  const p = cur(), t = p.pos, x = TILES[t], o = S.own[t];
  if (S.shopping) { S.shopping = false; if (x.k === 'rest') getTool(p); S.step = 'shop'; return shopEnd(p); } // 停在上面才送一張
  S.step = 'next'; questHit(p, x.g ? 'group' : CARDS[x.k] ? 'card' : x.k, t);
  if (x.price && hasGod(p, 'bad') && (!o || (o.by === p.id && canBuild(t)))) say(`${p.name} 被衰神纏著，${o ? '蓋不了房子' : '買不了地'}。`, p.id), o || startAuction();
  else if (x.price && !o) {
    if (p.cash >= x.price) S.step = 'buy';
    else { say(`${p.name} 到了${x.name}，錢不夠買。`, p.id); startAuction(); }
  } else if (x.price && o.by === p.id) {
    if (canBuild(t) && p.cash >= x.cost) S.step = 'build';
  } else if (x.price && o.pawn) say(`${p.name} 走到 ${S.ps[o.by].name} 的${x.name}，典當中，不用付過路費。`, p.id);
  else if (x.price) charge(rentOf(t), o.by, `走到 ${S.ps[o.by].name} 的${x.name}`, 'rentOut', `${x.name}過路費`);
  else if (x.k === 'tax') charge(TAX, -1, '要繳稅', 'tax', '繳稅');
  else if (x.k === 'arrest') toJail(p, '被逮捕');
  else if (CARDS[x.k]) {
    const d = S.deck[x.k]; // 整疊抽完才重洗，不會一直抽到同一張
    if (!d.length) d.push(...CARDS[x.k].map((_, i) => [rand(), i]).sort((a, b) => a[0] - b[0]).map(e => e[1]));
    S.card = { deck: x.k, i: d.pop() };
    S.step = 'card';
    say(`${p.name} 抽到${x.name}：${cardText(x.k, S.card.i)}`, p.id);
  }
}
// 拍賣：有人不買或買不了的地，其他人各暗中出一次價，最高的買走；同價時下一個輪到的人優先。電腦的價錢開標時才算，不用等
const BIDS = [.5, .7, .9, 1.1, 1.4]; // 地價的幾倍
const bidPay = (t, k) => Math.round(TILES[t].price * BIDS[k - 1] / 10) * 10; // k＝第幾種價錢，從 1 開始
const bidders = () => S.ps.map((_, i) => S.ps[(S.turn + 1 + i) % S.ps.length]).filter(o => o.id !== S.turn && !o.out && !hasGod(o, 'bad') && o.cash >= bidPay(S.auction.t, 1)); // 照輪到的順序
function startAuction() {
  S.auction = { t: cur().pos, left: [], bids: {} };
  S.auction.left = bidders().filter(o => o.human && !o.auto).map(o => o.id);
  nextBid();
}
function nextBid() {
  if (S.auction.left.length) { S.step = 'bid'; return; }
  const { t, bids } = S.auction, all = bidders().map(o => ({ o, k: bids[o.id] ?? aiBid(o, t) })).filter(b => b.k), top = all.slice().sort((a, b) => b.k - a.k)[0];
  S.auction = null; S.step = 'next';
  if (!top) return say(`${TILES[t].name}拍賣沒有人出價，還是空地。`);
  const p = top.o, n = bidPay(t, top.k);
  say(`拍賣${TILES[t].name}：${all.map(b => `${b.o.name} 出 ${money(bidPay(t, b.k))}`).join('、')}。`);
  gain(p, -n, 'estate', `標到${TILES[t].name}`); S.own[t] = { by: p.id, lv: 0, pawn: false }; effect(8, p.id, t, n);
  say(`${p.name} 用 ${money(n)} 標到${TILES[t].name}${fullSet(t) ? `，集滿${GROUPS[TILES[t].g]}，過路費多五成` : ''}。`, p.id); questHit(p, 'buy');
}
// 卡片拿滿或哪張都買不起，就不用再逛了
const shopEnd = p => { if (p.tools.length >= HAND || TOOLS.every(t => p.cash < t.cost)) landOn(); };
function useCard() {
  const p = cur(), c = CARDS[S.card.deck][S.card.i], others = alive().filter(o => o !== p), mine = ownedBy(p.id).sort((a, b) => landWorth(b) - landWorth(a)), tag = cardText(S.card.deck, S.card.i).split(/[，。：]/)[0]; // 例如「發票中獎」
  S.card = null; S.step = 'next';
  if (c.cash > 0) gain(p, c.cash, 'card', tag);
  else if (c.cash) charge(-c.cash, -1, '依卡片', 'card', tag);
  else if (c.each > 0) others.forEach(o => { const n = Math.min(o.cash, c.each); gain(o, -n, 'card', '生日禮金'); gain(p, n, 'card', '生日禮金'); });
  else if (c.each) charge(-c.each * others.length, -2, '請大家喝珍奶', 'card', '請喝珍奶');
  else if (c.go != null || c.trip != null) walk(p, ((c.go ?? MAPS[MAP].trips[c.trip][0]) - p.pos + SIZE) % SIZE);
  else if (c.near) { let n = 1; while (TILES[(p.pos + n) % SIZE].k !== 'stop') n++; walk(p, n); }
  else if (c.back) walk(p, -c.back);
  else if (c.jail) toJail(p, '酒駕被抓');
  else if (c.free) p.free++;
  else if (c.pass) p.pass++;
  else if (c.tool) getTool(p);
  else if (c.perLand) { const n = mine.length * c.perLand; if (!n) say(`${p.name} 沒有地，什麼事也沒發生。`, p.id); else if (n < 0) charge(-n, -1, '依卡片', 'tax', tag); else { gain(p, n, 'card', tag); say(`${p.name} 有 ${mine.length} 塊地，領 ${money(n)}。`, p.id); } }
  else if (c.allCash) alive().forEach(o => gain(o, c.allCash, 'card', '普發現金'));
  else if (c.loanPct) { const n = Math.round(p.loan * c.loanPct / 100); p.loan -= n; p.book.card = (p.book.card || 0) + n; say(n ? `${p.name} 的貸款少了 ${money(n)}。` : `${p.name} 沒有貸款，用不到。`, p.id); }
  else if (c.god) meetGod(p, c.god);
  else if (c.again) S.again = true;
  else if (c.swap) { const free = others.filter(o => !o.jail), o = free[Math.floor(rand() * free.length)]; if (!o) say('其他人都在看守所，沒人可以交換。'); else { [p.pos, o.pos] = [o.pos, p.pos]; say(`${p.name} 和 ${o.name} 交換位置，到了${TILES[p.pos].name}。`, p.id); } }
  else if (c.steal) { const has = others.filter(o => o.tools.length), o = has[Math.floor(rand() * has.length)]; if (!o) say('其他人都沒有道具卡，抽不到。'); else if (p.tools.length >= HAND) say(`${p.name} 的道具卡滿了，沒辦法再拿。`, p.id); else { const i = o.tools.splice(Math.floor(rand() * o.tools.length), 1)[0]; p.tools.push(i); say(`${p.name} 從 ${o.name} 手上抽走${TOOLS[i].name}。`, p.id); } }
  else if (c.amnesty) { const out = alive().filter(o => o.jail); out.forEach(o => { o.jail = 0; }); say(out.length ? `${out.map(o => o.name).join('、')} 離開看守所。` : '看守所裡沒有人。'); }
  else if (c.allSave) alive().forEach(o => { const n = Math.round(o.save * c.allSave / 100); o.save += n; o.book.interest = (o.book.interest || 0) + n; });
  else if (c.allTax) alive().forEach(o => gain(o, -Math.round(o.cash * c.allTax / 100), 'tax', '全面查稅'));
  else if (c.shock) { const g = 'ABCDEF'[Math.floor(rand() * 6)], hit = Object.keys(S.own).filter(t => TILES[t].g === g && S.own[t].lv); hit.forEach(t => S.own[t].lv--); say(`震央在${GROUPS[g]}，${hit.length ? `${hit.map(t => TILES[t].name).join('、')}各倒一棟` : '還好沒有房子倒'}。`); }
  else if (c.cashPct) { const n = Math.round(p.cash * -c.cashPct / 100); gain(p, -n, 'card', tag); say(`${p.name} 損失 ${money(n)}。`, p.id); }
  else if (c.savePct) { const n = Math.round(p.save * c.savePct / 100); p.save += n; p.book.card = (p.book.card || 0) + n; say(n ? `${p.name} 的存款多了 ${money(n)}。` : `${p.name} 沒有存款，什麼也沒拿到。`, p.id); }
  else if (c.house) { const t = mine.find(canBuild); if (t == null) say(`${p.name} 沒有可以蓋的地，可惜了。`, p.id); else if (hasGod(p, 'bad')) say(`${p.name} 被衰神纏著，免費的房子蓋不了。`, p.id); else { S.own[t].lv++; say(`${p.name} 的${TILES[t].name}免費加蓋一棟。`, p.id); } }
  else if (c.quake) { const t = mine.find(y => S.own[y].lv); if (t == null) say(`${p.name} 沒有房子，逃過一劫。`, p.id); else { S.own[t].lv--; say(`${p.name} 的${TILES[t].name}倒了一棟。`, p.id); } }
  else if (c.gap) { const by = alive().sort((a, b) => b.cash - a.cash), hi = by[0], lo = by[by.length - 1], n = Math.min(hi.cash, c.gap); gain(hi, -n, 'card', '貧富補貼'); gain(lo, n, 'card', '貧富補貼'); say(`${hi.name} 補貼 ${lo.name} ${money(n)}。`); }
  else if (c.fix) { const n = ownedBy(p.id).reduce((s, t) => s + S.own[t].lv, 0) * c.fix; if (n) charge(n, -1, '要修房子', 'card', '修房子'); else say(`${p.name} 還沒有房子，不用付。`, p.id); }
}
function finish(why) {
  S.phase = 'end';
  S.card = S.debt = S.offer = null;
  S.hist.push(S.ps.map(p => worth(p.id)));
  S.rank = S.ps.map(p => p.id).sort((a, b) => S.ps[a].out - S.ps[b].out || worth(b) - worth(a));
  say(`${why}${S.ps[S.rank[0]].name} 獲勝！`, S.rank[0]);
}
// 路上同時只有一位神明；沒有的話每輪有一半機會出現在沒人的格子
function spawnGod() {
  if (S.god) { if (--S.god.left <= 0) { say(`${GODS[S.god.k].name}離開了${TILES[S.god.t].name}。`); S.god = null; } return; }
  if (S.round < 3 || rand() < 0.5) return;
  const kinds = Object.keys(GODS).filter(k => !S.ps.some(p => hasGod(p, k))), k = kinds[Math.floor(rand() * kinds.length)], free = TILES.map((x, i) => i).filter(i => i % SIDE && !S.blocks[i] && !S.ps.some(p => !p.out && p.pos === i));
  if (!k || !free.length) return;
  S.god = { k, t: free[Math.floor(rand() * free.length)], left: GOD_TURNS };
  say(`${GODS[k].name}出現在${TILES[S.god.t].name}！`);
}
function nextTurn() {
  if (alive().length < 2) return finish('');
  while (S.ps[S.first].out) S.first = (S.first + 1) % S.ps.length; // 先走的人出局後，換下一位活著的人當每輪起點
  S.turns++;
  if (S.again && !cur().out) { S.again = false; S.step = 'roll'; return; }
  S.doubles = 0; S.again = false; S.built = S.offered = S.used = false;
  if (cur().god && --cur().god.left <= 0) { say(`${GODS[cur().god.k].name}離開了 ${cur().name}。`, S.turn); cur().god = null; }
  if (cur().quest && --cur().quest.left <= 0) { say(`${cur().name} 沒趕上${PALS[cur().quest.k].name}的任務。`, S.turn); cur().quest = null; }
  do {
    S.turn = (S.turn + 1) % S.ps.length;
    if (S.turn === S.first) { spawnGod(); if (S.pal && --S.pal.left <= 0) S.pal = null; const was = inflation(); S.hist.push(S.ps.map(p => worth(p.id))); S.round++; if (inflation() > was && !(S.limit && S.round > S.limit)) say(`第 ${S.round} 輪，物價上漲！過路費變成原價的 ${inflation()} 倍，車站不漲。`); }
  } while (cur().out);
  if (S.limit && S.round > S.limit) { S.round = S.limit; return finish(`${S.limit} 輪結束，`); }
  if (S.turn === S.first && S.round === S.limit - SPRINT + 1) { effect(9, S.turn, 0); say(`最後 ${SPRINT} 輪衝刺！過路費、起點獎金和任務獎金都加倍。`); }
  spawnPal();
  S.step = 'roll';
}

const ACTS = {
  // 用道具卡：n＝卡片編號＋10×指定的格子、玩家或步數
  use(p, n) {
    const i = n % 10, x = Math.floor(n / 10), at = p.tools.indexOf(i), o = S.own[x], here = S.own[p.pos];
    if (S.used || !(n >= 0) || at < 0) return;
    const ok = [() => x < SIZE && !S.blocks[x] && !S.ps.some(q => !q.out && q.pos === x), () => o && o.by !== p.id && o.lv > 0, () => here && here.by !== p.id && !here.pawn && !hasGod(p, 'bad') && p.cash >= landWorth(p.pos), () => true,
      () => S.ps[x] && x !== p.id && !S.ps[x].out && !S.ps[x].jail, () => x >= 2 && x <= 12 && !p.jail][i];
    if (!ok || !ok()) return;
    S.used = true; p.tools.splice(at, 1); questHit(p, 'tool');
    effect(i, p.id, [x, x, p.pos, -1, JAIL, (p.pos + x) % SIZE][i], i === 4 ? x : -1);
    if (i === 0) { S.blocks[x] = true; say(`${p.name} 在${TILES[x].name}放了路障。`, p.id); }
    if (i === 1) { o.lv = Math.max(0, o.lv - 2); say(`${p.name} 派怪獸踩爛了 ${S.ps[o.by].name} 在${TILES[x].name}的房子。`, p.id); }
    if (i === 2) { const was = S.ps[here.by], cost = landWorth(p.pos); gain(p, -cost, 'estate', `買${TILES[p.pos].name}`); gain(was, cost, 'sale', `賣${TILES[p.pos].name}`); here.by = p.id; questHit(p, 'buy'); say(`${p.name} 用購地卡，花 ${money(cost)} 買下 ${was.name} 的${TILES[p.pos].name}。`, p.id); }
    if (i === 3) { const all = alive(), each = Math.floor(all.reduce((s, q) => s + q.cash, 0) / all.length); all.forEach(q => gain(q, each - q.cash, 'card', '均富卡')); say(`${p.name} 用均富卡，每個人的現金都變成 ${money(each)}。`, p.id); }
    if (i === 4) { Object.assign(S.ps[x], { pos: JAIL, jail: 1 }); say(`${p.name} 陷害 ${S.ps[x].name}，把人送進看守所。`, p.id); }
    if (i === 5) { const a = Math.ceil(x / 2); S.dice = [a, x - a]; S.die = 2; S.rollN++; say(`${p.name} 用遙控骰子，走 ${x} 步。`, p.id); walk(p, x); }
  },
  roll(p, kind) {
    // 三種骰子：1＝一顆、2＝兩顆、12＝一顆 12 面；只有兩顆才有同點，所以在看守所一律用兩顆
    const die = S.die = !p.jail && (kind === 1 || kind === 12) ? kind : 2;
    S.dice = Array.from({ length: die === 2 ? 2 : 1 }, () => 1 + Math.floor(rand() * (die === 12 ? 12 : 6))); S.rollN++;
    const n = S.dice.reduce((a, b) => a + b), same = S.dice[0] === S.dice[1];
    if (p.jail) {
      if (!same && p.jail < 3) { p.jail++; S.step = 'next'; return say(`${p.name} 擲出 ${S.dice.join('、')}，不是同點，繼續待在看守所。`, p.id); }
      if (!same) {
        // 第三次還沒擲出同點：強制付保釋金再走
        p.jail = 0;
        if (p.cash + canRaise(p.id) < BAIL) { S.debt = { amt: BAIL, to: -1, cat: 'tax' }; return bankrupt(); }
        while (p.cash < BAIL) raiseOnce(p, BAIL - p.cash);
        gain(p, -BAIL, 'tax', '保釋金');
        say(`${p.name} 關滿三次，付 ${money(BAIL)} 出來。`, p.id);
      } else { p.jail = 0; say(`${p.name} 擲出同點，離開看守所！`, p.id); }
    } else if (same) {
      if (++S.doubles === 3) return toJail(p, '連續三次擲出同點');
      S.again = true;
    }
    say(`${p.name} ${{ 1: '擲 1 顆骰子，', 12: '擲 12 面骰，' }[die] || ''}擲出 ${S.dice.join('、')}，走 ${n} 步${S.again ? '，同點可以再擲一次' : ''}。`, p.id);
    walk(p, n);
  },
  bail(p) { if (!p.jail || p.cash < BAIL) return; gain(p, -BAIL, 'tax', '保釋金'); p.jail = 0; say(`${p.name} 付 ${money(BAIL)} 保釋金。`, p.id); },
  free(p) { if (!p.jail || !p.free) return; p.free--; p.jail = 0; effect(7, p.id, p.pos); say(`${p.name} 用掉免費交保卡。`, p.id); },
  buy(p) {
    const x = TILES[p.pos];
    gain(p, -x.price, 'estate', `買${x.name}`); S.own[p.pos] = { by: p.id, lv: 0, pawn: false }; S.step = 'next'; questHit(p, 'buy');
    say(`${p.name} 花 ${money(x.price)} 買下${x.name}${fullSet(p.pos) ? `，集滿${GROUPS[x.g]}，過路費多五成` : ''}。`, p.id);
  },
  build(p) { addHouse(p, p.pos); S.step = 'next'; },
  pass() { if (S.step === 'buy') startAuction(); else if (S.step === 'shop') landOn(); else S.step = 'next'; },
  bid(p, k) { if (!BIDS[k - 1] || p.cash < bidPay(S.auction.t, k)) return; S.auction.bids[p.id] = k; S.auction.left.shift(); nextBid(); },
  shop(p, n) { const t = TOOLS[n - 1]; if (!t || p.cash < t.cost || p.tools.length >= HAND) return; gain(p, -t.cost, 'shop', `買${t.name}`); p.tools.push(n - 1); say(`${p.name} 花 ${money(t.cost)} 買了${t.name}。`, p.id); if (TILES[p.pos].k === 'rest') shopEnd(p); else landOn(); }, // n＝卡片編號＋1；只是經過的話限買一張，不然怪獸卡滿天飛，飯店蓋不起來
  nobid(p) { S.auction.bids[p.id] = 0; S.auction.left.shift(); nextBid(); },
  ok() { useCard(); },
  // ── 房地產管理 ──
  up(p, t) { if (!isMine(p, t) || S.built || hasGod(p, 'bad') || !fullSet(t) || !canBuild(t) || p.cash < TILES[t].cost) return; S.built = true; addHouse(p, t); },
  down(p, t) { if (!isMine(p, t) || !S.own[t].lv) return; S.own[t].lv--; gain(p, TILES[t].cost / 2, 'sale', `拆${TILES[t].name}`); say(`${p.name} 拆賣${TILES[t].name}的一棟房子，拿回 ${money(TILES[t].cost / 2)}。`, p.id); },
  pawn(p, t) { if (!isMine(p, t) || S.own[t].lv || S.own[t].pawn) return; S.own[t].pawn = true; gain(p, pawnPay(t), 'sale', `典當${TILES[t].name}`); say(`${p.name} 典當${TILES[t].name}，拿到 ${money(pawnPay(t))}。贖回前收不到過路費。`, p.id); },
  redeem(p, t) { if (!isMine(p, t) || !S.own[t].pawn || p.cash < redeemCost(t)) return; gain(p, -redeemCost(t), 'sale', `贖回${TILES[t].name}`); S.own[t].pawn = false; say(`${p.name} 花 ${money(redeemCost(t))} 贖回${TILES[t].name}。`, p.id); },
  drop(p, t) { if (!isMine(p, t) || S.own[t].lv) return; const n = resale(t); delete S.own[t]; gain(p, n, 'sale', `賣${TILES[t].name}`); say(`${p.name} 把${TILES[t].name}賣給銀行，拿回 ${money(n)}。`, p.id); },
  // 向別的玩家出價收購：n＝格子編號＋100×出價等級（網路上只傳一個整數）
  offer(p, n) {
    const t = n % 100, x = OFFER_X[Math.floor(n / 100)], o = S.own[t];
    if (S.offered || hasGod(p, 'bad') || !x || !o || o.by === p.id || o.pawn || p.cash < landWorth(t) * x) return;
    S.offered = true; S.offer = { t, from: p.id, to: o.by, price: landWorth(t) * x }; S.step = 'offer';
    say(`${p.name} 想用 ${money(S.offer.price)} 跟 ${S.ps[o.by].name} 買${TILES[t].name}。`, p.id);
  },
  // 用自己的地換別人的地，房子跟著走，可以補錢：n＝自己的格子＋100×對方的格子＋10000×補錢的編號。和出價收購共用每回合一次
  swap(p, n) {
    const give = n % 100, t = Math.floor(n / 100) % 100, cash = SWAP_CASH[Math.floor(n / 10000)], o = S.own[t], own = S.own[give], q = o && S.ps[o.by];
    if (S.offered || cash == null || !own || own.by !== p.id || own.pawn || !o || o.by === p.id || o.pawn || hasGod(p, 'bad') || hasGod(q, 'bad') || p.cash < cash || q.cash < -cash) return;
    S.offered = true; S.offer = { t, from: p.id, to: o.by, price: cash, give }; S.step = 'offer';
    say(`${p.name} 想用${swapText(S.offer)}，換 ${q.name} 的${TILES[t].name}。`, p.id);
  },
  yes(p) {
    const { t, from, price, give } = S.offer, b = S.ps[from];
    if (give != null) {
      gain(b, -price, 'estate', '交換土地'); gain(p, price, 'estate', '交換土地'); S.own[t].by = from; S.own[give].by = p.id; S.offer = null; S.step = 'roll';
      say(`交換成功！${b.name} 換到${TILES[t].name}，${p.name} 換到${TILES[give].name}。`, from);
      return [t, give].filter(fullSet).forEach(x => say(`${S.ps[S.own[x].by].name} 集滿${GROUPS[TILES[x].g]}，過路費多五成！`, S.own[x].by));
    }
    gain(b, -price, 'estate', `買${TILES[t].name}`); gain(p, price, 'sale', `賣${TILES[t].name}`); S.own[t].by = from; S.offer = null; S.step = 'roll'; questHit(b, 'buy');
    say(`成交！${TILES[t].name}換 ${b.name} 當地主${fullSet(t) ? `，集滿${GROUPS[TILES[t].g]}，過路費多五成` : ''}。`, from);
  },
  no(p) { const o = S.offer; S.refused[o.give != null ? `${o.give}/${o.t}` : o.t] = S.round; say(`${p.name} 不${o.give != null ? '換' : '賣'}${TILES[o.t].name}。`, p.id); S.offer = null; S.step = 'roll'; },
  // ── 現金管理 ──
  save(p, n) { if (!(n > 0) || n > p.cash) return; note(p, -n, '存錢'); p.save += n; say(`${p.name} 存了 ${money(n)}。`, p.id); },
  take(p, n) { if (!(n > 0) || n > p.save) return; p.save -= n; note(p, n, '領存款'); say(`${p.name} 領出 ${money(n)}。`, p.id); },
  borrow(p, n) { if (!(n > 0) || n > credit(p)) return; p.loan += n; note(p, n, '貸款'); say(`${p.name} 向銀行借了 ${money(n)}。`, p.id); },
  repay(p, n) { if (!(n > 0) || n > p.cash || n > p.loan) return; p.loan -= n; note(p, -n, '還貸款'); say(`${p.name} 還了 ${money(n)} 貸款。`, p.id); },
};
const swapText = o => TILES[o.give].name + (o.price > 0 ? `加 ${money(o.price)}` : o.price < 0 ? `（要對方補 ${money(-o.price)}）` : '');
const isMine = (p, t) => !!S.own[t] && S.own[t].by === p.id;
function addHouse(p, t) {
  const x = TILES[t], o = S.own[t];
  gain(p, -x.cost, 'estate', `蓋${x.name}`); o.lv++;
  if (hasGod(p, 'luck') && o.lv < MAX_LV) { o.lv++; say(`福神幫忙，${x.name}多送一棟！`, p.id); }
  say(`${p.name} 在${x.name}${o.lv === MAX_LV ? '蓋了飯店' : `蓋到 ${o.lv} 棟房子`}，過路費變成 ${money(rentOf(t))}。`, p.id);
  questHit(p, 'build');
}
const RAISE = ['take', 'borrow', 'down', 'pawn', 'drop'];
const ALLOWED = { roll: ['roll', 'bail', 'free', 'save', 'repay', 'up', 'redeem', 'offer', 'swap', 'use', ...RAISE], buy: ['buy', 'pass'], build: ['build', 'pass'], card: ['ok'], debt: RAISE, offer: ['yes', 'no'], bid: ['bid', 'nobid'], shop: ['shop', 'pass'] };
const INT_ARGS = new Set(['use', 'offer', 'swap', 'bid', 'shop', 'up', 'down', 'pawn', 'redeem', 'drop', 'save', 'take', 'borrow', 'repay']);
// 唯一的操作入口：不是輪到的人、不是這一步能做的事，一律不理
function act(seat, a, t) {
  if (a === 'auto') { // 交給電腦代玩（t＝1 開、0 關）：不用等輪到自己
    const p = S.ps && S.ps[seat], on = !!t;
    if (S.phase !== 'play' || !p || p.out || !p.human || !!p.auto === on) return false;
    p.auto = on; say(on ? `${p.name} 交給電腦代玩。` : `${p.name} 換回自己玩。`); return true;
  }
  if (S.phase !== 'play' || S.paused || seat !== actor().id || !(ALLOWED[S.step] || []).includes(a)) return false;
  if (INT_ARGS.has(a) && !Number.isSafeInteger(t)) return false;
  S.mv = (S.mv || 0) + 1; ACTS[a](actor(), t);
  if (S.step === 'debt' && cur().cash >= S.debt.amt) payDebt();
  return true;
}

// ── 電腦玩家 ──
const groupOf = t => TILES.map((x, i) => i).filter(i => TILES[i].g && TILES[i].g === TILES[t].g);
const holds = (i, t) => groupOf(t).filter(x => S.own[x] && S.own[x].by === i).length;
const vacant = () => TILES.filter((y, i) => y.price && !S.own[i]).length;
// 智商 iq：0 簡單（常常亂選、漏做）、1 普通、2 聰明（看前方的危險決定留多少現金）
// 個性：buf 留的現金乘幾倍、far 愛走遠、mean 愛用卡片害人、deal 愛買賣地。電腦代玩、代打真人時一律用普通的
const MOODS = [{ name: '普通', buf: 1 }, { name: '保守', buf: 2 }, { name: '大膽', buf: .4, far: 1 }, { name: '搗蛋', buf: 1, mean: 1 }, { name: '生意人', buf: 1, deal: 1 }];
const mood = p => !p.human && MOODS[p.mood] || MOODS[0], iq = p => p.human ? 1 : p.iq ?? 1;
const slip = (p, x) => iq(p) === 0 && rand() < x; // 笨電腦有 x 的機會出錯
// 花完錢手上至少要留多少
function reserve(p, n) {
  if (iq(p) === 2) { let worst = 0; for (let k = 1; k <= 12; k++) { const t = (p.pos + k) % SIZE, o = S.own[t]; if (o && o.by !== p.id) worst = Math.max(worst, rentOf(t)); } n = Math.min(n, Math.max(200, worst)); }
  return n * mood(p).buf;
}
// 名下的地對電腦來說值多少：集滿的算兩倍，差一塊的多一點
const estate = i => { const stops = ownedBy(i).filter(t => TILES[t].k === 'stop').length; return ownedBy(i).reduce((s, t) => s + landWorth(t) * (!TILES[t].g ? 1 + .15 * stops : fullSet(t) ? 2 : holds(i, t) === groupOf(t).length - 1 ? 1.25 : 1), 0); };
// a 用 x 換 b 的 y，兩邊的地各多值多少（只是試算，馬上換回來）
function swapGains(a, x, b, y) {
  const was = [estate(a), estate(b)]; S.own[x].by = b; S.own[y].by = a;
  const now = [estate(a), estate(b)]; S.own[x].by = a; S.own[y].by = b;
  return [now[0] - was[0], now[1] - was[1]];
}
// 自己要有賺，對方賺很多時自己也要分到一些；聰明的要求更多，生意人好商量
const swapOk = (p, mine, theirs) => mine > 0 && mine >= theirs * (mood(p).deal ? .2 : iq(p) === 2 ? .6 : .35);
// 找一筆能讓自己集滿、對方也會答應的交換
function aiSwap(p) {
  if (S.offered || hasGod(p, 'bad') || iq(p) === 0) return false;
  const mine = ownedBy(p.id).filter(t => !S.own[t].pawn && !fullSet(t)); let best = null, top = 500;
  for (const y of Object.keys(S.own).map(Number)) {
    const o = S.ps[S.own[y].by]; if (o === p || S.own[y].pawn || !TILES[y].g || hasGod(o, 'bad') || holds(p.id, y) !== groupOf(y).length - 1) continue;
    for (const x of mine) {
      if (TILES[x].g === TILES[y].g || S.round - S.refused[`${x}/${y}`] < 5) continue;
      const [a, b] = swapGains(p.id, x, o.id, y);
      SWAP_CASH.forEach((c, k) => { if (a - c > top && (c <= 0 || p.cash - c >= reserve(p, 1500)) && o.cash >= -c && swapOk(p, a - c, b + c) && swapOk(o, b + c, a - c)) { top = a - c; best = x + 100 * y + 10000 * k; } });
    }
  }
  return best != null && act(p.id, 'swap', best);
}
// 擲骰前先管帳：每次只做一件事，條件都有留緩衝，不會存了又領、借了又還
function aiManage(p) {
  const mine = ownedBy(p.id), land = iq(p) < 2 && vacant() > 6, keep = land ? 10000 : vacant() > 4 ? 6000 : 3500;
  if (p.cash < 1200 && p.save) return act(p.id, 'take', Math.min(p.save, 3000));
  if (p.loan && p.cash > 4000 && !(iq(p) === 2 && vacant() > 10)) return act(p.id, 'repay', Math.min(p.loan, p.cash - 3000));
  const back = mine.find(t => S.own[t].pawn && p.cash - redeemCost(t) > 2500);
  if (back != null) return act(p.id, 'redeem', back);
  const up = S.built || hasGod(p, 'bad') ? null : mine.filter(t => TILES[t].g && fullSet(t) && canBuild(t) && p.cash - TILES[t].cost > reserve(p, 2000)).sort((a, b) => S.own[a].lv - S.own[b].lv || TILES[b].price - TILES[a].price)[0];
  if (up != null) return act(p.id, 'up', up);
  if (aiSwap(p)) return true;
  // 只差一塊就集滿（生意人，和玩到剩一人的聰明電腦，差兩塊就開始收）：先出 1.5 倍，被拒絕過就加到 2 倍
  const bid = t => (S.refused[t] ? 2 : 1);
  const want = S.offered || hasGod(p, 'bad') ? null : mine.filter(t => TILES[t].g && holds(p.id, t) >= groupOf(t).length - (mood(p).deal || iq(p) === 2 && !S.limit ? 2 : 1) && !fullSet(t)).map(t => groupOf(t).find(x => !isMine(p, x) && S.own[x]) ?? -1)
    .find(t => S.own[t] && !S.own[t].pawn && p.cash + p.save - landWorth(t) * OFFER_X[bid(t)] > reserve(p, 2500) && !(S.round - S.refused[t] < 5));
  if (want != null) { const cost = landWorth(want) * OFFER_X[bid(want)]; return p.cash < cost ? act(p.id, 'take', Math.ceil(cost - p.cash)) : act(p.id, 'offer', want + 100 * bid(want)); }
  if (p.cash > keep + 2000) return act(p.id, 'save', p.cash - keep);
  // 簡單和普通的：買地只能用現金，空地還多時少存一點，現金不多就先領出來
  if (land && p.save && p.cash < 4500) return act(p.id, 'take', Math.min(p.save, 5000));
  // 聰明的：趁空地還多，先領存款、再借錢搶地
  if (iq(p) === 2 && p.save && p.cash < 3000 && vacant() > 10) return act(p.id, 'take', Math.min(p.save, 5000));
  if (iq(p) === 2 && !p.loan && p.cash < 3000 && vacant() > 10) return act(p.id, 'borrow', 5000);
  if (!p.loan && !p.save && p.cash < 1500 && vacant() > 6 && mood(p).buf < 2) return act(p.id, 'borrow', 4000);
  return false;
}
// 走 n 步對任務有沒有幫助；手上沒任務時，會經過小夥伴也好
function questScore(p, n) {
  const q = p.quest, t = (p.pos + n) % SIZE, x = TILES[t]; if (!q) return S.pal && (S.pal.t - p.pos + SIZE) % SIZE <= n ? .5 : 0;
  return { go: p.pos + n >= SIZE, stop: x.k === 'stop', card: !!CARDS[x.k], group: x.g === q.g }[q.q] ? 1.5 : 0;
}
// 走 n 步的落點有多好：能集滿的地＞空地＞自己能蓋的地＞沒事＞要付過路費
function stepScore(p, n) {
  const t = (p.pos + n) % SIZE, x = TILES[t], o = S.own[t]; return questScore(p, n) + (!x.price ? 0 : !o ? (p.cash > x.price + 800 ? x.price / 1000 + (x.g && holds(p.id, t) === groupOf(t).length - 1 ? 9 : 0) : 0) : o.by === p.id ? (canBuild(t) && p.cash > x.cost + 1500 ? 2 : 0) : -rentOf(t) / 1000);
}
// 同上，再加上經過起點能領的錢
const goScore = (p, n) => stepScore(p, n) + (p.pos + n >= SIZE ? GO_PAY * boost() / 1000 : 0);
const TWO = [1, 2, 3, 4, 5, 6].flatMap(a => [1, 2, 3, 4, 5, 6].map(b => a + b)); // 兩顆骰子的 36 種結果
// 電腦挑骰子：比較三種骰子的平均落點，經過起點能領錢也算；差不多就用兩顆（同點可以再擲）
function aiDie(p) {
  const avg = a => a.reduce((s, n) => s + goScore(p, n), 0) / a.length, six = [1, 2, 3, 4, 5, 6];
  if (iq(p) === 0) return [1, 2, 12][Math.floor(rand() * 3)];
  const one = avg(six), two = avg(TWO) + (iq(p) === 2 ? 1 : .3), twelve = avg([...six, ...six.map(n => n + 6)]) + (mood(p).far ? .5 : 0);
  return two >= one && two >= twelve ? 2 : one >= twelve ? 1 : 12;
}
// 用道具卡：簡單的亂指定；聰明的會算；搗蛋的見房子就拆、拿到就害人
function aiTool(p) {
  if (S.used || !p.tools.length) return false;
  const foes = alive().filter(o => o !== p), has = i => p.tools.includes(i), use = (i, x = 0) => act(p.id, 'use', i + 10 * x), lead = foes.slice().sort((a, b) => worth(b.id) - worth(a.id))[0];
  const here = S.own[p.pos];
  if (has(2) && here && here.by !== p.id && !here.pawn && !hasGod(p, 'bad') && p.cash > landWorth(p.pos) + reserve(p, 1500)) return use(2);
  if (iq(p) === 0) { // 不看時機，隨便挑一張、隨便指定
    const any = a => a[Math.floor(rand() * a.length)], i = any(p.tools), t = i === 1 ? any(Object.keys(S.own).map(Number).filter(t => S.own[t].by !== p.id && S.own[t].lv)) : i === 4 ? any(foes).id : i === 5 ? 2 + Math.floor(rand() * 11) : Math.floor(rand() * SIZE);
    return i !== 2 && t != null && act(p.id, 'use', i + 10 * t);
  }
  // 聰明的：先把現金存起來，再用均富卡分別人的
  if (has(3) && iq(p) === 2 && p.cash && foes.reduce((s, o) => s + o.cash, 0) > 1000 * foes.length) return act(p.id, 'save', p.cash);
  if (has(3) && p.cash < 0.6 * alive().reduce((s, o) => s + o.cash, 0) / alive().length) return use(3);
  if (has(1)) { const t = Object.keys(S.own).map(Number).filter(t => S.own[t].by !== p.id && S.own[t].lv >= (mood(p).mean ? 1 : 3)).sort((a, b) => rentOf(b) - rentOf(a))[0]; if (t != null) return use(1, t); }
  if (has(4) && !lead.jail && (vacant() > 3 || mood(p).mean)) return use(4, lead.id);
  if (has(0)) { const t = ownedBy(p.id).filter(t => rentOf(t) >= (mood(p).mean ? 100 : 800) && !S.blocks[t] && !S.ps.some(q => !q.out && q.pos === t) && foes.some(o => (t - o.pos + SIZE) % SIZE <= 12)).sort((a, b) => rentOf(b) - rentOf(a))[0]; if (t != null) return use(0, t); }
  if (has(5) && !p.jail) {
    const score = n => (iq(p) === 2 ? goScore : stepScore)(p, n), base = iq(p) === 2 ? TWO.reduce((s, n) => s + score(n), 0) / 36 : 0; // 聰明的跟自己擲比，前面很危險時也拿來躲
    const n = Array.from({ length: 11 }, (_, i) => i + 2).sort((a, b) => score(b) - score(a))[0]; if (score(n) - base > 2) return use(5, n);
  }
  return false;
}
// 拍賣出價：能集滿的肯出最高，擋別人集滿的其次，沒關係的地撿便宜；回傳 BIDS 的第幾種，0＝不出價
function aiBid(p, t) {
  if (slip(p, .5)) return 0;
  const x = TILES[t], n = x.g ? groupOf(t).length - 1 : 0, mine = x.g ? holds(p.id, t) : 0, block = iq(p) === 2 && n && alive().some(o => o !== p && holds(o.id, t) === n);
  const most = (n && mine === n ? 1.6 : block ? 1.2 : mine ? 1.05 : .8) * (mood(p).deal ? 1.15 : 1) * (.8 + rand() * .4), keep = reserve(p, mine ? 400 : 1200);
  let k = BIDS.length; while (k && (BIDS[k - 1] > most || p.cash - bidPay(t, k) < keep)) k--;
  return k;
}
// 逛商店：買手上沒有、現在就有用的；回傳卡片編號＋1，0＝不買
function aiShop(p) {
  const foes = alive().filter(o => o !== p), buy = i => !p.tools.includes(i) && p.cash - TOOLS[i].cost >= reserve(p, 3000);
  if (iq(p) === 0) { const i = Math.floor(rand() * TOOLS.length); return rand() < .5 && buy(i) ? i + 1 : 0; }
  if (buy(1) && foes.some(o => ownedBy(o.id).some(t => S.own[t].lv >= (mood(p).mean ? 1 : 3)))) return 2;
  if (buy(5)) return 6;
  if (mood(p).mean && buy(4)) return 5;
  return mood(p).mean && buy(0) ? 1 : 0;
}
function aiMove() {
  const p = actor(), x = TILES[p.pos];
  if (S.step === 'shop') { const n = aiShop(p); return act(p.id, n ? 'shop' : 'pass', n); }
  if (S.step === 'bid') { const k = aiBid(p, S.auction.t); return act(p.id, k ? 'bid' : 'nobid', k); }
  if (S.step === 'offer') {
    if (S.offer.give != null) { const { t, from, price, give } = S.offer, [a, b] = swapGains(from, give, p.id, t); return act(p.id, swapOk(p, b + price, a - price) && !slip(p, .3) ? 'yes' : 'no'); }
    const { t, from, price } = S.offer, x2 = price / landWorth(t), poor = p.cash + p.save < 1500;
    // 賣了會讓對方集滿的，要出到兩倍才考慮；自己快集滿的不賣
    return act(p.id, TILES[t].g && holds(p.id, t) > 1 && !poor ? 'no' : iq(p) === 2 && !poor && TILES[t].g && holds(from, t) === groupOf(t).length - 1 ? 'no' : x2 >= (TILES[t].g && holds(from, t) === groupOf(t).length - 1 ? 2 : mood(p).deal ? 1 : 1.5) || (poor && x2 >= 1.5) ? 'yes' : 'no');
  }
  if (S.step === 'roll') {
    if (!slip(p, .7) && (aiTool(p) || aiManage(p))) return true;
    if (p.jail && p.free) return act(p.id, 'free');
    // 還有很多空地時趕快出來買地；後期外面都是別人的飯店，待著比較安全
    if (p.jail && p.cash > 3000 && vacant() > 6) return act(p.id, 'bail');
    return act(p.id, 'roll', aiDie(p));
  }
  if (S.step === 'buy') {
    const mates = TILES.filter((y, i) => y.g && y.g === x.g && i !== p.pos), key = mates.some(y => S.own[TILES.indexOf(y)]);
    return act(p.id, !slip(p, .35) && p.cash - x.price >= reserve(p, key ? 400 : 1200) ? 'buy' : 'pass');
  }
  if (S.step === 'build') return act(p.id, !slip(p, .35) && p.cash - x.cost >= reserve(p, 1500) ? 'build' : 'pass');
  if (S.step === 'debt') { raiseOnce(p, S.debt.amt - p.cash); if (p.cash >= S.debt.amt) payDebt(); return true; }
  return act(p.id, 'ok');
}
// 不用人決定的步驟
const AUTO = { moving: landOn, next: nextTurn };
const byBot = () => !actor().human || !!actor().auto;
const needsTick = () => S.phase === 'play' && (!!AUTO[S.step] || byBot());
function tick(force) {
  if (S.phase !== 'play') return;
  S.mv = (S.mv || 0) + 1;
  if (AUTO[S.step]) AUTO[S.step]();
  else if (force || byBot()) aiMove();
}
if (typeof module !== 'undefined') module.exports = { MOODS, SIDE, SIZE, MAPS, useMap, cardText, get TILES() { return TILES; }, CARDS, act, tick, newGame, rentOf, worth, inflation, canRaise, landWorth, needsTick, get S() { return S; }, set S(v) { S = v; }, set rand(f) { rand = f; } };
