# 大瓏企業電燒刀筆｜物料與 IQC 管理系統（v2.0.0）

- **線上展示（GitHub Pages）**：<https://irenesunnn.github.io/newdean/>
- **資料快照基準**：`2026-05-13 13:00`（Schema `v2.0.0`，11 張核心資料表 / 211 欄位 / 1,359 筆模擬紀錄）

> **模擬資料聲明**：本專案為作業管理課程專題原型，所有庫存、採購單、工單、IQC 待檢批與重工損失金額皆為**教學模擬資料**，非大瓏企業實際營運資料，僅用於展示如何從 PM 訪談痛點出發，設計資料結構、作業管理公式與企業系統介面。

---

## 一、核心說明文件（均已與 v2.0.0 資料庫完全同步）

| 文件 | 說明 |
|---|---|
| [PM 訪談原檔](./docs/00_pm_interview_transcript.md) | 大瓏企業 PM 訪談原始問答紀錄（產品研發、存貨管理、改善需求、製程排程、品質管理與供應鏈） |
| [系統總結](./docs/DASHBOARD_SUMMARY.md) | 系統總覽、現行 v2.0.0 資料庫核實指標與四大分頁功能摘要 |
| [系統架構說明](./docs/SYSTEM_GUIDE_AND_ARCHITECTURE.md) | 訪談事實／公開查證／設計假設區分、三層架構與 Mermaid 圖、11 表白話對照、`MAT-015` 端對端流程範例 |
| [公式與作業管理理論對照表](./docs/FORMULAS_AND_OM_THEORY.md) | 四維 Kraljic、純教科書雙變異 SS/ROP、替代料紅牌閘門、EDD+SPT+老化保護、ISO 2859-3 與 COPQ 柏拉圖手算範例與參考文獻 |
| [重整前後比較表](./docs/REFACTORING_COMPARISON.md) | 訪談對齊檢核表、原文件與程式不一致修正紀錄、六大劇本移除明細與資料／公式／介面精簡比較 |
| [課堂簡報說明稿](./docs/CLASSROOM_PRESENTATION_SCRIPT.md) | 依「訪談痛點 → 管理需求 → 資料設計 → 公式選擇 → 系統操作 → 預期設計支持與限制」撰寫之口說稿 |

---

## 二、倉庫目錄結構

```text
.
├── .github/workflows/deploy.yml       # 推送至 main 時自動建置並部署至 GitHub Pages
├── database/                          # v2.0.0 精簡關聯式資料庫完整匯出
│   ├── schema.json                    # 11 張表 / 211 欄位結構定義
│   ├── dalong_materials.db            # SQLite 資料庫（11 表 + 5 分析檢視表）
│   ├── dalong_materials_database.xlsx # Excel 12 工作表檢閱檔
│   ├── csv/                           # 11 張表 UTF-8 BOM CSV
│   └── json/                          # 11 張表 JSON
├── docs/                              # 與現行資料庫 100% 一致之 6 份正式文件
├── public/data/dashboard_bundle.json  # 前端互動介面實際載入之聚合資料包
└── src/                               # React + TypeScript + Vite 企業管理介面
```

---

## 三、本機開發與更新推送方式

```bash
# 1. 安裝套件並啟動本機開發（若 5173 已被佔用可改用 --port 5174）
npm install
npm run dev -- --port 5174

# 2. 驗證 TypeScript 型別與正式打包
npm run build

# 3. 推送更新至 GitHub（推送至 main 後會自動觸發 GitHub Pages 更新）
git add -A
git commit -m "Update v2.0.0 database, UI, and docs"
git push origin main
```
