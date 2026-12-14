import { useEffect, useMemo, useState } from 'react';
import type { EnrichedIqcQueueRow } from '../../types/dashboard';
import type { TabSharedProps } from '../../types/viewProps';
import { computeIqcLiveAnalytics } from '../../utils/analyticsEngine';
import {
  hasDetailFilters,
  matchesGlobalFilters,
} from '../../utils/filterEngine';
import { formatDays, formatHours, formatPct } from '../../utils/formatters';
import { CrossFilterStrip, KpiStatCard } from '../shared/UiPrimitives';
import { DailyIqcLoadChart } from './iqc/DailyIqcLoadChart';
import { IqcQueueTable, type ScheduleMode } from './iqc/IqcQueueTable';
import { UrgentComparisonChart } from './iqc/UrgentComparisonChart';
import { WatchpointModal } from './iqc/WatchpointModal';

export function IqcTriageTab({
  bundle,
  filters,
  resetNonce,
  onResetFilters,
  onSelectMaterial,
  onNavigateTab,
  highlightMaterialId,
  highlightLotId,
}: TabSharedProps) {
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('SMART');
  const [activeWatchpointLot, setActiveWatchpointLot] =
    useState<EnrichedIqcQueueRow | null>(null);
  const [selectedArrivalDate, setSelectedArrivalDate] = useState<string | null>(
    null,
  );
  const [chartSelectedLotId, setChartSelectedLotId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    setSelectedArrivalDate(null);
    setChartSelectedLotId(null);
    setScheduleMode('SMART');
  }, [resetNonce]);

  useEffect(() => {
    setChartSelectedLotId(null);
    setSelectedArrivalDate(null);
  }, [highlightLotId, highlightMaterialId, filters.plant]);

  const plantScope = filters.plant;
  const capacityHours = bundle.meta.plant_iqc_capacity_hours[plantScope];
  const detailFiltered = hasDetailFilters(filters);

  const queueByLotId = useMemo(() => {
    const map: Record<string, EnrichedIqcQueueRow> = {};
    for (const lot of bundle.iqc_triage_view.queue_items) {
      map[lot.iqc_lot_id] = lot;
    }
    return map;
  }, [bundle.iqc_triage_view.queue_items]);

  const baseQueueRows = useMemo(() => {
    return bundle.iqc_triage_view.queue_items.filter((lot) =>
      matchesGlobalFilters(lot, filters, {
        materialIndex: bundle.material_360_index,
      }),
    );
  }, [bundle.iqc_triage_view.queue_items, bundle.material_360_index, filters]);

  const effectiveQueueRows = useMemo(() => {
    return baseQueueRows.filter((lot) => {
      if (selectedArrivalDate && lot.arrival_date !== selectedArrivalDate) {
        return false;
      }
      if (chartSelectedLotId && lot.iqc_lot_id !== chartSelectedLotId) {
        return false;
      }
      return true;
    });
  }, [baseQueueRows, selectedArrivalDate, chartSelectedLotId]);

  const hasVisualCross = Boolean(selectedArrivalDate || chartSelectedLotId);

  const baseAnalytics = useMemo(
    () =>
      computeIqcLiveAnalytics(
        bundle,
        baseQueueRows,
        plantScope,
        detailFiltered,
      ),
    [bundle, baseQueueRows, plantScope, detailFiltered],
  );

  const kpiAnalytics = useMemo(
    () =>
      computeIqcLiveAnalytics(
        bundle,
        effectiveQueueRows,
        plantScope,
        detailFiltered || hasVisualCross,
      ),
    [bundle, effectiveQueueRows, plantScope, detailFiltered, hasVisualCross],
  );

  const plantScopedTotals = useMemo(() => {
    const inPlant =
      plantScope === 'ALL'
        ? bundle.iqc_triage_view.queue_items
        : bundle.iqc_triage_view.queue_items.filter(
            (lot) => lot.plant_code === plantScope,
          );
    const openCount = inPlant.filter(
      (l) => l.queue_status === 'WAITING' || l.queue_status === 'IN_PROGRESS',
    ).length;
    return { openCount, allCount: inPlant.length };
  }, [bundle.iqc_triage_view.queue_items, plantScope]);

  const summary = kpiAnalytics.summary;
  const effectiveHighlightLotId = chartSelectedLotId ?? highlightLotId;
  const waitSavedHours = Math.max(
    0,
    summary.fifo_p0p1_avg_wait_hours - summary.smart_p0p1_avg_wait_hours,
  );

  const crossLabels = useMemo(() => {
    const arr: string[] = [];
    if (selectedArrivalDate) arr.push(`到廠日期：${selectedArrivalDate}`);
    if (chartSelectedLotId) {
      const lot = queueByLotId[chartSelectedLotId];
      arr.push(
        `檢驗批次：${chartSelectedLotId}${lot ? ` (${lot.material_code})` : ''}`,
      );
    }
    return arr;
  }, [selectedArrivalDate, chartSelectedLotId, queueByLotId]);

  const clearCross = () => {
    setSelectedArrivalDate(null);
    setChartSelectedLotId(null);
  };

  return (
    <div className="space-y-3">
      <CrossFilterStrip labels={crossLabels} onClear={clearCross} />

      {/* Row 1: 4 Clean KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiStatCard
          label="未結案待檢批數與負荷"
          value={summary.open_lot_count}
          unit="批"
          accent={summary.load_ratio_pct >= 150 ? 'crimson' : 'blue'}
          trendBadge={`負荷 ${formatPct(summary.load_ratio_pct)}`}
          sublabel={`積壓 ${formatHours(summary.total_backlog_hours)} / 日產能 ${formatHours(summary.daily_capacity_hours)}`}
        />

        <KpiStatCard
          label="模擬斷線工單數（FIFO → 智慧）"
          value={`${summary.fifo_line_downs} → ${summary.smart_line_downs}`}
          unit="工單"
          accent="teal"
          trendBadge={`避免 ${summary.line_downs_prevented} 筆`}
          sublabel={`P0 緊急批 ${summary.p0_emergency_lot_count} 批 · 點擊切換佇列模式`}
          onClick={() =>
            setScheduleMode((m) => (m === 'SMART' ? 'FIFO' : 'SMART'))
          }
        />

        <KpiStatCard
          label="P0/P1 急料平均等待縮減"
          value={`-${summary.p0p1_wait_reduction_pct.toFixed(1)}%`}
          accent="blue"
          trendBadge={`省 ${formatHours(waitSavedHours)}`}
          sublabel={`FIFO ${formatHours(summary.fifo_p0p1_avg_wait_hours)} → 智慧 ${formatHours(summary.smart_p0p1_avg_wait_hours)}`}
        />

        <KpiStatCard
          label="首日放行批數 / 最長等待"
          value={`${summary.fifo_day1_released_lots} → ${summary.smart_day1_released_lots}`}
          unit="批"
          accent="slate"
          trendBadge={formatPct(summary.day1_throughput_lift_pct, 0, true)}
          sublabel={`智慧最長等待 ${formatDays(summary.smart_max_wait_days)}（含老化保護）`}
        />
      </div>

      {/* Row 2: 14-Day Load Chart + FIFO vs SMART Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <div className="xl:col-span-7 flex flex-col">
          <DailyIqcLoadChart
            data={baseAnalytics.dailyLoad}
            plantScope={plantScope}
            capacityHours={capacityHours}
            selectedDate={selectedArrivalDate}
            onToggleDate={(date) =>
              setSelectedArrivalDate((prev) => (prev === date ? null : date))
            }
          />
        </div>
        <div className="xl:col-span-5 flex flex-col">
          <UrgentComparisonChart
            items={baseAnalytics.urgentComparison}
            queueByLotId={queueByLotId}
            selectedLotId={chartSelectedLotId}
            onToggleLot={(lotId) =>
              setChartSelectedLotId((prev) => (prev === lotId ? null : lotId))
            }
          />
        </div>
      </div>

      {/* Row 3: Interactive Queue Table */}
      <IqcQueueTable
        rows={effectiveQueueRows}
        totalUnfilteredOpenCount={plantScopedTotals.openCount}
        totalUnfilteredAllCount={plantScopedTotals.allCount}
        plantScope={plantScope}
        scheduleMode={scheduleMode}
        onChangeScheduleMode={setScheduleMode}
        resetNonce={resetNonce}
        highlightLotId={effectiveHighlightLotId}
        highlightMaterialId={highlightMaterialId}
        onSelectMaterial={onSelectMaterial}
        onOpenWatchpoints={(lot) => setActiveWatchpointLot(lot)}
        onResetGlobalFilters={onResetFilters}
      />

      <WatchpointModal
        lot={activeWatchpointLot}
        onClose={() => setActiveWatchpointLot(null)}
        onSelectMaterial={onSelectMaterial}
        onViewReworkHistory={(materialId) =>
          onNavigateTab('rework_analytics', { highlightMaterialId: materialId })
        }
      />
    </div>
  );
}
