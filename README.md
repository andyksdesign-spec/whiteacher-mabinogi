# 小白老師｜《瑪奇 Mobile》攻略網

由 **NEXON 官方合作夥伴「小白老師」（`@little.whiteacher`）** 打造的《瑪奇 Mobile》台港澳服繁體中文綜合攻略站，採用 **Astro + React + Tailwind CSS** 靜態架構（SSG），兼顧 SEO、極速載入與豐富純前端互動工具。

---

## 核心模組一覽

1. **小白老師影音攻略館 (`/videos`)**：9:16 Shorts 豎屏快看牆 ＋ 16:9 長影片攻略與直播存檔，採用輕量縮圖點擊播放（YouTube Facade），並於各篇圖文攻略與職業頁雙向互嵌。
2. **職業與轉職圖鑑 (`/classes`)**：涵蓋台港澳服 6 大系列 20 職（含電擊術士、12/16 最新暗黑術士）與韓服未來視「騎士」，支援中韓名稱檢索與「千把劍 6 職」篩選。
3. **符文資料庫與互動配裝板 (`/runes`)**：中韓雙語符文圖鑑 ＋ 7 槽位配裝模擬板，支援一鍵套用各職業主流流派與 URL Query 免登入分享連結。
4. **攻略文章中心 (`/guides`)**：Markdown 驅動、自動產生閱讀目錄（TOC）、版本狀態標記與影片內嵌。
5. **每日／每週分身追蹤器 (`/tracker`)**：依台港澳服（UTC+8 06:00）自動倒數並跨日／跨週歸零，支援多角色矩陣總覽、自訂待辦與跨裝置備份碼匯出／匯入。
6. **MML 三軌樂譜庫與試聽沙盒 (`/mml`)**：純瀏覽器 Web Audio 三軌合成試聽（魯特琴／豎琴／鋼琴／長笛）、單軌／全段複製，以及自訂貼上試聽與作曲等級字數檢查。
7. **全站共用功能**：`Ctrl + K` 中韓文快速搜尋、全域「韓服未來視」開關、愛爾琳羊皮紙暖色 ↔ 深夜護眼暗色主題切換。

---

## 本地開發與建置

```bash
npm install
npm run dev      # 啟動開發伺服器 (http://localhost:4321)
npm run build    # 驗證所有 Zod 資料格式並輸出純靜態網站至 dist/
npm run preview  # 本地預覽正式建置成果
```

---

## 站長日常維護指南

### 1. 修改站點名稱、Discord 或表單連結
編輯 `src/config/site.ts`，所有頁首、頁尾與按鈕連結皆集中於此檔案。

### 2. 新增攻略文章
在 `src/content/guides/` 新增一個 `.md` 檔案（檔名即網址），開頭填寫 frontmatter：

```markdown
---
title: "你的攻略標題"
description: "一兩句 SEO 摘要"
category: "新手入坑" # 可選：新手入坑 | 職業養成 | 副本機制 | 系統解析 | 版本前瞻
serverStatus: "tw_live" # tw_live | tw_adjusted | kr_upcoming
patchNote: "適用台港澳服 2026/12 版本"
publishedAt: "2026-12-18"
updatedAt: "2026-12-18"
tags: ["標籤1", "標籤2"]
relatedVideoIds: ["zPWyWGZvXYw"] # 對應 src/data/videos.json 的 YouTube ID
featured: true
readingMinutes: 5
---
```

### 3. 批次匯入小白老師的 YouTube Shorts 與長影片
使用內建的零依賴腳本從公開播放清單或頻道 RSS 抓取尚未收錄的影片草稿到 `src/data/videos.json`：

```bash
# 預覽模式（不寫入檔案）
npm run sync:youtube -- --playlist=PLBObnJ3kJD9Q --dry-run

# 正式寫入 src/data/videos.json 草稿
npm run sync:youtube -- --playlist=PLBObnJ3kJD9Q

# 或用頻道 UC ID 匯入
npm run sync:youtube -- --channel-id=UCxxxxxxxxxxxxxxxxxxxxxx
```

### 4. 更新職業、符文、活動倒數或 MML 樂譜
直接編輯對應 JSON 檔案，執行 `npm run build` 時 Astro 會透過 `src/content.config.ts` 的 Zod Schema 自動檢查欄位是否遺漏或拼錯：
- `src/data/classes.json`
- `src/data/runes.json`
- `src/data/events.json`（首頁活動倒數與防損快訊）
- `src/data/videos.json`
- `src/data/mml.json`

### 5. 快速加入符文圖示、職業立繪與攻略截圖
1. **符文／職業圖示**：直接把截圖或素材丟進 `public/images/runes/` 或 `public/images/classes/`（檔名可用英文 ID 如 `thousand-swords.png`，或直接用中文名 `千把劍.png`、`暗黑術士.png`！）。
2. **攻略文章截圖**：在 VS Code 編輯 `src/content/guides/*.md` 時直接按 `Ctrl + V` 貼上截圖（`.vscode/settings.json` 會自動存進 `public/images/guides/<文章名>/`）。
3. **執行一鍵壓縮與自動綁定**：
   ```bash
   npm run sync:assets
   ```
   腳本會自動把 PNG／JPG 壓縮轉成輕量 `.webp`、自動配對寫入 `runes.json`／`classes.json` 的 `icon` 欄位，並自動把攻略文章中的副檔名更新為 `.webp`。全站截圖與圖示皆支援點擊全螢幕燈箱放大！
4. **日後改接 Cloudflare R2 圖床**：只需在 `src/config/site.ts` 填入 `assetBaseUrl` 即可無痛切換。

---

## 部署至 Cloudflare Pages 或 Vercel

本專案已配置為根網域靜態輸出（`dist/`）：
- **Cloudflare Pages**：Build command 填 `npm run build`，Build output directory 填 `dist`。
- **Vercel**：匯入 Git Repo 後會自動偵測 Astro 並完成部署。
- 上線後記得將 `astro.config.mjs` 與 `src/config/site.ts` 中的 `site` / `url` 換成你的正式網域，讓 Sitemap 與 Open Graph 連結指向正確網址。
