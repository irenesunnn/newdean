import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowDown,
  ArrowUp,
  BellRing,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import type {
  EnrichedIqcQueueRow,
  PlantScopeFilter,
  PriorityBand,
} from '../../../types/dashboard';
import { exportRowsToCsv } from '../../../utils/csvExport';
import {
  INSPECTION_TYPE_META,
  PLANT_META,
  PRIORITY_BAND_META,
  QUEUE_STATUS_META,
  formatDateTime,
  formatDays,
  formatHours,
  formatNumber,
} from '../../../utils/formatters';
import {
  EmptyState,
  PlantBadge,
  PriorityBadge,
  SectionCard,
  SterilizationBadge,
} from '../../shared/UiPrimitives';

export type ScheduleMode = 'SMART' | 'FIFO';

interface IqcQueueTableProps {
  rows: EnrichedIqcQueueRow[];
  totalUnfilteredOpenCount: number;
  totalUnfilteredAllCount: number;
  plantScope: PlantScopeFilter;
  scheduleMode: ScheduleMode;
  onChangeScheduleMode: (mode: ScheduleMode) => void;
  resetNonce: number;
  highlightLotId?: string | null;
  highlightMaterialId?: string | null;
  onSelectMaterial: (materialId: string) => void;
  onOpenWatchpoints: (lot: EnrichedIqcQueueRow) => void;
  onResetGlobalFilters?: () => void;
}

const PRIORITY_FILTER_ORDER: PriorityBand[] = [
  'P0_EMERGENCY',
  'P1_HIGH',
  'P2_NORMAL',
];

const BAND_RANK: Record<PriorityBand, number> = {
  P0_EMERGENCY: 0,
  P1_HIGH: 1,
  P2_NORMAL: 2,
};

function isOpenStatus(status: EnrichedIqcQueueRow['queue_status']): boolean {
  return status === 'WAITING' || status === 'IN_PROGRESS';
}

