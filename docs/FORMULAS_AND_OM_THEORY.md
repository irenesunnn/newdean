# 大瓏電燒刀筆物料與 IQC 管理系統｜公式與作業管理理論對照表（v2.0.0）

> **文件目的**：完整盤點 v2.0.0 系統實際在程式碼（`scripts/generators/formulas.py`、`scripts/build_master_catalog.py`）中執行的每一項公式、分類門檻與排程規則，讓報告者能逐項手算驗算並說明理論依據、設計假設與限制。

---

## 一、三大分類標記說明

本文件對所有計算規則嚴格標註來源性質，不將課程自訂參數包裝成業界標準或大瓏現行制度：

- **`[理論依據]`**：源自作業管理／品質管理標準教科書、經典學術論文或國際醫療器材法規標準。
- **`[一般算術]`**：單純的帳務加減乘除、百分比佔比或彙總統計。
- **`[展示用設計假設]`**：本專題為讓系統能運行並展示管理分級所設定的權重、分數表、門檻值或產能參數。

---

## 二、重整後保留之核心公式與規則完整清單

### 公式 1｜四維對稱 Kraljic 物料風險評分與分級

- **分類**：`[理論依據]`（Kraljic 採購組合矩陣＋ISO 14971 風險控制精神）＋ `[展示用設計假設]`（4 構面查表分數與 75/55/35 分級門檻）
- **回答的管理問題**：108 種物料中，哪些屬於「一旦斷料或出錯就會嚴重停線或違規」的關鍵物料，應優先建置第二供應商與高安全庫存？
- **完整公式與判斷規則**：
  $$
  X_{\text{供應風險}} = \frac{S_{\text{單源}} + S_{\text{交期}}}{2}, \qquad
  Y_{\text{法規品質}} = \frac{S_{\text{法規}} + S_{\text{品質}}}{2}
  $$
  $$
  \text{RiskScore} = \frac{X_{\text{供應風險}} + Y_{\text{法規品質}}}{2} = 0.25 S_{\text{單源}} + 0.25 S_{\text{交期}} + 0.25 S_{\text{法規}} + 0.25 S_{\text{品質}}
  $$
  - **分級門檻（展示用設計假設）**：
    - `CRITICAL (Tier A)`：$\text{RiskScore} \ge 75$，**或觸發安全覆寫規則**（$S_{\text{單源}} = 100$ 且 $S_{\text{法規}} = 100$ 時強制列為 Tier A）
    - `HIGH (Tier B)`：$55 \le \text{RiskScore} < 75$
    - `MEDIUM (Tier C)`：$35 \le \text{RiskScore} < 55$
    - `LOW (Tier D)`：$\text{RiskScore} < 35$
- **變數意義、單位與資料來源**：

| 變數 | 中文意義 | 單位 | 查表規則（展示用設計假設） | 資料表與欄位來源 |
|---|---|---|---|---|
| $S_{\text{單源}}$ | 供應集中與合約鎖定分 | 0–100 分 | 單源＋OEM鎖=100；僅單源或僅OEM鎖=75；2家供應商=45；≥3家=15 | `materials.is_single_source`, `oem_customer_lock`, `score_sourcing` |
| $S_{\text{交期}}$ | 有效交期與準交風險分 | 0–100 分 | 依有效交期 $LT_{\text{eff}} = LT_{\text{採購}} + LT_{\text{IQC}}$ 基礎分（≥90天=100、60–89天=75、30–59天=50、15–29天=25、<15天=10），另依主供應商準交率 `otd_rate_12m_pct` 加罰（<85% 加 20 分、85–91.9% 加 10 分、≥92% 加 0 分，上限 100） | `materials.lead_time_days`, `std_iqc_turnaround_days`, `suppliers.otd_rate_12m_pct` |
| $S_{\text{法規}}$ | 滅菌、生相與法規衝擊分 | 0–100 分 | 依無菌屏障/直接接觸組織/CMR鈷鎳/PFAS/ISO 10993 判定（高=100、中=75、一般=45、非無菌外包=15） | `materials.score_regulatory` |
| $S_{\text{品質}}$ | 歷史不良率與重工風險分 | 0–100 分 | 依 `dppm_12m` 基礎分（≥2000→100、1000–1999→75、500–999→50、100–499→25、<100→10）＋每件重工加 15 分（重工加分上限 30、總分上限 100） | `materials.dppm_12m`, `rework_case_count_12m` |

