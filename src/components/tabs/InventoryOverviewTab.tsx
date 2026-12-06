import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type {
  InventoryStatus,
  MaterialCategory,
  RiskTier,
} from '../../types/dashboard';
import type { TabSharedProps } from '../../types/viewProps';
import {
  computeCategoryDistribution,
  computeOverviewMetrics,
  computeSupplierConcentration,
  computeTierStatusMatrix,
} from '../../utils/analyticsEngine';
import {
  hasDetailFilters,
  matchesGlobalFilters,
} from '../../utils/filterEngine';
import {
  CATEGORY_META,
  INVENTORY_STATUS_META,
  REPORT_PALETTE,
  RISK_TIER_META,
  formatCompactNtd,
  formatHours,
  formatNumber,
  formatPct,
} from '../../utils/formatters';
import {
  CrossFilterStrip,
  EmptyState,
  KpiStatCard,
  SectionCard,
} from '../shared/UiPrimitives';
import {
  ActionableShortagesTable,
  type BarCrossFilter,
} from './inventory/ActionableShortagesTable';
import { InventoryTrendChart } from './inventory/InventoryTrendChart';
import { INVENTORY_STATUS_ORDER } from './inventory/inventoryHelpers';

const MATRIX_STATUS_RGB: Record<InventoryStatus, [number, number, number]> = {
  STOCKOUT: [200, 50, 50],
  CRITICAL_LOW: [217, 119, 6],
  WARNING: [234, 179, 8],
  HEALTHY: [13, 148, 136],
  EXCESS: [17, 141, 255],
};

