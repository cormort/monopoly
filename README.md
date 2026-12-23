# 環遊大富翁

3D 線上大富翁：<https://cormort.github.io/monopoly/>

- 五張地圖：台灣環島、日本列島、世界之旅、中國大陸、美國，每塊地都有當地著名景點。
- 一個人跟電腦玩，或開房間讓朋友掃 QR code 加入（2–6 人）。
- 12 種棋子可以選，電腦玩家每局隨機挑。
- 電腦有三種程度（簡單、普通、聰明）和四種個性（保守、大膽、搗蛋、生意人）。
- 接電視玩：平板按「這台當大螢幕，大家用手機玩」，再投影到電視。
- 隨時可以按「代玩」交給電腦幫忙玩。
- 每次擲骰可以選 1 顆、2 顆或 12 面骰。
- 地產、銀行、道具卡、神明、機會與命運。
- 電腦測試版：網址加 `?test`，全部由電腦玩，用平面棋盤、不載入 3D，可以加速。

## 開發

純靜態網頁，用任何靜態伺服器打開 `index.html` 就能跑。

- `engine.js` 規則、`ui.js` 介面與連線、`scene.js` 3D 棋盤、`flat.js` 平面棋盤（測試版）
- `node test.js` 檢查規則
- `blender -b --factory-startup -P build_models.py` 重建 `models/board.glb` 和 `models/tokens.glb`
- 配樂由 Google Gemini 生成
