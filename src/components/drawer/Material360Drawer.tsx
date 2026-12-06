import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardBundle } from '../../types/dashboard';
import type { DashboardTabKey, NavigateTabOptions } from '../../types/viewProps';
import {
  BLOCK_REASON_META,
  CAPA_STATUS_META,
  CATEGORY_META,
  COMPATIBILITY_GRADE_META,
  FAILURE_MODE_META,
  INSPECTION_TYPE_META,
  MODULE_CODE_META,
  OEM_META,
  PATIENT_CONTACT_META,
  PO_STATUS_META,
  PROCUREMENT_TYPE_META,
  QUEUE_STATUS_META,
  REGULATORY_IMPACT_META,
  ROOT_CAUSE_META,
  formatCompactNtd,
  formatCountryZh,
  formatDateTime,
  formatDays,
  formatHours,
  formatNtd,
  formatNumber,
  formatPct,
  sanitizeDisplayText,
} from '../../utils/formatters';
import {
  FeasibilityBadge,
  PlantBadge,
  PriorityBadge,
  RiskBadge,
  ShortageDiagnosisBadge,
  StatusBadge,
  SterilizationBadge,
  SubstitutabilityBadge,
} from '../shared/UiPrimitives';

export interface Material360DrawerProps {
  bundle: DashboardBundle;
  materialId: string | null;
  onClose: () => void;
  onSelectMaterial: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
}