export function InventoryOverviewTab({
  bundle,
  filters,
  resetNonce,
  onSelectMaterial,
  onNavigateTab,
  highlightMaterialId,
}: TabSharedProps) {
  const [crossSupplier, setCrossSupplier] = useState<string | null>(null);
  const [crossCategory, setCrossCategory] = useState<MaterialCategory | null>(
    null,
  );
  const [crossMatrix, setCrossMatrix] = useState<BarCrossFilter>({
    riskTier: null,
    inventoryStatus: null,
  });
  const [trendPickedMatId, setTrendPickedMatId] = useState<string | null>(null);

  const shortagesRef = useRef<HTMLDivElement | null>(null);
  const trendRef = useRef<HTMLDivElement | null>(null);

  // GAP-08: Clear local visual cross-filters when global reset triggers
  useEffect(() => {
    setCrossSupplier(null);
    setCrossCategory(null);
    setCrossMatrix({ riskTier: null, inventoryStatus: null });
    setTrendPickedMatId(null);
  }, [resetNonce]);

  const hasVisualCross = Boolean(
    crossSupplier ||
      crossCategory ||
      crossMatrix.riskTier ||
      crossMatrix.inventoryStatus,
  );

  // Base materials matching global slicers (before visual cross-filters, so clicked chart keeps context visible)
  const baseMaterials = useMemo(() => {
    return bundle.risk_and_alternates_view.scatter_points.filter((pt) =>
      matchesGlobalFilters(pt, filters, {
        materialIndex: bundle.material_360_index,
      }),
    );
  }, [
    bundle.risk_and_alternates_view.scatter_points,
    bundle.material_360_index,
    filters,
  ]);

  // Materials after visual cross-filters (drives KPIs, Category Bar, Trend, Delayed POs, Alert Table)
  const crossFilteredMaterials = useMemo(() => {
    if (!hasVisualCross) return baseMaterials;
    return baseMaterials.filter((pt) => {
      if (crossSupplier && pt.supplier_name !== crossSupplier) return false;
      if (crossCategory && pt.material_category !== crossCategory) return false;
      if (crossMatrix.riskTier && pt.risk_tier !== crossMatrix.riskTier)
        return false;
      if (
        crossMatrix.inventoryStatus &&
        pt.inventory_status !== crossMatrix.inventoryStatus
      )
        return false;
      return true;
    });
  }, [
    baseMaterials,
    hasVisualCross,
    crossSupplier,
    crossCategory,
    crossMatrix,
  ]);

  const allowedMatIdSet = useMemo(() => {
    return new Set(crossFilteredMaterials.map((m) => m.material_id));
  }, [crossFilteredMaterials]);

  // Filter IQC lots & rework cases synchronously for live KPI calculation (GAP-01)
  const filteredIqcLots = useMemo(() => {
    return bundle.iqc_triage_view.queue_items.filter((lot) => {
      if (
        !matchesGlobalFilters(lot, filters, {
          materialIndex: bundle.material_360_index,
        })
      ) {
        return false;
      }
      if (hasVisualCross && !allowedMatIdSet.has(lot.material_id)) return false;
      return true;
    });
  }, [
    bundle.iqc_triage_view.queue_items,
    bundle.material_360_index,
    filters,
    hasVisualCross,
    allowedMatIdSet,
  ]);

  const filteredReworkCases = useMemo(() => {
    return bundle.rework_analytics_view.cases.filter((c) => {
      if (
        !matchesGlobalFilters(c, filters, {
          materialIndex: bundle.material_360_index,
        })
      ) {
        return false;
      }
      if (hasVisualCross && !allowedMatIdSet.has(c.material_id)) return false;
      return true;
    });
  }, [
    bundle.rework_analytics_view.cases,
    bundle.material_360_index,
    filters,
    hasVisualCross,
    allowedMatIdSet,
  ]);

  const isEffectiveFiltered = hasDetailFilters(filters) || hasVisualCross;

  const liveKpis = useMemo(
    () =>
      computeOverviewMetrics(
        bundle,
        crossFilteredMaterials,
        filteredIqcLots,
        filteredReworkCases,
        filters.plant,
        isEffectiveFiltered,
      ),
    [
      bundle,
      crossFilteredMaterials,
      filteredIqcLots,
      filteredReworkCases,
      filters.plant,
      isEffectiveFiltered,
    ],
  );

  // GAP-03 & GAP-07 extra telemetry: immediate rescue count, MRB hold, near-expiry
  const complianceStats = useMemo(() => {
    let mrbCount = 0;
    let mrbValueNtd = 0;
    let nearExpiryCount = 0;
    let tierAbImmediateRescueCount = 0;

    for (const pt of crossFilteredMaterials) {
      const rec = bundle.material_360_index[pt.material_id];
      if (!rec) continue;
      if (rec.inventory.quarantine_ncr_qty > 0) {
        mrbCount += 1;
        mrbValueNtd +=
          rec.inventory.quarantine_ncr_qty * rec.material.unit_cost_ntd;
      }
      if (
        rec.inventory.min_remaining_shelf_life_days !== null &&
        rec.inventory.min_remaining_shelf_life_days < 180
      ) {
        nearExpiryCount += 1;
      }
      if (pt.risk_tier === 'CRITICAL' || pt.risk_tier === 'HIGH') {
        const alts =
          bundle.risk_and_alternates_view.alternates_by_material[
            pt.material_id
          ] ?? [];
        if (alts.some((a) => a.switch_feasibility === 'IMMEDIATE_RESCUE')) {
          tierAbImmediateRescueCount += 1;
        }
      }
    }

    return {
      mrbCount,
      mrbValueNtd: Math.round(mrbValueNtd),
      nearExpiryCount,
      tierAbImmediateRescueCount,
    };
  }, [
    crossFilteredMaterials,
    bundle.material_360_index,
    bundle.risk_and_alternates_view.alternates_by_material,
  ]);

  // Visual 1: Supplier Concentration Treemap (computed from baseMaterials filtered by category/matrix only)
  const treemapMaterials = useMemo(() => {
    return baseMaterials.filter((pt) => {
      if (crossCategory && pt.material_category !== crossCategory) return false;
      if (crossMatrix.riskTier && pt.risk_tier !== crossMatrix.riskTier)
        return false;
      if (
        crossMatrix.inventoryStatus &&
        pt.inventory_status !== crossMatrix.inventoryStatus
      )
        return false;
      return true;
    });
  }, [baseMaterials, crossCategory, crossMatrix]);

  const topSuppliers = useMemo(
    () => computeSupplierConcentration(treemapMaterials, 8),
    [treemapMaterials],
  );

  // Visual 2: Tier x Status Matrix (computed from baseMaterials filtered by supplier/category only)
  const matrixMaterials = useMemo(() => {
    return baseMaterials.filter((pt) => {
      if (crossSupplier && pt.supplier_name !== crossSupplier) return false;
      if (crossCategory && pt.material_category !== crossCategory) return false;
      return true;
    });
  }, [baseMaterials, crossSupplier, crossCategory]);

  const tierStatusMatrix = useMemo(
    () => computeTierStatusMatrix(matrixMaterials),
    [matrixMaterials],
  );

  const matrixColTotals = useMemo(() => {
    const totals: Record<InventoryStatus, number> = {
      STOCKOUT: 0,
      CRITICAL_LOW: 0,
      WARNING: 0,
      HEALTHY: 0,
      EXCESS: 0,
    };
    for (const row of tierStatusMatrix) {
      for (const st of INVENTORY_STATUS_ORDER) {
        totals[st] += row.counts[st];
      }
    }
    return totals;
  }, [tierStatusMatrix]);

  // Visual 3: Category Inventory Value Distribution (computed from baseMaterials filtered by supplier/matrix only)
  const categoryMaterials = useMemo(() => {
    return baseMaterials.filter((pt) => {
      if (crossSupplier && pt.supplier_name !== crossSupplier) return false;
      if (crossMatrix.riskTier && pt.risk_tier !== crossMatrix.riskTier)
        return false;
      if (
        crossMatrix.inventoryStatus &&
        pt.inventory_status !== crossMatrix.inventoryStatus
      )
        return false;
      return true;
    });
  }, [baseMaterials, crossSupplier, crossMatrix]);

  const categoryDist = useMemo(
    () => computeCategoryDistribution(bundle, categoryMaterials),
    [bundle, categoryMaterials],
  );

  // GAP-10: Delayed Open POs Watchlist (sorted by delay_days DESC)
  const delayedPos = useMemo(() => {
    const list: Array<{
      po_id: string;
      material_id: string;
      material_code: string;
      material_name: string;
      supplier_name: string;
      delay_days: number;
      expected_delivery_date: string;
      open_qty: number;
      uom: string;
      po_amount_ntd: number;
      delay_reason: string | null;
    }> = [];

    for (const pt of crossFilteredMaterials) {
      const rec = bundle.material_360_index[pt.material_id];
      if (!rec) continue;
      for (const po of rec.open_pos) {
        if (!po.is_delayed) continue;
        list.push({
          po_id: po.po_id,
          material_id: rec.material.material_id,
          material_code: rec.material.material_code,
          material_name: rec.material.material_name,
          supplier_name: rec.supplier_name,
          delay_days: po.delay_days,
          expected_delivery_date: po.expected_delivery_date,
          open_qty: po.open_qty,
          uom: rec.material.uom,
          po_amount_ntd: po.po_amount_ntd,
          delay_reason: po.delay_reason,
        });
      }
    }
    return list.sort((a, b) => b.delay_days - a.delay_days);
  }, [crossFilteredMaterials, bundle.material_360_index]);

  const crossLabels = useMemo(() => {
    const arr: string[] = [];
    if (crossSupplier) arr.push(`供應商：${crossSupplier}`);
    if (crossCategory)
      arr.push(`物料大類：${CATEGORY_META[crossCategory].shortLabel}`);
    if (crossMatrix.riskTier || crossMatrix.inventoryStatus) {
      const t = crossMatrix.riskTier
        ? RISK_TIER_META[crossMatrix.riskTier].shortLabel
        : '全部風險';
      const s = crossMatrix.inventoryStatus
        ? INVENTORY_STATUS_META[crossMatrix.inventoryStatus].shortLabel
        : '全部狀態';
      arr.push(`健康矩陣：${t} × ${s}`);
    }
    return arr;
  }, [crossSupplier, crossCategory, crossMatrix]);

  const clearAllCross = () => {
    setCrossSupplier(null);
    setCrossCategory(null);
    setCrossMatrix({ riskTier: null, inventoryStatus: null });
  };

  const handleToggleMatrixCell = (tier: RiskTier, status: InventoryStatus) => {
    setCrossMatrix((prev) =>
      prev.riskTier === tier && prev.inventoryStatus === status
        ? { riskTier: null, inventoryStatus: null }
        : { riskTier: tier, inventoryStatus: status },
    );
  };

  const handleFocusTrend = (matId: string) => {
    setTrendPickedMatId(matId);
    trendRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Deterministic 2-row SVG Treemap Geometry
  const treemapRects = useMemo(() => {
    if (topSuppliers.length === 0) return [];
    const totalSpend = Math.max(
      1,
      topSuppliers.reduce((s, x) => s + x.annualSpendNtd, 0),
    );
    const row1 = topSuppliers.slice(0, 3);
    const row2 = topSuppliers.slice(3, 8);
    const r1Sum = row1.reduce((s, x) => s + x.annualSpendNtd, 0);
    const r2Sum = Math.max(
      1,
      row2.reduce((s, x) => s + x.annualSpendNtd, 0),
    );
    const totalH = 208;
    const r1H =
      row2.length === 0
        ? totalH
        : Math.max(72, Math.min(132, Math.round((r1Sum / totalSpend) * totalH)));
    const r2H = totalH - r1H;

    const rects: Array<{
      sup: (typeof topSuppliers)[number];
      x: number;
      y: number;
      w: number;
      h: number;
      color: string;
    }> = [];

    let cx = 0;
    row1.forEach((sup, idx) => {
      const w = r1Sum > 0 ? (sup.annualSpendNtd / r1Sum) * 420 : 140;
      rects.push({
        sup,
        x: cx,
        y: 0,
        w,
        h: r1H,
        color: REPORT_PALETTE.treemapSeries[idx % 8],
      });
      cx += w;
    });

    cx = 0;
    row2.forEach((sup, idx) => {
      const w = (sup.annualSpendNtd / r2Sum) * 420;
      rects.push({
        sup,
        x: cx,
        y: r1H,
        w,
        h: r2H,
        color: REPORT_PALETTE.treemapSeries[(idx + 3) % 8],
      });
      cx += w;
    });

    return rects;
  }, [topSuppliers]);

  const maxCatVal = Math.max(
    1,
    ...categoryDist.map((c) => c.inventoryValueNtd),
  );

  return (
    <div className="space-y-2">
      {/* Visual Cross-Filter Active Strip */}
      <CrossFilterStrip labels={crossLabels} onClear={clearAllCross} />

      {/* Row 1: 6 Enterprise KPI Cards (Dynamically Recomputed on ALL Filters + Cross-Filters) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        <KpiStatCard
          label="庫存總金額 (Inventory Value)"
          value={formatCompactNtd(liveKpis.totalInventoryValueNtd)}
          accent="blue"
          trendBadge={`${liveKpis.totalMaterials} 料`}
          sublabel={`年採購規模 ${formatCompactNtd(liveKpis.totalAnnualSpendNtd)}`}
          footer={
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#6B7280]">MRB 隔離凍結</span>
              <span className="font-mono font-semibold text-[#991B1B]">
                {complianceStats.mrbCount} 料 ·{' '}
                {formatCompactNtd(complianceStats.mrbValueNtd)}
              </span>
            </div>
          }
        />

        <KpiStatCard
          label="高風險缺料警報 (Tier A/B)"
          value={liveKpis.criticalHighShortageCount}
          unit="項"
          accent="crimson"
          trendBadge={`影響 ${liveKpis.impactedWoCount} 工單`}
          sublabel={`斷料 ${liveKpis.stockoutCount} · 急缺 ${liveKpis.criticalLowCount}`}
          footer={
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#6B7280]">IQC 卡關可救</span>
              <span className="font-mono font-bold text-[#1E40AF]">
                {liveKpis.iqcRescuableCount} 項 ↓
              </span>
            </div>
          }
          onClick={() =>
            shortagesRef.current?.scrollIntoView({ behavior: 'smooth' })
          }
        />

        <KpiStatCard
          label="水位健康比率 (Healthy %)"
          value={formatPct(liveKpis.healthyRatePct)}
          accent="teal"
          trendBadge={`超儲 ${formatPct(liveKpis.excessValueSharePct)}`}
          sublabel={`健康 ${liveKpis.healthyCount} / ${liveKpis.totalMaterials} · 目標 ≥70%`}
          footer={
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#6B7280]">近效期 &lt;180天</span>
              <span className="font-mono font-semibold text-[#92400E]">
                {complianceStats.nearExpiryCount} 項 (FEFO)
              </span>
            </div>
          }
        />

        <KpiStatCard
          label="IQC 待檢負荷 (Load Ratio)"
          value={formatPct(liveKpis.iqcLoadRatioPct)}
          accent={liveKpis.iqcLoadRatioPct >= 150 ? 'crimson' : 'blue'}
          trendBadge={`P0 ${liveKpis.p0EmergencyLotCount} 批`}
          sublabel={`未結案 ${liveKpis.iqcOpenLotCount} 批 · ${formatHours(liveKpis.iqcBacklogHours)}`}
          footer={
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#6B7280]">日產能上限</span>
              <span className="font-mono font-bold text-[#1E40AF]">
                {formatHours(liveKpis.iqcCapacityHours)} →
              </span>
            </div>
          }
          onClick={() => onNavigateTab('iqc_triage')}
        />

        <KpiStatCard
          label="IQC 智慧排檢防斷線"
          value={`${liveKpis.fifoLineDowns} → ${liveKpis.smartLineDowns}`}
          unit="工單"
          accent="steel"
          trendBadge={`等待 -${liveKpis.p0p1WaitReductionPct.toFixed(1)}%`}
          sublabel={`保住 ${liveKpis.lineDownsPrevented} 筆工單免斷線`}
          footer={
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#6B7280]">Tier A/B AVL 覆蓋</span>
              <span className="font-mono font-bold text-[#065F46]">
                {formatPct(liveKpis.tierAbImmediateAltRatePct)}（急切{' '}
                {complianceStats.tierAbImmediateRescueCount}）
              </span>
            </div>
          }
          onClick={() => onNavigateTab('risk_alternates')}
        />

        <KpiStatCard
          label="12M 品質重工總 COPQ"
          value={formatCompactNtd(liveKpis.reworkTotalCopqNtd)}
          accent="amber"
          trendBadge={`材料缺口 ${formatPct(liveKpis.materialGapCopqSharePct)}金`}
          sublabel={`${liveKpis.reworkCaseCount} 案 · 件數缺口 ${formatPct(liveKpis.materialGapCountSharePct)}`}
          footer={
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#6B7280]">重工總工時</span>
              <span className="font-mono font-semibold text-[#92400E]">
                {formatHours(liveKpis.reworkTotalHours, 0)} →
              </span>
            </div>
          }
          onClick={() => onNavigateTab('rework_analytics')}
        />
      </div>

      {/* Row 2: 3-Column Cross-Filtering Visuals (Treemap + Tier×Status Matrix + Category Bar) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1.03fr_1.02fr] gap-2 items-stretch">
        {/* Visual 1: Supplier Spend Concentration Treemap */}
        <SectionCard
          title="供應商採購集中度 (Top 8 Treemap)"
          metaRight="點擊區塊交叉篩選"
          className="h-full"
        >
          {treemapRects.length === 0 ? (
            <EmptyState title="無供應商資料" className="h-[208px]" />
          ) : (
            <svg
              viewBox="0 0 420 208"
              width="100%"
              height="208"
              className="block select-none"
              role="img"
              aria-label="供應商採購集中度樹狀圖"
            >
              {treemapRects.map(({ sup, x, y, w, h, color }) => {
                const isActive = crossSupplier === sup.supplierName;
                const dimmed = Boolean(crossSupplier && !isActive);
                const shortName = sup.supplierName.split(' ')[0].slice(0, 8);
                return (
                  <g
                    key={sup.supplierName}
                    onClick={() =>
                      setCrossSupplier((prev) =>
                        prev === sup.supplierName ? null : sup.supplierName,
                      )
                    }
                    className="cursor-pointer"
                  >
                    <title>
                      {`${sup.supplierName}\n年採購額：${formatCompactNtd(sup.annualSpendNtd)} (${sup.sharePct}%)\n供貨料號：${sup.materialCount} 項（缺料 ${sup.shortageCount} 項）\n點擊交叉篩選整頁報表`}
                    </title>
                    <rect
                      x={x + 1}
                      y={y + 1}
                      width={Math.max(4, w - 2)}
                      height={Math.max(4, h - 2)}
                      fill={color}
                      fillOpacity={dimmed ? 0.32 : 0.92}
                      stroke={isActive ? '#1F2937' : '#FFFFFF'}
                      strokeWidth={isActive ? 2.5 : 1}
                    />
                    {w > 54 && h > 42 && (
                      <>
                        <text
                          x={x + 6}
                          y={y + 17}
                          fontSize="11"
                          fontWeight="700"
                          fill="#FFFFFF"
                        >
                          {shortName}
                        </text>
                        <text
                          x={x + 6}
                          y={y + 32}
                          fontSize="10"
                          fill="#E5E7EB"
                          fontFamily="'JetBrains Mono', 'Noto Sans TC', monospace"
                        >
                          {formatCompactNtd(sup.annualSpendNtd).replace('NT$ ', '')}
                        </text>
                        {h > 64 && (
                          <text
                            x={x + 6}
                            y={y + h - 8}
                            fontSize="9.5"
                            fill="#DBEAFE"
                          >
                            {sup.materialCount} 料
                            {sup.shortageCount > 0
                              ? ` · ${sup.shortageCount}缺`
                              : ''}
                          </text>
                        )}
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </SectionCard>

        {/* Visual 2: Inventory Health Matrix (Tier × Status) */}
        <SectionCard
          title="庫存健康矩陣 (Tier × Status)"
          metaRight="點擊儲存格交叉篩選"
          className="h-full"
        >
          <div className="flex-1 flex items-center overflow-x-auto">
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr>
                  <th className="bg-[#F3F4F6] px-2 py-1.5 border border-[#D1D5DB] font-bold text-left text-[#1F2937]">
                    風險等級
                  </th>
                  {INVENTORY_STATUS_ORDER.map((st) => (
                    <th
                      key={st}
                      className="bg-[#F3F4F6] px-1.5 py-1.5 border border-[#D1D5DB] font-bold text-center text-[#1F2937]"
                    >
                      {INVENTORY_STATUS_META[st].shortLabel}
                    </th>
                  ))}
                  <th className="bg-[#F3F4F6] px-1.5 py-1.5 border border-[#D1D5DB] font-bold text-center text-[#1F2937]">
                    合計
                  </th>
                </tr>
              </thead>
              <tbody>
                {tierStatusMatrix.map((row) => {
                  const isRowSelected =
                    crossMatrix.riskTier === row.tier &&
                    crossMatrix.inventoryStatus === null;
                  return (
                    <tr key={row.tier}>
                      <td
                        onClick={() =>
                          setCrossMatrix((prev) =>
                            prev.riskTier === row.tier &&
                            prev.inventoryStatus === null
                              ? { riskTier: null, inventoryStatus: null }
                              : { riskTier: row.tier, inventoryStatus: null },
                          )
                        }
                        className={`px-2 py-2 border border-[#E5E7EB] font-semibold cursor-pointer whitespace-nowrap ${
                          isRowSelected
                            ? 'bg-[#DBEAFE] text-[#1E40AF]'
                            : 'bg-[#F9FAFB] text-[#1F2937] hover:bg-[#EFF6FF]'
                        }`}
                      >
                        {RISK_TIER_META[row.tier].shortLabel}
                      </td>
                      {INVENTORY_STATUS_ORDER.map((st) => {
                        const c = row.counts[st];
                        const rgb = MATRIX_STATUS_RGB[st];
                        const alpha =
                          c === 0 ? 0 : Math.min(0.42, 0.1 + c * 0.022);
                        const isSel =
                          crossMatrix.riskTier === row.tier &&
                          crossMatrix.inventoryStatus === st;
                        return (
                          <td
                            key={st}
                            onClick={() => {
                              if (c > 0) handleToggleMatrixCell(row.tier, st);
                            }}
                            style={{
                              backgroundColor:
                                c > 0
                                  ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`
                                  : '#FFFFFF',
                              outline: isSel ? '2px solid #118DFF' : undefined,
                              outlineOffset: isSel ? '-2px' : undefined,
                            }}
                            className={`px-1.5 py-2 border border-[#E5E7EB] text-center font-mono font-bold tabular-nums ${
                              c > 0
                                ? 'cursor-pointer text-[#1F2937] hover:ring-2 hover:ring-inset hover:ring-[#118DFF]'
                                : 'text-[#D1D5DB]'
                            }`}
                            title={
                              c > 0
                                ? `${RISK_TIER_META[row.tier].shortLabel} × ${INVENTORY_STATUS_META[st].shortLabel}：${c} 項（點擊交叉篩選）`
                                : undefined
                            }
                          >
                            {c || '—'}
                          </td>
                        );
                      })}
                      <td className="px-1.5 py-2 border border-[#E5E7EB] bg-[#F3F4F6] text-center font-mono font-bold tabular-nums text-[#1F2937]">
                        {row.total}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-[#F3F4F6]">
                  <td className="px-2 py-2 border border-[#D1D5DB] font-bold text-[#1F2937]">
                    總計
                  </td>
                  {INVENTORY_STATUS_ORDER.map((st) => (
                    <td
                      key={st}
                      onClick={() => {
                        if (matrixColTotals[st] > 0) {
                          setCrossMatrix((prev) =>
                            prev.riskTier === null &&
                            prev.inventoryStatus === st
                              ? { riskTier: null, inventoryStatus: null }
                              : { riskTier: null, inventoryStatus: st },
                          );
                        }
                      }}
                      className={`px-1.5 py-2 border border-[#D1D5DB] text-center font-mono font-bold tabular-nums ${
                        matrixColTotals[st] > 0
                          ? 'cursor-pointer hover:bg-[#DBEAFE]'
                          : 'text-[#9CA3AF]'
                      }`}
                    >
                      {matrixColTotals[st]}
                    </td>
                  ))}
                  <td className="px-1.5 py-2 border border-[#D1D5DB] text-center font-mono font-bold tabular-nums text-[#1F2937]">
                    {matrixMaterials.length}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* Visual 3: Category Inventory Value Distribution Bar */}
        <SectionCard
          title="各物料大類庫存金額分佈"
          metaRight="單位: NTD · 點擊篩選"
          className="h-full"
        >
          {categoryDist.length === 0 ? (
            <EmptyState title="無物料大類資料" className="h-[208px]" />
          ) : (
            <svg
              viewBox="0 0 390 208"
              width="100%"
              height="208"
              className="block select-none"
              role="img"
              aria-label="各物料大類庫存金額橫條圖"
            >
              {categoryDist.map((cat, idx) => {
                const y = 4 + idx * 25;
                const w = (cat.inventoryValueNtd / maxCatVal) * 182;
                const isSelected = crossCategory === cat.category;
                const dimmed = Boolean(crossCategory && !isSelected);
                const label =
                  cat.shortLabel.length > 8
                    ? `${cat.shortLabel.slice(0, 8)}…`
                    : cat.shortLabel;
                return (
                  <g
                    key={cat.category}
                    onClick={() =>
                      setCrossCategory((prev) =>
                        prev === cat.category ? null : cat.category,
                      )
                    }
                    className="cursor-pointer"
                  >
                    <title>
                      {`${cat.label}\n庫存金額：${formatCompactNtd(cat.inventoryValueNtd)}\n料號數：${cat.materialCount} 項 · 缺料：${cat.shortageCount} 項\n點擊交叉篩選`}
                    </title>
                    <text
                      x="98"
                      y={y + 13}
                      textAnchor="end"
                      fontSize="10.5"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isSelected ? '#1E40AF' : '#374151'}
                    >
                      {label}
                    </text>
                    <rect
                      x="104"
                      y={y + 3}
                      width="182"
                      height="14"
                      fill="#F3F4F6"
                    />
                    <rect
                      x="104"
                      y={y + 3}
                      width={Math.max(3, w)}
                      height="14"
                      fill={cat.shortageCount > 0 ? '#118DFF' : '#64748B'}
                      fillOpacity={dimmed ? 0.3 : 0.92}
                      stroke={isSelected ? '#1F2937' : 'none'}
                      strokeWidth={isSelected ? 1.5 : 0}
                    />
                    <text
                      x="292"
                      y={y + 13}
                      fontSize="10"
                      fill="#4B5563"
                      fontFamily="'JetBrains Mono', 'Noto Sans TC', monospace"
                    >
                      {formatCompactNtd(cat.inventoryValueNtd).replace(
                        'NT$ ',
                        '',
                      )}
                      {cat.shortageCount > 0 ? ` (${cat.shortageCount}缺)` : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </SectionCard>
      </div>

      {/* Row 3: 60-Day Inventory Level Trend (8 cols) + Delayed PO Watchlist (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-stretch">
        <div ref={trendRef} className="xl:col-span-8 flex flex-col">
          <InventoryTrendChart
            bundle={bundle}
            filters={filters}
            highlightMaterialId={highlightMaterialId}
            externalSelectedMatId={trendPickedMatId}
            allowedMaterialIds={hasVisualCross ? allowedMatIdSet : null}
            onSelectMaterial={onSelectMaterial}
          />
        </div>

        {/* GAP-10: Delayed Open POs Summary Watchlist */}
        <div className="xl:col-span-4 flex flex-col">
          <SectionCard
            title={`延誤在途採購單催料表 (${delayedPos.length} 筆)`}
            subtitle="依延誤天數降冪排序，點擊列開啟物料 360° 追蹤供應商"
            metaRight="is_delayed = true"
            className="h-full"
            noPadding
          >
            {delayedPos.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="目前篩選範圍無延誤在途 PO"
                  description="所有在途採購單皆依原訂 ETA 排程交貨中。"
                />
              </div>
            ) : (
              <div className="overflow-auto max-h-[346px]">
                <table className="rpt-table">
                  <thead>
                    <tr>
                      <th>PO / 料號</th>
                      <th className="text-right">延誤</th>
                      <th className="text-right">預計到廠</th>
                      <th className="text-right">金額</th>
                    </tr>
                  </thead>
                  <tbody>
                    {delayedPos.map((po) => (
                      <tr
                        key={po.po_id}
                        onClick={() => onSelectMaterial(po.material_id)}
                        className="cursor-pointer"
                        title={
                          po.delay_reason
                            ? `延誤原因：${po.delay_reason}`
                            : '點擊開啟 360° 詳情'
                        }
                      >
                        <td className="max-w-[175px]">
                          <div className="flex items-center gap-1 font-mono font-bold text-[#1E40AF]">
                            <span>{po.po_id}</span>
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                          </div>
                          <div className="text-[11px] font-mono text-[#1F2937] font-semibold">
                            {po.material_code}
                          </div>
                          <div className="text-[10px] text-[#6B7280] truncate">
                            {po.supplier_name.split(' ')[0]} ·{' '}
                            {formatNumber(po.open_qty)} {po.uom}
                          </div>
                        </td>
                        <td className="text-right whitespace-nowrap">
                          <span className="inline-block rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 font-mono font-bold text-[10.5px]">
                            +{po.delay_days}d
                          </span>
                        </td>
                        <td className="text-right font-mono text-[11px] text-[#4B5563] whitespace-nowrap">
                          {po.expected_delivery_date.slice(5)}
                        </td>
                        <td className="text-right font-mono text-[11px] text-[#1F2937] whitespace-nowrap">
                          {formatCompactNtd(po.po_amount_ntd).replace(
                            'NT$ ',
                            '',
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>合計 {delayedPos.length} 筆延誤</td>
                      <td className="text-right font-mono">
                        均 +
                        {(
                          delayedPos.reduce((s, p) => s + p.delay_days, 0) /
                          delayedPos.length
                        ).toFixed(0)}
                        d
                      </td>
                      <td />
                      <td className="text-right font-mono">
                        {formatCompactNtd(
                          delayedPos.reduce((s, p) => s + p.po_amount_ntd, 0),
                        ).replace('NT$ ', '')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      {/* Row 4: Full-Width Actionable Shortages & All-Materials Alert Table */}
      <div ref={shortagesRef}>
        <ActionableShortagesTable
          bundle={bundle}
          filteredMaterials={crossFilteredMaterials}
          filters={filters}
          resetNonce={resetNonce}
          crossFilter={crossMatrix}
          onClearCrossFilter={() =>
            setCrossMatrix({ riskTier: null, inventoryStatus: null })
          }
          highlightMaterialId={highlightMaterialId}
          onSelectMaterial={onSelectMaterial}
          onNavigateTab={onNavigateTab}
          onFocusTrendMaterial={handleFocusTrend}
        />
      </div>
    </div>
  );
}
