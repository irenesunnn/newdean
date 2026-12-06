import { useEffect, useMemo, useState } from 'react';
import type {
  EnrichedReworkCaseRow,
  FailureModeCategory,
  MonthlyReworkTrendPoint,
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
  formatHours,
  formatNumber,
  formatPct,
} from '../../utils/formatters';
import { CrossFilterStrip, KpiStatCard } from '../shared/UiPrimitives';
import {
  MonthlyReworkTrendChart,
  type ReworkTimeWindowMonths,
} from './rework/MonthlyReworkTrendChart';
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

function computeMonthlyTrend(
  cases: EnrichedReworkCaseRow[],
  monthKeys: string[],
): MonthlyReworkTrendPoint[] {
  const byMonth = new Map<string, MonthlyReworkTrendPoint>();
  for (const m of monthKeys) {
    byMonth.set(m, {
      month: m,
      case_count: 0,
      material_gap_case_count: 0,
      material_gap_copq_ntd: 0,
      other_copq_ntd: 0,
      total_copq_ntd: 0,
      rework_hours: 0,
    });
  }

  for (const c of cases) {
    const bucket = byMonth.get(c.occurred_month);
    if (!bucket) continue;
    bucket.case_count += 1;
    bucket.total_copq_ntd += c.total_copq_ntd;
    bucket.rework_hours = Number(
      (bucket.rework_hours + c.rework_hours).toFixed(1),
    );
    if (c.is_material_mastery_gap) {
      bucket.material_gap_case_count += 1;
      bucket.material_gap_copq_ntd += c.total_copq_ntd;
    } else {
      bucket.other_copq_ntd += c.total_copq_ntd;
    }
  }

  return Array.from(byMonth.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );
}