- **可手算對照範例**：
  - **範例 A（一般加權 — `MAT-002` IP67 防水微動開關）**：
    - $S_{\text{單源}} = 75$（單源未鎖 OEM）、$S_{\text{交期}} = \min(100,\ 100 + 20) = 100$（有效交期 $95+4=99$ 天 ≥ 90 天，且 Omron 準交率 $77.8\% < 85\%$）、$S_{\text{法規}} = 75$、$S_{\text{品質}} = \min(100,\ 50 + \min(30,\ 2 \times 15)) = 80$（`dppm=620` 屬 500–999 檔得 50 分，2 案重工加 30 分）。
    - $X = (75 + 100) / 2 = 87.5$；$Y = (75 + 80) / 2 = 77.5$；$\text{RiskScore} = (87.5 + 77.5) / 2 = \mathbf{82.5} \ge 75 \Rightarrow$ **`CRITICAL`（Tier A）**。
  - **範例 B（安全覆寫 — `MAT-015` 嘉義 EO 無菌滅菌袋）**：
    - $S_{\text{單源}} = 100$、$S_{\text{交期}} = 100$、$S_{\text{法規}} = 100$、$S_{\text{品質}} = 25 + 1 \times 15 = 40$。
    - $X = 100.0$，$Y = 70.0$，$\text{RiskScore} = 85.0$，且同時符合 $S_{\text{單源}}=100$ 與 $S_{\text{法規}}=100$ → `risk_tier_override_flag = true` → **`CRITICAL`（Tier A）**。
- **選用理由、假設與限制**：
  - **訪談依據（[00_pm_interview_transcript.md](./00_pm_interview_transcript.md) 三-3、供應鏈-1）**：PM 明確指出改善目標首重「產品安全性」，且如 Tyvek 等無國內替代料具極高斷鏈風險，因此除了四維等權重外，特別納入「單源＋最高法規衝擊強制列為 Tier A」之安全覆寫規則。
  - **為何重整簡化**：原版使用「5 維不等權重（25/25/20/20/10）」，第 5 維「價格波動 10%」與三大痛點無直接關係且讓 X/Y 軸與總分不一致。改為 **4 維等權重（各 25%）** 後，總分剛好等於 $X$ 軸與 $Y$ 軸的平均，完全透明且圖表與分數一致。
  - **限制**：等權重屬簡化假設，實務導入前應由大瓏採購、品保與研發透過層級分析法（AHP）或跨部門會議校正權重與門檻。
- **理論與參考依據**：
  - Kraljic, P. (1983). *Purchasing Must Become Supply Management*. Harvard Business Review, 61(5), 109–117. <https://hbr.org/1983/09/purchasing-must-become-supply-management>
  - ISO 14971:2019 *Medical devices — Application of risk management to medical devices*. <https://www.iso.org/standard/72704.html>
- **處置建議**：**保留並簡化為 4 維等權重（已同步修改程式）**。

---

### 公式 2｜ISO 13485 隔離庫存帳務與日均耗用量（ADU）

- **分類**：`[理論依據]`（ISO 13485 不合格品與待檢品隔離原則）＋ `[一般算術]`（庫存加總）＋ `[展示用設計假設]`（ADU 40%/60% 混合權重）
- **回答的管理問題**：倉庫現場堆了一堆料，到底「真正能馬上發給產線用」的有多少？每天大約消耗多少？
- **完整公式**：
  $$
  \text{AvailableQty} = \max\left(0,\ \text{OnHandQty} - \text{AllocatedQty}\right)
  $$
  $$
  \text{ADU} = 0.4 \times \text{ADU}_{\text{過去60天平均}} + 0.6 \times \text{ADU}_{\text{未來30天預測}}
  $$
  - **嚴格隔離原則**：`in_iqc_qty`（待檢量）與 `quarantine_ncr_qty`（異常隔離量）**絕不併入** `available_qty`。
- **變數來源**：`inventory_levels.on_hand_qty`, `allocated_qty`（由 `work_order_material_needs` 彙總）, `in_iqc_qty`（由 `iqc_inspection_queue` 未結案批彙總）, `quarantine_ncr_qty`, `adu_hist_60d`, `adu_forecast_30d`。
- **可手算對照範例（`MAT-002`）**：
  - $\text{AvailableQty} = \max(0,\ 135{,}341 - 73{,}557) = \mathbf{61{,}784\text{ pcs}}$
  - $\text{ADU} = 0.4 \times 13{,}690.01 + 0.6 \times 15{,}390.68 = 5{,}476.004 + 9{,}234.408 = \mathbf{14{,}710.41\text{ pcs/天}}$
