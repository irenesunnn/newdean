import type {
  AvlGrade,
  AvlStatus,
  BlockReason,
  CapaStatus,
  CompatibilityGrade,
  DetectionStage,
  FailureModeCategory,
  InspectionType,
  InventoryStatus,
  MaterialCategory,
  MaterialPlantScope,
  ModuleCode,
  MrbDisposition,
  OemCustomerGroup,
  PatientContactLevel,
  PlantCode,
  PlantScopeFilter,
  PoStatus,
  PriorityBand,
  ProcurementType,
  QueueStatus,
  RegulatoryImpact,
  RiskTier,
  RootCauseCategory,
  ShortageDiagnosis,
  SterilizationCompatibility,
  SterilizationMethod,
  SubstitutabilityStatus,
  SwitchFeasibility,
} from '../types/dashboard';

export interface EnumMeta {
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  description?: string;
}

// Restrained Enterprise Analytics Palette:
// Blue #118DFF | Steel #12239E | Slate #475569 | Teal #0D9488
// Exception-only: Amber #D97706 | Crimson #C83232

export const REPORT_PALETTE = {
  blue: '#118DFF',
  steel: '#12239E',
  slate: '#475569',
  slateMid: '#64748B',
  slateLight: '#94A3B8',
  teal: '#0D9488',
  amber: '#D97706',
  crimson: '#C83232',
  treemapSeries: [
    '#118DFF',
    '#12239E',
    '#0D9488',
    '#334155',
    '#2563EB',
    '#475569',
    '#64748B',
    '#1E3A8A',
  ],
} as const;

export const RISK_TIER_META: Record<RiskTier, EnumMeta> = {
  CRITICAL: {
    label: 'Tier A 極高風險',
    shortLabel: 'Tier A 關鍵',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
    description: '單源鎖定或法規高衝擊，需立即備援與嚴格管控',
  },
  HIGH: {
    label: 'Tier B 中高風險',
    shortLabel: 'Tier B 中高',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
    description: '高共用關鍵零件或長交期材料，須建立第二供應源',
  },
  MEDIUM: {
    label: 'Tier C 中度風險',
    shortLabel: 'Tier C 中度',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
    description: '常規醫材零組件，維持標準安全庫存與 AQL 抽檢',
  },
  LOW: {
    label: 'Tier D 低度風險',
    shortLabel: 'Tier D 低度',
    color: '#475569',
    bgClass: 'bg-[#E5E7EB]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#475569]',
    description: '多供應源標準耗材或二階包材，具高度替代彈性',
  },
};

export const INVENTORY_STATUS_META: Record<InventoryStatus, EnumMeta> = {
  STOCKOUT: {
    label: '斷料 / 急缺',
    shortLabel: '斷料',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
    description: '可用庫存歸零或可供應天數 <= 3 天',
  },
  CRITICAL_LOW: {
    label: '低於安全水位',
    shortLabel: '急缺',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
    description: '可用庫存跌破統計安全庫存，面臨斷線威脅',
  },
  WARNING: {
    label: '觸及再訂購點',
    shortLabel: '警戒',
    color: '#64748B',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
    description: '低於再訂購點 (ROP)，應立即下單或追蹤在途交期',
  },
  HEALTHY: {
    label: '庫存健康',
    shortLabel: '健康',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
    description: '水位介於安全庫存與上限之間，供應無虞',
  },
  EXCESS: {
    label: '超儲 / 效期風險',
    shortLabel: '超儲',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
    description: '超過最高水位或近效期，需注意資金積壓與報廢風險',
  },
};

export const SUBSTITUTABILITY_META: Record<SubstitutabilityStatus, EnumMeta> = {
  AVL_APPROVED: {
    label: 'AVL 已驗證可立即切換',
    shortLabel: 'AVL 可切',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
    description: '合格供應商名錄已驗證完成，僅需內部 ECN 即可切換',
  },
  NEEDS_PQ_VALIDATION: {
    label: '需試產 PQ 驗證',
    shortLabel: '需 PQ 驗證',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
    description: '需完成小批試產、製程確效與電性/滅菌驗證後方可切換',
  },
  NEEDS_REGULATORY_BIO_CHANGE: {
    label: '需法規 / 生物相容性變更',
    shortLabel: '需法規生相',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
    description: '涉及 ISO 10993 生物相容性或 510(k)/MDR/TFDA 變更申報',
  },
  NON_SUBSTITUTABLE: {
    label: '不可替代（單源/合約鎖定）',
    shortLabel: '不可替代',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
    description: '無滅菌/合約合規替代料，須靠安全庫存或催檢控管',
  },
};