export function Material360Drawer({
  bundle,
  materialId,
  onClose,
  onSelectMaterial,
  onNavigateTab,
}: Material360DrawerProps) {
  const record = materialId ? bundle.material_360_index[materialId] : null;
  const history60d = materialId
    ? bundle.inventory_view.history_60d_by_material[materialId] ?? null
    : null;

  useEffect(() => {
    if (!materialId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [materialId, onClose]);

  if (!materialId || !record) return null;

  const {
    material,
    supplier_name,
    radar_5d_data,
    where_used_products,
    parent_components,
    child_raw_materials,
    inventory,
    open_pos,
    active_iqc_lots,
    alternates,
    rework_history,
  } = record;

  const totalEffectiveLt =
    material.lead_time_days + material.std_iqc_turnaround_days;

  const radarShortLabels: Record<string, string> = {
    sourcing: '供應集中',
    regulatory: '法規滅菌',
    leadtime: '交期 OTD',
    quality: '品質重工',
    volatility: '價格波動',
  };
  const radarDisplayData = radar_5d_data.map((pt) => ({
    ...pt,
    short_label: radarShortLabels[pt.axis] ?? pt.label_zh,
  }));

  const historySeriesMax = history60d
    ? history60d.reduce((acc, pt) => Math.max(acc, pt.available_qty), 0)
    : 0;
  const historyYMax = Math.ceil(
    Math.max(
      historySeriesMax,
      inventory.safety_stock_qty,
      inventory.rop_qty,
      1,
    ) * 1.12,
  );

  const toleranceHighlights: string[] = [];
  if (material.critical_spec_tolerance.includes('2.38')) {
    toleranceHighlights.push('公差 2.38 ±0.02 mm');
  }
  if (material.critical_spec_tolerance.includes('3.15')) {
    toleranceHighlights.push('套管外徑 3.15 ±0.1 mm');
  }
  if (/5\.?55?\s*kVp|5550\s*Vp/i.test(material.critical_spec_tolerance)) {
    toleranceHighlights.push('IEC 60601-2-2 高頻耐壓');
  }

  const maxBarRef = Math.max(
    inventory.max_stock_qty,
    inventory.available_qty + inventory.in_iqc_qty,
    inventory.rop_qty * 1.15,
    1,
  );
  const availPct = Math.min(100, (inventory.available_qty / maxBarRef) * 100);
  const iqcPct = Math.min(
    100 - availPct,
    (inventory.in_iqc_qty / maxBarRef) * 100,
  );
  const ssMarkerPct = Math.min(
    98,
    (inventory.safety_stock_qty / maxBarRef) * 100,
  );
  const ropMarkerPct = Math.min(98, (inventory.rop_qty / maxBarRef) * 100);

  const isNearExpiry =
    inventory.min_remaining_shelf_life_days != null &&
    inventory.min_remaining_shelf_life_days < 180;
  const mrbValueNtd = Math.round(
    inventory.quarantine_ncr_qty * material.unit_cost_ntd,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`物料 360° 全景詳情：${material.material_code}`}
    >
      <div
        className="fixed inset-0 bg-[#111827]/50"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full max-w-2xl bg-[#EAEAEA] h-full shadow-drawer border-l border-[#9CA3AF] flex flex-col animate-drawer-in">
        {/* Top Dark Service Bar */}
        <div className="bg-[#1F2937] text-[#F9FAFB] px-4 py-2.5 border-b border-[#111827] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="rounded-[2px] bg-[#118DFF] px-1.5 py-0.5 text-[10.5px] font-mono font-bold text-white shrink-0">
              {material.material_id}
            </span>
            <span className="font-mono text-[12.5px] font-bold truncate">
              {material.material_code}
            </span>
            <span className="text-[11px] text-[#9CA3AF] hidden sm:inline">
              物料 360° 全景分析檔案
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉物料 360° 抽屜"
            className="rounded-[2px] p-1 text-[#9CA3AF] hover:text-white hover:bg-[#374151] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sticky White Header Summary */}
        <div className="bg-white border-b border-[#D1D5DB] px-4 py-3 shrink-0 space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="rounded-[2px] bg-[#F3F4F6] border border-[#D1D5DB] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#374151]">
              BOM 第 {material.bom_level} 階
            </span>
            <RiskBadge tier={material.risk_tier} compact />
            <StatusBadge status={inventory.inventory_status} compact />
            <PlantBadge plant={inventory.warehouse_plant_code} compact />
            <SterilizationBadge value={material.sterilization_compatibility} compact />
            {isNearExpiry && (
              <span className="rounded-[2px] bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] px-1.5 py-0.5 text-[10.5px] font-bold font-mono">
                近效期 {inventory.min_remaining_shelf_life_days}d (FEFO)
              </span>
            )}
          </div>

          <div>
            <h2 className="text-[14.5px] font-bold text-[#1F2937] leading-snug">
              {material.material_name}
            </h2>
            <p className="text-[11px] text-[#6B7280] mt-0.5">
              {material.material_name_en} ｜ 主供應商：
              <strong className="text-[#1F2937]">{supplier_name}</strong> ｜{' '}
              {CATEGORY_META[material.material_category].label}
            </p>
          </div>

          {/* Compliance & Tolerance Chips */}
          <div className="flex items-center gap-1 flex-wrap">
            {toleranceHighlights.map((hl) => (
              <span
                key={hl}
                className="rounded-[2px] bg-[#1F2937] text-white px-1.5 py-0.5 text-[10.5px] font-mono font-bold"
              >
                {hl}
              </span>
            ))}
            {material.oem_customer_lock && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold">
                <Lock className="h-3 w-3" />
                OEM 鎖定
                {material.oem_locked_customer
                  ? ` (${OEM_META[material.oem_locked_customer].shortLabel})`
                  : ''}
              </span>
            )}
            {material.is_single_source && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] px-1.5 py-0.5 text-[10.5px] font-bold">
                <AlertTriangle className="h-3 w-3" />
                單一供應源
              </span>
            )}
            {material.cmr_cobalt_nickel_flag && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold">
                <ShieldAlert className="h-3 w-3" />
                Co/Ni CMR 管制 (EU MDR)
              </span>
            )}
            {material.pfas_regulated_flag && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] px-1.5 py-0.5 text-[10.5px] font-bold">
                PFAS 法規預警
              </span>
            )}
            {material.latex_free_certified && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#D1FAE5] border border-[#A7F3D0] text-[#065F46] px-1.5 py-0.5 text-[10.5px] font-semibold">
                <CheckCircle2 className="h-3 w-3" />
                Latex-Free
              </span>
            )}
            {material.iso10993_required && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#DBEAFE] border border-[#93C5FD] text-[#1E40AF] px-1.5 py-0.5 text-[10.5px] font-semibold">
                <ShieldCheck className="h-3 w-3" />
                ISO 10993
              </span>
            )}
          </div>

          <div className="rounded-[2px] bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] text-[#374151] leading-relaxed">
            <strong className="text-[#1F2937] mr-1">關鍵規格 CTQ：</strong>
            {sanitizeDisplayText(material.critical_spec_tolerance)}
          </div>
        </div>

        {/* Scrollable Enterprise Report Canvas */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {/* 1. 4-Card Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-white rounded-[2px] border border-[#D1D5DB] border-t-[3px] border-t-[#118DFF] p-2.5">
              <div className="text-[10.5px] font-semibold text-[#6B7280]">
                可用 / 含待檢 DOS
              </div>
              <div className="mt-0.5 font-mono text-[16px] font-bold tabular-nums">
                <span
                  className={
                    inventory.dos_available <= 3
                      ? 'text-[#C83232]'
                      : inventory.dos_available < inventory.safety_stock_days
                        ? 'text-[#D97706]'
                        : 'text-[#1F2937]'
                  }
                >
                  {formatNumber(inventory.dos_available, 1)}d
                </span>
                <span className="text-[11px] text-[#0D9488] ml-1">
                  ({formatNumber(inventory.dos_with_iqc, 1)}d)
                </span>
              </div>
              <div className="text-[10px] text-[#6B7280] font-mono">
                安全基準 {formatNumber(inventory.safety_stock_days, 1)}d
              </div>
            </div>

            <div className="bg-white rounded-[2px] border border-[#D1D5DB] border-t-[3px] border-t-[#12239E] p-2.5">
              <div className="text-[10.5px] font-semibold text-[#6B7280]">
                年採購規模 / 單價
              </div>
              <div className="mt-0.5 font-mono text-[15px] font-bold text-[#1F2937] tabular-nums">
                {formatCompactNtd(material.annual_spend_ntd).replace('NT$ ', '')}
              </div>
              <div className="text-[10px] text-[#6B7280] font-mono">
                NT$ {formatNumber(material.unit_cost_ntd, 2)}/{material.uom}
              </div>
            </div>

            <div className="bg-white rounded-[2px] border border-[#D1D5DB] border-t-[3px] border-t-[#475569] p-2.5">
              <div className="text-[10.5px] font-semibold text-[#6B7280]">
                有效交期 / MOQ
              </div>
              <div className="mt-0.5 font-mono text-[16px] font-bold text-[#1F2937] tabular-nums">
                {totalEffectiveLt} 天
              </div>
              <div className="text-[10px] text-[#6B7280] font-mono">
                採{material.lead_time_days}+檢{material.std_iqc_turnaround_days} · MOQ{' '}
                {formatNumber(material.moq)}
              </div>
            </div>

            <div className="bg-white rounded-[2px] border border-[#D1D5DB] border-t-[3px] border-t-[#D97706] p-2.5">
              <div className="text-[10.5px] font-semibold text-[#6B7280]">
                12M 品質 DPPM
              </div>
              <div
                className={`mt-0.5 font-mono text-[16px] font-bold tabular-nums ${
                  material.dppm_12m >= 1000
                    ? 'text-[#C83232]'
                    : material.dppm_12m >= 500
                      ? 'text-[#D97706]'
                      : 'text-[#0D9488]'
                }`}
              >
                {formatNumber(material.dppm_12m)}
              </div>
              <div className="text-[10px] text-[#6B7280] font-mono">
                重工 {material.rework_case_count_12m} 案 · 價波{' '}
                {formatPct(material.price_volatility_12m_pct, 1)}
              </div>
            </div>
          </div>

          {/* 2. 5-Axis Risk Radar + Spec Parameters */}
          <div className="bg-white rounded-[2px] border border-[#D1D5DB] p-3">
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-[#E5E7EB]">
              <h3 className="text-[12.5px] font-bold text-[#1F2937]">
                5 維風險評估雷達與採購檢驗參數
              </h3>
              <div className="flex items-center gap-1.5">
                {material.risk_tier_override_flag && (
                  <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10px] font-bold">
                    單源+法規強制 Tier A
                  </span>
                )}
                <span className="rounded-[2px] bg-[#1F2937] text-white px-2 py-0.5 text-[11px] font-mono font-bold tabular-nums">
                  總分 {formatNumber(material.risk_score, 1)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
              <div className="h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart
                    cx="50%"
                    cy="50%"
                    outerRadius="64%"
                    margin={{ top: 10, right: 26, bottom: 10, left: 26 }}
                    data={radarDisplayData}
                  >
                    <PolarGrid stroke="#D1D5DB" />
                    <PolarAngleAxis
                      dataKey="short_label"
                      tick={{ fontSize: 10.5, fill: '#374151', fontWeight: 600 }}
                    />
                    <PolarRadiusAxis
                      angle={90}
                      domain={[0, 100]}
                      tick={{ fontSize: 9.5, fill: '#6B7280' }}
                      tickCount={5}
                    />
                    <Radar
                      name="風險評分"
                      dataKey="score"
                      stroke="#118DFF"
                      strokeWidth={2}
                      fill="#118DFF"
                      fillOpacity={0.22}
                    />
                    <Tooltip
                      labelFormatter={(_label, payload) => {
                        const row = payload?.[0]?.payload as
                          | { label_zh?: string }
                          | undefined;
                        return row?.label_zh ?? String(_label);
                      }}
                      formatter={(val: number) => [`${val} / 100`, '維度分數']}
                      contentStyle={{
                        borderRadius: '2px',
                        border: '1px solid #374151',
                        backgroundColor: '#1F2937',
                        color: '#F9FAFB',
                        fontSize: '11.5px',
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1.5 text-[11.5px]">
                <SpecRow
                  label="採購 / 製造模式"
                  value={PROCUREMENT_TYPE_META[material.procurement_type].label}
                />
                <SpecRow
                  label="人體接觸等級"
                  value={PATIENT_CONTACT_META[material.patient_contact_level].label}
                />
                <SpecRow
                  label="標準檢驗模式"
                  value={`${INSPECTION_TYPE_META[material.std_inspection_type].shortLabel} (${formatHours(material.std_inspection_hours)})`}
                />
                <SpecRow label="AQL 抽樣標準" value={material.std_aql_level} />
                <SpecRow
                  label="可替代就緒度"
                  value={
                    <SubstitutabilityBadge
                      status={material.substitutability_status}
                      compact
                    />
                  }
                />
                <SpecRow
                  label="儲運保存期限"
                  value={
                    material.shelf_life_months
                      ? `${material.shelf_life_months} 個月${
                          inventory.min_remaining_shelf_life_days != null
                            ? `（餘效 ${inventory.min_remaining_shelf_life_days}d）`
                            : ''
                        }`
                      : '無效期限制'
                  }
                />
              </div>
            </div>
          </div>

          {/* 3. Inventory Water-Level + GAP-07 MRB Hold & Net Balance + 60-Day Mini Trend */}
          <div className="bg-white rounded-[2px] border border-[#D1D5DB] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E5E7EB]">
              <h3 className="text-[12.5px] font-bold text-[#1F2937]">
                即時庫存帳務隔離與近 60 日水位軌跡
              </h3>
              <ShortageDiagnosisBadge
                diagnosis={inventory.shortage_diagnosis}
                compact
              />
            </div>

            <div className="space-y-2">
              <div className="relative h-3 w-full rounded-[1px] bg-[#F3F4F6] overflow-hidden border border-[#D1D5DB]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#118DFF]"
                  style={{ width: `${availPct}%` }}
                  title={`可用量：${formatNumber(inventory.available_qty)} ${material.uom}`}
                />
                {iqcPct > 0 && (
                  <div
                    className="absolute inset-y-0 bg-[#0D9488]/80"
                    style={{ left: `${availPct}%`, width: `${iqcPct}%` }}
                    title={`待檢量 In-IQC：${formatNumber(inventory.in_iqc_qty)} ${material.uom}`}
                  />
                )}
                <div
                  className="absolute inset-y-0 w-0.5 bg-[#C83232] z-10"
                  style={{ left: `${ssMarkerPct}%` }}
                  title={`安全庫存 SS：${formatNumber(inventory.safety_stock_qty)}`}
                />
                <div
                  className="absolute inset-y-0 w-0.5 bg-[#D97706] z-10"
                  style={{ left: `${ropMarkerPct}%` }}
                  title={`再訂購點 ROP：${formatNumber(inventory.rop_qty)}`}
                />
              </div>

              {/* GAP-07: 8-cell ISO 13485 compliant inventory grid including MRB Quarantine & Net Balance */}
              <div className="grid grid-cols-4 gap-1.5 text-[10.5px]">
                <MetricMini
                  label="現有良品"
                  value={formatNumber(inventory.on_hand_qty)}
                />
                <MetricMini
                  label="工單保留"
                  value={formatNumber(inventory.allocated_qty)}
                />
                <MetricMini
                  label="即時可用"
                  value={formatNumber(inventory.available_qty)}
                  tone="blue"
                />
                <MetricMini
                  label="淨平衡 / 缺口"
                  value={formatNumber(inventory.net_balance_qty)}
                  tone={inventory.net_balance_qty < 0 ? 'crimson' : undefined}
                />
                <MetricMini
                  label="待檢 In-IQC"
                  value={formatNumber(inventory.in_iqc_qty)}
                  tone={inventory.in_iqc_qty > 0 ? 'teal' : undefined}
                />
                <MetricMini
                  label="MRB 異常隔離"
                  value={
                    inventory.quarantine_ncr_qty > 0
                      ? `${formatNumber(inventory.quarantine_ncr_qty)} (${formatCompactNtd(mrbValueNtd).replace('NT$ ', '')})`
                      : '0'
                  }
                  tone={inventory.quarantine_ncr_qty > 0 ? 'crimson' : undefined}
                />
                <MetricMini
                  label="在途 On-Order"
                  value={formatNumber(inventory.on_order_qty)}
                />
                <MetricMini
                  label="日均耗用 ADU"
                  value={formatNumber(inventory.avg_daily_usage, 1)}
                />
              </div>

              <div className="flex items-center justify-between text-[10.5px] text-[#6B7280] flex-wrap gap-1 pt-1 border-t border-[#E5E7EB] font-mono tabular-nums">
                <span>
                  SS {formatNumber(inventory.safety_stock_qty)} ｜ ROP{' '}
                  {formatNumber(inventory.rop_qty)} {material.uom}
                </span>
                <span>
                  預估斷料日：
                  <strong className="text-[#1F2937]">
                    {inventory.estimated_stockout_date}
                  </strong>
                  ｜在庫 {formatCompactNtd(inventory.inventory_value_ntd)}
                </span>
              </div>
            </div>

            {history60d && history60d.length > 0 ? (
              <div className="pt-1">
                <div className="text-[10.5px] font-semibold text-[#6B7280] mb-1">
                  近 60 日可用水位軌跡（安全庫存紅虛線 / ROP 橘虛線）
                </div>
                <div className="h-[175px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={history60d}
                      margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="drawerAvailGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#118DFF"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#118DFF"
                            stopOpacity={0.03}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis
                        dataKey="record_date"
                        tick={{ fontSize: 10, fill: '#6B7280' }}
                        tickFormatter={(d: string) => d.slice(5)}
                        minTickGap={22}
                      />
                      <YAxis
                        domain={[0, historyYMax]}
                        tick={{ fontSize: 10, fill: '#6B7280' }}
                        width={50}
                        tickFormatter={(v: number) =>
                          v >= 1_000_000
                            ? `${(v / 1_000_000).toFixed(1)}M`
                            : v >= 1000
                              ? `${Math.round(v / 1000)}k`
                              : String(v)
                        }
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const pt = payload[0].payload as (typeof history60d)[number];
                          return (
                            <div className="rounded-[2px] bg-[#1F2937] text-[#F9FAFB] border border-[#374151] p-2 text-[11px] space-y-0.5">
                              <div className="font-mono font-bold">
                                {pt.record_date}
                              </div>
                              <div className="text-[#93C5FD] font-mono">
                                可用：{formatNumber(pt.available_qty)}{' '}
                                {material.uom} ({formatDays(pt.dos_available)})
                              </div>
                              <div className="text-[#5EEAD4] font-mono">
                                含待檢：{formatNumber(pt.available_plus_iqc)}{' '}
                                {material.uom}
                              </div>
                              {pt.event_annotation && (
                                <div className="text-[#FDE68A] pt-1 border-t border-[#374151]">
                                  {sanitizeDisplayText(pt.event_annotation)}
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                      <ReferenceLine
                        y={inventory.safety_stock_qty}
                        stroke="#C83232"
                        strokeDasharray="4 4"
                      />
                      <ReferenceLine
                        y={inventory.rop_qty}
                        stroke="#D97706"
                        strokeDasharray="3 3"
                      />
                      <Area
                        type="monotone"
                        dataKey="available_qty"
                        stroke="#118DFF"
                        strokeWidth={2}
                        fill="url(#drawerAvailGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="rounded-[2px] bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] text-[#6B7280]">
                此料號屬常規監控項目，僅顯示當日水位快照（60 日逐日趨勢涵蓋 45 項高動態核心料號）。
              </div>
            )}
          </div>

          {/* 4. BOM Where-Used Products & Up/Downstream BOM */}
          <div className="bg-white rounded-[2px] border border-[#D1D5DB] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E5E7EB]">
              <h3 className="text-[12.5px] font-bold text-[#1F2937]">
                影響電燒刀筆 SKU、TFDA 許可證與上下階 BOM
              </h3>
              <span className="rounded-[2px] bg-[#DBEAFE] text-[#1E40AF] px-1.5 py-0.5 text-[10.5px] font-mono font-bold">
                影響 {where_used_products.length} 款 SKU
              </span>
            </div>

            {where_used_products.length > 0 ? (
              <div className="space-y-1.5">
                {where_used_products.map((prod) => (
                  <div
                    key={prod.product_id}
                    className="rounded-[2px] border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11.5px] font-bold text-[#1F2937]">
                          {prod.sku_code}
                        </span>
                        <span className="text-[10.5px] font-semibold text-[#4B5563]">
                          {OEM_META[prod.oem_customer_group].shortLabel}
                        </span>
                        <PlantBadge plant={prod.plant_code} compact />
                        <SterilizationBadge
                          value={prod.sterilization_method}
                          compact
                        />
                      </div>
                      <div className="text-[11px] text-[#4B5563] mt-0.5 truncate">
                        {prod.product_name}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-[2px] bg-white border border-[#D1D5DB] px-1.5 py-0.5 text-[10.5px] font-mono text-[#374151] shrink-0">
                      <FileCheck2 className="h-3 w-3 text-[#118DFF]" />
                      {prod.tfda_license_no}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-[#6B7280]">無直接關聯成品 SKU。</div>
            )}

            {(parent_components.length > 0 ||
              child_raw_materials.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E5E7EB]">
                <div>
                  <div className="text-[11px] font-bold text-[#374151] mb-1.5">
                    上階應用組件 ({parent_components.length})
                  </div>
                  {parent_components.length > 0 ? (
                    <div className="space-y-1">
                      {parent_components.map((rel) => (
                        <button
                          key={rel.material_id}
                          type="button"
                          onClick={() => onSelectMaterial(rel.material_id)}
                          className="w-full text-left rounded-[2px] border border-[#D1D5DB] bg-white hover:border-[#118DFF] hover:bg-[#EFF6FF] px-2 py-1 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[10.5px]">
                            <strong className="text-[#1E40AF]">
                              {rel.material_code}
                            </strong>
                            <span className="text-[#6B7280]">
                              {MODULE_CODE_META[rel.module_code].shortLabel}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#374151] truncate">
                            {rel.material_name}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#6B7280]">一階直接裝配組件</p>
                  )}
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#374151] mb-1.5">
                    下階上游原物料 ({child_raw_materials.length})
                  </div>
                  {child_raw_materials.length > 0 ? (
                    <div className="space-y-1">
                      {child_raw_materials.map((rel) => (
                        <button
                          key={rel.material_id}
                          type="button"
                          onClick={() => onSelectMaterial(rel.material_id)}
                          className="w-full text-left rounded-[2px] border border-[#D1D5DB] bg-white hover:border-[#118DFF] hover:bg-[#EFF6FF] px-2 py-1 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[10.5px]">
                            <strong className="text-[#1E40AF]">
                              {rel.material_code}
                            </strong>
                            <span className="text-[#6B7280]">
                              {rel.qty_per_parent} {rel.uom}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#374151] truncate">
                            {rel.material_name}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#6B7280]">二階基礎原物料</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 5. Open POs & Active IQC Lots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="bg-white rounded-[2px] border border-[#D1D5DB] p-3 space-y-2">
              <div className="pb-1.5 border-b border-[#E5E7EB]">
                <h3 className="text-[12.5px] font-bold text-[#1F2937]">
                  在途採購單 ({open_pos.length})
                </h3>
              </div>
              {open_pos.length > 0 ? (
                <div className="space-y-1.5">
                  {open_pos.map((po) => {
                    const poMeta = PO_STATUS_META[po.po_status];
                    return (
                      <div
                        key={po.po_id}
                        className={`rounded-[2px] border p-2 text-[11px] space-y-1 ${
                          po.is_delayed
                            ? 'bg-[#FEE2E2]/50 border-[#FCA5A5]'
                            : 'bg-[#FAFAFA] border-[#E5E7EB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono font-bold text-[#1F2937]">
                            {po.po_id}
                          </span>
                          <span
                            className={`rounded-[2px] border px-1.5 py-0 text-[10px] font-bold ${poMeta.bgClass} ${poMeta.textClass} ${poMeta.borderClass}`}
                          >
                            {poMeta.shortLabel}
                            {po.is_delayed ? ` +${po.delay_days}d` : ''}
                          </span>
                        </div>
                        <div className="flex justify-between font-mono text-[#4B5563]">
                          <span>
                            未交 {formatNumber(po.open_qty)} {material.uom}
                          </span>
                          <span>ETA {po.expected_delivery_date}</span>
                        </div>
                        <div className="text-[10.5px] font-mono text-[#6B7280]">
                          金額 {formatCompactNtd(po.po_amount_ntd)}
                        </div>
                        {po.delay_reason && (
                          <div className="text-[10.5px] text-[#991B1B] font-semibold pt-1 border-t border-[#FCA5A5]">
                            延誤：{sanitizeDisplayText(po.delay_reason)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-[#6B7280]">目前無在途採購單</p>
              )}
            </div>

            <div className="bg-white rounded-[2px] border border-[#D1D5DB] p-3 space-y-2">
              <div className="pb-1.5 border-b border-[#E5E7EB]">
                <h3 className="text-[12.5px] font-bold text-[#1F2937]">
                  待檢 IQC 批次 ({active_iqc_lots.length})
                </h3>
              </div>
              {active_iqc_lots.length > 0 ? (
                <div className="space-y-1.5">
                  {active_iqc_lots.map((lot) => {
                    const qMeta = QUEUE_STATUS_META[lot.queue_status];
                    return (
                      <div
                        key={lot.iqc_lot_id}
                        className="rounded-[2px] border border-[#E5E7EB] bg-[#FAFAFA] p-2 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1 flex-wrap">
                          <span className="font-mono font-bold text-[#1F2937]">
                            {lot.iqc_lot_id}
                          </span>
                          <div className="flex items-center gap-1">
                            <PriorityBadge band={lot.priority_band} compact />
                            <span
                              className={`rounded-[2px] border px-1 py-0 text-[10px] font-semibold ${qMeta.bgClass} ${qMeta.textClass} ${qMeta.borderClass}`}
                            >
                              {qMeta.shortLabel}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-between font-mono text-[10.5px] text-[#4B5563]">
                          <span>
                            {INSPECTION_TYPE_META[lot.inspection_type].shortLabel}{' '}
                            · {formatHours(lot.est_inspection_hours)}
                          </span>
                          <span>急用分 {lot.urgency_score}</span>
                        </div>
                        <div className="flex justify-between font-mono text-[10.5px]">
                          <span className="text-[#6B7280]">
                            FIFO {formatHours(lot.fifo_wait_hours)}
                            {lot.fifo_causes_line_down ? ' (斷線)' : ''}
                          </span>
                          <span className="text-[#0D9488] font-bold">
                            SMART {formatHours(lot.smart_wait_hours)}
                            {lot.smart_est_complete_datetime
                              ? ` (${formatDateTime(lot.smart_est_complete_datetime, 'short')})`
                              : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateTab('iqc_triage', {
                              highlightLotId: lot.iqc_lot_id,
                              highlightMaterialId: material.material_id,
                            });
                          }}
                          className="w-full mt-1 inline-flex items-center justify-center gap-1 rounded-[2px] bg-white border border-[#93C5FD] hover:bg-[#EFF6FF] text-[#1E40AF] text-[10.5px] font-semibold py-1"
                        >
                          定位 IQC 排檢佇列
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-[#6B7280]">目前無待檢 IQC 批次</p>
              )}
            </div>
          </div>

          {/* 6. Alternates Snapshot */}
          <div className="bg-white rounded-[2px] border border-[#D1D5DB] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E5E7EB]">
              <h3 className="text-[12.5px] font-bold text-[#1F2937]">
                評估中與同業替代料方案 ({alternates.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTab('risk_alternates', {
                    highlightMaterialId: material.material_id,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-[2px] bg-[#118DFF] hover:bg-[#0B74D4] text-white text-[11px] font-semibold px-2.5 py-1"
              >
                完整比對
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {alternates.length > 0 ? (
              <div className="space-y-1.5">
                {alternates.map((alt) => {
                  const isBlocked = alt.switch_feasibility === 'BLOCKED';
                  return (
                    <div
                      key={alt.alternate_id}
                      className={`rounded-[2px] border p-2.5 text-[11px] space-y-1 ${
                        isBlocked
                          ? 'bg-[#FEE2E2]/45 border-[#FCA5A5]'
                          : alt.switch_feasibility === 'IMMEDIATE_RESCUE'
                            ? 'bg-[#D1FAE5]/40 border-[#A7F3D0]'
                            : 'bg-[#FAFAFA] border-[#E5E7EB]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[#1F2937]">
                              {alt.alt_material_code}
                            </span>
                            {alt.is_peer_benchmark && (
                              <span className="rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] px-1.5 py-0 text-[10px] font-semibold">
                                同業對標
                                {alt.peer_reference_oem
                                  ? `：${alt.peer_reference_oem}`
                                  : ''}
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-[#1F2937] mt-0.5">
                            {alt.alt_material_name}
                          </div>
                          <div className="text-[10.5px] text-[#6B7280]">
                            {alt.alt_supplier_name}（
                            {formatCountryZh(alt.alt_supplier_country)}）·{' '}
                            {alt.alt_brand_grade}
                          </div>
                        </div>
                        <FeasibilityBadge
                          feasibility={alt.switch_feasibility}
                          compact
                        />
                      </div>

                      {isBlocked && alt.block_reason !== 'NONE' && (
                        <div className="rounded-[2px] bg-[#FEE2E2] border border-[#FCA5A5] px-2 py-1 text-[10.5px] text-[#991B1B] font-bold flex items-center gap-1">
                          <ShieldAlert className="h-3 w-3 shrink-0" />
                          {BLOCK_REASON_META[alt.block_reason].label}
                        </div>
                      )}

                      <div className="flex items-center gap-2.5 flex-wrap text-[10.5px] font-mono text-[#4B5563] pt-0.5 tabular-nums">
                        <SterilizationBadge
                          value={alt.sterilization_compatibility}
                          compact
                        />
                        <span>
                          導入：
                          <strong className="text-[#1F2937]">
                            {alt.total_switch_days != null
                              ? `${alt.total_switch_days}d`
                              : '不可切'}
                          </strong>
                        </span>
                        <span>
                          價差：
                          <strong
                            className={
                              alt.unit_cost_diff_pct < 0
                                ? 'text-[#065F46]'
                                : alt.unit_cost_diff_pct > 10
                                  ? 'text-[#C83232]'
                                  : 'text-[#1F2937]'
                            }
                          >
                            {formatPct(alt.unit_cost_diff_pct, 1, true)}
                          </strong>
                        </span>
                        <span>
                          {COMPATIBILITY_GRADE_META[alt.compatibility_grade].shortLabel}
                        </span>
                        <span>
                          {REGULATORY_IMPACT_META[alt.regulatory_impact].shortLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-[#6B7280]">
                尚無建置此料號之候選替代方案。
              </p>
            )}
          </div>

          {/* 7. Historical Rework Watchpoints */}
          <div className="bg-white rounded-[2px] border border-[#D1D5DB] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E5E7EB]">
              <h3 className="text-[12.5px] font-bold text-[#1F2937]">
                歷史重工與防呆檢核警示 ({rework_history.length})
              </h3>
              {rework_history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateTab('rework_analytics', {
                      highlightMaterialId: material.material_id,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-[#1F2937] text-[11px] font-semibold px-2 py-0.5"
                >
                  檢視重工分析
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>

            {rework_history.length > 0 ? (
              <div className="space-y-2">
                {rework_history.map((rwk) => {
                  const capaMeta = CAPA_STATUS_META[rwk.capa_status];
                  return (
                    <div
                      key={rwk.case_id}
                      className="rounded-[2px] border border-[#FCD34D] bg-[#FEF3C7]/35 p-2.5 text-[11px] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#1F2937]">
                            {rwk.case_id}
                          </span>
                          <span className="font-mono text-[#6B7280]">
                            {rwk.occurred_date}
                          </span>
                          <span className="rounded-[2px] bg-white border border-[#FCD34D] px-1.5 py-0 text-[10px] font-semibold text-[#92400E]">
                            {FAILURE_MODE_META[rwk.failure_mode_category].shortLabel}
                          </span>
                          <span
                            className={`rounded-[2px] border px-1.5 py-0 text-[10px] font-bold ${capaMeta.bgClass} ${capaMeta.textClass} ${capaMeta.borderClass}`}
                          >
                            {capaMeta.shortLabel}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-[#C83232] tabular-nums">
                          {formatNtd(rwk.total_copq_ntd)}
                        </span>
                      </div>

                      <div className="text-[#374151] leading-relaxed">
                        <strong className="text-[#1F2937]">
                          根因 ({ROOT_CAUSE_META[rwk.root_cause_category].shortLabel})：
                        </strong>
                        {sanitizeDisplayText(rwk.material_spec_sensitivity)}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <div className="rounded-[2px] bg-white border border-[#FCA5A5] p-2">
                          <div className="text-[10px] font-bold text-[#991B1B] mb-0.5">
                            IQC 進料防呆重點
                          </div>
                          <div className="text-[10.5px] text-[#374151] leading-relaxed">
                            {sanitizeDisplayText(rwk.iqc_watchpoint)}
                          </div>
                        </div>
                        <div className="rounded-[2px] bg-white border border-[#BFDBFE] p-2">
                          <div className="text-[10px] font-bold text-[#1E3A8A] mb-0.5">
                            產線領料與換批防呆
                          </div>
                          <div className="text-[10.5px] text-[#374151] leading-relaxed">
                            {sanitizeDisplayText(rwk.production_watchpoint)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[2px] bg-[#D1FAE5]/40 border border-[#A7F3D0] px-2.5 py-2 text-[11px] text-[#065F46] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                近 12 個月無此料號之重大重工或 NCR 異常紀錄。
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function SpecRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1 border-b border-[#E5E7EB] last:border-b-0">
      <span className="text-[#6B7280] shrink-0">{label}</span>
      <span className="font-semibold text-[#1F2937] text-right">{value}</span>
    </div>
  );
}

function MetricMini({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'blue' | 'teal' | 'crimson';
}) {
  const valClass =
    tone === 'blue'
      ? 'text-[#118DFF]'
      : tone === 'teal'
        ? 'text-[#0D9488]'
        : tone === 'crimson'
          ? 'text-[#C83232]'
          : 'text-[#1F2937]';

  return (
    <div className="rounded-[2px] bg-[#F9FAFB] border border-[#E5E7EB] px-2 py-1">
      <div className="text-[9.5px] text-[#6B7280]">{label}</div>
      <div className={`text-[11.5px] font-mono font-bold tabular-nums mt-0.5 truncate ${valClass}`} title={value}>
        {value}
      </div>
    </div>
  );
}