- **選用理由、假設與限制**：醫材廠依 ISO 13485 第 7.5.8 / 8.3 條不可將未放行（In-IQC）或異常品（MRB）直接發料；ADU 採 40% 歷史＋60% 未來訂單預測是為了兼顧實際消耗與未來排程變動（權重 40/60 為展示用設計假設）。
- **理論與參考依據**：
  - ISO 13485:2016 *Medical devices — Quality management systems* (Clauses 7.5.8 Identification & 8.3 Control of nonconforming product). <https://www.iso.org/standard/59752.html>
  - Heizer, J., Render, B., & Munson, C. (2023). *Operations Management: Sustainability and Supply Chain Management* (14th ed.), Ch. 12 Inventory Management.
- **處置建議**：**保留**。

---

### 公式 3｜統計安全庫存（SS）、再訂購點（ROP）與雙口徑庫存天數（DOS）

- **分類**：`[理論依據]`（雙變異統計安全庫存與連續檢視 $(R, Q)$ 模型）＋ `[展示用設計假設]`（各風險層 $Z$ 值與 `DOS ≤ 3 天`／`效期 < 180 天` 狀態門檻）
- **回答的管理問題**：每種料該備多少安全庫存？何時該下單補貨？目前的缺料危機是「真的沒貨」還是「卡在 IQC 待檢」？
- **完整公式**：
  $$
  LT_{\text{eff}} = LT_{\text{採購}} + LT_{\text{IQC}}
  $$
  $$
  \text{SS} = \left\lceil Z \times \sqrt{LT_{\text{eff}} \cdot \sigma_D^2 + \text{ADU}^2 \cdot \sigma_{LT}^2} \right\rceil, \qquad
  \text{ROP} = \left\lceil \text{ADU} \times LT_{\text{eff}} + \text{SS} \right\rceil
  $$
  $$
  \text{DOS}_{\text{可用}} = \frac{\text{AvailableQty}}{\text{ADU}}, \qquad
  \text{DOS}_{\text{含待檢}} = \frac{\text{AvailableQty} + \text{InIqcQty}}{\text{ADU}}, \qquad
  \text{SS}_{\text{天數}} = \frac{\text{SS}}{\text{ADU}}
  $$
  - **服務水準 $Z$ 值對應（展示用設計假設）**：Tier A (`CRITICAL`) $Z=2.33$（99.0%）、Tier B (`HIGH`) $Z=1.96$（97.5%）、Tier C (`MEDIUM`) $Z=1.65$（95.0%）、Tier D (`LOW`) $Z=1.28$（90.0%）。
  - **五級庫存狀態判斷（按順序判定）**：
    1. `STOCKOUT`：$\text{AvailableQty} \le 0$ 或 $\text{DOS}_{\text{可用}} \le 3$ 天
    2. `CRITICAL_LOW`：$\text{AvailableQty} < \text{SS}$ 或 $\text{DOS}_{\text{可用}} < \text{SS}_{\text{天數}}$
    3. `WARNING`：$\text{AvailableQty} \le \text{ROP}$
    4. `EXCESS`：$\text{AvailableQty} > \text{MaxStockQty}$ 或 `min_remaining_shelf_life_days < 180`
    5. `HEALTHY`：其餘正常範圍
  - **缺料成因雙口徑診斷**：
    - 當狀態為 `STOCKOUT` 或 `CRITICAL_LOW` 時：
      - 若 $\text{InIqcQty} > 0$ 且 $\text{DOS}_{\text{含待檢}} \ge \text{SS}_{\text{天數}}$ → **`IQC_BOTTLENECK_RESCUABLE`（IQC 卡關可急排解套）**
      - 否則 → **`TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE`（真性缺料，需替代料或催單）**