export const SWITCH_FEASIBILITY_META: Record<SwitchFeasibility, EnumMeta> = {
  IMMEDIATE_RESCUE: {
    label: '可立即救援切換',
    shortLabel: '立即救援',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
    description: 'AVL 已核准且總切換天數快於斷料/原 PO 到貨日',
  },
  CONDITIONAL_BRIDGE: {
    label: '有條件銜接備援',
    shortLabel: '條件銜接',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
    description: '可作為短期銜接方案，但須並行排程 PQ 驗證或加急交期',
  },
  STRATEGIC_SECOND_SOURCE: {
    label: '中長期第二供應源',
    shortLabel: '中長期備援',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
    description: '導入週期較長，建議納入中長期去單源與法規轉型專案',
  },
  BLOCKED: {
    label: '紅牌阻擋（禁止切換）',
    shortLabel: '紅牌阻擋',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
    description: '觸犯滅菌不相容、OEM 合約鎖定或專利單源限制',
  },
};

export type SterilizationKey = SterilizationCompatibility | SterilizationMethod;

// Restrained neutral/steel sterilization tokens (no rainbow violet/cyan)
export const STERILIZATION_META: Record<SterilizationKey, EnumMeta> = {
  STERILE_R: {
    label: '輻射滅菌 (STERILE R)',
    shortLabel: 'STERILE R',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  STERILE_EO: {
    label: '環氧乙烷滅菌 (STERILE EO)',
    shortLabel: 'STERILE EO',
    color: '#0D9488',
    bgClass: 'bg-[#F0FDFA]',
    textClass: 'text-[#115E59]',
    borderClass: 'border-[#99F6E4]',
    dotClass: 'bg-[#0D9488]',
  },
  STERILE_R_ONLY: {
    label: '僅限輻射滅菌 (Gamma Only)',
    shortLabel: '僅限 Gamma',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  STERILE_EO_ONLY: {
    label: '僅限環氧乙烷 (EO Only)',
    shortLabel: '僅限 EO',
    color: '#0D9488',
    bgClass: 'bg-[#F0FDFA]',
    textClass: 'text-[#115E59]',
    borderClass: 'border-[#99F6E4]',
    dotClass: 'bg-[#0D9488]',
  },
  BOTH_R_AND_EO: {
    label: 'Gamma / EO 雙滅菌相容',
    shortLabel: '雙滅菌相容',
    color: '#475569',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#475569]',
  },
  AUTOCLAVE_134C: {
    label: '高壓蒸汽滅菌 (134°C)',
    shortLabel: '蒸汽 134°C',
    color: '#334155',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#1E293B]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#334155]',
  },
  NON_STERILE: {
    label: '非無菌配件 / 外包材',
    shortLabel: '非無菌',
    color: '#6B7280',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#4B5563]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#6B7280]',
  },
};

// Restrained plant tokens (slate/blue — NO rainbow per-plant colors)
export const PLANT_META: Record<
  PlantCode | MaterialPlantScope | PlantScopeFilter,
  EnumMeta
> = {
  ALL: {
    label: '全部廠區（土城 + 嘉義）',
    shortLabel: '全公司',
    color: '#1F2937',
    bgClass: 'bg-[#E5E7EB]',
    textClass: 'text-[#1F2937]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#1F2937]',
  },
  TU_CHENG: {
    label: '新北土城廠 (STERILE R)',
    shortLabel: '土城廠',
    color: '#12239E',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#1E293B]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#12239E]',
  },
  CHIAYI_MACHOUHOU: {
    label: '嘉義馬稠後廠 (STERILE EO)',
    shortLabel: '嘉義廠',
    color: '#475569',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#1E293B]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#0D9488]',
  },
  BOTH: {
    label: '土城 / 嘉義雙廠共用',
    shortLabel: '雙廠共用',
    color: '#475569',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#475569]',
  },
};

export const OEM_META: Record<OemCustomerGroup, EnumMeta> = {
  MEDTRONIC_VALLEYLAB: {
    label: 'Medtronic / Valleylab',
    shortLabel: 'Valleylab',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  ETHICON_MEGADYNE: {
    label: 'Ethicon / Megadyne™',
    shortLabel: 'Megadyne™',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  E_SURGICAL: {
    label: '壹誠 E Surgical',
    shortLabel: 'E Surgical',
    color: '#0D9488',
    bgClass: 'bg-[#F0FDFA]',
    textClass: 'text-[#115E59]',
    borderClass: 'border-[#99F6E4]',
    dotClass: 'bg-[#0D9488]',
  },
  NEW_DEANTRONICS: {
    label: '大瓏自有 New Deantronics',
    shortLabel: '大瓏自有',
    color: '#475569',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#475569]',
  },
};

export const CATEGORY_META: Record<MaterialCategory, EnumMeta> = {
  ELECTRODE_AND_COATING: {
    label: '電極與不沾黏塗層',
    shortLabel: '電極/塗層',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  MEDICAL_POLYMER_AND_HOUSING: {
    label: '醫用塑膠粒與筆身殼體',
    shortLabel: '塑粒/殼體',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  SWITCH_AND_ELECTRONICS: {
    label: '開關與電子組件',
    shortLabel: '開關/電子',
    color: '#2563EB',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#2563EB]',
  },
  CABLE_HEATSHRINK_AND_PLUG: {
    label: '導線、熱縮套管與三腳插頭',
    shortLabel: '導線/熱縮/插頭',
    color: '#334155',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#334155]',
  },
  SMOKE_EVAC_COMPONENTS: {
    label: '排煙管、旋轉接頭與轉接件',
    shortLabel: '排煙組件',
    color: '#0D9488',
    bgClass: 'bg-[#F0FDFA]',
    textClass: 'text-[#115E59]',
    borderClass: 'border-[#99F6E4]',
    dotClass: 'bg-[#0D9488]',
  },
  STERILE_BARRIER_PACKAGING: {
    label: '無菌屏障包材與滅菌指示',
    shortLabel: '無菌包材',
    color: '#475569',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#475569]',
  },
  ADHESIVES_AND_CHEMICALS: {
    label: '醫用膠材與色母化學品',
    shortLabel: '膠材/化學',
    color: '#64748B',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
  SECONDARY_PACKAGING_AND_ACC: {
    label: '二階外包材與臨床配件',
    shortLabel: '配件/外包材',
    color: '#94A3B8',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#4B5563]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#94A3B8]',
  },
};

export const INSPECTION_TYPE_META: Record<InspectionType, EnumMeta> = {
  FULL_100: {
    label: '100% 全檢',
    shortLabel: '全檢',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
  AQL_TIGHTENED: {
    label: 'AQL 加嚴抽檢',
    shortLabel: 'AQL 加嚴',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  AQL_NORMAL: {
    label: 'AQL 正常抽檢',
    shortLabel: 'AQL 正常',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  SKIP_LOT_DTS: {
    label: '跳批放行 (Skip-Lot / DTS)',
    shortLabel: '跳批放行',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
};

export const PRIORITY_BAND_META: Record<PriorityBand, EnumMeta> = {
  P0_EMERGENCY: {
    label: 'P0 緊急斷線搶檢',
    shortLabel: 'P0 緊急',
    color: '#C83232',
    bgClass: 'bg-[#C83232]',
    textClass: 'text-white',
    borderClass: 'border-[#991B1B]',
    dotClass: 'bg-white',
  },
  P1_HIGH: {
    label: 'P1 高度急迫',
    shortLabel: 'P1 急迫',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  P2_NORMAL: {
    label: 'P2 一般排檢',
    shortLabel: 'P2 一般',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  P3_LOW: {
    label: 'P3 低急迫緩衝',
    shortLabel: 'P3 低急',
    color: '#64748B',
    bgClass: 'bg-[#E5E7EB]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
};

export const FAILURE_MODE_META: Record<FailureModeCategory, EnumMeta> = {
  COATING_DEFECT: {
    label: '電極不沾黏塗層剝落 / 針孔',
    shortLabel: '塗層剝落/針孔',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  HOUSING_MOLDING_WELD: {
    label: '殼體輻射黃變脆裂 / 射出熔接異常',
    shortLabel: '殼體黃變/熔接',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  ELECTRODE_DIMENSION: {
    label: '電極 2.38mm 尺寸干涉 / 鈷鎳合規',
    shortLabel: '電極尺寸/鈷鎳',
    color: '#1E40AF',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#1E40AF]',
  },
  CABLE_DIELECTRIC_SR: {
    label: '導線絕緣擊穿 / 套管與 SR 異常',
    shortLabel: '絕緣擊穿/套管',
    color: '#334155',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#334155]',
  },
  SWITCH_ACTUATION: {
    label: '開關按鍵卡滯 / 電性觸發不良',
    shortLabel: '開關卡滯/電性',
    color: '#475569',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#475569]',
  },
  STERILE_PACKAGING_SEAL: {
    label: '無菌滅菌袋熱封強度 / 滲漏異常',
    shortLabel: '無菌袋封口滲漏',
    color: '#0D9488',
    bgClass: 'bg-[#F0FDFA]',
    textClass: 'text-[#115E59]',
    borderClass: 'border-[#99F6E4]',
    dotClass: 'bg-[#0D9488]',
  },
  ADHESIVE_CURING: {
    label: '灌封膠 / UV 膠固化與氣密異常',
    shortLabel: '膠材固化/氣密',
    color: '#64748B',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#4B5563]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
};

export const ROOT_CAUSE_META: Record<RootCauseCategory, EnumMeta> = {
  MATERIAL_PROPERTY_DRIFT: {
    label: '材料批性 / 物性漂移未掌握',
    shortLabel: '物性漂移未掌握',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  IMPROPER_ALTERNATE_SWITCH: {
    label: '未驗證換料 / 滅菌誤領錯用',
    shortLabel: '未驗證換料/誤領',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
  UNVERIFIED_SUB_TIER_CHANGE: {
    label: '供應商未通報私換二階原料',
    shortLabel: '私換二階原料',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  INCOMING_SPEC_GAP: {
    label: '進料 CTQ 檢驗規格盲區',
    shortLabel: '進料規格盲區',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  STORAGE_HANDLING_SHELF_LIFE: {
    label: '儲運吸濕 / 效期管理異常',
    shortLabel: '儲運吸濕/效期',
    color: '#475569',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#475569]',
  },
  SUPPLIER_PROCESS_DEFECT: {
    label: '供應商模具磨耗 / 製程不良',
    shortLabel: '供應商製程不良',
    color: '#64748B',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
  INTERNAL_PROCESS_PARAMETER: {
    label: '廠內組裝 / 熔接參數偏差',
    shortLabel: '廠內製程參數',
    color: '#94A3B8',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#4B5563]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#94A3B8]',
  },
};

export const SHORTAGE_DIAGNOSIS_META: Record<ShortageDiagnosis, EnumMeta> = {
  IQC_BOTTLENECK_RESCUABLE: {
    label: 'IQC 卡關可急排解套',
    shortLabel: 'IQC 卡關可解套',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
    description: '現有可用不足，但待檢料放行後即可回升至安全水位以上',
  },
  TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE: {
    label: '真性缺料（需替代料或催單）',
    shortLabel: '真性缺料需替代',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
    description: '計入待檢仍不足，須立即啟動替代料快查或原廠催單',
  },
  REORDER_TRIGGERED: {
    label: '觸及再訂購點需補單',
    shortLabel: '需下單補貨',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  EXCESS_OR_EXPIRY_RISK: {
    label: '超儲積壓 / 近效期預警',
    shortLabel: '超儲/效期風險',
    color: '#475569',
    bgClass: 'bg-[#E5E7EB]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#475569]',
  },
  NONE: {
    label: '正常供應中',
    shortLabel: '正常',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
};

export const BLOCK_REASON_META: Record<BlockReason, EnumMeta> = {
  NONE: {
    label: '無阻擋（符合滅菌與合約閘門）',
    shortLabel: '通過閘門',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
  INCOMPATIBLE_STERILIZATION: {
    label: '跨滅菌紅線阻擋（Gamma / EO 不相容）',
    shortLabel: '滅菌不相容阻擋',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
    description:
      '此候選料無法耐受目標產品滅菌工藝（如 EO 材質誤入 Gamma 輻射會黃變脆裂）',
  },
  OEM_CONTRACT_LOCK: {
    label: 'OEM 客戶合約指定鎖定',
    shortLabel: 'OEM 合約鎖定',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
    description: 'OEM 客戶合約指定品牌料號，未經 SCR 核准嚴禁逕行更換',
  },
  PATENT_SINGLE_SOURCE: {
    label: '專利 / 規格不相容（單源限制）',
    shortLabel: '專利/規格不符',
    color: '#991B1B',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#991B1B]',
    description: '屬專利獨家材料或結構/防護規格不相容，無法直接替代',
  },
};

export const QUEUE_STATUS_META: Record<QueueStatus, EnumMeta> = {
  IN_PROGRESS: {
    label: '檢驗進行中',
    shortLabel: '檢驗中',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  WAITING: {
    label: '排隊待檢',
    shortLabel: '待檢中',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  COMPLETED_PASS: {
    label: '已放行 (允收)',
    shortLabel: '已放行',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
  COMPLETED_REJECT: {
    label: '已判退 (NCR)',
    shortLabel: '已判退',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
};

export const COMPATIBILITY_GRADE_META: Record<CompatibilityGrade, EnumMeta> = {
  EXACT_DROP_IN: {
    label: '完全相容直上 (Drop-In)',
    shortLabel: '完全相容',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
  MINOR_PARAM_TUNING: {
    label: '需微調製程參數',
    shortLabel: '需調機參數',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  TOOLING_OR_DESIGN_MOD: {
    label: '需修模或設計變更',
    shortLabel: '需修模改設',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  INCOMPATIBLE: {
    label: '不相容 / 禁用',
    shortLabel: '不相容',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
};

export const REGULATORY_IMPACT_META: Record<RegulatoryImpact, EnumMeta> = {
  NONE: {
    label: '無需法規申報',
    shortLabel: '免申報',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
  INTERNAL_ECN: {
    label: '廠內工程變更 (ECN)',
    shortLabel: '內部 ECN',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  FDA_LETTER_TO_FILE: {
    label: 'FDA Letter to File 備查',
    shortLabel: 'FDA LTF',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  TFDA_ADMIN_CHANGE: {
    label: 'TFDA 許可證行政變更',
    shortLabel: 'TFDA 變更',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  NEW_510K_OR_MDR_SIGNIFICANT: {
    label: 'FDA 510(k) / EU MDR 重大變更',
    shortLabel: '510(k)/MDR 重大',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
};

export const PO_STATUS_META: Record<PoStatus, EnumMeta> = {
  OPEN: {
    label: '已下單待出貨',
    shortLabel: '已下單',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  IN_TRANSIT: {
    label: '海空運在途中',
    shortLabel: '在途中',
    color: '#475569',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#475569]',
  },
  DELAYED: {
    label: '交期延誤警示',
    shortLabel: '延誤中',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
  PARTIAL_RECEIVED: {
    label: '部分到廠',
    shortLabel: '部分到廠',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  ARRIVED_IN_IQC: {
    label: '已抵廠待 IQC',
    shortLabel: '抵廠待檢',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  CLOSED_RECEIVED: {
    label: '已結案入庫',
    shortLabel: '已入庫',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
};

export const DETECTION_STAGE_META: Record<DetectionStage, EnumMeta> = {
  IQC: {
    label: 'IQC 進料檢驗',
    shortLabel: 'IQC 進料',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  IN_PROCESS_ASSEMBLY: {
    label: '產線組裝中 (IPQC)',
    shortLabel: '產線組裝',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  FINAL_ELECTRICAL_TEST: {
    label: '終檢高壓電性測試',
    shortLabel: '終檢耐壓',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  PACKAGING_STERILIZATION: {
    label: '包裝與滅菌後檢驗',
    shortLabel: '滅菌/包裝',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  CUSTOMER_COMPLAINT: {
    label: '客戶端客訴回饋',
    shortLabel: '客戶客訴',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
};

export const MRB_DISPOSITION_META: Record<MrbDisposition, EnumMeta> = {
  REWORK: {
    label: '重工救回',
    shortLabel: '重工',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  SORT_AND_REWORK: {
    label: '全檢挑選並重工',
    shortLabel: '挑選重工',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  SCRAP: {
    label: '全批報廢',
    shortLabel: '報廢',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
  RTV: {
    label: '退回供應商 (RTV)',
    shortLabel: '退貨 RTV',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  ACCEPT_AS_IS: {
    label: '特採讓步接收',
    shortLabel: '特採',
    color: '#64748B',
    bgClass: 'bg-[#E5E7EB]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
};

export const CAPA_STATUS_META: Record<CapaStatus, EnumMeta> = {
  OPEN: {
    label: '待展開矯正 (Open)',
    shortLabel: '進行追蹤',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
  IN_PROGRESS: {
    label: '改善驗證中',
    shortLabel: '驗證中',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  VERIFIED_CLOSED: {
    label: '已確效結案',
    shortLabel: '已結案',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
};

export const AVL_STATUS_META: Record<AvlStatus, EnumMeta> = {
  APPROVED: {
    label: 'AVL 合格供應商',
    shortLabel: 'AVL 合格',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
  CONDITIONAL: {
    label: '有條件合格（加強監控）',
    shortLabel: '條件合格',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  PENDING_QUALIFICATION: {
    label: '待驗證導入中',
    shortLabel: '待驗證',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  PEER_BENCHMARK_ONLY: {
    label: '國際同業對標候選',
    shortLabel: '同業對標',
    color: '#64748B',
    bgClass: 'bg-[#E5E7EB]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
};

export const AVL_GRADE_META: Record<AvlGrade, EnumMeta> = {
  A: {
    label: 'A 級優良',
    shortLabel: 'Grade A',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
  B: {
    label: 'B 級標準',
    shortLabel: 'Grade B',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  C: {
    label: 'C 級警示輔導',
    shortLabel: 'Grade C',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
};

export const PROCUREMENT_TYPE_META: Record<ProcurementType, EnumMeta> = {
  PURCHASED: {
    label: '外購件 / 原物料',
    shortLabel: '外購',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  IN_HOUSE_MOLDED: {
    label: '廠內自製射出',
    shortLabel: '廠內射出',
    color: '#0D9488',
    bgClass: 'bg-[#D1FAE5]',
    textClass: 'text-[#065F46]',
    borderClass: 'border-[#A7F3D0]',
    dotClass: 'bg-[#0D9488]',
  },
  SUBCONTRACTED: {
    label: '委外代工塗層 / 加工',
    shortLabel: '委外加工',
    color: '#475569',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#475569]',
  },
};

export const PATIENT_CONTACT_META: Record<PatientContactLevel, EnumMeta> = {
  DIRECT_TISSUE_BLOOD: {
    label: '直接接觸組織 / 血液',
    shortLabel: '直接接觸組織',
    color: '#C83232',
    bgClass: 'bg-[#FEE2E2]',
    textClass: 'text-[#991B1B]',
    borderClass: 'border-[#FCA5A5]',
    dotClass: 'bg-[#C83232]',
  },
  INDIRECT_BARRIER_OR_GAS: {
    label: '間接無菌屏障 / 排煙氣路',
    shortLabel: '間接屏障/氣路',
    color: '#D97706',
    bgClass: 'bg-[#FEF3C7]',
    textClass: 'text-[#92400E]',
    borderClass: 'border-[#FCD34D]',
    dotClass: 'bg-[#D97706]',
  },
  OPERATOR_HANDHELD: {
    label: '醫師手持接觸面',
    shortLabel: '手持接觸',
    color: '#118DFF',
    bgClass: 'bg-[#DBEAFE]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#93C5FD]',
    dotClass: 'bg-[#118DFF]',
  },
  NON_CONTACT: {
    label: '非人體接觸件',
    shortLabel: '非接觸',
    color: '#64748B',
    bgClass: 'bg-[#E5E7EB]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
};

export const MODULE_CODE_META: Record<ModuleCode, EnumMeta> = {
  M1_HOUSING: {
    label: 'M1 上下殼體與結構',
    shortLabel: 'M1 殼體',
    color: '#118DFF',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E40AF]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#118DFF]',
  },
  M2_ELECTRONICS: {
    label: 'M2 微動開關與 PCB',
    shortLabel: 'M2 電子',
    color: '#12239E',
    bgClass: 'bg-[#EFF6FF]',
    textClass: 'text-[#1E3A8A]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#12239E]',
  },
  M3_ELECTRODE: {
    label: 'M3 金屬電極與塗層',
    shortLabel: 'M3 電極',
    color: '#334155',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#334155]',
  },
  M4_CABLE_PLUG: {
    label: 'M4 導線、熱縮管與插頭',
    shortLabel: 'M4 導線',
    color: '#475569',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#475569]',
  },
  M5_SMOKE_EVAC: {
    label: 'M5 排煙伸縮與管路',
    shortLabel: 'M5 排煙',
    color: '#0D9488',
    bgClass: 'bg-[#F0FDFA]',
    textClass: 'text-[#115E59]',
    borderClass: 'border-[#99F6E4]',
    dotClass: 'bg-[#0D9488]',
  },
  M6_ADHESIVE: {
    label: 'M6 醫用灌封 / UV 膠',
    shortLabel: 'M6 膠材',
    color: '#64748B',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#374151]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
  M7_ACCESSORY: {
    label: 'M7 筆套、清潔片與配件',
    shortLabel: 'M7 配件',
    color: '#64748B',
    bgClass: 'bg-[#F3F4F6]',
    textClass: 'text-[#4B5563]',
    borderClass: 'border-[#D1D5DB]',
    dotClass: 'bg-[#64748B]',
  },
  M8_PACKAGING: {
    label: 'M8 無菌屏障與滅菌包材',
    shortLabel: 'M8 包材',
    color: '#1E293B',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#1E293B]',
    borderClass: 'border-[#CBD5E1]',
    dotClass: 'bg-[#1E293B]',
  },
};

export const PAIN_POINT_LABELS: Record<string, string> = {
  PAIN_1_MATERIAL_REWORK: '痛點 1｜材料防呆與重工',
  PAIN_2_IQC_CONGESTION: '痛點 2｜IQC 集中塞車排檢',
  PAIN_3_SHORTAGE_ALT: '痛點 3｜缺料與替代料快查',
};

const COUNTRY_ZH_MAP: Record<string, string> = {
  Taiwan: '台灣',
  USA: '美國',
  Germany: '德國',
  Japan: '日本',
  Austria: '奧地利',
  Switzerland: '瑞士',
  France: '法國',
  Sweden: '瑞典',
  Netherlands: '荷蘭',
  UK: '英國',
  SouthKorea: '南韓',
};

export function formatCountryZh(country: string | null | undefined): string {
  if (!country) return '—';
  return COUNTRY_ZH_MAP[country] ?? country;
}

// ============================================================================
// Formatting Utilities (Safe against null / undefined / NaN)
// ============================================================================

function isFiniteNum(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function formatNtd(value: number | null | undefined): string {
  if (!isFiniteNum(value)) return '—';
  const rounded = Math.round(value);
  return `NT$ ${rounded.toLocaleString('zh-TW')}`;
}

export function formatCompactNtd(value: number | null | undefined): string {
  if (!isFiniteNum(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 100_000_000) {
    return `${sign}NT$ ${(abs / 100_000_000).toFixed(2)} 億`;
  }
  if (abs >= 10_000) {
    const wan = abs / 10_000;
    return `${sign}NT$ ${wan.toLocaleString('zh-TW', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} 萬`;
  }
  return `${sign}NT$ ${Math.round(abs).toLocaleString('zh-TW')}`;
}

export function formatNumber(
  value: number | null | undefined,
  decimals = 0,
): string {
  if (!isFiniteNum(value)) return '—';
  return value.toLocaleString('zh-TW', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPct(
  value: number | null | undefined,
  decimals = 1,
  showSign = false,
): string {
  if (!isFiniteNum(value)) return '—';
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatHours(
  value: number | null | undefined,
  decimals = 1,
): string {
  if (!isFiniteNum(value)) return '—';
  return `${value.toLocaleString('zh-TW', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} hr`;
}

export function formatDays(
  value: number | null | undefined,
  decimals = 1,
): string {
  if (!isFiniteNum(value)) return '—';
  return `${value.toLocaleString('zh-TW', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} 天`;
}

export function formatDateTime(
  iso: string | null | undefined,
  style: 'full' | 'short' | 'date' = 'full',
): string {
  if (!iso) return '—';
  const match = iso.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/,
  );
  if (!match) return iso;
  const [, yyyy, mm, dd, hh, min] = match;
  if (style === 'date' || !hh || !min) {
    return `${yyyy}-${mm}-${dd}`;
  }
  if (style === 'short') {
    return `${mm}/${dd} ${hh}:${min}`;
  }
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

const DISPLAY_TEXT_ENUM_REPLACEMENTS: [RegExp, string][] = [
  [/\bSTERILE_EO_ONLY\b/g, '僅限 EO 滅菌'],
  [/\bSTERILE_R_ONLY\b/g, '僅限 Gamma 滅菌'],
  [/\bBOTH_R_AND_EO\b/g, 'Gamma / EO 雙滅菌相容'],
  [/\bAUTOCLAVE_134C\b/g, '高壓蒸汽 134°C 滅菌'],
  [/\bNON_STERILE\b/g, '非無菌'],
  [/\bSTERILE_R\b/g, 'STERILE R'],
  [/\bSTERILE_EO\b/g, 'STERILE EO'],
  [/\bINCOMPATIBLE_STERILIZATION\b/g, '「跨滅菌不相容阻擋」'],
  [/\bOEM_CONTRACT_LOCK\b/g, '「OEM 合約鎖定」'],
  [/\bPATENT_SINGLE_SOURCE\b/g, '「專利單源限制」'],
  [/\bIMMEDIATE_RESCUE\b/g, '「可立即救援切換」'],
  [/\bCONDITIONAL_BRIDGE\b/g, '「有條件銜接備援」'],
  [/\bSTRATEGIC_SECOND_SOURCE\b/g, '「中長期第二供應源」'],
  [/\bIQC_BOTTLENECK_RESCUABLE\b/g, 'IQC 卡關可急排解套'],
  [/\bTRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE\b/g, '真性缺料需替代或催單'],
  [/\bCRITICAL_LOW\b/g, '低於安全水位'],
  [/\bSTOCKOUT\b/g, '斷料急缺'],
  [/\bCOATING_DEFECT\b/g, FAILURE_MODE_META.COATING_DEFECT.shortLabel],
  [/\bHOUSING_MOLDING_WELD\b/g, FAILURE_MODE_META.HOUSING_MOLDING_WELD.shortLabel],
  [/\bELECTRODE_DIMENSION\b/g, FAILURE_MODE_META.ELECTRODE_DIMENSION.shortLabel],
  [/\bCABLE_DIELECTRIC_SR\b/g, FAILURE_MODE_META.CABLE_DIELECTRIC_SR.shortLabel],
  [/\bSWITCH_ACTUATION\b/g, FAILURE_MODE_META.SWITCH_ACTUATION.shortLabel],
  [/\bSTERILE_PACKAGING_SEAL\b/g, FAILURE_MODE_META.STERILE_PACKAGING_SEAL.shortLabel],
  [/\bADHESIVE_CURING\b/g, FAILURE_MODE_META.ADHESIVE_CURING.shortLabel],
  [/\bMATERIAL_PROPERTY_DRIFT\b/g, ROOT_CAUSE_META.MATERIAL_PROPERTY_DRIFT.shortLabel],
  [/\bUNVERIFIED_SUB_TIER_CHANGE\b/g, ROOT_CAUSE_META.UNVERIFIED_SUB_TIER_CHANGE.shortLabel],
  [/\bIMPROPER_ALTERNATE_SWITCH\b/g, ROOT_CAUSE_META.IMPROPER_ALTERNATE_SWITCH.shortLabel],
  [/\bSTORAGE_HANDLING_SHELF_LIFE\b/g, ROOT_CAUSE_META.STORAGE_HANDLING_SHELF_LIFE.shortLabel],
  [/\bINCOMING_SPEC_GAP\b/g, ROOT_CAUSE_META.INCOMING_SPEC_GAP.shortLabel],
  [/\bSUPPLIER_PROCESS_DEFECT\b/g, ROOT_CAUSE_META.SUPPLIER_PROCESS_DEFECT.shortLabel],
  [/\bINTERNAL_PROCESS_PARAMETER\b/g, ROOT_CAUSE_META.INTERNAL_PROCESS_PARAMETER.shortLabel],
];

export function sanitizeDisplayText(text: string | null | undefined): string {
  if (!text) return '';
  let result = text;
  for (const [pattern, replacement] of DISPLAY_TEXT_ENUM_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}
