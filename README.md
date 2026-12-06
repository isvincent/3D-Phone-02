# 智慧型手機結構立體拆解實驗室 | 3D 互動工程模擬系統

以**【手機結構】**為核心內容、**【立體拆解模型】**為無塵室研發場景的瀏覽器端 3D 互動模擬系統。採用原生 ES Modules 搭配 **Three.js**、**Tone.js** 與 **GSAP** 打造，無須繁瑣編譯打包即可直接部署於 **GitHub Pages**，並完整支援 **RWD 響應式跨裝置觸控操作**與 **PWA（漸進式網路應用程式）離線安裝**。

---

## 一、核心特色與場景內容

### 1. 七層智慧型手機 3D 立體拆解模型
透過程序化精密幾何與 PBR 金屬／光學材質建構七層獨立總成，支援 `0%–100%` 無段立體拆解滑桿與一鍵展開／閉合：
- **L1 超瓷晶 OLED 觸控螢幕**：支援切換「旗艦鎖屏桌面」、「工廠硬體診斷」與「3nm 光追壓測」三種即時動態畫面。
- **L2 紫銅均溫散熱板與中框**：真空腔微流道肋條與多層石墨烯導熱結構。
- **L3 雙層堆疊 3nm 邏輯主機板**：L 型雙面電路走線貼圖、A19 Pro SoC 雷雕封裝、5G 射頻晶片與 BGA 金色接點。
- **L4 潛望式三鏡頭與光達模組**：主廣角、超廣角、四重反射稜鏡潛望長焦鏡組與 LiDAR 光達，具 OIS 防手震微動模擬。
- **L5 矽碳負極電池與震動引擎**：4685 mAh 繁體中文銘牌電芯，搭配可視內部鎢金配重塊高速往復諧振的 Taptic 線性震動馬達。
- **L6 MagSafe 磁吸無線充電線圈**：多股紫銅感應繞組、18 顆釹鐵硼磁鐵環陣列與動態感應光環。
- **L7 航太五級鈦金屬機身背蓋**：CNC 圓角切削邊框、霧面背板與實體電源鍵／音量鍵／動作按鈕。

### 2. 擬真無塵室建築、運轉物品與互動人物
- **建築結構**：ISO-4 無塵室防靜電網格與磁軌地板、雙側玻璃帷幕立柱、氣閘安全門、頂部無影燈桁架、中央光學升降拆解圓台與伺服器機櫃群。
- **移動與運轉設備**：
  - **2 座六軸光學檢測機械手臂**：多關節協同運動，支援高速巡檢加速模式。
  - **雷射斷層掃描龍門架**：沿手機軸向往復移動並投射半透明雷射掃描光幕。
  - **AGV 智慧晶圓搬運車**：承載晶圓傳送盒沿地面環形軌道自動巡航，點擊會閃爍琥珀色禮讓燈並回報狀態。
  - **雙渦輪正壓換氣風扇**：牆面扇葉持續高速運轉。
- **可互動工程師人物**：
  - **首席結構工程師「林博士」**：點擊後揮手解說並自動展開立體拆解展示。
  - **光學與晶片檢測員「陳工程師」**：點擊後聚焦 L3 主機板並回報熱成像與光軸校準數據。
  - **自動化設備技師「張技師」**：點擊後將雙機械手臂與渦輪風扇切換至高速掃描運轉。

### 3. 多面即時顯示器與 Tone.js 合成音訊
- **3D 內嵌動態顯示器**：後方巨型主監控電視牆、左側 FLIR 紅外線熱成像儀、右側 5G 射頻與電池頻譜儀，以及手機本體 OLED 螢幕。
- **2D 硬體遙測儀表板（HUD）**：即時更新 SoC 核心溫度、電池功率、機械負載與雙通道示波器。
- **Tone.js 即時音訊合成**：內建氣壓伺服馬達拆解滑音、結構層光學定位音、角色通訊音與 155–175Hz 線性馬達低頻諧振音效。

### 4. 全尺寸 RWD 與 PWA 支援
- **跨裝置 RWD**：涵蓋超寬螢幕、筆電、平板、直立手機與橫向手機斷點，支援 `100dvh` 動態視窗高度、劉海與底部手勢條安全區域（`safe-area-inset`），並依螢幕長寬比自動調整 3D 全景鏡頭距離。
- **PWA 漸進式網路應用**：具備 `manifest.webmanifest`、多尺寸圖示與 `sw.js` Service Worker 離線快取，支援安裝至電腦桌面或手機主畫面獨立全螢幕執行。