- **變數來源**：`materials.lead_time_days`, `lead_time_std_days`, `std_iqc_turnaround_days`; `inventory_levels.avg_daily_usage`, `daily_usage_std`, `available_qty`, `in_iqc_qty`, `max_stock_qty`, `min_remaining_shelf_life_days`。
- **可手算對照範例（`MAT-015` 嘉義 EO 無菌滅菌袋，Tier A $Z = 2.33$）**：
  - 已知：$LT_{\text{eff}} = 88 + 4 = 92$ 天，$\text{ADU} = 2{,}319.81$，$\sigma_D = 479.16$，$\sigma_{LT} = 12.0$。
  - 聯合標準差：$\sqrt{92 \times 479.16^2 + 2{,}319.81^2 \times 12^2} = \sqrt{21{,}122{,}689 + 774{,}938{,}658} = 28{,}214.56$
  - $\text{SS} = \lceil 2.33 \times 28{,}214.56 \rceil = \lceil 65{,}739.92 \rceil = \mathbf{65{,}740\text{ pcs}}$（$\text{SS}_{\text{天數}} = 65{,}740 / 2{,}319.81 = \mathbf{28.3\text{ 天}}$）
  - $\text{ROP} = \lceil 2{,}319.81 \times 92 + 65{,}740 \rceil = \mathbf{279{,}163\text{ pcs}}$
  - $\text{DOS}_{\text{可用}} = 0 / 2{,}319.81 = \mathbf{0.0\text{ 天}}$（`STOCKOUT`）；$\text{DOS}_{\text{含待檢}} = 79{,}569 / 2{,}319.81 = \mathbf{34.3\text{ 天}} \ge 28.3\text{ 天}$ → 判定為 **`IQC_BOTTLENECK_RESCUABLE`**。
- **選用理由、假設與限制**：
  - **訪談依據（[00_pm_interview_transcript.md](./00_pm_interview_transcript.md) 二-1、二-3、二-4）**：PM 指出大瓏目前「無統一的以 forecast 備料或是 PO 備料，會因產品與客戶而異，因此在各產品原物料的安全庫存備料有改善空間」，且 J 公司等客戶常要求 pull-in／push-back 急單。本公式即回應此需求，以雙變異統計模型提供跨產品一致的安全庫存與再訂購點計算框架；並以雙口徑 DOS 銜接「集中到廠待檢」（訪談四-3）。
  - **為何重整簡化**：原版在教科書公式外硬加了自訂「最低安全天數下限（14/10/7/5 天）」，實測覆寫了超過一半料號（57/108 項），導致公式說一套、實際算出來卻是常數。重整後**完全移除人為下限**，回歸純粹的雙變異統計安全庫存公式，並移除重複的 `DOS > 120/90` 超儲條件。
  - **成立假設與限制**：假設每日需求與供應商交期服從常態分配且彼此獨立；實際面對大客戶突發 pull-in 急單（如訪談二-3 兩週空運急單）或長天期海外料時，仍須搭配 PM 所述之 Place holder PO（供應鏈-1）與客戶端安全庫存協議。
- **理論與參考依據**：
  - Nahmias, S., & Olsen, T. L. (2015). *Production and Operations Analysis* (7th ed.), Ch. 5 Inventory Control Subject to Uncertain Demand.
  - Silver, E. A., Pyke, D. F., & Thomas, D. J. (2016). *Inventory and Production Management in Supply Chains* (4th ed.), Ch. 6.
- **處置建議**：**保留並純化為標準教科書公式（已同步修改程式）**。

---

### 公式 4｜替代料合規紅牌閘門與切換可行性判定

- **分類**：`[理論依據]`（FDA 2017 醫材變更評估指引、EU MDR MDCG 2020-3 重大變更準則、ISO 11135/11137 滅菌確效）＋ `[一般算術]`（總切換天數、價差 %）＋ `[展示用設計假設]`（可行性四分類門檻）
- **回答的管理問題**：主料缺貨時，哪個候選替代料「不會違反法規或滅菌安全」，而且「來得及在斷料或原 PO 到貨前補上」？
- **完整公式與判斷規則**：
  1. **硬性合規紅牌閘門（任一成立即 `BLOCKED`，禁止切換）**：
     - 跨滅菌不相容：`STERILE_R_ONLY` 與 `STERILE_EO_ONLY` 互斥，或目標滅菌與候選料不相容 → `INCOMPATIBLE_STERILIZATION`
     - OEM 客戶合約指定鎖定（`oem_customer_lock_blocked = true`）→ `OEM_CONTRACT_LOCK`
     - 專利獨家或規格不相容（`alternate_status = NON_SUBSTITUTABLE` 或 `compatibility_grade = INCOMPATIBLE`）→ `PATENT_SINGLE_SOURCE`
  2. **總切換天數與單價差算術**：
     $$
     T_{\text{總切換}} = T_{\text{驗證導入}} + LT_{\text{替代料採購}}, \qquad
     \text{價差\%} = \frac{P_{\text{替代}} - P_{\text{主料}}}{P_{\text{主料}}} \times 100\%
     $$
  3. **通過紅牌閘門後之可行性分級（展示用設計假設）**：
     - `IMMEDIATE_RESCUE`（可立即救援）：`alternate_status = AVL_APPROVED`，且 $T_{\text{總切換}} < \text{原 PO ETA}$（無在途 PO 時視 ETA 為 999）或 $T_{\text{總切換}} \le \text{DOS}_{\text{可用}}$
     - `CONDITIONAL_BRIDGE`（有條件銜接）：`AVL_APPROVED`（但交期未快於原 PO 且大於可用 DOS），或 `NEEDS_PQ_VALIDATION` 且 $T_{\text{總切換}} < \text{原 PO ETA}$
     - `STRATEGIC_SECOND_SOURCE`（中長期二源）：其餘合規但導入週期較長之候選料
