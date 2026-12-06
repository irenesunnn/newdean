import { useEffect, useMemo, useRef, useState } from 'react';
import type { TabSharedProps } from '../../types/viewProps';
import { matchesGlobalFilters } from '../../utils/filterEngine';
import {
  RISK_TIER_META,
  SUBSTITUTABILITY_META,
  formatDays,
  formatPct,
} from '../../utils/formatters';
import { CrossFilterStrip, KpiStatCard } from '../shared/UiPrimitives';
import {
  AlternateComparisonWorkbench,
  type AlternateListFilterMode,
} from './risk/AlternateComparisonWorkbench';
import { RiskScatterMatrix } from './risk/RiskScatterMatrix';
import {
  SubstitutabilityHeatmap,
  type HeatmapFilter,
} from './risk/SubstitutabilityHeatmap';

export function RiskAlternatesTab({
  bundle,
  filters,
  resetNonce,
  onSelectMaterial,
  onNavigateTab,
  highlightMaterialId,
}: TabSharedProps) {
  const [heatmapFilter, setHeatmapFilter] = useState<HeatmapFilter | null>(
    null,
  );
  const [listMode, setListMode] = useState<AlternateListFilterMode>('ALL');
  const workbenchRef = useRef<HTMLDivElement | null>(null);

  // GAP-08: Reset local filters when global reset fires
  useEffect(() => {
    setHeatmapFilter(null);
    setListMode('ALL');
  }, [resetNonce]);

  const filteredPoints = useMemo(() => {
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

  // Cross-filtered points for live KPI synchronization (GAP-11)
  const kpiPoints = useMemo(() => {
    if (!heatmapFilter) return filteredPoints;
    return filteredPoints.filter(
      (p) =>
        p.risk_tier === heatmapFilter.riskTier &&
        p.substitutability_status === heatmapFilter.substitutability,
    );
  }, [filteredPoints, heatmapFilter]);

  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(() => {
    if (highlightMaterialId && bundle.material_360_index[highlightMaterialId]) {
      return highlightMaterialId;
    }
    return bundle.material_360_index['MAT-002']
      ? 'MAT-002'
      : (bundle.risk_and_alternates_view.scatter_points[0]?.material_id ??
          'MAT-001');
  });

  useEffect(() => {
    if (highlightMaterialId && bundle.material_360_index[highlightMaterialId]) {
      setSelectedMaterialId(highlightMaterialId);
      setHeatmapFilter(null);
      setListMode('ALL');
    }
  }, [highlightMaterialId, bundle.material_360_index]);

  const handleHeatmapSelect = (cell: HeatmapFilter | null) => {
    setHeatmapFilter(cell);
    if (cell) {
      setListMode('ALL');
      const firstMatch = filteredPoints.find(
        (p) =>
          p.risk_tier === cell.riskTier &&
          p.substitutability_status === cell.substitutability,
      );
      if (firstMatch) {
        setSelectedMaterialId(firstMatch.material_id);
      }
      workbenchRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  };

  useEffect(() => {
    if (highlightMaterialId && selectedMaterialId === highlightMaterialId) {
      return;
    }
    if (
      filteredPoints.length > 0 &&
      !filteredPoints.some((p) => p.material_id === selectedMaterialId)
    ) {
      const preferred =
        filteredPoints.find((p) => p.material_id === 'MAT-002') ??
        [...filteredPoints].sort((a, b) => b.risk_score - a.risk_score)[0];
      if (preferred) {
        setSelectedMaterialId(preferred.material_id);
      }
    }
  }, [filteredPoints, selectedMaterialId, highlightMaterialId]);

  const handleSelectBubble = (matId: string) => {
    setSelectedMaterialId(matId);
    workbenchRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const handleKpiShortcut = (mode: AlternateListFilterMode) => {
    setHeatmapFilter(null);
    setListMode(mode);
    workbenchRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const kpis = useMemo(() => {
    const total = kpiPoints.length;
    const criticalList = kpiPoints.filter((p) => p.risk_tier === 'CRITICAL');
    const tierAbList = kpiPoints.filter(
      (p) => p.risk_tier === 'CRITICAL' || p.risk_tier === 'HIGH',
    );
    const tierAbAvlCount = tierAbList.filter(
      (p) => p.substitutability_status === 'AVL_APPROVED',
    ).length;
    const singleSourceCount = kpiPoints.filter((p) => p.is_single_source).length;
    const oemLockCount = kpiPoints.filter((p) => p.oem_customer_lock).length;
    const highRiskNonSub = tierAbList.filter(
      (p) => p.substitutability_status === 'NON_SUBSTITUTABLE',
    ).length;
    const highRiskNonSubUrgent = tierAbList.filter(
      (p) =>
        p.substitutability_status === 'NON_SUBSTITUTABLE' &&
        (p.inventory_status === 'STOCKOUT' ||
          p.inventory_status === 'CRITICAL_LOW'),
    ).length;

    const altsMap = bundle.risk_and_alternates_view.alternates_by_material;
    const avlDays: number[] = [];
    let immediateRescueMatCount = 0;
    let tierAbImmediateRescueCount = 0;
    let sterilizationBlockedCount = 0;

    for (const p of kpiPoints) {
      const alts = altsMap[p.material_id] ?? [];
      const hasRescue = alts.some(
        (a) => a.switch_feasibility === 'IMMEDIATE_RESCUE',
      );
      if (hasRescue) {
        immediateRescueMatCount += 1;
        if (p.risk_tier === 'CRITICAL' || p.risk_tier === 'HIGH') {
          tierAbImmediateRescueCount += 1;
        }
      }
      for (const a of alts) {
        if (
          a.alternate_status === 'AVL_APPROVED' &&
          a.block_reason === 'NONE' &&
          a.total_switch_days !== null
        ) {
          avlDays.push(a.total_switch_days);
        }
        if (a.block_reason === 'INCOMPATIBLE_STERILIZATION') {
          sterilizationBlockedCount += 1;
        }
      }
    }

    const avgAvlSwitchDays =
      avlDays.length > 0
        ? avlDays.reduce((s, d) => s + d, 0) / avlDays.length
        : null;

    return {
      total,
      criticalCount: criticalList.length,
      criticalSharePct: total > 0 ? (criticalList.length / total) * 100 : 0,
      tierAbCount: tierAbList.length,
      tierAbAvlCount,
      tierAbAvlPct:
        tierAbList.length > 0 ? (tierAbAvlCount / tierAbList.length) * 100 : 0,
      tierAbImmediateRescueCount,
      singleSourceCount,
      oemLockCount,
      highRiskNonSub,
      highRiskNonSubUrgent,
      avgAvlSwitchDays,
      immediateRescueMatCount,
      sterilizationBlockedCount,
    };
  }, [kpiPoints, bundle.risk_and_alternates_view.alternates_by_material]);

  const crossLabels = heatmapFilter
    ? [
        `熱力矩陣：${RISK_TIER_META[heatmapFilter.riskTier].shortLabel} × ${SUBSTITUTABILITY_META[heatmapFilter.substitutability].shortLabel}`,
      ]
    : [];

  return (
    <div className="space-y-2">
      <CrossFilterStrip
        labels={crossLabels}
        onClear={() => setHeatmapFilter(null)}
      />

      {/* Row 1: 4 Clickable Risk & Alternates KPI Cards (GAP-03 aligned) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
        <KpiStatCard
          label="極高風險料號 (Tier A)"
          value={kpis.criticalCount}
          unit="項"
          accent="crimson"
          trendBadge={`佔比 ${formatPct(kpis.criticalSharePct)}`}
          sublabel={`共納管 ${kpis.total} 項 · Tier A/B 合計 ${kpis.tierAbCount} 項`}
          onClick={() => handleKpiShortcut('HIGH_RISK')}
        />

        <KpiStatCard
          label="單一供應源 / OEM 合約鎖定"
          value={kpis.singleSourceCount}
          unit="項單源"
          accent="amber"
          trendBadge={`OEM 鎖定 ${kpis.oemLockCount} 項`}
          sublabel={`滅菌紅線攔截 ${kpis.sterilizationBlockedCount} 筆候選案`}
          onClick={() => handleKpiShortcut('HIGH_RISK')}
        />

        <KpiStatCard
          label="Tier A/B 不可替代風險黑洞"
          value={kpis.highRiskNonSub}
          unit="項"
          accent="crimson"
          trendBadge={
            kpis.highRiskNonSubUrgent > 0
              ? `急缺重疊 ${kpis.highRiskNonSubUrgent} 項`
              : '無急缺重疊'
          }
          sublabel="點擊篩選下方不可替代料號清單"
          onClick={() => handleKpiShortcut('NON_SUB')}
        />

        <KpiStatCard
          label="AVL 合格導入天數 / 立即救援"
          value={
            kpis.avgAvlSwitchDays !== null
              ? formatDays(kpis.avgAvlSwitchDays)
              : '—'
          }
          accent="teal"
          trendBadge={`立即救援 ${kpis.immediateRescueMatCount} 料`}
          sublabel={`Tier A/B AVL 覆蓋 ${formatPct(kpis.tierAbAvlPct)} (${kpis.tierAbAvlCount}/${kpis.tierAbCount}) · 急切 ${kpis.tierAbImmediateRescueCount} 項`}
          onClick={() => handleKpiShortcut('RESCUABLE')}
        />
      </div>

      {/* Row 2: Risk Scatter Matrix (7 cols) + 4x4 Substitutability Heatmap (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-stretch">
        <div className="xl:col-span-7 flex flex-col">
          <RiskScatterMatrix
            points={filteredPoints}
            selectedMaterialId={selectedMaterialId}
            heatmapFilter={heatmapFilter}
            onSelectBubble={handleSelectBubble}
          />
        </div>
        <div className="xl:col-span-5 flex flex-col">
          <SubstitutabilityHeatmap
            points={filteredPoints}
            activeCell={heatmapFilter}
            onSelectCell={handleHeatmapSelect}
          />
        </div>
      </div>

      {/* Row 3: Rapid Alternate Comparison Workbench */}
      <div ref={workbenchRef}>
        <AlternateComparisonWorkbench
          bundle={bundle}
          points={filteredPoints}
          plantScope={filters.plant}
          selectedMaterialId={selectedMaterialId}
          onSelectMaterialId={setSelectedMaterialId}
          listMode={listMode}
          onChangeListMode={setListMode}
          heatmapFilter={heatmapFilter}
          onClearHeatmapFilter={() => setHeatmapFilter(null)}
          resetNonce={resetNonce}
          highlightMaterialId={highlightMaterialId}
          onOpenMaterial360={onSelectMaterial}
          onNavigateTab={onNavigateTab}
        />
      </div>
    </div>
  );
}