---

## 二、操作方式

| 裝置類型 | 旋轉視角 | 縮放視角 | 平移視角 | 互動與重置 |
| :--- | :--- | :--- | :--- | :--- |
| **桌面電腦** | 滑鼠左鍵拖曳 | 滑鼠滾輪 | 滑鼠右鍵拖曳 | 左鍵點擊零件／人物；點擊**「回到全景」**平滑復位 |
| **手機／平板** | 單指滑動旋轉 | 雙指開合縮放 | 雙指拖曳平移 | 輕觸零件／人物；頂部可收合側欄或點擊**「回到全景」** |

---

## 三、專案目錄架構（首頁：`index.html`）

```text
phone-teardown-3d/
├── index.html                 # 應用程式首頁（載入入口、HUD 介面、PWA Meta 與 Import Map）
├── styles.css                 # 瑞士光學儀器風格樣式表、全斷點 RWD 與安全區域配置
├── manifest.webmanifest       # PWA 應用程式安裝清單設定
├── sw.js                      # PWA Service Worker（核心資源與 CDN 套件離線快取）
├── .nojekyll                  # GitHub Pages 靜態資源直通標記檔
├── .gitignore                 # Git 版本控制忽略清單
├── README.md                  # 專案架構與部署說明文件
├── icons/                     # PWA 與多平台應用程式圖示
│   ├── favicon.svg            # 向量立體拆解圖示
│   ├── icon-192.png           # 192x192 標準 PWA 圖示
│   ├── icon-512.png           # 512x512 高解析 PWA 圖示
│   ├── icon-maskable-512.png  # 512x512 Android 自動裁切遮罩圖示
│   └── apple-touch-icon.png   # 180x180 iOS 主畫面圖示
└── js/                        # 原生 ES Module 3D 與音訊邏輯模組
    ├── main.js                # 場景初始化、OrbitControls、RWD 鏡頭自適應、GSAP 運鏡與 PWA 註冊
    ├── phoneModel.js          # 七層智慧型手機 3D 立體拆解幾何模型與材質建構
    ├── labEnvironment.js      # 無塵室建築、六軸機械手臂、雷射龍門架、AGV 與互動工程師
    ├── displays.js            # 3D 場景內嵌動態 Canvas 顯示幕與 2D 即時示波器繪製器
    └── audio.js               # Tone.js 即時物理與電子音效合成引擎
```

---

## 四、本機執行方式

因採用 ES Modules 與 Service Worker，請透過任一本地靜態 HTTP 伺服器開啟（避免直接以 `file://` 開啟）：

```bash
# 方法 1：使用 Python 內建伺服器
python -m http.server 8173

# 方法 2：使用 Node.js npx serve
npx serve . -l 8173
```

啟動後於瀏覽器開啟 `http://localhost:8173` 即可體驗。

---

## 五、上傳 GitHub 與啟用 GitHub Pages 步驟

1. 在 GitHub 建立一個新的公開儲存庫（例如 `phone-teardown-3d`）。
2. 於本專案根目錄開啟終端機，執行以下指令上傳完整檔案：

```bash
git init
git add .
git commit -m "feat: 建立 3D 智慧型手機結構立體拆解實驗室 (含 RWD 與 PWA)"
git branch -M main
git remote add origin https://github.com/<您的GitHub帳號>/phone-teardown-3d.git
git push -u origin main
```

3. 前往 GitHub 儲存庫頁面 → **Settings** → **Pages**：
   - **Source** 選擇 `Deploy from a branch`
   - **Branch** 選擇 `main` 並指定資料夾 `/ (root)`，點擊 **Save**。
4. 等待約 1 分鐘後，即可透過 `https://<您的GitHub帳號>.github.io/phone-teardown-3d/` 瀏覽並將應用程式安裝至手機或桌面（GitHub Pages 預設提供 HTTPS，可完整啟用 PWA Service Worker 與安裝功能）。

---

## 六、技術堆疊

- **3D 渲染與幾何**：Three.js `v0.169.0`（WebGLRenderer、OrbitControls、RoomEnvironment PBR 照明）
- **補間與鏡頭動畫**：GSAP `v3.12.5`
- **互動音訊合成**：Tone.js `v14.7.77`（Web Audio API）
- **即時動態顯示器**：HTML5 2D Canvas API + `THREE.CanvasTexture`
- **行動化與離線架構**：Responsive Web Design (`dvh` / `safe-area-inset`) + Progressive Web App (`Manifest` + `Service Worker`)