export function IqcQueueTable({
  rows,
  totalUnfilteredOpenCount,
  totalUnfilteredAllCount,
  plantScope,
  scheduleMode,
  onChangeScheduleMode,
  resetNonce,
  highlightLotId,
  highlightMaterialId,
  onSelectMaterial,
  onOpenWatchpoints,
  onResetGlobalFilters,
}: IqcQueueTableProps) {
  const [showCompleted, setShowCompleted] = useState(false);
  const [selectedBand, setSelectedBand] = useState<PriorityBand | 'ALL'>('ALL');
  const [watchpointOnly, setWatchpointOnly] = useState(false);

  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  useEffect(() => {
    setShowCompleted(false);
    setSelectedBand('ALL');
    setWatchpointOnly(false);
  }, [resetNonce]);

  useEffect(() => {
    if (!highlightLotId && !highlightMaterialId) return;

    const target = rows.find(
      (r) =>
        (highlightLotId && r.iqc_lot_id === highlightLotId) ||
        (!highlightLotId &&
          highlightMaterialId &&
          r.material_id === highlightMaterialId),
    );
    if (!target) return;

    if (!isOpenStatus(target.queue_status)) {
      setShowCompleted(true);
    }
    setSelectedBand('ALL');
    setWatchpointOnly(false);

    const timer = window.setTimeout(() => {
      const el = rowRefs.current[target.iqc_lot_id];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [highlightLotId, highlightMaterialId, rows]);

  const scopedStatusRows = useMemo(() => {
    return showCompleted
      ? rows
      : rows.filter((r) => isOpenStatus(r.queue_status));
  }, [rows, showCompleted]);

  const bandCounts = useMemo(() => {
    const counts: Record<PriorityBand | 'ALL', number> = {
      ALL: scopedStatusRows.length,
      P0_EMERGENCY: 0,
      P1_HIGH: 0,
      P2_NORMAL: 0,
    };
    for (const r of scopedStatusRows) {
      counts[r.priority_band] += 1;
    }
    return counts;
  }, [scopedStatusRows]);

  const watchpointMatchCount = useMemo(
    () => scopedStatusRows.filter((r) => r.rework_watchpoint_count > 0).length,
    [scopedStatusRows],
  );

  const openCountInFiltered = useMemo(
    () => rows.filter((r) => isOpenStatus(r.queue_status)).length,
    [rows],
  );

  const displayedRows = useMemo(() => {
    const filtered = scopedStatusRows.filter((r) => {
      if (selectedBand !== 'ALL' && r.priority_band !== selectedBand)
        return false;
      if (watchpointOnly && r.rework_watchpoint_count <= 0) return false;
      return true;
    });

    const isPlantSpecific = plantScope !== 'ALL';

    return [...filtered].sort((a, b) => {
      const aOpen = isOpenStatus(a.queue_status);
      const bOpen = isOpenStatus(b.queue_status);
      if (aOpen !== bOpen) return aOpen ? -1 : 1;

      if (aOpen && bOpen) {
        if (scheduleMode === 'SMART') {
          if (isPlantSpecific) {
            const rankA = a.smart_plant_rank ?? 9999;
            const rankB = b.smart_plant_rank ?? 9999;
            if (rankA !== rankB) return rankA - rankB;
          } else {
            if (a.aging_guard_triggered !== b.aging_guard_triggered) {
              return a.aging_guard_triggered ? -1 : 1;
            }
            const bandDiff =
              BAND_RANK[a.priority_band] - BAND_RANK[b.priority_band];
            if (bandDiff !== 0) return bandDiff;
            if (a.days_to_line_down !== b.days_to_line_down) {
              return a.days_to_line_down - b.days_to_line_down;
            }
            if (a.est_inspection_hours !== b.est_inspection_hours) {
              return a.est_inspection_hours - b.est_inspection_hours;
            }
          }
          return (a.smart_plant_rank ?? 9999) - (b.smart_plant_rank ?? 9999);
        }

        if (isPlantSpecific) {
          const rankA = a.fifo_plant_rank ?? 9999;
          const rankB = b.fifo_plant_rank ?? 9999;
          if (rankA !== rankB) return rankA - rankB;
        }
        return a.arrival_datetime.localeCompare(b.arrival_datetime);
      }

      return (b.actual_completed_datetime ?? b.arrival_datetime).localeCompare(
        a.actual_completed_datetime ?? a.arrival_datetime,
      );
    });
  }, [scopedStatusRows, selectedBand, watchpointOnly, scheduleMode, plantScope]);

  const summaryTotals = useMemo(() => {
    const openOnly = displayedRows.filter((r) => isOpenStatus(r.queue_status));
    const fifoLd = openOnly.filter(
      (r) => r.fifo_causes_line_down === true,
    ).length;
    const smartLd = openOnly.filter(
      (r) => r.smart_causes_line_down === true,
    ).length;
    const rescued = openOnly.filter(
      (r) =>
        r.fifo_causes_line_down === true && r.smart_causes_line_down === false,
    ).length;
    return { openCount: openOnly.length, fifoLd, smartLd, rescued };
  }, [displayedRows]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `dalong_iqc_queue_${scheduleMode.toLowerCase()}_2026-05-13.csv`,
      [
        '排程模式',
        '廠內順位',
        '優先級',
        '排程依據',
        'IQC批號',
        '廠區',
        '料號',
        '品名',
        '供應商',
        '檢驗法',
        '檢驗工時(hr)',
        '關聯工單',
        '距斷線(天)',
        'FIFO等待(hr)',
        'SMART等待(hr)',
        'FIFO斷線',
        'SMART斷線',
        '重工防呆數',
      ],
      displayedRows.map((r) => [
        scheduleMode,
        scheduleMode === 'SMART'
          ? (r.smart_plant_rank ?? '')
          : (r.fifo_plant_rank ?? ''),
        PRIORITY_BAND_META[r.priority_band].shortLabel,
        r.dispatch_rule_reason,
        r.iqc_lot_id,
        PLANT_META[r.plant_code].shortLabel,
        r.material_code,
        r.material_name,
        r.supplier_name,
        INSPECTION_TYPE_META[r.inspection_type].shortLabel,
        r.est_inspection_hours,
        r.linked_wo_id ?? '',
        r.days_to_line_down,
        r.fifo_wait_hours ?? '',
        r.smart_wait_hours ?? '',
        r.fifo_causes_line_down ? 'YES' : 'NO',
        r.smart_causes_line_down ? 'YES' : 'NO',
        r.rework_watchpoint_count,
      ]),
    );
  };

  const isPlantSpecific = plantScope !== 'ALL';

  return (
    <SectionCard
      title="IQC 排檢佇列（智慧分流 EDD+SPT vs 原始 FIFO）"
      noPadding
      action={
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex border border-[#CBD5E1] rounded-[2px] overflow-hidden text-[11px]"
            role="tablist"
            aria-label="IQC 排檢模式切換"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scheduleMode === 'SMART'}
              onClick={() => onChangeScheduleMode('SMART')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-bold transition-colors ${
                scheduleMode === 'SMART'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              <Zap className="h-3 w-3 shrink-0" />
              智慧排檢 (EDD+SPT)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scheduleMode === 'FIFO'}
              onClick={() => onChangeScheduleMode('FIFO')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-bold transition-colors ${
                scheduleMode === 'FIFO'
                  ? 'bg-[#B91C1C] text-white'
                  : 'bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              <ClipboardList className="h-3 w-3 shrink-0" />
              原始先到先檢 (FIFO)
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={displayedRows.length === 0}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-[#334155] px-2.5 py-1 text-[11px] font-semibold"
          >
            <Download className="h-3 w-3" />
            匯出 CSV
          </button>
        </div>
      }
    >
      {/* Mode Status Bar */}
      <div
        className={`px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-[11.5px] ${
          scheduleMode === 'SMART'
            ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
            : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
        }`}
      >
        {scheduleMode === 'SMART' ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
            <strong>智慧分流模式：</strong>
            <span>
              依「老化保護 ≥5天 → P0 緊急 (EDD→SPT) → P1 急迫 (EDD→SPT) → P2 一般 (SPT→FIFO)」排序，此清單模擬避免{' '}
              <strong className="font-mono text-[#0F766E]">
                {summaryTotals.rescued} 筆
              </strong>{' '}
              斷線風險（剩餘斷線{' '}
              <strong className="font-mono">{summaryTotals.smartLd} 筆</strong>）。
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            <AlertOctagon className="h-3.5 w-3.5 text-[#B91C1C] shrink-0" />
            <strong>原始 FIFO 模式：</strong>
            <span>
              依到廠先後排隊，此清單模擬有{' '}
              <strong className="font-mono">{summaryTotals.fifoLd} 筆</strong>{' '}
              急料逾期導致工單斷線。
            </span>
          </div>
        )}
        <span className="font-mono text-[10.5px] opacity-80">
          模擬基準：2026-05-13 13:00
        </span>
      </div>

      {/* Sub-filter Controls */}
      <div className="px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex border border-[#CBD5E1] rounded-[2px] overflow-hidden text-[11px]">
            <button
              type="button"
              onClick={() => setShowCompleted(false)}
              className={`px-2 py-0.5 font-semibold tabular-nums ${
                !showCompleted
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              待檢 ({openCountInFiltered}
              {openCountInFiltered !== totalUnfilteredOpenCount
                ? `/${totalUnfilteredOpenCount}`
                : ''}
              )
            </button>
            <button
              type="button"
              onClick={() => setShowCompleted(true)}
              className={`px-2 py-0.5 font-semibold tabular-nums ${
                showCompleted
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              含已結案 ({rows.length}
              {rows.length !== totalUnfilteredAllCount
                ? `/${totalUnfilteredAllCount}`
                : ''}
              )
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSelectedBand('ALL')}
            className={`rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
              selectedBand === 'ALL'
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#1D4ED8]'
            }`}
          >
            全部 ({bandCounts.ALL})
          </button>
          {PRIORITY_FILTER_ORDER.map((band) => {
            const meta = PRIORITY_BAND_META[band];
            const active = selectedBand === band;
            return (
              <button
                key={band}
                type="button"
                onClick={() => setSelectedBand(active ? 'ALL' : band)}
                className={`rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  active
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#1D4ED8]'
                }`}
              >
                {meta.shortLabel} ({bandCounts[band]})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setWatchpointOnly((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${
            watchpointOnly
              ? 'bg-[#B45309] text-white border-[#B45309]'
              : 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] hover:bg-[#FDE68A]'
          }`}
        >
          <BellRing className="h-3 w-3" />
          含防呆警示 ({watchpointMatchCount})
        </button>
      </div>

      {displayedRows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="查無符合條件的 IQC 檢驗批次"
            description="請調整優先級篩選、切換「含已結案」或重設全域篩選。"
            action={
              <div className="flex items-center gap-2">
                {(selectedBand !== 'ALL' || watchpointOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBand('ALL');
                      setWatchpointOnly(false);
                    }}
                    className="rounded-[2px] bg-[#1D4ED8] text-white px-3 py-1 text-[11px] font-semibold"
                  >
                    清除佇列篩選
                  </button>
                )}
                {onResetGlobalFilters && (
                  <button
                    type="button"
                    onClick={onResetGlobalFilters}
                    className="rounded-[2px] border border-[#CBD5E1] bg-white text-[#334155] px-3 py-1 text-[11px] font-semibold"
                  >
                    重設全域篩選
                  </button>
                )}
              </div>
            }
          />
        </div>
      ) : (
        <div className="overflow-auto max-h-[440px]">
          <table className="rpt-table min-w-[1080px]">
            <thead>
              <tr>
                <th>{scheduleMode === 'SMART' ? '智慧順位' : 'FIFO 順位'}</th>
                <th>優先級 / 排程依據</th>
                <th>批號 / 料號 / 供應商</th>
                <th>檢驗模式</th>
                <th className="text-right">工時</th>
                <th>關聯工單 / 距斷線</th>
                <th className="text-right">等待 (FIFO→智慧)</th>
                <th>模擬結果</th>
                <th className="text-center">防呆警示</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.map((row) => {
                const open = isOpenStatus(row.queue_status);
                const isHighlighted =
                  (highlightLotId != null && row.iqc_lot_id === highlightLotId) ||
                  (highlightLotId == null &&
                    highlightMaterialId != null &&
                    row.material_id === highlightMaterialId);

                const activePlantRank =
                  scheduleMode === 'SMART'
                    ? row.smart_plant_rank
                    : row.fifo_plant_rank;
                const plantRankGain =
                  row.fifo_plant_rank != null && row.smart_plant_rank != null
                    ? row.fifo_plant_rank - row.smart_plant_rank
                    : 0;

                const fifoLineDown = row.fifo_causes_line_down === true;
                const smartLineDown = row.smart_causes_line_down === true;
                const smartRescued = open && fifoLineDown && !smartLineDown;
                const fifoDanger =
                  open && scheduleMode === 'FIFO' && fifoLineDown;

                const inspMeta = INSPECTION_TYPE_META[row.inspection_type];
                const queueMeta = QUEUE_STATUS_META[row.queue_status];

                return (
                  <tr
                    key={row.iqc_lot_id}
                    ref={(el) => {
                      rowRefs.current[row.iqc_lot_id] = el;
                    }}
                    className={
                      isHighlighted
                        ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#1D4ED8]'
                        : fifoDanger
                          ? '!bg-[#FEE2E2]/60'
                          : ''
                    }
                  >
                    {/* Rank */}
                    <td className="whitespace-nowrap">
                      {open && activePlantRank != null ? (
                        <div>
                          <div className="flex items-baseline gap-1 font-mono">
                            <strong
                              className={`text-[13px] ${
                                scheduleMode === 'SMART' && activePlantRank <= 3
                                  ? 'text-[#1D4ED8]'
                                  : fifoDanger
                                    ? 'text-[#B91C1C]'
                                    : 'text-[#0F172A]'
                              }`}
                            >
                              #{activePlantRank}
                            </strong>
                            <span className="text-[10.5px] text-[#64748B]">
                              {isPlantSpecific
                                ? '廠內'
                                : PLANT_META[row.plant_code].shortLabel}
                            </span>
                          </div>
                          {plantRankGain !== 0 && (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-[2px] px-1 py-0 text-[10px] font-mono font-bold ${
                                scheduleMode === 'SMART'
                                  ? plantRankGain > 0
                                    ? 'bg-[#D1FAE5] text-[#065F46]'
                                    : 'bg-[#F1F5F9] text-[#64748B]'
                                  : plantRankGain > 0
                                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                                    : 'bg-[#F1F5F9] text-[#64748B]'
                              }`}
                            >
                              {scheduleMode === 'SMART' ? (
                                plantRankGain > 0 ? (
                                  <>
                                    <ArrowUp className="h-2.5 w-2.5" />
                                    提前 {plantRankGain}
                                  </>
                                ) : (
                                  <>
                                    <ArrowDown className="h-2.5 w-2.5" />
                                    順延 {Math.abs(plantRankGain)}
                                  </>
                                )
                              ) : plantRankGain > 0 ? (
                                `原落後 ${plantRankGain}`
                              ) : (
                                `佔前 ${Math.abs(plantRankGain)}`
                              )}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span
                          className={`rounded-[2px] border px-1.5 py-0.5 text-[10.5px] font-bold ${queueMeta.bgClass} ${queueMeta.textClass} ${queueMeta.borderClass}`}
                        >
                          {queueMeta.shortLabel}
                        </span>
                      )}
                    </td>

                    {/* Priority Band & Transparent Dispatch Reason */}
                    <td className="max-w-[180px]">
                      <div className="flex flex-col items-start gap-1">
                        <PriorityBadge band={row.priority_band} compact />
                        {row.aging_guard_triggered && open && (
                          <span className="inline-flex items-center gap-0.5 rounded-[2px] bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] px-1 py-0 text-[10px] font-bold">
                            <Clock className="h-2.5 w-2.5" />
                            老化保護 ({row.waiting_days.toFixed(1)}d)
                          </span>
                        )}
                        <span className="text-[10.5px] text-[#475569] leading-snug">
                          {row.dispatch_rule_reason}
                        </span>
                      </div>
                    </td>

                    {/* Lot / Material / Supplier */}
                    <td className="max-w-[260px]">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="font-mono font-bold text-[#0F172A]">
                          {row.iqc_lot_id}
                        </span>
                        <PlantBadge plant={row.plant_code} compact />
                        <SterilizationBadge
                          value={row.sterilization_compatibility}
                          compact
                        />
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <button
                          type="button"
                          onClick={() => onSelectMaterial(row.material_id)}
                          className="inline-flex items-center gap-0.5 font-mono font-bold text-[#1D4ED8] hover:underline shrink-0"
                        >
                          {row.material_code}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </button>
                        <span className="text-[#334155] truncate">
                          {row.material_name}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[#64748B] tabular-nums">
                        {row.supplier_name.split(' ')[0]} · 到廠{' '}
                        {formatDateTime(row.arrival_datetime, 'short')} ·{' '}
                        {formatNumber(row.lot_qty)} {row.uom}
                      </div>
                    </td>

                    {/* Inspection Type */}
                    <td className="whitespace-nowrap">
                      <span
                        className={`inline-block rounded-[2px] border px-1.5 py-0.5 text-[10.5px] font-bold ${inspMeta.bgClass} ${inspMeta.textClass} ${inspMeta.borderClass}`}
                      >
                        {inspMeta.shortLabel}
                      </span>
                      <div className="text-[10.5px] text-[#64748B] font-mono mt-0.5">
                        抽 {row.sample_size} 件
                      </div>
                      {row.skip_lot_revoked_flag && (
                        <div className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#991B1B] mt-0.5">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          撤銷跳批
                        </div>
                      )}
                    </td>

                    {/* Inspection Hours */}
                    <td className="text-right font-mono tabular-nums font-semibold text-[#334155] whitespace-nowrap">
                      {formatHours(row.est_inspection_hours)}
                    </td>

                    {/* Linked WO */}
                    <td className="whitespace-nowrap">
                      {row.linked_wo_id ? (
                        <div>
                          <div className="font-mono font-bold text-[#0F172A]">
                            {row.linked_wo_id}
                            {row.linked_wo_sku_code && (
                              <span className="ml-1 text-[10.5px] font-normal text-[#475569]">
                                ({row.linked_wo_sku_code})
                              </span>
                            )}
                          </div>
                          <div
                            className={`text-[10.5px] font-mono font-bold ${
                              row.days_to_line_down <= 0
                                ? 'text-[#B91C1C]'
                                : row.days_to_line_down <= 2
                                  ? 'text-[#B45309]'
                                  : 'text-[#64748B]'
                            }`}
                          >
                            距斷線 {formatDays(row.days_to_line_down)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#64748B] font-mono">
                          常規補貨 ({formatDays(row.days_to_line_down)})
                        </span>
                      )}
                    </td>

                    {/* Wait Hours FIFO -> SMART */}
                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      {open ? (
                        <div>
                          <div>
                            <span className="text-[#64748B]">
                              {(row.fifo_wait_hours ?? 0).toFixed(0)}h →{' '}
                            </span>
                            <strong
                              className={
                                smartRescued
                                  ? 'text-[#0F766E]'
                                  : fifoDanger
                                    ? 'text-[#B91C1C]'
                                    : 'text-[#0F172A]'
                              }
                            >
                              {(row.smart_wait_hours ?? 0).toFixed(1)}h
                            </strong>
                          </div>
                          <div className="text-[10px] text-[#64748B]">
                            預計{' '}
                            {formatDateTime(
                              scheduleMode === 'SMART'
                                ? row.smart_est_complete_datetime
                                : row.fifo_est_complete_datetime,
                              'short',
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-[#64748B]">
                          結案{' '}
                          {formatDateTime(
                            row.actual_completed_datetime,
                            'short',
                          )}
                        </span>
                      )}
                    </td>

                    {/* Line-Down Verdict */}
                    <td className="whitespace-nowrap">
                      {!open ? (
                        <span className="text-[10.5px] text-[#94A3B8]">
                          已結案
                        </span>
                      ) : scheduleMode === 'FIFO' ? (
                        fifoLineDown ? (
                          <span className="inline-block rounded-[2px] bg-[#B91C1C] text-white px-1.5 py-0.5 text-[10.5px] font-bold">
                            模擬斷線
                          </span>
                        ) : (
                          <span className="inline-block rounded-[2px] bg-[#E2E8F0] text-[#334155] px-1.5 py-0.5 text-[10.5px]">
                            正常
                          </span>
                        )
                      ) : smartLineDown ? (
                        <span className="inline-block rounded-[2px] bg-[#B91C1C] text-white px-1.5 py-0.5 text-[10.5px] font-bold">
                          仍會斷線
                        </span>
                      ) : smartRescued ? (
                        <span className="inline-block rounded-[2px] bg-[#D1FAE5] text-[#065F46] border border-[#99F6E4] px-1.5 py-0.5 text-[10.5px] font-bold">
                          避免斷線
                        </span>
                      ) : (
                        <span className="inline-block rounded-[2px] bg-[#F1F5F9] text-[#475569] px-1.5 py-0.5 text-[10.5px]">
                          準時排檢
                        </span>
                      )}
                    </td>

                    {/* Watchpoint Bell Button */}
                    <td className="text-center whitespace-nowrap">
                      {row.rework_watchpoint_count > 0 ? (
                        <button
                          type="button"
                          onClick={() => onOpenWatchpoints(row)}
                          className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#FCD34D] text-[#92400E] px-2 py-0.5 text-[11px] font-bold transition-colors"
                        >
                          <BellRing className="h-3 w-3" />
                          {row.rework_watchpoint_count} 條
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}
