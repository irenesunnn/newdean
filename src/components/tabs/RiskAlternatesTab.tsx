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
    const sorted = [...bundle.risk_and_alternates_view.scatter_points].sort(
      (a, b) => b.risk_score - a.risk_score,
    );
    return sorted[0]?.material_id ?? 'MAT-001';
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
      const preferred = [...filteredPoints].sort(
        (a, b) => b.risk_score - a.risk_score,
      )[0];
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
    const criticalCount = kpiPoints.filter(
      (p) => p.risk_tier === 'CRITICAL',
    ).length;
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
    let sterilizationBlockedCount = 0;

    for (const p of kpiPoints) {
      const alts = altsMap[p.material_id] ?? [];
      if (alts.some((a) => a.switch_feasibility === 'IMMEDIATE_RESCUE')) {
        immediateRescueMatCount += 1;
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
      criticalCount,
      tierAbCount: tierAbList.length,
      tierAbAvlCount,
      tierAbAvlPct:
        tierAbList.length > 0 ? (tierAbAvlCount / tierAbList.length) * 100 : 0,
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
        `替代矩陣：${RISK_TIER_META[heatmapFilter.riskTier].shortLabel} × ${SUBSTITUTABILITY_META[heatmapFilter.substitutability].shortLabel}`,
      ]
    : [];

  return (
    <div className="space-y-3">
      <CrossFilterStrip
        labels={crossLabels}
        onClear={() => setHeatmapFilter(null)}
      />

      {/* Row 1: 3 Concise KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <KpiStatCard
          label="Tier A/B 高風險料號"
          value={kpis.tierAbCount}
          unit="項"
          accent="amber"
          trendBadge={`Tier A ${kpis.criticalCount} 項`}
          sublabel={`單一供應源 ${kpis.singleSourceCount} 項 · OEM 合約鎖定 ${kpis.oemLockCount} 項`}
          onClick={() => handleKpiShortcut('HIGH_RISK')}
        />

        <KpiStatCard
          label="Tier A/B 不可替代料號"
          value={kpis.highRiskNonSub}
          unit="項"
          accent="crimson"
          trendBadge={
            kpis.highRiskNonSubUrgent > 0
              ? `急缺物料 ${kpis.highRiskNonSubUrgent} 項`
              : '無急缺物料'
          }
          sublabel={`滅菌不相容紅線攔截 ${kpis.sterilizationBlockedCount} 筆候選料`}
          onClick={() => handleKpiShortcut('NON_SUB')}
        />

        <KpiStatCard
          label="AVL 可立即救援料號"
          value={kpis.immediateRescueMatCount}
          unit="料"
          accent="teal"
          trendBadge={`Tier A/B AVL ${formatPct(kpis.tierAbAvlPct)}`}
          sublabel={`AVL 平均總切換 ${kpis.avgAvlSwitchDays !== null ? formatDays(kpis.avgAvlSwitchDays) : '—'}（含驗證與採購交期）`}
          onClick={() => handleKpiShortcut('RESCUABLE')}
        />
      </div>

      {/* Row 2: Kraljic 4D Risk Matrix (7 cols) + 4x4 Substitutability Matrix (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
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

      {/* Row 3: Alternate Comparison Workbench */}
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
