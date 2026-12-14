import { useEffect, useMemo, useState } from 'react';
import type {
  EnrichedReworkCaseRow,
  FailureModeCategory,
  ParetoPoint,
  RootCauseCategory,
} from '../../types/dashboard';
import type { TabSharedProps } from '../../types/viewProps';
import { computeFilteredSupplierScorecards } from '../../utils/analyticsEngine';
import {
  hasActiveFilters,
  matchesGlobalFilters,
} from '../../utils/filterEngine';
import {
  FAILURE_MODE_META,
  ROOT_CAUSE_META,
  formatCompactNtd,
  formatNumber,
  formatPct,
} from '../../utils/formatters';
import { CrossFilterStrip, KpiStatCard } from '../shared/UiPrimitives';
import { ReworkCaseLibrary } from './rework/ReworkCaseLibrary';
import {
  ReworkParetoChart,
  type ParetoMode,
} from './rework/ReworkParetoChart';
import { SupplierRiskSection } from './rework/SupplierRiskSection';

function computePareto(
  cases: EnrichedReworkCaseRow[],
  mode: ParetoMode,
): ParetoPoint[] {
  const totalCopq = cases.reduce((acc, c) => acc + c.total_copq_ntd, 0);
  const bucketMap = new Map<
    string,
    {
      category: string;
      label_zh: string;
      case_count: number;
      total_copq_ntd: number;
      total_rework_hours: number;
      total_scrapped_qty: number;
      is_material_mastery_gap?: boolean;
    }
  >();

  for (const c of cases) {
    const key =
      mode === 'failure_mode' ? c.failure_mode_category : c.root_cause_category;
    const existing = bucketMap.get(key);
    if (existing) {
      existing.case_count += 1;
      existing.total_copq_ntd += c.total_copq_ntd;
      existing.total_rework_hours += c.rework_hours;
      existing.total_scrapped_qty += c.scrapped_qty;
    } else {
      const label =
        mode === 'failure_mode'
          ? c.failure_mode_label_zh ||
            FAILURE_MODE_META[c.failure_mode_category].label
          : c.root_cause_label_zh ||
            ROOT_CAUSE_META[c.root_cause_category].label;
      bucketMap.set(key, {
        category: key,
        label_zh: label,
        case_count: 1,
        total_copq_ntd: c.total_copq_ntd,
        total_rework_hours: c.rework_hours,
        total_scrapped_qty: c.scrapped_qty,
        ...(mode === 'root_cause'
          ? { is_material_mastery_gap: c.is_material_mastery_gap }
          : {}),
      });
    }
  }

  const sorted = Array.from(bucketMap.values()).sort(
    (a, b) => b.total_copq_ntd - a.total_copq_ntd,
  );

  let runningCopq = 0;
  return sorted.map((b) => {
    runningCopq += b.total_copq_ntd;
    const share = totalCopq > 0 ? (b.total_copq_ntd / totalCopq) * 100 : 0;
    const cumulative = totalCopq > 0 ? (runningCopq / totalCopq) * 100 : 0;
    return {
      ...b,
      total_rework_hours: Number(b.total_rework_hours.toFixed(1)),
      copq_share_pct: Number(share.toFixed(1)),
      cumulative_pct: Number(cumulative.toFixed(1)),
    };
  });
}

