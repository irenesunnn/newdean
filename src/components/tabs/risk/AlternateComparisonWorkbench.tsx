import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  Award,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Lock,
  Search,
  ShieldAlert,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  DashboardBundle,
  EnrichedAlternateRow,
  MaterialMasterRecord,
  PlantScopeFilter,
  RiskMatrixPoint,
  SwitchFeasibility,
} from '../../../types/dashboard';
import type { DashboardTabKey, NavigateTabOptions } from '../../../types/viewProps';
import { computeAlternateEconomics } from '../../../utils/analyticsEngine';
import {
  AVL_GRADE_META,
  AVL_STATUS_META,
  BLOCK_REASON_META,
  CATEGORY_META,
  COMPATIBILITY_GRADE_META,
  OEM_META,
  REGULATORY_IMPACT_META,
  STERILIZATION_META,
  formatCompactNtd,
  formatCountryZh,
  formatDays,
  formatNumber,
  formatPct,
} from '../../../utils/formatters';
import {
  EmptyState,
  FeasibilityBadge,
  PlantBadge,
  RiskBadge,
  SectionCard,
  StatusBadge,
  SterilizationBadge,
  SubstitutabilityBadge,
} from '../../shared/UiPrimitives';
import type { HeatmapFilter } from './SubstitutabilityHeatmap';
import { getValidationGapMeta } from './validationGapLabels';

export type AlternateListFilterMode =
  | 'ALL'
  | 'HIGH_RISK'
  | 'SHORTAGE'
  | 'RESCUABLE'
  | 'NON_SUB';

interface AlternateComparisonWorkbenchProps {
  bundle: DashboardBundle;
  points: RiskMatrixPoint[];
  plantScope: PlantScopeFilter;
  selectedMaterialId: string;
  onSelectMaterialId: (materialId: string) => void;
  listMode: AlternateListFilterMode;
  onChangeListMode: (mode: AlternateListFilterMode) => void;
  heatmapFilter: HeatmapFilter | null;
  onClearHeatmapFilter: () => void;
  resetNonce: number;
  highlightMaterialId?: string | null;
  onOpenMaterial360: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
}

const FEASIBILITY_ORDER: Record<SwitchFeasibility, number> = {
  IMMEDIATE_RESCUE: 0,
  CONDITIONAL_BRIDGE: 1,
  STRATEGIC_SECOND_SOURCE: 2,
  BLOCKED: 3,
};

function formatUnitCost(value: number): string {
  const decimals = value < 100 ? 1 : 0;
  return `NT$ ${formatNumber(value, decimals)}`;
}