- **可手算對照範例（`MAT-002` Omron 開關，單價 `NT\$ 20.0`，原 PO ETA = `39 天`）**：
  - `ALT-007`（新巨 Zippy）：雙滅菌相容、無 OEM 鎖定、狀態 `AVL_APPROVED`；$T_{\text{總切換}} = 2 + 5 = \mathbf{7\text{ 天}} < 39\text{ 天}$ → **`IMMEDIATE_RESCUE`**；價差 $= (18.3 - 20.0)/20.0 \times 100\% = \mathbf{-8.5\%}$。
  - `ALT-009`（Omron B3F 非防水）：無 IP67 密封、`INCOMPATIBLE` → **`BLOCKED`（`PATENT_SINGLE_SOURCE`）**。
- **選用理由、假設與限制**：
  - **訪談依據（[00_pm_interview_transcript.md](./00_pm_interview_transcript.md) 一-4、一-5、三-2、三-3）**：PM 強調醫療產品所有供應商、原料、製程設備皆嚴格綁定，「未事先驗證替代物料僅能重新驗證，無法隨意變更」，例如疫情後 Tyvek CR27 缺料重做 SPB2000 驗證、PFAS 膠帶換料尋料即耗時 1 年，且產品安全性為最高優先。本系統因此先以硬性紅牌攔截不合規替代料，再明確拆出「驗證導入天數＋採購交期」，讓團隊平時就能辨識須提早啟動驗證的高危單源料。
  - **為何重整簡化**：原版在時間比較加上不明的 `+3 天` / `-5 天` 魔術常數，前端還私自計算未經授權的「預估年省金額與回本幾個月」。重整後移除魔術常數與無依據回本計算，改用直接透明的「總切換天數 vs 原 PO ETA」比較。
  - **限制**：假設驗證導入與採購備料為串聯相加；且依訪談三-2（同廠機台位移 50m 皆須重驗），實際變更管制除了物料本身，還牽涉設備與廠區位置綁定，無法僅憑料號清單自動核准。
- **理論與參考依據**：
  - U.S. FDA (2017). *Deciding When to Submit a 510(k) for a Change to an Existing Device*. <https://www.fda.gov/regulatory-information/search-fda-guidance-documents/deciding-when-submit-510k-change-existing-device>
  - European Commission MDCG 2020-3 Rev.1 *Guidance on significant changes regarding the transitional provision under Article 120 of the MDR*. <https://health.ec.europa.eu/medical-devices-sector/new-regulations/guidance-mdcg-endorsed-documents-and-other-guidance_en>
- **處置建議**：**保留並簡化（已同步修改程式）**。

---

### 公式 5｜IQC 集中塞車分流排程：老化保護 ＋ EDD ＋ SPT（對照 FIFO）

- **分類**：`[理論依據]`（經典單機／平行機排程理論：EDD 最早到期日優先、SPT 最短處理時間優先、防飢餓老化保護 Aging）＋ `[展示用設計假設]`（每日檢驗產能：土城 3 人 22.5h、嘉義 1 人 7.5h；P0 ≤ 2 天、P1 ≤ 7 天、老化 ≥ 5 天門檻）
- **回答的管理問題**：週二、週三大量進料超過 IQC 產能時，如果不能只靠「先到先檢（FIFO）」，該照什麼透明規則排順序，才能同時避免產線斷線、加快放行批數，又不讓普通批次永遠排不到？
- **完整排程規則（分廠獨立排程，四個清晰順位鍵）**：

