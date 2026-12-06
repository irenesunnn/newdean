import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  ArrowDown,
  ArrowUp,
  BellRing,
  CheckCircle2,
  ClipboardList,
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
  DataBarCell,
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
  'P3_LOW',
];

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
      P3_LOW: 0,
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
          const rankA =
            (isPlantSpecific ? a.smart_plant_rank : a.smart_rank) ?? 9999;
          const rankB =
            (isPlantSpecific ? b.smart_plant_rank : b.smart_rank) ?? 9999;
          if (rankA !== rankB) return rankA - rankB;
          return b.urgency_score - a.urgency_score;
        }
        const rankA =
          (isPlantSpecific ? a.fifo_plant_rank : a.fifo_rank) ?? 9999;
        const rankB =
          (isPlantSpecific ? b.fifo_plant_rank : b.fifo_rank) ?? 9999;
        if (rankA !== rankB) return rankA - rankB;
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
    const totalHours = displayedRows.reduce(
      (s, r) => s + r.est_inspection_hours,
      0,
    );
    const avgUrgency =
      displayedRows.length > 0
        ? displayedRows.reduce((s, r) => s + r.urgency_score, 0) /
          displayedRows.length
        : 0;
    const maxHours = displayedRows.reduce(
      (m, r) => Math.max(m, r.est_inspection_hours),
      1,
    );
    return {
      openCount: openOnly.length,
      fifoLd,
      smartLd,
      rescued,
      totalHours,
      avgUrgency,
      maxHours,
    };
  }, [displayedRows]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `dalong_iqc_queue_${scheduleMode.toLowerCase()}_2026-05-13.csv`,
      [
        '排程模式',
        '廠內順位',
        '優先級',
        '急用總分',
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
        r.urgency_score,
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
      title="IQC 急料搶救與雙軌排檢佇列"
      subtitle="即時切換 SMART 急用度排檢 vs 原始 FIFO 先到先檢，對比順位、完工時刻、斷線攔截與歷史重工防呆"
      noPadding
      action={
        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            className="inline-flex border border-[#D1D5DB] rounded-[2px] overflow-hidden text-[11px]"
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
                  ? 'bg-[#118DFF] text-white'
                  : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              <Zap className="h-3 w-3 shrink-0" />
              SMART 智慧急排
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scheduleMode === 'FIFO'}
              onClick={() => onChangeScheduleMode('FIFO')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-bold transition-colors ${
                scheduleMode === 'FIFO'
                  ? 'bg-[#C83232] text-white'
                  : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              <ClipboardList className="h-3 w-3 shrink-0" />
              原始 FIFO 排隊
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={displayedRows.length === 0}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] disabled:opacity-40 text-[#374151] px-2 py-1 text-[11px] font-semibold"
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
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488] shrink-0" />
            <strong>SMART 模擬中：</strong>
            <span>
              依「Tier 0 斷線插隊 → 5 因子急用分 → WSPT 效率」排序，目前清單解救{' '}
              <strong className="font-mono text-[#065F46]">
                {summaryTotals.rescued} 筆
              </strong>{' '}
              斷線風險（剩餘斷線{' '}
              <strong className="font-mono">{summaryTotals.smartLd} 筆</strong>）。
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            <AlertOctagon className="h-3.5 w-3.5 text-[#C83232] shrink-0" />
            <strong>原始 FIFO 模擬中：</strong>
            <span>
              先到先檢致週二非急用大批量全檢佔光產能，目前清單有{' '}
              <strong className="font-mono">{summaryTotals.fifoLd} 筆</strong>{' '}
              急料逾期釀成產線斷線！
            </span>
          </div>
        )}
        <span className="font-mono text-[10.5px] opacity-85">
          模擬基準 T₀：2026-05-13 13:00
        </span>
      </div>

      {/* Sub-filter Controls */}
      <div className="px-3 py-2 bg-[#F9FAFB] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex border border-[#D1D5DB] rounded-[2px] overflow-hidden text-[11px]">
            <button
              type="button"
              onClick={() => setShowCompleted(false)}
              className={`px-2 py-0.5 font-semibold tabular-nums ${
                !showCompleted
                  ? 'bg-[#1F2937] text-white'
                  : 'bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              未結案 ({openCountInFiltered}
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
                  ? 'bg-[#1F2937] text-white'
                  : 'bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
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
                ? 'bg-[#118DFF] text-white border-[#118DFF]'
                : 'bg-white text-[#4B5563] border-[#D1D5DB] hover:border-[#118DFF]'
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
                    ? 'bg-[#118DFF] text-white border-[#118DFF]'
                    : 'bg-white text-[#4B5563] border-[#D1D5DB] hover:border-[#118DFF]'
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
              ? 'bg-[#D97706] text-white border-[#D97706]'
              : 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] hover:bg-[#FDE68A]'
          }`}
        >
          <BellRing className="h-3 w-3" />
          含重工防呆 ({watchpointMatchCount})
        </button>
      </div>

      {displayedRows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="查無符合條件的 IQC 檢驗批次"
            description="請放寬優先級條件、切換含已結案或重置全域切片。"
            action={
              <div className="flex items-center gap-2">
                {(selectedBand !== 'ALL' || watchpointOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBand('ALL');
                      setWatchpointOnly(false);
                    }}
                    className="rounded-[2px] bg-[#118DFF] text-white px-3 py-1 text-[11px] font-semibold"
                  >
                    清除佇列篩選
                  </button>
                )}
                {onResetGlobalFilters && (
                  <button
                    type="button"
                    onClick={onResetGlobalFilters}
                    className="rounded-[2px] border border-[#D1D5DB] bg-white text-[#374151] px-3 py-1 text-[11px] font-semibold"
                  >
                    重設全域篩選
                  </button>
                )}
              </div>
            }
          />
        </div>
      ) : (
        <div className="overflow-auto max-h-[420px]">
          <table className="rpt-table min-w-[1140px]">
            <thead>
              <tr>
                <th>{scheduleMode === 'SMART' ? 'SMART 順位' : 'FIFO 順位'}</th>
                <th>優先級</th>
                <th className="text-right">急用分</th>
                <th>批號 / 料號 / 供應商</th>
                <th>檢驗模式</th>
                <th className="text-right">工時 (hr)</th>
                <th>關聯工單 / 死線</th>
                <th className="text-right">等待 (FIFO→SMART)</th>
                <th>斷線判定</th>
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
                const urgencyColor =
                  row.urgency_score >= 85
                    ? '#C83232'
                    : row.urgency_score >= 65
                      ? '#D97706'
                      : '#118DFF';

                const urgencyTip = [
                  `急用總分：${row.urgency_score.toFixed(1)}`,
                  `斷線(40%): ${row.u_linedown} | 庫存(25%): ${row.u_inventory}`,
                  `風險(15%): ${row.u_risk} | 效率(10%): ${row.u_efficiency} | 老化(10%): ${row.u_aging.toFixed(1)}`,
                ].join('\n');

                return (
                  <tr
                    key={row.iqc_lot_id}
                    ref={(el) => {
                      rowRefs.current[row.iqc_lot_id] = el;
                    }}
                    className={
                      isHighlighted
                        ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#118DFF]'
                        : fifoDanger
                          ? '!bg-[#FEE2E2]/65'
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
                                  ? 'text-[#118DFF]'
                                  : fifoDanger
                                    ? 'text-[#C83232]'
                                    : 'text-[#1F2937]'
                              }`}
                            >
                              #{activePlantRank}
                            </strong>
                            <span className="text-[10px] text-[#6B7280]">
                              {isPlantSpecific
                                ? '廠內'
                                : PLANT_META[row.plant_code].shortLabel}
                            </span>
                          </div>
                          {plantRankGain !== 0 && (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-[2px] px-1 py-0 text-[9.5px] font-mono font-bold ${
                                scheduleMode === 'SMART'
                                  ? plantRankGain > 0
                                    ? 'bg-[#D1FAE5] text-[#065F46]'
                                    : 'bg-[#F3F4F6] text-[#6B7280]'
                                  : plantRankGain > 0
                                    ? 'bg-[#FEE2E2] text-[#991B1B]'
                                    : 'bg-[#F3F4F6] text-[#6B7280]'
                              }`}
                            >
                              {scheduleMode === 'SMART' ? (
                                plantRankGain > 0 ? (
                                  <>
                                    <ArrowUp className="h-2.5 w-2.5" />
                                    提前{plantRankGain}
                                  </>
                                ) : (
                                  <>
                                    <ArrowDown className="h-2.5 w-2.5" />
                                    順延{Math.abs(plantRankGain)}
                                  </>
                                )
                              ) : plantRankGain > 0 ? (
                                `原落後${plantRankGain}`
                              ) : (
                                `佔前${Math.abs(plantRankGain)}`
                              )}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span
                          className={`rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold ${queueMeta.bgClass} ${queueMeta.textClass} ${queueMeta.borderClass}`}
                        >
                          {queueMeta.shortLabel}
                        </span>
                      )}
                    </td>

                    {/* Priority Band */}
                    <td className="whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <PriorityBadge band={row.priority_band} compact />
                        {row.is_line_down_override && open && (
                          <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1 py-0 text-[9.5px] font-bold">
                            Tier 0 插隊
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Urgency Score with Data Bar */}
                    <td className="text-right" title={urgencyTip}>
                      <DataBarCell
                        value={row.urgency_score}
                        maxValue={100}
                        barColor={urgencyColor}
                        label={row.urgency_score.toFixed(1)}
                      />
                    </td>

                    {/* Lot / Material / Supplier */}
                    <td className="max-w-[260px]">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="font-mono font-bold text-[#1F2937]">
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
                          className="inline-flex items-center gap-0.5 font-mono font-bold text-[#1E40AF] hover:text-[#118DFF] hover:underline shrink-0"
                        >
                          {row.material_code}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </button>
                        <span className="text-[#4B5563] truncate">
                          {row.material_name}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#6B7280] tabular-nums">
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
                      <div className="text-[10px] text-[#6B7280] font-mono mt-0.5">
                        抽 {row.sample_size} 件
                      </div>
                      {row.skip_lot_revoked_flag && (
                        <div className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-[#991B1B] mt-0.5">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          撤銷跳批
                        </div>
                      )}
                    </td>

                    {/* Inspection Hours with Data Bar */}
                    <td className="text-right">
                      <DataBarCell
                        value={row.est_inspection_hours}
                        maxValue={summaryTotals.maxHours}
                        barColor="#475569"
                        label={formatHours(row.est_inspection_hours)}
                      />
                    </td>

                    {/* Linked WO */}
                    <td className="whitespace-nowrap">
                      {row.linked_wo_id ? (
                        <div>
                          <div className="font-mono font-bold text-[#1F2937]">
                            {row.linked_wo_id}
                            {row.linked_wo_sku_code && (
                              <span className="ml-1 text-[10px] font-normal text-[#4B5563]">
                                ({row.linked_wo_sku_code})
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-[#6B7280]">
                            死線{' '}
                            {formatDateTime(
                              row.linked_wo_deadline_datetime,
                              'short',
                            )}
                          </div>
                          <div
                            className={`text-[10px] font-mono font-bold ${
                              row.days_to_line_down <= 0
                                ? 'text-[#C83232]'
                                : row.days_to_line_down <= 2
                                  ? 'text-[#D97706]'
                                  : 'text-[#6B7280]'
                            }`}
                          >
                            距斷線 {formatDays(row.days_to_line_down)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-[#9CA3AF]">
                          常規補貨 ({formatDays(row.days_to_line_down)})
                        </span>
                      )}
                    </td>

                    {/* Wait Hours FIFO -> SMART */}
                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      {open ? (
                        <div>
                          <div>
                            <span className="text-[#6B7280]">
                              {(row.fifo_wait_hours ?? 0).toFixed(0)}h →{' '}
                            </span>
                            <strong
                              className={
                                smartRescued
                                  ? 'text-[#0D9488]'
                                  : fifoDanger
                                    ? 'text-[#C83232]'
                                    : 'text-[#1F2937]'
                              }
                            >
                              {(row.smart_wait_hours ?? 0).toFixed(1)}h
                            </strong>
                          </div>
                          <div className="text-[10px] text-[#6B7280]">
                            完檢{' '}
                            {formatDateTime(
                              scheduleMode === 'SMART'
                                ? row.smart_est_complete_datetime
                                : row.fifo_est_complete_datetime,
                              'short',
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-[#6B7280]">
                          結案 {formatDateTime(row.actual_completed_datetime, 'short')}
                        </span>
                      )}
                    </td>

                    {/* Line-Down Verdict */}
                    <td className="whitespace-nowrap">
                      {!open ? (
                        <span className="text-[10.5px] text-[#9CA3AF]">已結案</span>
                      ) : scheduleMode === 'FIFO' ? (
                        fifoLineDown ? (
                          <span className="inline-block rounded-[2px] bg-[#C83232] text-white px-1.5 py-0.5 text-[10.5px] font-bold">
                            會釀斷線
                          </span>
                        ) : (
                          <span className="inline-block rounded-[2px] bg-[#E5E7EB] text-[#374151] px-1.5 py-0.5 text-[10.5px]">
                            安全
                          </span>
                        )
                      ) : smartLineDown ? (
                        <span className="inline-block rounded-[2px] bg-[#C83232] text-white px-1.5 py-0.5 text-[10.5px] font-bold">
                          仍會斷線
                        </span>
                      ) : smartRescued ? (
                        <span className="inline-block rounded-[2px] bg-[#D1FAE5] text-[#065F46] border border-[#A7F3D0] px-1.5 py-0.5 text-[10.5px] font-bold">
                          FIFO斷→免斷線
                        </span>
                      ) : (
                        <span className="inline-block rounded-[2px] bg-[#F3F4F6] text-[#4B5563] px-1.5 py-0.5 text-[10.5px]">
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
                          className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#FCD34D] text-[#92400E] px-2 py-0.5 text-[10.5px] font-bold transition-colors"
                          title="開啟歷史重工防呆警示清單"
                        >
                          <BellRing className="h-3 w-3 shrink-0" />
                          {row.rework_watchpoint_count} 條
                        </button>
                      ) : (
                        <span className="text-[10.5px] text-[#9CA3AF]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>合計 / 平均（{displayedRows.length} 批）</td>
                <td className="text-right font-mono tabular-nums">
                  均 {summaryTotals.avgUrgency.toFixed(1)}
                </td>
                <td colSpan={2} className="text-[10.5px] font-normal text-[#4B5563]">
                  未結案 {summaryTotals.openCount} 批
                </td>
                <td className="text-right font-mono tabular-nums">
                  {formatHours(summaryTotals.totalHours)}
                </td>
                <td colSpan={4} className="text-right font-mono text-[11px]">
                  FIFO 斷線 {summaryTotals.fifoLd} → SMART 斷線{' '}
                  {summaryTotals.smartLd}（解救 {summaryTotals.rescued} 筆）
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </SectionCard>
  );
}