export function ReworkAnalyticsTab({
  bundle,
  filters,
  resetNonce,
  onResetFilters,
  onSelectMaterial,
  onNavigateTab,
  highlightMaterialId,
  activeScenarioId,
}: TabSharedProps) {
  const [paretoMode, setParetoMode] = useState<ParetoMode>('failure_mode');
  const [windowMonths, setWindowMonths] = useState<ReworkTimeWindowMonths>(12);
  const [selectedFailureMode, setSelectedFailureMode] = useState<
    FailureModeCategory | 'ALL'
  >('ALL');
  const [selectedRootCause, setSelectedRootCause] = useState<
    RootCauseCategory | 'ALL'
  >('ALL');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(
    null,
  );
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  // GAP-08: Reset local visual cross-filters when global reset triggers
  useEffect(() => {
    setSelectedFailureMode('ALL');
    setSelectedRootCause('ALL');
    setSelectedSupplierId(null);
    setSelectedMonth(null);
    setWindowMonths(12);
  }, [resetNonce]);

  useEffect(() => {
    if (!activeScenarioId && !highlightMaterialId) return;
    setSelectedFailureMode('ALL');
    setSelectedRootCause('ALL');
    setSelectedSupplierId(null);
    setSelectedMonth(null);
    setWindowMonths(12);
  }, [activeScenarioId, highlightMaterialId]);

  const filtersActive = hasActiveFilters(filters);

  const allMonthKeys = useMemo(
    () => bundle.rework_analytics_view.monthly_trend_12m.map((m) => m.month),
    [bundle.rework_analytics_view.monthly_trend_12m],
  );

  const activeMonthKeys = useMemo(() => {
    if (allMonthKeys.length <= windowMonths) return allMonthKeys;
    return allMonthKeys.slice(allMonthKeys.length - windowMonths);
  }, [allMonthKeys, windowMonths]);

  const activeMonthSet = useMemo(
    () => new Set(activeMonthKeys),
    [activeMonthKeys],
  );

  // Clear selectedMonth if window shrinks and hides it
  useEffect(() => {
    if (selectedMonth && !activeMonthSet.has(selectedMonth)) {
      setSelectedMonth(null);
    }
  }, [selectedMonth, activeMonthSet]);

  // Materials matching global slicers (for GAP-06 supplier filtering)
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

  // Global-filtered + time-windowed cases
  const baseCases = useMemo(() => {
    return bundle.rework_analytics_view.cases.filter((c) => {
      if (!activeMonthSet.has(c.occurred_month)) return false;
      if (!filtersActive) return true;
      return matchesGlobalFilters(c, filters, {
        materialIndex: bundle.material_360_index,
      });
    });
  }, [
    bundle.rework_analytics_view.cases,
    bundle.material_360_index,
    filters,
    filtersActive,
    activeMonthSet,
  ]);

  // Cross-filtered cases for whole-page bidirectional KPI synchronization (GAP-11)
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
      if (selectedMonth && c.occurred_month !== selectedMonth) return false;
      return true;
    });
  }, [
    baseCases,
    selectedFailureMode,
    selectedRootCause,
    selectedSupplierId,
    selectedMonth,
  ]);

  // KPIs computed live from crossFilteredCases
  const kpis = useMemo(() => {
    const totalCases = crossFilteredCases.length;
    let totalCopq = 0;
    let totalLaborCost = 0;
    let totalScrapCost = 0;
    let matGapCount = 0;
    let matGapCopq = 0;
    let unverifiedSubCount = 0;
    let openCapaCount = 0;
    let totalReworkHours = 0;
    let totalStoppageHours = 0;
    let totalScrappedQty = 0;

    for (const c of crossFilteredCases) {
      totalCopq += c.total_copq_ntd;
      totalLaborCost += c.rework_labor_and_test_cost_ntd;
      totalScrapCost += c.scrap_cost_ntd;
      totalReworkHours += c.rework_hours;
      totalStoppageHours += c.line_stoppage_hours;
      totalScrappedQty += c.scrapped_qty;
      if (c.is_material_mastery_gap) {
        matGapCount += 1;
        matGapCopq += c.total_copq_ntd;
      }
      if (c.is_unverified_substitution) unverifiedSubCount += 1;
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
      unverifiedSubCount,
      openCapaCount,
      totalReworkHours,
      totalStoppageHours,
      totalScrappedQty,
    };
  }, [crossFilteredCases]);

  // Pareto reacts to supplier + month cross-filters (while keeping clicked mode bars visible for toggle)
  const paretoSourceCases = useMemo(() => {
    return baseCases.filter((c) => {
      if (selectedSupplierId && c.supplier_id !== selectedSupplierId)
        return false;
      if (selectedMonth && c.occurred_month !== selectedMonth) return false;
      return true;
    });
  }, [baseCases, selectedSupplierId, selectedMonth]);

  const paretoByFailureMode = useMemo(() => {
    if (
      !filtersActive &&
      windowMonths === 12 &&
      !selectedSupplierId &&
      !selectedMonth
    ) {
      return bundle.rework_analytics_view.pareto_by_failure_mode;
    }
    return computePareto(paretoSourceCases, 'failure_mode');
  }, [
    bundle.rework_analytics_view.pareto_by_failure_mode,
    paretoSourceCases,
    filtersActive,
    windowMonths,
    selectedSupplierId,
    selectedMonth,
  ]);

  const paretoByRootCause = useMemo(() => {
    if (
      !filtersActive &&
      windowMonths === 12 &&
      !selectedSupplierId &&
      !selectedMonth
    ) {
      return bundle.rework_analytics_view.pareto_by_root_cause;
    }
    return computePareto(paretoSourceCases, 'root_cause');
  }, [
    bundle.rework_analytics_view.pareto_by_root_cause,
    paretoSourceCases,
    filtersActive,
    windowMonths,
    selectedSupplierId,
    selectedMonth,
  ]);

  // Monthly Trend reacts to failureMode + rootCause + supplier cross-filters (keeps clicked month visible)
  const trendSourceCases = useMemo(() => {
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

  const monthlyTrend = useMemo(
    () => computeMonthlyTrend(trendSourceCases, activeMonthKeys),
    [trendSourceCases, activeMonthKeys],
  );

  // GAP-06: Global-filter-aware supplier scorecards!
  const filteredSuppliers = useMemo(
    () =>
      computeFilteredSupplierScorecards(
        bundle,
        filteredMaterials,
        baseCases,
        filtersActive || windowMonths !== 12,
      ),
    [bundle, filteredMaterials, baseCases, filtersActive, windowMonths],
  );

  const highlightCaseId = useMemo(() => {
    if (!activeScenarioId) return null;
    const sc = bundle.meta.demo_scenarios.find(
      (s) => s.scenario_id === activeScenarioId,
    );
    return sc?.highlight_case_id ?? null;
  }, [activeScenarioId, bundle.meta.demo_scenarios]);

  // GAP-06: Clear opposite dimension filter when switching Pareto mode so no ghost filter persists!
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
    if (selectedMonth) {
      arr.push(`月份：${selectedMonth}`);
    }
    return arr;
  }, [
    selectedFailureMode,
    selectedRootCause,
    selectedSupplierName,
    selectedMonth,
  ]);

  const clearAllCross = () => {
    setSelectedFailureMode('ALL');
    setSelectedRootCause('ALL');
    setSelectedSupplierId(null);
    setSelectedMonth(null);
  };

  return (
    <div className="space-y-2">
      <CrossFilterStrip labels={crossLabels} onClear={clearAllCross} />

      {/* Row 1: 4 Crisp Enterprise KPI Cards (GAP-02 aligned dual-basis) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
        <KpiStatCard
          label={`近 ${windowMonths} 月品質重工總 COPQ`}
          value={formatCompactNtd(kpis.totalCopq)}
          accent="crimson"
          trendBadge={
            kpis.totalCases > 0
              ? `均損 ${formatCompactNtd(kpis.totalCopq / kpis.totalCases).replace('NT$ ', '')}/案`
              : '—'
          }
          sublabel={`報廢 ${formatCompactNtd(kpis.totalScrapCost)} · 人工重測 ${formatCompactNtd(kpis.totalLaborCost)}`}
        />

        <KpiStatCard
          label={`近 ${windowMonths} 月重工案件總數`}
          value={formatNumber(kpis.totalCases)}
          unit="案"
          accent="blue"
          trendBadge={`未結案 CAPA ${kpis.openCapaCount}`}
          sublabel={`未驗證換料 / 跨滅菌誤領 ${kpis.unverifiedSubCount} 案`}
        />

        <KpiStatCard
          label="原料掌握缺口歸因佔比 (金額 / 件數)"
          value={formatPct(kpis.matGapCopqPct)}
          unit="金額"
          accent="amber"
          trendBadge={`件數 ${formatPct(kpis.matGapCountPct)}`}
          sublabel={`${kpis.matGapCount}/${kpis.totalCases} 件 · 金額 ${formatCompactNtd(kpis.matGapCopq)}`}
        />

        <KpiStatCard
          label="累計重工損失工時"
          value={formatNumber(kpis.totalReworkHours, 1)}
          unit="hr"
          accent="steel"
          trendBadge={
            kpis.totalCases > 0
              ? `均 ${(kpis.totalReworkHours / kpis.totalCases).toFixed(1)}h/案`
              : '—'
          }
          sublabel={`停線 ${formatHours(kpis.totalStoppageHours)} · 報廢 ${formatNumber(kpis.totalScrappedQty)} 件`}
        />
      </div>

      {/* Row 2: 80/20 Pareto Chart + Monthly COPQ Trend */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-stretch">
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
          <MonthlyReworkTrendChart
            data={monthlyTrend}
            windowMonths={windowMonths}
            onChangeWindowMonths={setWindowMonths}
            selectedMonth={selectedMonth}
            onToggleMonth={(m) =>
              setSelectedMonth((prev) => (prev === m ? null : m))
            }
          />
        </div>
      </div>

      {/* Row 3: Global-Filter-Aware Supplier Quality Risk Matrix + Scorecard */}
      <SupplierRiskSection
        suppliers={filteredSuppliers}
        totalCatalogSuppliers={
          bundle.rework_analytics_view.supplier_scorecards.length
        }
        isGlobalFiltered={filtersActive || windowMonths !== 12}
        resetNonce={resetNonce}
        selectedSupplierId={selectedSupplierId}
        onToggleSupplier={(id) =>
          setSelectedSupplierId((prev) => (prev === id ? null : id))
        }
      />

      {/* Row 4: Searchable & Expandable Rework Knowledge Library */}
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
        selectedMonth={selectedMonth}
        onClearMonth={() => setSelectedMonth(null)}
        resetNonce={resetNonce}
        highlightMaterialId={highlightMaterialId}
        highlightCaseId={highlightCaseId}
        onSelectMaterial={onSelectMaterial}
        onNavigateTab={onNavigateTab}
        onResetGlobalFilters={onResetFilters}
      />
    </div>
  );
}