| 優先層級 | 觸發條件 | 同層內部排序規則 | 對應經典排程理論 |
|---|---|---|---|
| **Tier 0｜防飢餓老化保護** | 已等待天數 `waiting_days ≥ 5.0` 天（展示假設上限） | `arrival_datetime ASC`（先到先檢） | Starvation Prevention / Aging Guard |
| **Tier 1｜`P0_EMERGENCY`（緊急）** | 距斷線 `days_to_line_down ≤ 2.0` 天，或庫存狀態為 `STOCKOUT` | ① `days_to_line_down ASC`（**EDD**）<br>② `est_inspection_hours ASC`（**SPT**） | **EDD**（Jackson, 1955：最小化最大延誤 $L_{\max}$） |
| **Tier 2｜`P1_HIGH`（急迫）** | 距斷線 `days_to_line_down ≤ 7.0` 天，或庫存狀態為 `CRITICAL_LOW` | ① `days_to_line_down ASC`（**EDD**）<br>② `est_inspection_hours ASC`（**SPT**） | **EDD** ＋ **SPT** |
| **Tier 3｜`P2_NORMAL`（一般）** | 其餘常規補貨批次 | ① `est_inspection_hours ASC`（**SPT**）<br>② `arrival_datetime ASC`（FIFO） | **SPT**（Smith, 1956：最小化平均完工流程時間 $\bar{F}$） |

- **模擬推算與斷線判定**：
  - 兩廠分別由模擬基準時刻 $T_0 = \text{2026-05-13 13:00}$（每日工時 `08:30–17:00`，午休 1 小時，每人每日有效 `7.5 hr`）起，按分派順序累計各批 `est_inspection_hours` 至各廠檢驗員工作池（土城 3 員、嘉義 1 員），求得預估完檢時刻 `est_complete_datetime`。
  - **斷線判定**：若該批有急單 `linked_wo_deadline_datetime`，且預估完檢時刻晚於工單死線，判定為 `causes_line_down = true`。
- **可手算對照範例（嘉義廠 1 位檢驗員，每日 `7.5 hr`，檢視 `IQC-2026-061` `MAT-015`）**：
  - `IQC-2026-061` 於 `05-13 09:15` 到廠，檢驗需 `3.5 hr`，關聯工單 `WO-2026-041` 死線 `05-14 08:30`（距斷線 `0.0 天`）。
  - **原始 FIFO**：前面已堆積 12 批較早到的常規料（合計約 `19.0 hr`，需消化 2.5 個工作日以上），故排 **第 13 順位**，預估 `05-18 14:15` 完檢（等待 `125.0 hr`）> 死線 `05-14 08:30` → **模擬斷線**。
  - **智慧分流（EDD+SPT）**：符合 `days_to_line_down = 0.0 ≤ 2` → 進入 **P0 緊急**，拉至嘉義 **第 1 順位**；自 `05-13 13:00` 起檢 `3.5 hr` → 當日 **`05-13 16:30` 完檢**（自 `09:15` 起算等待 `7.25 ≈ 7.2 hr`）< 死線 `05-14 08:30` → **避免斷線**。
  - **全公司模擬對照結果（54 筆待檢批、103.2 hr、負荷率 344%）**：FIFO 斷線 `8` 筆 → 智慧排檢 `0` 筆；P0/P1 平均等待 `123.1h → 14.6h`（`-88.1%`）；首日放行 `5 → 25` 批（`+400%`）；最長等待 `7.1` 日曆天（含週末兩天，折合 5 個工作日）。
- **選用理由、假設與限制**：
  - **訪談依據（[00_pm_interview_transcript.md](./00_pm_interview_transcript.md) 四-3）**：PM 明確提到「物料在很近的同一時間進來廠內時，IQC 人員須要有時間去消耗，常於檢驗為最耗時之步驟」，且現場優先順序確實以「工單指定出貨日較近」與「庫存水位」為主要依據。本系統以 **EDD（最早到期日）＋庫存水位分級**直接對應現場邏輯，並補上 **SPT（加速放行）與 5 天老化保護（避免普通批被餓死）**。
  - **為何重整簡化**：原版設計了極複雜的「5 因子自訂加權急用分（40/25/15/10/10）＋Tier 0 覆寫＋WSPT 商數＋4 層級 P0–P3」，權重缺乏理論依據、同學完全無法手算解釋。改為作業管理排程章節最經典的 **老化保護 → EDD → SPT** 階層規則後，每一批排在前面的原因都能用一句白話寫出來（如「距斷線 ≤2 天或斷料（EDD 優先）」），而且實測模擬成效甚至優於原本的黑箱加權公式！
  - **限制**：① 訪談四-3 指出不同產品工單在現場還會綜合考量「**客戶關係維護**」與「**產品切換成本消耗**」，本模型為維持可解釋性尚未納入這兩項權重；② 假設同廠檢驗員皆可互補（同質平行機），未區分高壓耐壓儀器（5550Vp）或微生物實驗室等專責設備瓶頸。
