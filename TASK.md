# MineMap-Web 開發任務清單 (Task List)

> 最後更新：2026-11-30  
> 技術棧：React 19 + TypeScript + Vite 8 + Oxlint

---

## 1. 基礎架構、網域與安全性提升 (Infrastructure, DNS & Security)

### GoDaddy 與 Cloudflare 設定
- [ ] **暫時關閉 GoDaddy DNSSEC**：於 GoDaddy 網域設定中確認並關閉 DNSSEC（依 Cloudflare 建議，避免切換 Nameserver 時發生解析錯誤）。
- [ ] **切換 Nameserver**：將 GoDaddy 網域的 Nameserver 指向 Cloudflare 指定的位址。
- [ ] **設定 DNS 紀錄與 Proxy**：設定 `A` / `CNAME` 紀錄並開啟 Cloudflare Proxy（橘色雲朵）。

### 提升安全性 (Security Hardening)
- [ ] **僅允許 Cloudflare IP 存取 Origin**：更新 Origin 伺服器／託管平台防火牆規則，僅允許 Cloudflare IP 位址連線，阻擋所有未經 Cloudflare 的直接流量（依 Cloudflare 建議）。
- [ ] **於 Cloudflare 重新啟用 DNSSEC**：待網域正式啟用 Cloudflare 後，在 Cloudflare 開啟 DNSSEC 並將生成的 DS 紀錄填回 GoDaddy。
- [ ] **SSL/TLS 嚴格加密**：將 Cloudflare SSL/TLS 模式設為 **Full (Strict)**，並啟用 **Always Use HTTPS** 與 **Automatic HTTPS Rewrites**。
- [ ] **基礎防護與標頭**：視需要啟用 Cloudflare Bot Fight Mode、基本 WAF 規則，以及安全性 HTTP Headers（CSP、`X-Frame-Options` 等）。

---

## 2. 專案初始化與開發環境 (Project Setup & Tooling)

- [x] 初始化 Vite + React 19 + TypeScript + Oxlint 專案骨架
- [ ] **清理預設範本**：移除 `src/App.tsx`、`src/App.css` 中的 Vite 預設範例，並更新 `index.html` 的 `<title>`、語系與 Favicon。
- [ ] **樣式與設計系統**：選定 CSS 方案（如 Tailwind CSS），延續 MineMap 的「日系繪本風（淺色／深色）」視覺風格與配色。
- [ ] **路由與架構規劃**：配置頁面路由（如 React Router）與資料夾結構（`components/`、`pages/`、`assets/`）。
- [ ] **部署管線設定**：設定託管平台（如 Cloudflare Pages）與 GitHub 自動部署流程（`npm run build`）。

---

## 3. 核心功能與頁面開發 (Core Features & Pages)

- [ ] **確認網站定位**：確定 MineMap-Web 第一階段目標（產品官網 Landing Page，或包含 Web 版旅行足跡檢視／CSV 匯入工具）。
- [ ] **首頁與產品展示**：製作 Hero 區塊、App 功能亮點展示、App Store 下載導引。
- [ ] **支援與合規頁面**：建立 Privacy Policy、Terms of Service 與 Support 頁面（可用於 App Store 審核及官網連結）。
- [ ] **進階 Web 功能（視需求）**：支援 MineMap CSV 格式（`title,country,cities,flag,startDate,endDate,memoirNotes`，UTF-8 BOM）預覽或地圖互動。

---

## 4. 品質檢查與上線驗證 (QA, Performance & Launch)

- [ ] **程式品質與型別檢查**：執行 `npm run lint`（Oxlint）與 `npm run build` 確認零錯誤。
- [ ] **跨裝置 RWD 測試**：驗證桌面版與手機版（iOS Safari / Chrome）排版與互動流暢度。
- [ ] **SEO 與社群分享設定**：補齊 Meta description、Open Graph 標籤、`robots.txt` 與 `sitemap.xml`。
- [ ] **上線後安全驗證**：確認 HTTPS 憑證、DNSSEC 狀態，以及直接存取 Origin IP 時確實被阻擋。
