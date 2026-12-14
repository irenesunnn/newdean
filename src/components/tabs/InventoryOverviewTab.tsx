import { useEffect, useMemo, useRef, useState } from 'react';
import type { InventoryStatus, RiskTier } from '../../types/dashboard';
import type { TabSharedProps } from '../../types/viewProps';
import {
  computeOverviewMetrics,
  computeTierStatusMatrix,
} from '../../utils/analyticsEngine';
import {
  hasDetailFilters,
  matchesGlobalFilters,
} from '../../utils/filterEngine';
import {
  INVENTORY_STATUS_META,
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
  type MatrixFilter,
} from './inventory/ActionableShortagesTable';
import { INVENTORY_STATUS_ORDER } from './inventory/inventoryHelpers';

const MATRIX_STATUS_RGB: Record<InventoryStatus, [number, number, number]> = {
  STOCKOUT: [185, 28, 28],
  CRITICAL_LOW: [180, 83, 9],
  WARNING: [100, 116, 139],
  HEALTHY: [15, 118, 110],
  EXCESS: [29, 78, 216],
};

export function InventoryOverviewTab({
  bundle,
  filters,
  resetNonce,
  onSelectMaterial,
  onNavigateTab,
  highlightMaterialId,
}: TabSharedProps) {
  const [crossMatrix, setCrossMatrix] = useState<MatrixFilter>({
    riskTier: null,
    inventoryStatus: null,
  });

  const shortagesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCrossMatrix({ riskTier: null, inventoryStatus: null });
  }, [resetNonce]);

  const hasVisualCross = Boolean(
    crossMatrix.riskTier || crossMatrix.inventoryStatus,
  );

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

  const crossFilteredMaterials = useMemo(() => {
    if (!hasVisualCross) return baseMaterials;
    return baseMaterials.filter((pt) => {
      if (crossMatrix.riskTier && pt.risk_tier !== crossMatrix.riskTier)
        return false;
      if (
        crossMatrix.inventoryStatus &&
        pt.inventory_status !== crossMatrix.inventoryStatus
      )
        return false;
      return true;
    });
  }, [baseMaterials, hasVisualCross, crossMatrix]);

  const allowedMatIdSet = useMemo(() => {
    return new Set(crossFilteredMaterials.map((m) => m.material_id));
  }, [crossFilteredMaterials]);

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

  const tierStatusMatrix = useMemo(
    () => computeTierStatusMatrix(baseMaterials),
    [baseMaterials],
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
          delay_reason: po.delay_reason,
        });
      }
    }
    return list.sort((a, b) => b.delay_days - a.delay_days);
  }, [crossFilteredMaterials, bundle.material_360_index]);

  const crossLabels = useMemo(() => {
    if (!hasVisualCross) return [];
    const t = crossMatrix.riskTier
      ? RISK_TIER_META[crossMatrix.riskTier].shortLabel
      : '全部風險';
    const s = crossMatrix.inventoryStatus
      ? INVENTORY_STATUS_META[crossMatrix.inventoryStatus].shortLabel
      : '全部狀態';
    return [`狀態矩陣：${t} × ${s}`];
  }, [hasVisualCross, crossMatrix]);

  const handleToggleMatrixCell = (tier: RiskTier, status: InventoryStatus) => {
    setCrossMatrix((prev) =>
      prev.riskTier === tier && prev.inventoryStatus === status
        ? { riskTier: null, inventoryStatus: null }
        : { riskTier: tier, inventoryStatus: status },
    );
  };

  const urgentTotal = liveKpis.stockoutCount + liveKpis.criticalLowCount;

  return (
    <div className="space-y-3">
      <CrossFilterStrip
        labels={crossLabels}
        onClear={() => setCrossMatrix({ riskTier: null, inventoryStatus: null })}
      />

      {/* Row 1: 4 Focused Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiStatCard
          label="急缺待處理物料（斷料＋低於安全庫存）"
          value={urgentTotal}
          unit="項"
          accent="crimson"
          trendBadge={`影響 ${liveKpis.impactedWoCount} 工單`}
          sublabel={`IQC 卡關可解套 ${liveKpis.iqcRescuableCount} 項 · 真性缺料 ${liveKpis.trueShortageCount} 項`}
          onClick={() =>
            shortagesRef.current?.scrollIntoView({ behavior: 'smooth' })
          }
        />

        <KpiStatCard
          label="IQC 待檢負荷與排檢模擬"
          value={formatPct(liveKpis.iqcLoadRatioPct)}
          accent={liveKpis.iqcLoadRatioPct >= 150 ? 'crimson' : 'blue'}
          trendBadge={`P0 緊急 ${liveKpis.p0EmergencyLotCount} 批`}
          sublabel={`待檢 ${liveKpis.iqcOpenLotCount} 批 (${formatHours(liveKpis.iqcBacklogHours)}) · 模擬斷線 ${liveKpis.fifoLineDowns} → ${liveKpis.smartLineDowns}`}
          onClick={() => onNavigateTab('iqc_triage')}
        />

        <KpiStatCard
          label="Tier A/B 不可替代缺口"
          value={liveKpis.tierAbNonSubCount}
          unit="項"
          accent="amber"
          trendBadge={`AVL 覆蓋 ${formatPct(liveKpis.tierAbImmediateAltRatePct)}`}
          sublabel={`高風險共 ${liveKpis.tierAbCount} 項 · 單一供應源 ${liveKpis.tierAbSingleSourceCount} 項`}
          onClick={() => onNavigateTab('risk_alternates')}
        />

        <KpiStatCard
          label="12M 品質重工損失 (COPQ)"
          value={formatCompactNtd(liveKpis.reworkTotalCopqNtd)}
          accent="slate"
          trendBadge={`材料缺口 ${formatPct(liveKpis.materialGapCopqSharePct)}金額`}
          sublabel={`共 ${liveKpis.reworkCaseCount} 案 · ${formatHours(liveKpis.reworkTotalHours, 0)} · 件數佔比 ${formatPct(liveKpis.materialGapCountSharePct)}`}
          onClick={() => onNavigateTab('rework_analytics')}
        />
      </div>

      {/* Row 2: Primary Actionable Shortages Table */}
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
        />
      </div>

      {/* Row 3: Compact 2-Column Operational Reference (Matrix + Delayed POs) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <div className="xl:col-span-6 flex flex-col">
          <SectionCard
            title="風險等級 × 庫存狀態總表"
            metaRight="點擊數字篩選上方待辦清單"
            className="h-full"
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr>
                    <th className="bg-[#F8FAFC] px-2.5 py-2 border border-[#CBD5E1] font-bold text-left text-[#334155]">
                      風險等級
                    </th>
                    {INVENTORY_STATUS_ORDER.map((st) => (
                      <th
                        key={st}
                        className="bg-[#F8FAFC] px-2 py-2 border border-[#CBD5E1] font-bold text-center text-[#334155]"
                      >
                        {INVENTORY_STATUS_META[st].shortLabel}
                      </th>
                    ))}
                    <th className="bg-[#F8FAFC] px-2 py-2 border border-[#CBD5E1] font-bold text-center text-[#334155]">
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
                          className={`px-2.5 py-2 border border-[#E2E8F0] font-semibold cursor-pointer whitespace-nowrap ${
                            isRowSelected
                              ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                              : 'bg-[#F8FAFC] text-[#0F172A] hover:bg-[#EFF6FF]'
                          }`}
                        >
                          {RISK_TIER_META[row.tier].shortLabel}
                        </td>
                        {INVENTORY_STATUS_ORDER.map((st) => {
                          const c = row.counts[st];
                          const rgb = MATRIX_STATUS_RGB[st];
                          const alpha =
                            c === 0 ? 0 : Math.min(0.32, 0.08 + c * 0.018);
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
                                outline: isSel ? '2px solid #1D4ED8' : undefined,
                                outlineOffset: isSel ? '-2px' : undefined,
                              }}
                              className={`px-2 py-2 border border-[#E2E8F0] text-center font-mono font-bold tabular-nums ${
                                c > 0
                                  ? 'cursor-pointer text-[#0F172A] hover:ring-2 hover:ring-inset hover:ring-[#1D4ED8]'
                                  : 'text-[#CBD5E1]'
                              }`}
                            >
                              {c || '—'}
                            </td>
                          );
                        })}
                        <td className="px-2 py-2 border border-[#E2E8F0] bg-[#F8FAFC] text-center font-mono font-bold tabular-nums text-[#0F172A]">
                          {row.total}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[#F8FAFC]">
                    <td className="px-2.5 py-2 border border-[#CBD5E1] font-bold text-[#0F172A]">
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
                        className={`px-2 py-2 border border-[#CBD5E1] text-center font-mono font-bold tabular-nums ${
                          matrixColTotals[st] > 0
                            ? 'cursor-pointer hover:bg-[#DBEAFE]'
                            : 'text-[#94A3B8]'
                        }`}
                      >
                        {matrixColTotals[st]}
                      </td>
                    ))}
                    <td className="px-2 py-2 border border-[#CBD5E1] text-center font-mono font-bold tabular-nums text-[#0F172A]">
                      {baseMaterials.length}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>

        <div className="xl:col-span-6 flex flex-col">
          <SectionCard
            title={`延誤在途採購單（需催貨 · ${delayedPos.length} 筆）`}
            metaRight="依延誤天數排序"
            noPadding
            className="h-full"
          >
            {delayedPos.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="目前範圍無延誤採購單"
                  description="篩選範圍內之在途採購單均依原定交期進行中。"
                />
              </div>
            ) : (
              <div className="overflow-auto max-h-[250px]">
                <table className="rpt-table min-w-[540px]">
                  <thead>
                    <tr>
                      <th>採購單 / 料號</th>
                      <th>供應商</th>
                      <th className="text-right">延誤</th>
                      <th className="text-right">預計 ETA</th>
                      <th className="text-right">未交量</th>
                    </tr>
                  </thead>
                  <tbody>
                    {delayedPos.map((po) => (
                      <tr key={po.po_id}>
                        <td>
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className="font-bold text-[#0F172A]">
                              {po.po_id}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSelectMaterial(po.material_id)}
                              className="font-bold text-[#1D4ED8] hover:underline"
                            >
                              {po.material_code}
                            </button>
                          </div>
                          <div className="text-[11px] text-[#475569] truncate max-w-[230px]">
                            {po.material_name}
                          </div>
                        </td>
                        <td className="text-[11.5px] text-[#334155]">
                          {po.supplier_name.split(' ')[0]}
                        </td>
                        <td className="text-right font-mono font-bold text-[#B91C1C] whitespace-nowrap">
                          +{po.delay_days} 天
                        </td>
                        <td className="text-right font-mono text-[#475569] whitespace-nowrap">
                          {po.expected_delivery_date}
                        </td>
                        <td className="text-right font-mono tabular-nums whitespace-nowrap">
                          {formatNumber(po.open_qty)} {po.uom}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