- **理論與參考依據**：
  - Jackson, J. R. (1955). *Scheduling a Production Line to Minimize Maximum Tardiness*. Management Science Research Project, UCLA.
  - Smith, W. E. (1956). *Various Optimizers for Single-Stage Production*. Naval Research Logistics Quarterly, 3(1–2), 59–66. <https://doi.org/10.1002/nav.3800030106>
  - Pinedo, M. L. (2022). *Scheduling: Theory, Algorithms, and Systems* (6th ed.), Ch. 3. <https://link.springer.com/book/10.1007/978-3-031-05921-6>
- **處置建議**：**以經典 EDD+SPT+老化保護取代原 5 因子黑箱急用分（已同步修改程式）**。

---

### 公式 6｜供應商跳批檢驗資格（ISO 2859-3 Skip-Lot 規則）

- **分類**：`[理論依據]`（ISO 2859-3 跳批抽樣檢驗程序）＋ `[展示用設計假設]`（A 級供應商、連續允收 ≥ 10 批且無未結 SCAR 門檻）
- **回答的管理問題**：如何從源頭減少 IQC 檢驗工時，讓品質穩定的低風險供應商不必批批全檢，並在發生異常時立即撤銷跳批資格？
- **判斷規則**：
  - 取得資格：`avl_grade = A` 且 `consecutive_accepted_lots ≥ 10` 且 `scar_active_count = 0`。
  - **風險煞車**：Tier A (`CRITICAL`) 關鍵物料禁止適用跳批；只要該料號近 12 個月發生過重工或供應商存在未結 SCAR，IQC 佇列即自動標記 `skip_lot_revoked_flag = true` 退回加嚴或正常抽檢。
- **實例對照**：`SUP-011`（明基材料）雖為 A 級且連 19 批允收（`skip_lot_eligible = true`），但因 `MAT-015` 屬 Tier A 且有重工紀錄 `RWK-2026-011`，進料批 `IQC-2026-061` 強制撤銷跳批並改採 `AQL_TIGHTENED`（抽 80 件）。
- **訪談對齊說明（重要區分）**：[訪談品質管理-1](./00_pm_interview_transcript.md) 中 PM 指出，大瓏面對客戶端免驗直送（Ship to Stock）時出貨品質標準一致、所有產品皆通過 IPQC 檢驗。本系統於**進料端（IQC）**納入 ISO 2859-3 低風險料件跳批機制，屬**本專題針對 IQC 負荷減壓所提出之作業管理改善建議（非大瓏現行已公開制度）**，且強制排除 Tier A 關鍵安全物料以符合「產品安全性第一」（訪談三-3）。
- **參考依據**：
  - ISO 2859-1:1999 & ISO 2859-3:2005 *Sampling procedures for inspection by attributes — Skip-lot sampling procedures*. <https://www.iso.org/standard/39459.html>
- **處置建議**：**保留**。

---

### 公式 7｜不良品質成本（COPQ）與 80/20 柏拉圖分析

- **分類**：`[理論依據]`（Juran 品質成本 COPQ 與柏拉圖分析）＋ `[一般算術]`（成本加總與累積百分比）＋ `[展示用設計假設]`（5 類歸為材料掌握不足根因）
- **回答的管理問題**：過去 12 個月重工與報廢花了多少錢？有多少比例來自「對材料特性掌握不足」？應優先從哪 2–3 種失效模式開始做防呆？
- **完整公式**：
  $$
  \text{TotalCOPQ}_i = \text{LaborAndTestCost}_i + \text{ScrapCost}_i
  $$
  $$
  \text{類別佔比\%}_k = \frac{\sum_{i \in k} \text{TotalCOPQ}_i}{\sum_{\text{all}} \text{TotalCOPQ}_i} \times 100\%, \qquad
  \text{累積佔比\%}_m = \sum_{k=1}^{m} \text{類別佔比\%}_k \quad (\text{依金額由高至低排序})
  $$