function AlternateCard({
  alt,
  primaryMaterial,
  nearestPoEtaDays,
}: {
  alt: EnrichedAlternateRow;
  primaryMaterial: MaterialMasterRecord;
  nearestPoEtaDays: number | null;
}) {
  const isBlocked = alt.switch_feasibility === 'BLOCKED';
  const isImmediate = alt.switch_feasibility === 'IMMEDIATE_RESCUE';
  const isConditional = alt.switch_feasibility === 'CONDITIONAL_BRIDGE';

  const avlStatusMeta = AVL_STATUS_META[alt.alt_supplier_avl_status];
  const avlGradeMeta = AVL_GRADE_META[alt.alt_supplier_avl_grade];
  const compMeta = COMPATIBILITY_GRADE_META[alt.compatibility_grade];
  const regMeta = REGULATORY_IMPACT_META[alt.regulatory_impact];
  const blockMeta = BLOCK_REASON_META[alt.block_reason];

  const econ = computeAlternateEconomics(primaryMaterial, nearestPoEtaDays, alt);

  const cardBorderClass = isBlocked
    ? 'border-[#FCA5A5] border-l-[3px] border-l-[#C83232]'
    : isImmediate
      ? 'border-[#A7F3D0] border-l-[3px] border-l-[#0D9488]'
      : isConditional
        ? 'border-[#FCD34D] border-l-[3px] border-l-[#D97706]'
        : 'border-[#D1D5DB] border-l-[3px] border-l-[#118DFF]';

  const blockBannerDetail = (() => {
    if (alt.block_reason === 'INCOMPATIBLE_STERILIZATION') {
      return `跨滅菌紅線阻擋：候選料僅相容「${STERILIZATION_META[alt.sterilization_compatibility].label}」，與主料「${STERILIZATION_META[primaryMaterial.sterilization_compatibility].label}」不相容，混用將引發輻射脆裂或滅菌失效！`;
    }
    if (alt.block_reason === 'OEM_CONTRACT_LOCK') {
      return 'OEM 客戶合約鎖定阻擋：主料屬國際 OEM 客戶指定品牌料號，未經正式供應商變更申請 (SCR) 書面核准前嚴禁更換。';
    }
    return `${blockMeta.label}：${blockMeta.description ?? '規格或專利限制無法直接替代。'}`;
  })();

  return (
    <div
      className={`rounded-[2px] border bg-white overflow-hidden ${cardBorderClass}`}
    >
      {isBlocked && (
        <div className="bg-[#C83232] text-white px-3 py-1.5 flex items-start gap-2 text-[11.5px]">
          <AlertOctagon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <div className="leading-snug">
            <strong className="mr-1">【紅牌攔截｜{blockMeta.shortLabel}】</strong>
            <span>{blockBannerDetail}</span>
          </div>
        </div>
      )}

      {isImmediate && (
        <div className="bg-[#0D9488] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              推薦立即救援：AVL 已驗證且滅菌合規，總切換僅{' '}
              <strong className="font-mono underline underline-offset-2">
                {alt.total_switch_days} 天
              </strong>
            </span>
          </div>
          <span className="rounded-[2px] bg-white/20 px-1.5 py-0.5 text-[10.5px] font-mono font-bold tabular-nums">
            單價 {formatPct(alt.unit_cost_diff_pct, 1, true)}
          </span>
        </div>
      )}

      <div className="p-3 space-y-2.5">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[13px] font-bold text-[#1F2937]">
                {alt.alt_material_code}
              </span>
              <FeasibilityBadge feasibility={alt.switch_feasibility} compact />
              <SubstitutabilityBadge status={alt.alternate_status} compact />
              {alt.is_peer_benchmark && alt.peer_reference_oem && (
                <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#1E3A8A]">
                  <Award className="h-3 w-3 shrink-0" />
                  同業對標：{alt.peer_reference_oem}
                </span>
              )}
            </div>
            <h4 className="text-[12.5px] font-bold text-[#1F2937] mt-1">
              {alt.alt_material_name}
            </h4>
            <p className="text-[11px] text-[#6B7280] mt-0.5">
              規格牌號：{alt.alt_brand_grade}
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
            <div className="text-[11.5px] font-semibold text-[#1F2937]">
              {alt.alt_supplier_name}
              <span className="ml-1 text-[10.5px] font-normal text-[#6B7280]">
                ({formatCountryZh(alt.alt_supplier_country)})
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span
                className={`rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold ${avlStatusMeta.bgClass} ${avlStatusMeta.textClass} ${avlStatusMeta.borderClass}`}
              >
                {avlStatusMeta.shortLabel}
              </span>
              <span
                className={`rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold ${avlGradeMeta.bgClass} ${avlGradeMeta.textClass} ${avlGradeMeta.borderClass}`}
              >
                {avlGradeMeta.shortLabel}
              </span>
            </div>
          </div>
        </div>

        {/* 5-Column Quantitative Comparison Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 rounded-[2px] bg-[#F9FAFB] border border-[#E5E7EB] p-2.5 text-[11.5px] tabular-nums">
          <div>
            <div className="text-[10px] font-bold text-[#6B7280] uppercase">
              總切換天數拆解
            </div>
            {alt.total_switch_days !== null ? (
              <>
                <div
                  className={`font-mono text-[13px] font-bold mt-0.5 ${
                    alt.total_switch_days <= 10
                      ? 'text-[#065F46]'
                      : alt.total_switch_days <= 40
                        ? 'text-[#92400E]'
                        : 'text-[#1F2937]'
                  }`}
                >
                  {alt.total_switch_days} 天
                </div>
                <div className="text-[10.5px] text-[#6B7280]">
                  驗證 {alt.switch_lead_time_days ?? 0}d + 交期{' '}
                  {alt.alt_procurement_lt_days}d
                </div>
              </>
            ) : (
              <>
                <div className="text-[12.5px] font-bold text-[#C83232] mt-0.5">
                  不可直接切換
                </div>
                <div className="text-[10.5px] text-[#6B7280]">
                  參考交期 {alt.alt_procurement_lt_days} 天
                </div>
              </>
            )}
          </div>

          <div>
            <div className="text-[10px] font-bold text-[#6B7280] uppercase">
              單價 / 較主料價差
            </div>
            <div className="flex items-baseline gap-1 mt-0.5 flex-wrap">
              <span className="font-mono text-[13px] font-bold text-[#1F2937]">
                {formatUnitCost(alt.unit_cost_ntd)}
              </span>
              <span
                className={`rounded-[2px] px-1 py-0 text-[10.5px] font-mono font-bold ${
                  alt.unit_cost_diff_pct < 0
                    ? 'bg-[#D1FAE5] text-[#065F46]'
                    : alt.unit_cost_diff_pct > 0
                      ? 'bg-[#FEE2E2] text-[#991B1B]'
                      : 'bg-[#E5E7EB] text-[#374151]'
                }`}
              >
                {formatPct(alt.unit_cost_diff_pct, 1, true)}
              </span>
            </div>
            <div className="text-[10.5px] text-[#6B7280]">
              每 {primaryMaterial.uom}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-[#6B7280] uppercase">
              MOQ / 預估驗證費
            </div>
            <div className="font-mono text-[13px] font-bold text-[#1F2937] mt-0.5">
              {formatNumber(alt.moq)} {primaryMaterial.uom}
            </div>
            <div className="text-[10.5px] text-[#6B7280]">
              驗證費{' '}
              {alt.est_validation_cost_ntd > 0
                ? formatCompactNtd(alt.est_validation_cost_ntd)
                : 'NT$ 0'}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-[#6B7280] uppercase">
              工程相容 / 滅菌閘門
            </div>
            <div className={`text-[11.5px] font-bold mt-0.5 ${compMeta.textClass}`}>
              {compMeta.shortLabel}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[10.5px]">
              {alt.is_sterilization_compatible ? (
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#065F46]">
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  {STERILIZATION_META[alt.sterilization_compatibility].shortLabel}
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 font-bold text-[#C83232]">
                  <XCircle className="h-3 w-3 shrink-0" />
                  {STERILIZATION_META[alt.sterilization_compatibility].shortLabel}
                  （衝突）
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-[#6B7280] uppercase">
              法規變更路徑
            </div>
            <div className={`text-[11.5px] font-bold mt-0.5 ${regMeta.textClass}`}>
              {regMeta.label}
            </div>
            <div className="text-[10.5px] text-[#6B7280] mt-0.5">
              {alt.cmr_cobalt_nickel_change ? (
                <span className="text-[#92400E] font-bold">
                  須重審 EU MDR 鈷/鎳
                </span>
              ) : alt.latex_free_certified ? (
                'Latex-Free 合規'
              ) : (
                '須確認乳膠聲明'
              )}
            </div>
          </div>
        </div>

        {/* GAP-10: Economic Payback & PO Timing Margin Bar */}
        <div className="rounded-[2px] bg-[#EFF6FF]/60 border border-[#BFDBFE] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-sans font-bold text-[#1E3A8A]">
              經濟與交期試算：
            </span>
            <span
              className={
                econ.annualCostDeltaNtd < 0
                  ? 'font-bold text-[#065F46]'
                  : econ.annualCostDeltaNtd > 0
                    ? 'font-bold text-[#991B1B]'
                    : 'text-[#4B5563]'
              }
            >
              {econ.annualCostDeltaNtd < 0
                ? `預估年省 ${formatCompactNtd(Math.abs(econ.annualCostDeltaNtd))}`
                : econ.annualCostDeltaNtd > 0
                  ? `年增採購 +${formatCompactNtd(econ.annualCostDeltaNtd)}`
                  : '年採購成本持平'}
            </span>
            <span className="text-[#93C5FD]">|</span>
            <span className="text-[#374151]">
              {econ.paybackMonths !== null
                ? `驗證費回本約 ${econ.paybackMonths} 個月`
                : alt.est_validation_cost_ntd > 0
                  ? `合規/避險一次性投入 ${formatCompactNtd(alt.est_validation_cost_ntd)}`
                  : '無額外驗證費'}
            </span>
          </div>
          {econ.fasterThanPoDays !== null && (
            <span
              className={`rounded-[2px] px-1.5 py-0.5 text-[10.5px] font-bold ${
                econ.fasterThanPoDays > 0
                  ? 'bg-[#D1FAE5] text-[#065F46]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              {econ.fasterThanPoDays > 0
                ? `快於原 PO 到貨 ${econ.fasterThanPoDays} 天`
                : `慢於原 PO ${Math.abs(econ.fasterThanPoDays)} 天（中長期備援）`}
            </span>
          )}
        </div>

        {/* Engineering Compatibility Notes */}
        <div className="text-[11.5px] text-[#374151] leading-relaxed bg-[#FAFAFA] rounded-[2px] px-2.5 py-1.5 border border-[#E5E7EB]">
          <strong className="text-[#1F2937] mr-1">工程評估與調機備註：</strong>
          {alt.compatibility_notes}
        </div>

        {/* Validation Gaps Checklist */}
        {alt.validation_gaps.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6B7280] mr-1">
              <ClipboardCheck className="h-3 w-3" />
              驗證缺口與必檢：
            </span>
            {alt.validation_gaps.map((gap) => {
              const meta = getValidationGapMeta(gap);
              const chipClass =
                meta.tone === 'danger'
                  ? 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
                  : meta.tone === 'regulatory'
                    ? 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]'
                    : 'bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]';
              return (
                <span
                  key={gap}
                  className={`inline-block rounded-[2px] border px-1.5 py-0.5 text-[10.5px] font-semibold ${chipClass}`}
                >
                  {meta.label}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function AlternateComparisonWorkbench({
  bundle,
  points,
  plantScope,
  selectedMaterialId,
  onSelectMaterialId,
  listMode,
  onChangeListMode,
  heatmapFilter,
  onClearHeatmapFilter,
  resetNonce,
  highlightMaterialId,
  onOpenMaterial360,
  onNavigateTab,
}: AlternateComparisonWorkbenchProps) {
  const [localSearch, setLocalSearch] = useState('');

  useEffect(() => {
    setLocalSearch('');
  }, [resetNonce]);

  useEffect(() => {
    if (highlightMaterialId) {
      setLocalSearch('');
      onChangeListMode('ALL');
    }
  }, [highlightMaterialId, onChangeListMode]);

  const alternatesMap = bundle.risk_and_alternates_view.alternates_by_material;

  const listItems = useMemo(() => {
    const q = localSearch.trim().toLowerCase();

    return points
      .filter((pt) => {
        if (heatmapFilter) {
          if (
            pt.risk_tier !== heatmapFilter.riskTier ||
            pt.substitutability_status !== heatmapFilter.substitutability
          ) {
            return false;
          }
        }
        const alts = alternatesMap[pt.material_id] ?? [];
        if (listMode === 'HIGH_RISK') {
          if (pt.risk_tier !== 'CRITICAL' && pt.risk_tier !== 'HIGH')
            return false;
        } else if (listMode === 'SHORTAGE') {
          if (
            pt.inventory_status !== 'STOCKOUT' &&
            pt.inventory_status !== 'CRITICAL_LOW'
          ) {
            return false;
          }
        } else if (listMode === 'RESCUABLE') {
          if (!alts.some((a) => a.switch_feasibility === 'IMMEDIATE_RESCUE')) {
            return false;
          }
        } else if (listMode === 'NON_SUB') {
          if (pt.substitutability_status !== 'NON_SUBSTITUTABLE') return false;
        }

        if (q.length > 0) {
          const altCodes = alts
            .map(
              (a) =>
                `${a.alt_material_code} ${a.alt_material_name} ${a.alt_supplier_name}`,
            )
            .join(' ');
          const haystack =
            `${pt.material_id} ${pt.material_code} ${pt.material_name} ${pt.supplier_name} ${altCodes}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (highlightMaterialId) {
          if (a.material_id === highlightMaterialId) return -1;
          if (b.material_id === highlightMaterialId) return 1;
        }
        if (b.risk_score !== a.risk_score) return b.risk_score - a.risk_score;
        return a.dos_available - b.dos_available;
      });
  }, [
    points,
    heatmapFilter,
    listMode,
    localSearch,
    alternatesMap,
    highlightMaterialId,
  ]);

  // If points is empty (global filter returns 0 materials), don't show stale MAT-002 on right!
  const effectiveSelectedId = useMemo(() => {
    if (points.length === 0) return null;
    if (points.some((p) => p.material_id === selectedMaterialId)) {
      return selectedMaterialId;
    }
    return listItems[0]?.material_id ?? points[0]?.material_id ?? null;
  }, [points, selectedMaterialId, listItems]);

  const activeMat360 = effectiveSelectedId
    ? bundle.material_360_index[effectiveSelectedId]
    : null;

  const activeAlternates = useMemo(() => {
    if (!effectiveSelectedId) return [];
    const raw = alternatesMap[effectiveSelectedId] ?? [];
    return [...raw].sort((a, b) => {
      const fDiff =
        FEASIBILITY_ORDER[a.switch_feasibility] -
        FEASIBILITY_ORDER[b.switch_feasibility];
      if (fDiff !== 0) return fDiff;
      return (a.total_switch_days ?? 9999) - (b.total_switch_days ?? 9999);
    });
  }, [alternatesMap, effectiveSelectedId]);

  const feasibilityCounts = useMemo(() => {
    let rescue = 0;
    let bridge = 0;
    let strategic = 0;
    let blocked = 0;
    for (const a of activeAlternates) {
      if (a.switch_feasibility === 'IMMEDIATE_RESCUE') rescue += 1;
      else if (a.switch_feasibility === 'CONDITIONAL_BRIDGE') bridge += 1;
      else if (a.switch_feasibility === 'STRATEGIC_SECOND_SOURCE')
        strategic += 1;
      else blocked += 1;
    }
    return { rescue, bridge, strategic, blocked };
  }, [activeAlternates]);

  const delayedPo = useMemo(() => {
    if (!activeMat360) return null;
    return activeMat360.open_pos.find((po) => po.is_delayed) ?? null;
  }, [activeMat360]);

  const urgentIqcLot = useMemo(() => {
    if (!activeMat360) return null;
    return (
      activeMat360.active_iqc_lots.find(
        (lot) =>
          lot.queue_status === 'WAITING' || lot.queue_status === 'IN_PROGRESS',
      ) ?? null
    );
  }, [activeMat360]);

  const quickTabs: Array<{ key: AlternateListFilterMode; label: string }> = [
    { key: 'ALL', label: '全部' },
    { key: 'HIGH_RISK', label: 'Tier A/B' },
    { key: 'SHORTAGE', label: '急缺中' },
    { key: 'RESCUABLE', label: '有立即救援' },
    { key: 'NON_SUB', label: '不可替代' },
  ];

  return (
    <SectionCard
      title="PM 緊急換料對比快查工作台"
      subtitle="點選左側任一料號檢視滅菌閘門、OEM 合約鎖定、國際同業對標、驗證費回本試算與紅牌防呆攔截"
      metaRight={`清單 ${listItems.length} 項`}
      noPadding
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#D1D5DB]">
        {/* Left Column: Searchable Material List */}
        <div className="lg:col-span-4 flex flex-col bg-[#FAFAFA]">
          <div className="p-2.5 border-b border-[#E5E7EB] space-y-2 bg-white">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#6B7280] absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="搜尋料號、品名、供應商或替代牌號..."
                className="w-full h-[26px] rounded-[2px] border border-[#D1D5DB] bg-[#FAFAFA] pl-7 pr-7 text-[11.5px] text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#118DFF] focus:bg-white focus:outline-none"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {quickTabs.map((t) => {
                const active = listMode === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => onChangeListMode(t.key)}
                    className={`rounded-[2px] border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#118DFF] text-white border-[#118DFF]'
                        : 'bg-[#F9FAFB] text-[#374151] border-[#D1D5DB] hover:border-[#118DFF]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
              <span className="ml-auto text-[10.5px] font-mono text-[#6B7280] tabular-nums">
                {listItems.length}
              </span>
            </div>
          </div>

          <div className="max-h-[620px] overflow-y-auto divide-y divide-[#E5E7EB]">
            {listItems.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="左側清單無符合料件"
                  description="請清除搜尋文字或調整熱力矩陣篩選條件。"
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setLocalSearch('');
                        onChangeListMode('ALL');
                        onClearHeatmapFilter();
                      }}
                      className="rounded-[2px] bg-[#118DFF] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0B74D4]"
                    >
                      重置清單篩選
                    </button>
                  }
                />
              </div>
            ) : (
              listItems.map((pt) => {
                const isSelected = pt.material_id === effectiveSelectedId;
                const isScenario = pt.material_id === highlightMaterialId;
                const alts = alternatesMap[pt.material_id] ?? [];
                const rescueCount = alts.filter(
                  (a) => a.switch_feasibility === 'IMMEDIATE_RESCUE',
                ).length;
                const blockedCount = alts.filter(
                  (a) => a.switch_feasibility === 'BLOCKED',
                ).length;
                const isSharedElsewhere =
                  plantScope !== 'ALL' &&
                  pt.warehouse_plant_code !== plantScope;

                return (
                  <button
                    key={pt.material_id}
                    type="button"
                    onClick={() => onSelectMaterialId(pt.material_id)}
                    className={`w-full text-left px-3 py-2 transition-colors border-l-[3px] ${
                      isSelected
                        ? 'bg-[#EFF6FF] border-l-[#118DFF]'
                        : 'bg-white hover:bg-[#F9FAFB] border-l-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-mono text-[11.5px] font-bold text-[#1F2937] truncate">
                          {pt.material_code}
                        </span>
                        <span className="text-[10px] font-mono text-[#6B7280]">
                          {pt.material_id}
                        </span>
                        {isScenario && (
                          <span className="rounded-[2px] bg-[#118DFF] px-1 py-0 text-[9px] font-bold text-white">
                            劇本
                          </span>
                        )}
                      </div>
                      <RiskBadge tier={pt.risk_tier} compact />
                    </div>

                    <div className="text-[11.5px] font-medium text-[#374151] mt-0.5 line-clamp-1">
                      {pt.material_name}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10.5px] tabular-nums">
                      <div className="flex items-center gap-1 flex-wrap">
                        <StatusBadge status={pt.inventory_status} compact />
                        <span className="font-mono text-[#4B5563]">
                          DOS{' '}
                          <strong
                            className={
                              pt.dos_available <= 5
                                ? 'text-[#C83232]'
                                : 'text-[#1F2937]'
                            }
                          >
                            {pt.dos_available.toFixed(1)}d
                          </strong>
                        </span>
                        {isSharedElsewhere && (
                          <span className="text-[9.5px] text-[#1E40AF] bg-[#DBEAFE] px-1 rounded-[2px] font-semibold">
                            雙廠共用
                          </span>
                        )}
                      </div>

                      <div>
                        {rescueCount > 0 ? (
                          <span className="rounded-[2px] bg-[#D1FAE5] text-[#065F46] px-1.5 py-0 text-[10px] font-bold">
                            立即救援 {rescueCount}
                          </span>
                        ) : blockedCount === alts.length && alts.length > 0 ? (
                          <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0 text-[10px] font-bold">
                            紅牌鎖定 ({blockedCount})
                          </span>
                        ) : (
                          <span className="rounded-[2px] bg-[#E5E7EB] text-[#374151] px-1.5 py-0 text-[10px] font-semibold">
                            替代 {alts.length} 案
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Primary Material Baseline + Alternate Comparison Cards */}
        <div className="lg:col-span-8 p-3 bg-[#F9FAFB] space-y-2.5">
          {!activeMat360 ? (
            <EmptyState
              title="無可顯示的主料與替代方案"
              description="目前全域切片篩選後為 0 筆物料，請調整上方篩選條件或重置篩選器。"
            />
          ) : (
            <>
              {/* Primary Material Specification Baseline Card */}
              <div className="rounded-[2px] border border-[#D1D5DB] bg-white p-3 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-[2px] bg-[#1F2937] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        主料基準
                      </span>
                      <span className="font-mono text-[13px] font-bold text-[#1F2937]">
                        {activeMat360.material.material_code}
                      </span>
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {activeMat360.material.material_id}
                      </span>
                      <RiskBadge tier={activeMat360.material.risk_tier} compact />
                      <StatusBadge
                        status={activeMat360.inventory.inventory_status}
                        compact
                      />
                    </div>
                    <h3 className="text-[14px] font-bold text-[#1F2937] mt-1">
                      {activeMat360.material.material_name}
                    </h3>
                    <p className="text-[11px] text-[#6B7280] mt-0.5">
                      主供應商：
                      <strong className="text-[#1F2937]">
                        {activeMat360.supplier_name}
                      </strong>{' '}
                      ｜{' '}
                      {
                        CATEGORY_META[activeMat360.material.material_category]
                          .label
                      }{' '}
                      （
                      {activeMat360.material.bom_level === 1
                        ? '一階組件'
                        : '二階原料'}
                      ）
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {activeMat360.inventory.shortage_diagnosis ===
                      'IQC_BOTTLENECK_RESCUABLE' && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateTab('iqc_triage', {
                            highlightMaterialId:
                              activeMat360.material.material_id,
                            highlightLotId: urgentIqcLot?.iqc_lot_id ?? null,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-[2px] bg-[#118DFF] hover:bg-[#0B74D4] text-white px-2.5 py-1 text-[11px] font-semibold transition-colors"
                      >
                        <Zap className="h-3 w-3" />
                        跳轉 IQC 急排
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onOpenMaterial360(activeMat360.material.material_id)
                      }
                      className="inline-flex items-center gap-1 rounded-[2px] bg-[#1F2937] hover:bg-[#374151] text-white px-2.5 py-1 text-[11px] font-semibold transition-colors"
                    >
                      開啟 360° 全景
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Compliance Badges */}
                <div className="flex flex-wrap items-center gap-1">
                  <SterilizationBadge
                    value={activeMat360.material.sterilization_compatibility}
                    compact
                  />
                  <PlantBadge
                    plant={activeMat360.inventory.warehouse_plant_code}
                    compact={false}
                  />
                  {activeMat360.material.oem_customer_lock && (
                    <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#FCA5A5] bg-[#FEE2E2] px-1.5 py-0.5 text-[10.5px] font-bold text-[#991B1B]">
                      <Lock className="h-3 w-3" />
                      OEM 合約鎖定
                      {activeMat360.material.oem_locked_customer
                        ? ` (${OEM_META[activeMat360.material.oem_locked_customer].shortLabel})`
                        : ''}
                    </span>
                  )}
                  {activeMat360.material.is_single_source && (
                    <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#FCD34D] bg-[#FEF3C7] px-1.5 py-0.5 text-[10.5px] font-bold text-[#92400E]">
                      <ShieldAlert className="h-3 w-3" />
                      單一供應源
                    </span>
                  )}
                  {activeMat360.material.cmr_cobalt_nickel_flag && (
                    <span className="rounded-[2px] border border-[#FCD34D] bg-[#FEF3C7] px-1.5 py-0.5 text-[10.5px] font-bold text-[#92400E]">
                      EU MDR 鈷/鎳 CMR
                    </span>
                  )}
                  {activeMat360.material.pfas_regulated_flag && (
                    <span className="rounded-[2px] border border-[#FCD34D] bg-[#FEF3C7] px-1.5 py-0.5 text-[10.5px] font-bold text-[#92400E]">
                      EU REACH PFAS 追蹤
                    </span>
                  )}
                </div>

                {/* Primary Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-[2px] bg-[#F9FAFB] border border-[#E5E7EB] p-2 text-[11px] font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] font-sans text-[#6B7280]">
                      可用 / 含待檢 DOS
                    </div>
                    <div className="font-bold text-[#1F2937] mt-0.5">
                      <span
                        className={
                          activeMat360.inventory.dos_available <= 5
                            ? 'text-[#C83232]'
                            : ''
                        }
                      >
                        {formatDays(activeMat360.inventory.dos_available)}
                      </span>{' '}
                      / {formatDays(activeMat360.inventory.dos_with_iqc)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-[#6B7280]">
                      單價 / 年採購額
                    </div>
                    <div className="font-bold text-[#1F2937] mt-0.5">
                      {formatUnitCost(activeMat360.material.unit_cost_ntd)}
                    </div>
                    <div className="text-[10px] text-[#6B7280]">
                      年額 {formatCompactNtd(activeMat360.material.annual_spend_ntd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-[#6B7280]">
                      採購交期 / MOQ
                    </div>
                    <div className="font-bold text-[#1F2937] mt-0.5">
                      {activeMat360.material.lead_time_days} 天
                    </div>
                    <div className="text-[10px] text-[#6B7280]">
                      MOQ {formatNumber(activeMat360.material.moq)}{' '}
                      {activeMat360.material.uom}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-[#6B7280]">
                      在途 PO 最近 ETA
                    </div>
                    <div className="font-bold text-[#1F2937] mt-0.5">
                      {activeMat360.inventory.nearest_po_eta_days !== null
                        ? `${activeMat360.inventory.nearest_po_eta_days} 天`
                        : '無在途單'}
                    </div>
                    {delayedPo && (
                      <div className="text-[10px] font-bold text-[#C83232]">
                        {delayedPo.po_id} 延誤 +{delayedPo.delay_days}d
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-[#6B7280]">
                      影響成品 SKU
                    </div>
                    <div className="font-bold text-[#1E40AF] mt-0.5">
                      {activeMat360.where_used_products.length} 款成品
                    </div>
                    <div className="text-[10px] text-[#6B7280] truncate">
                      {activeMat360.where_used_products
                        .slice(0, 3)
                        .map((p) => p.sku_code)
                        .join(', ')}
                    </div>
                  </div>
                </div>

                {/* CTQ Spec Box */}
                <div className="rounded-[2px] bg-[#FAFAFA] border border-[#E5E7EB] px-2.5 py-1.5 text-[11px] text-[#374151]">
                  <strong className="text-[#1F2937] mr-1">
                    關鍵公差與規格 (CTQ)：
                  </strong>
                  {activeMat360.material.critical_spec_tolerance}
                </div>
              </div>

              {/* Alternates Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] px-0.5">
                <div className="font-bold text-[#1F2937]">
                  候選替代料與國際同業對標方案（共 {activeAlternates.length} 案）
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono tabular-nums">
                  {feasibilityCounts.rescue > 0 && (
                    <span className="rounded-[2px] bg-[#D1FAE5] text-[#065F46] px-1.5 py-0.5 font-bold">
                      立即救援 {feasibilityCounts.rescue}
                    </span>
                  )}
                  {feasibilityCounts.bridge > 0 && (
                    <span className="rounded-[2px] bg-[#FEF3C7] text-[#92400E] px-1.5 py-0.5 font-bold">
                      條件銜接 {feasibilityCounts.bridge}
                    </span>
                  )}
                  {feasibilityCounts.strategic > 0 && (
                    <span className="rounded-[2px] bg-[#DBEAFE] text-[#1E40AF] px-1.5 py-0.5 font-bold">
                      中長期二源 {feasibilityCounts.strategic}
                    </span>
                  )}
                  {feasibilityCounts.blocked > 0 && (
                    <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 font-bold">
                      紅牌阻擋 {feasibilityCounts.blocked}
                    </span>
                  )}
                </div>
              </div>

              {/* Alternate Cards */}
              {activeAlternates.length === 0 ? (
                <EmptyState
                  title="此料號尚無登錄替代方案"
                  description="請啟動策略採購尋源或透過安全庫存與 IQC 優先排檢控管斷料風險。"
                />
              ) : (
                <div className="space-y-2">
                  {activeAlternates.map((alt) => (
                    <AlternateCard
                      key={alt.alternate_id}
                      alt={alt}
                      primaryMaterial={activeMat360.material}
                      nearestPoEtaDays={
                        activeMat360.inventory.nearest_po_eta_days
                      }
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