export function ReworkAnalyticsTab({
  bundle,
  filters,
  resetNonce,
  onResetFilters,
  onSelectMaterial,
  onNavigateTab,
  highlightMaterialId,
}: TabSharedProps) {
  const [paretoMode, setParetoMode] = useState<ParetoMode>('failure_mode');
  const [selectedFailureMode, setSelectedFailureMode] = useState<
    FailureModeCategory | 'ALL'
  >('ALL');
  const [selectedRootCause, setSelectedRootCause] = useState<
    RootCauseCategory | 'ALL'
  >('ALL');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    setSelectedFailureMode('ALL');
    setSelectedRootCause('ALL');
    setSelectedSupplierId(null);
  }, [resetNonce]);

  useEffect(() => {
    if (!highlightMaterialId) return;
    setSelectedFailureMode('ALL');
    setSelectedRootCause('ALL');
    setSelectedSupplierId(null);
  }, [highlightMaterialId]);

  const filtersActive = hasActiveFilters(filters);

  const filteredMaterials = useMemo(() => {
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

  const baseCases = useMemo(() => {
    if (!filtersActive) return bundle.rework_analytics_view.cases;
    return bundle.rework_analytics_view.cases.filter((c) =>
      matchesGlobalFilters(c, filters, {
        materialIndex: bundle.material_360_index,
      }),
    );
  }, [
    bundle.rework_analytics_view.cases,
    bundle.material_360_index,
    filters,
    filtersActive,
  ]);

  const crossFilteredCases = useMemo(() => {
    return baseCases.filter((c) => {
      if (
        selectedFailureMode !== 'ALL' &&
        c.failure_mode_category !== selectedFailureMode
      )
        return false;
      if (
        selectedRootCause !== 'ALL' &&
        c.root_cause_category !== selectedRootCause
      )
        return false;
      if (selectedSupplierId && c.supplier_id !== selectedSupplierId)
        return false;
      return true;
    });
  }, [baseCases, selectedFailureMode, selectedRootCause, selectedSupplierId]);

  const kpis = useMemo(() => {
    const totalCases = crossFilteredCases.length;
    let totalCopq = 0;
    let totalLaborCost = 0;
    let totalScrapCost = 0;
    let matGapCount = 0;
    let matGapCopq = 0;
    let openCapaCount = 0;
    let totalReworkHours = 0;
    let totalScrappedQty = 0;

    for (const c of crossFilteredCases) {
      totalCopq += c.total_copq_ntd;
      totalLaborCost += c.rework_labor_and_test_cost_ntd;
      totalScrapCost += c.scrap_cost_ntd;
      totalReworkHours += c.rework_hours;
      totalScrappedQty += c.scrapped_qty;
      if (c.is_material_mastery_gap) {
        matGapCount += 1;
        matGapCopq += c.total_copq_ntd;
      }
      if (c.capa_status !== 'VERIFIED_CLOSED') openCapaCount += 1;
    }

    return {
      totalCases,
      totalCopq,
      totalLaborCost,
      totalScrapCost,
      matGapCount,
      matGapCopq,
      matGapCountPct: totalCases > 0 ? (matGapCount / totalCases) * 100 : 0,
      matGapCopqPct: totalCopq > 0 ? (matGapCopq / totalCopq) * 100 : 0,
      openCapaCount,
      totalReworkHours,
      totalScrappedQty,
    };
  }, [crossFilteredCases]);

  const paretoSourceCases = useMemo(() => {
    if (!selectedSupplierId) return baseCases;
    return baseCases.filter((c) => c.supplier_id === selectedSupplierId);
  }, [baseCases, selectedSupplierId]);

  const paretoByFailureMode = useMemo(() => {
    if (!filtersActive && !selectedSupplierId) {
      return bundle.rework_analytics_view.pareto_by_failure_mode;
    }
    return computePareto(paretoSourceCases, 'failure_mode');
  }, [
    bundle.rework_analytics_view.pareto_by_failure_mode,
    paretoSourceCases,
    filtersActive,
    selectedSupplierId,
  ]);

  const paretoByRootCause = useMemo(() => {
    if (!filtersActive && !selectedSupplierId) {
      return bundle.rework_analytics_view.pareto_by_root_cause;
    }
    return computePareto(paretoSourceCases, 'root_cause');
  }, [
    bundle.rework_analytics_view.pareto_by_root_cause,
    paretoSourceCases,
    filtersActive,
    selectedSupplierId,
  ]);

  const filteredSuppliers = useMemo(
    () =>
      computeFilteredSupplierScorecards(
        bundle,
        filteredMaterials,
        baseCases,
        filtersActive,
      ),
    [bundle, filteredMaterials, baseCases, filtersActive],
  );

  const handleChangeParetoMode = (nextMode: ParetoMode) => {
    setParetoMode(nextMode);
    if (nextMode === 'failure_mode') {
      setSelectedRootCause('ALL');
    } else {
      setSelectedFailureMode('ALL');
    }
  };

  const selectedParetoCategory =
    paretoMode === 'failure_mode'
      ? selectedFailureMode === 'ALL'
        ? null
        : selectedFailureMode
      : selectedRootCause === 'ALL'
        ? null
        : selectedRootCause;

  const handleToggleParetoCategory = (category: string) => {
    if (paretoMode === 'failure_mode') {
      const cat = category as FailureModeCategory;
      setSelectedFailureMode((prev) => (prev === cat ? 'ALL' : cat));
    } else {
      const cat = category as RootCauseCategory;
      setSelectedRootCause((prev) => (prev === cat ? 'ALL' : cat));
    }
  };

  const selectedSupplierName = useMemo(() => {
    if (!selectedSupplierId) return null;
    return (
      bundle.rework_analytics_view.supplier_scorecards.find(
        (s) => s.supplier_id === selectedSupplierId,
      )?.supplier_name ?? null
    );
  }, [bundle.rework_analytics_view.supplier_scorecards, selectedSupplierId]);

  const crossLabels = useMemo(() => {
    const arr: string[] = [];
    if (selectedFailureMode !== 'ALL') {
      arr.push(`失效模式：${FAILURE_MODE_META[selectedFailureMode].shortLabel}`);
    }
    if (selectedRootCause !== 'ALL') {
      arr.push(`根本原因：${ROOT_CAUSE_META[selectedRootCause].shortLabel}`);
    }
    if (selectedSupplierName) {
      arr.push(`供應商：${selectedSupplierName}`);
    }
    return arr;
  }, [selectedFailureMode, selectedRootCause, selectedSupplierName]);

  const clearAllCross = () => {
    setSelectedFailureMode('ALL');
    setSelectedRootCause('ALL');
    setSelectedSupplierId(null);
  };

  return (
    <div className="space-y-3">
      <CrossFilterStrip labels={crossLabels} onClear={clearAllCross} />

      {/* Row 1: 3 Concise KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <KpiStatCard
          label="近 12 月重工與報廢總損失 (COPQ)"
          value={formatCompactNtd(kpis.totalCopq)}
          accent="crimson"
          trendBadge={`共 ${kpis.totalCases} 案`}
          sublabel={`報廢 ${formatCompactNtd(kpis.totalScrapCost).replace('NT$ ', '')} · 人工重測 ${formatCompactNtd(kpis.totalLaborCost).replace('NT$ ', '')} · 未結 CAPA ${kpis.openCapaCount}`}
        />

        <KpiStatCard
          label="材料掌握不足歸因佔比"
          value={formatPct(kpis.matGapCopqPct)}
          unit="金額"
          accent="amber"
          trendBadge={`件數 ${formatPct(kpis.matGapCountPct)}`}
          sublabel={`${kpis.matGapCount} / ${kpis.totalCases} 案 · 金額 ${formatCompactNtd(kpis.matGapCopq)}`}
        />

        <KpiStatCard
          label="累計重工工時與報廢數量"
          value={formatNumber(kpis.totalReworkHours, 1)}
          unit="hr"
          accent="slate"
          trendBadge={
            kpis.totalCases > 0
              ? `均 ${(kpis.totalReworkHours / kpis.totalCases).toFixed(1)}h/案`
              : '—'
          }
          sublabel={`累計報廢 ${formatNumber(kpis.totalScrappedQty)} 件`}
        />
      </div>

      {/* Row 2: 80/20 Pareto Chart (6 cols) + Supplier Quality & Skip-Lot Table (6 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <div className="xl:col-span-6 flex flex-col">
          <ReworkParetoChart
            mode={paretoMode}
            onChangeMode={handleChangeParetoMode}
            failureModeData={paretoByFailureMode}
            rootCauseData={paretoByRootCause}
            selectedCategory={selectedParetoCategory}
            onToggleCategory={handleToggleParetoCategory}
          />
        </div>
        <div className="xl:col-span-6 flex flex-col">
          <SupplierRiskSection
            suppliers={filteredSuppliers}
            resetNonce={resetNonce}
            selectedSupplierId={selectedSupplierId}
            onToggleSupplier={(id) =>
              setSelectedSupplierId((prev) => (prev === id ? null : id))
            }
          />
        </div>
      </div>

      {/* Row 3: Searchable & Expandable Rework Watchpoint Library */}
      <ReworkCaseLibrary
        cases={baseCases}
        totalCatalogCount={bundle.rework_analytics_view.cases.length}
        selectedFailureMode={selectedFailureMode}
        onChangeFailureMode={setSelectedFailureMode}
        selectedRootCause={selectedRootCause}
        onChangeRootCause={setSelectedRootCause}
        selectedSupplierId={selectedSupplierId}
        selectedSupplierName={selectedSupplierName}
        onClearSupplier={() => setSelectedSupplierId(null)}
        resetNonce={resetNonce}
        highlightMaterialId={highlightMaterialId}
        onSelectMaterial={onSelectMaterial}
        onNavigateTab={onNavigateTab}
        onResetGlobalFilters={onResetFilters}
      />
    </div>
  );
}