- **可手算對照範例**：
  - 單筆最高案 `RWK-2025-018`（EO ABS 誤入土城 Gamma 輻射線黃變脆裂報廢）：
    - 人工與重測費 `NT\$ 148,000` ＋ 報廢材料損失 `NT\$ 537,000` ＝ **`NT\$ 685,000`**。
  - 全年度 64 案總 COPQ = **`NT\$ 10,668,641`**；依失效模式排序前 3 大即佔 **78.0%**（外殼射出/黃變 `30.0%` ＋ 電極塗層 `28.0%` ＋ 導線絕緣/套管 `20.0%`）。
  - 依根本原因分類，5 類「材料掌握不足」（物性漂移、私換二階原料、規格盲區、未驗證換料、儲運效期）合計 `44 / 64 案`（**`68.8%`**）、金額 `NT\$ 8,129,366`（**`76.2%`**）。
- **訪談對齊說明與限制**：
  - **訪談依據（[00_pm_interview_transcript.md](./00_pm_interview_transcript.md) 三-1、品質管理-3）**：訪談中 PM 舉例「PVC 外被芯線因塑化劑混煉比例在滅菌老化後析出，造成專案後期驗證重來」，並說明量產中單一工單「累積不良達 3% 或連續不良達 5 次」即停線啟動 RCA。本模組延伸為量產端 12 個月不良品質成本（COPQ）柏拉圖與防呆回推機制，用以量化材料屬性盲區的潛在財務衝擊並沉澱檢驗知識。
  - **限制**：本系統僅計入模擬之內部失敗成本（重工人工、重測費與報廢料損），未納入外部失敗成本（客訴退貨、FDA 召回與商譽損失）與 NPI 驗證重來之專案延誤成本。
- **理論與參考依據**：
  - Juran, J. M., & De Feo, J. A. (2010). *Juran's Quality Handbook* (6th ed.), Ch. 16 Cost of Poor Quality.
  - Montgomery, D. C. (2020). *Introduction to Statistical Quality Control* (8th ed.), Ch. 5 Pareto Chart.
- **處置建議**：**保留**。

---

### 公式 8｜BOM 含耗損有效用量展開

- **分類**：`[一般算術]`（標準 MRP 用料展開算式）
- **回答的管理問題**：生產 1 支成品或 1 個一階組件，加計製程損耗後實際需要備多少料？
- **完整公式**：
  $$
  \text{EffectiveQty} = \text{QtyPerParent} \times \left(1 + \frac{\text{ScrapRate\%}}{100}\right)
  $$
- **可手算對照範例（`BOM-227`：`MAT-015` 滅菌袋 → `MAT-001` Tyvek 1073B 原紙）**：
  - 淨用量 `0.072 m²`、裁切耗損 `4.0%` → $\text{EffectiveQty} = 0.072 \times 1.04 = \mathbf{0.07488\text{ m}^2}$。
- **處置建議**：**保留**。

---

## 三、重整過程中「移除或簡化」的舊公式總結

| 原版公式 / 規則 | 問題診斷 | 重整後處置 |
|---|---|---|
| **5 維不等權重風險分**（含 10% 價格波動） | 價格波動與三大痛點無關，且讓 X/Y 軸與總分不對稱 | **簡化**為 4 維等權重（各 25%）Kraljic 矩陣 |
| **安全庫存最低天數下限**（14/10/7/5 天） | 覆寫了 57/108 項物料的統計公式，使 $Z$ 值形同虛設 | **移除**下限，回歸純教科書雙變異 SS 公式 |
| **IQC 5 因子加權急用分＋WSPT**（40/25/15/10/10） | 黑箱權重無理論根據、學生無法手算解釋 | **取代**為經典「老化保護 → EDD → SPT」階層排程 |
| **替代料 `+3` / `-5` 天魔術偏移量** | 無業務或文獻依據，增加解釋負擔 | **移除**，直接比較 `total_switch_days` 與原 PO ETA |
| **前端私算替代料「年省金額 / 驗證費回本幾個月」** | 後端規格未定義，且未考慮導入風險與產量變動 | **移除**，專注呈現合規閘門、切換天數與單價差 |
| **重複的超儲判定條件**（`DOS > 120/90`） | 與 `available_qty > max_stock_qty` 重複 | **整併**為 `available_qty > max_stock_qty` 或近效期 `<180天` |
