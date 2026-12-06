import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, ExternalLink, TrendingDown } from 'lucide-react';
import type {
  DailyHistoryPoint,
  DashboardBundle,
  GlobalFilterState,
} from '../../../types/dashboard';
import { matchesMaterial360Filters } from '../../../utils/filterEngine';
import {
  INVENTORY_STATUS_META,
  formatDays,
  formatNumber,
} from '../../../utils/formatters';
import {
  EmptyState,
  PlantBadge,
  RiskBadge,
  SectionCard,
  ShortageDiagnosisBadge,
  StatusBadge,
} from '../../shared/UiPrimitives';
import {
  INVENTORY_STATUS_PRIORITY,
  RISK_TIER_PRIORITY,
  TREND_SPOTLIGHT_PRESETS,
  formatShortDateLabel,
  sanitizeEventAnnotation,
} from './inventoryHelpers';

type TimeWindowDays = 14 | 30 | 60;

interface InventoryTrendChartProps {
  bundle: DashboardBundle;
  filters: GlobalFilterState;
  highlightMaterialId?: string | null;
  externalSelectedMatId?: string | null;
  allowedMaterialIds?: Set<string> | null;
  onSelectMaterial: (materialId: string) => void;
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: DailyHistoryPoint;
  }>;
  uom: string;
}

function TrendTooltip({ active, payload, uom }: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const statusMeta = INVENTORY_STATUS_META[pt.inventory_status];
  const cleanNote = sanitizeEventAnnotation(pt.event_annotation);
  const iqcGap = Math.max(0, pt.available_plus_iqc - pt.available_qty);

  return (
    <div className="bg-[#1F2937] text-[#F9FAFB] border border-[#374151] rounded-[2px] p-2.5 text-[11.5px] min-w-[235px] max-w-[290px]">
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#374151]">
        <span className="font-mono font-bold tabular-nums">
          {pt.record_date}
        </span>
        <span
          className={`inline-block rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold ${statusMeta.bgClass} ${statusMeta.textClass}`}
        >
          {statusMeta.shortLabel}
        </span>
      </div>

      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#D1D5DB]">可用庫存</span>
          <span className="font-mono font-bold text-[#93C5FD]">
            {formatNumber(pt.available_qty)} {uom}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#D1D5DB]">含待檢水位 (可用+IQC)</span>
          <span className="font-mono font-bold text-[#5EEAD4]">
            {formatNumber(pt.available_plus_iqc)} {uom}
          </span>
        </div>
        {iqcGap > 0 && (
          <div className="flex items-center justify-between gap-3 text-[10.5px] text-[#5EEAD4]">
            <span>└ IQC 待檢隔離區</span>
            <span className="font-mono">
              +{formatNumber(iqcGap)} {uom}
            </span>
          </div>
        )}
        <div className="pt-1 mt-1 border-t border-[#374151] grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10.5px]">
          <div className="flex justify-between">
            <span className="text-[#9CA3AF]">可用 DOS</span>
            <span className="font-mono font-semibold">
              {formatDays(pt.dos_available)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9CA3AF]">當日實耗</span>
            <span className="font-mono">
              -{formatNumber(pt.daily_consumed_qty)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#FCA5A5]">安全庫存</span>
            <span className="font-mono text-[#FCA5A5]">
              {formatNumber(pt.safety_stock_qty)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#FCD34D]">再訂購點</span>
            <span className="font-mono text-[#FCD34D]">
              {formatNumber(pt.rop_qty)}
            </span>
          </div>
          {pt.po_received_qty > 0 && (
            <div className="col-span-2 flex justify-between text-[#6EE7B7] font-semibold pt-0.5">
              <span>當日 IQC 放行入庫</span>
              <span className="font-mono">
                +{formatNumber(pt.po_received_qty)} {uom}
              </span>
            </div>
          )}
        </div>
      </div>

      {cleanNote && (
        <div className="mt-1.5 pt-1.5 border-t border-[#374151] text-[10.5px] text-[#FDE68A] flex items-start gap-1">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{cleanNote}</span>
        </div>
      )}
    </div>
  );
}

export function InventoryTrendChart({
  bundle,
  filters,
  highlightMaterialId,
  externalSelectedMatId,
  allowedMaterialIds,
  onSelectMaterial,
}: InventoryTrendChartProps) {
  const [windowDays, setWindowDays] = useState<TimeWindowDays>(60);
  const trackedIds = bundle.inventory_view.tracked_history_material_ids;
  const historyMap = bundle.inventory_view.history_60d_by_material;

  const trackedOptions = useMemo(() => {
    return trackedIds
      .map((id) => {
        const rec = bundle.material_360_index[id];
        if (!rec) return null;
        const matchesGlobal = matchesMaterial360Filters(rec, filters);
        const matchesCross = allowedMaterialIds
          ? allowedMaterialIds.has(id)
          : true;
        return {
          id,
          rec,
          matchesFilter: matchesGlobal && matchesCross,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => {
        if (a.matchesFilter !== b.matchesFilter) return a.matchesFilter ? -1 : 1;
        const statusDiff =
          INVENTORY_STATUS_PRIORITY[a.rec.inventory.inventory_status] -
          INVENTORY_STATUS_PRIORITY[b.rec.inventory.inventory_status];
        if (statusDiff !== 0) return statusDiff;
        const riskDiff =
          RISK_TIER_PRIORITY[a.rec.material.risk_tier] -
          RISK_TIER_PRIORITY[b.rec.material.risk_tier];
        if (riskDiff !== 0) return riskDiff;
        return a.rec.inventory.dos_available - b.rec.inventory.dos_available;
      });
  }, [trackedIds, bundle.material_360_index, filters, allowedMaterialIds]);

  const [selectedMatId, setSelectedMatId] = useState<string>(() => {
    if (highlightMaterialId && historyMap[highlightMaterialId]) {
      return highlightMaterialId;
    }
    return historyMap['MAT-015'] ? 'MAT-015' : (trackedIds[0] ?? 'MAT-002');
  });

  useEffect(() => {
    if (highlightMaterialId && historyMap[highlightMaterialId]) {
      setSelectedMatId(highlightMaterialId);
    }
  }, [highlightMaterialId, historyMap]);

  useEffect(() => {
    if (externalSelectedMatId && historyMap[externalSelectedMatId]) {
      setSelectedMatId(externalSelectedMatId);
    }
  }, [externalSelectedMatId, historyMap]);

  // Smoothly align selected material when plant or cross-filter changes
  useEffect(() => {
    if (highlightMaterialId && historyMap[highlightMaterialId]) return;
    const currentOpt = trackedOptions.find((o) => o.id === selectedMatId);
    if (currentOpt && !currentOpt.matchesFilter) {
      const bestMatch = trackedOptions.find((o) => o.matchesFilter);
      if (bestMatch) {
        setSelectedMatId(bestMatch.id);
      }
    }
  }, [highlightMaterialId, historyMap, selectedMatId, trackedOptions]);

  const fullSeries: DailyHistoryPoint[] = useMemo(
    () => historyMap[selectedMatId] ?? [],
    [historyMap, selectedMatId],
  );

  const series = useMemo(() => {
    if (fullSeries.length <= windowDays) return fullSeries;
    return fullSeries.slice(fullSeries.length - windowDays);
  }, [fullSeries, windowDays]);

  const selectedRec = bundle.material_360_index[selectedMatId];
  const uom = selectedRec?.material.uom ?? 'pcs';
  const latestPoint = series[series.length - 1];
  const safetyStock =
    selectedRec?.inventory.safety_stock_qty ?? latestPoint?.safety_stock_qty ?? 0;
  const ropQty = selectedRec?.inventory.rop_qty ?? latestPoint?.rop_qty ?? 0;

  const annotatedEvents = useMemo(
    () =>
      series
        .filter((p) => Boolean(p.event_annotation))
        .map((p) => ({
          ...p,
          cleanNote: sanitizeEventAnnotation(p.event_annotation),
        })),
    [series],
  );

  const yDomainMax = useMemo(() => {
    let maxVal = Math.max(safetyStock, ropQty);
    for (const pt of series) {
      if (pt.available_plus_iqc > maxVal) maxVal = pt.available_plus_iqc;
      if (pt.available_qty > maxVal) maxVal = pt.available_qty;
    }
    return maxVal > 0 ? Math.ceil(maxVal * 1.15) : 100;
  }, [series, safetyStock, ropQty]);

  const safetyLabelPosition =
    yDomainMax > 0 && (ropQty - safetyStock) / yDomainMax < 0.09
      ? 'insideBottomLeft'
      : 'insideTopLeft';

  const formatYAxis = (v: number): string => {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 10_000) return `${Math.round(v / 1000)}k`;
    if (v >= 1_000) return `${(v / 1000).toFixed(1)}k`;
    return `${v}`;
  };

  const hasPhantomGap =
    selectedRec &&
    selectedRec.inventory.in_iqc_qty > 0 &&
    selectedRec.inventory.dos_with_iqc > selectedRec.inventory.dos_available;

  return (
    <SectionCard
      title={`近 ${windowDays} 日關鍵物料庫存水位趨勢`}
      subtitle="實線為可用庫存，虛線為含待檢水位 (可用+IQC)，紅/橘虛線標示安全庫存與再訂購點"
      action={
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex border border-[#D1D5DB] rounded-[2px] overflow-hidden text-[11px]">
            {([14, 30, 60] as TimeWindowDays[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setWindowDays(d)}
                className={`px-2 py-0.5 font-mono font-semibold transition-colors ${
                  windowDays === d
                    ? 'bg-[#118DFF] text-white'
                    : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
          {selectedRec && (
            <button
              type="button"
              onClick={() => onSelectMaterial(selectedMatId)}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#D1D5DB] bg-[#F9FAFB] hover:bg-[#EFF6FF] hover:border-[#118DFF] px-2 py-0.5 text-[11px] font-semibold text-[#1E40AF] transition-colors"
            >
              360° 詳情
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      }
      className="h-full"
    >
      {/* Quick Spotlight Selector + Dropdown */}
      <div className="flex flex-col gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10.5px] font-bold text-[#6B7280] mr-1">
            注目料快選：
          </span>
          {TREND_SPOTLIGHT_PRESETS.map((preset) => {
            const presetRec = bundle.material_360_index[preset.materialId];
            if (!presetRec || !historyMap[preset.materialId]) return null;
            const isSelected = selectedMatId === preset.materialId;
            return (
              <button
                key={preset.materialId}
                type="button"
                onClick={() => setSelectedMatId(preset.materialId)}
                className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  isSelected
                    ? 'bg-[#118DFF] text-white border-[#118DFF]'
                    : 'bg-[#F9FAFB] text-[#374151] border-[#D1D5DB] hover:border-[#118DFF]'
                }`}
              >
                <span className="font-mono text-[10.5px]">
                  {preset.materialId}
                </span>
                <span>{preset.shortTitle}</span>
              </button>
            );
          })}

          <select
            aria-label="切換追蹤料號"
            value={selectedMatId}
            onChange={(e) => setSelectedMatId(e.target.value)}
            className="flex-1 min-w-[210px] h-[25px] rounded-[2px] border border-[#D1D5DB] bg-[#FAFAFA] px-2 text-[11.5px] text-[#1F2937] focus:border-[#118DFF] focus:bg-white focus:outline-none"
          >
            {trackedOptions.map(({ id, rec, matchesFilter }) => {
              const stLabel =
                INVENTORY_STATUS_META[rec.inventory.inventory_status].shortLabel;
              return (
                <option key={id} value={id}>
                  {matchesFilter ? '● ' : '○ '}[{stLabel}] {id}｜
                  {rec.material.material_code} — {rec.material.material_name}（
                  {rec.inventory.dos_available.toFixed(1)} 天）
                </option>
              );
            })}
          </select>
        </div>

        {/* Selected Material Telemetry Strip */}
        {selectedRec && (
          <div className="rounded-[2px] border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="font-mono font-bold text-[#1F2937]">
                {selectedRec.material.material_code}
              </span>
              <RiskBadge tier={selectedRec.material.risk_tier} compact />
              <StatusBadge
                status={selectedRec.inventory.inventory_status}
                compact
              />
              <PlantBadge
                plant={selectedRec.inventory.warehouse_plant_code}
                compact
              />
              {selectedRec.inventory.shortage_diagnosis !== 'NONE' && (
                <ShortageDiagnosisBadge
                  diagnosis={selectedRec.inventory.shortage_diagnosis}
                  compact
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 font-mono tabular-nums text-[11px]">
              <span>
                可用{' '}
                <strong
                  className={
                    selectedRec.inventory.dos_available <=
                    selectedRec.inventory.safety_stock_days
                      ? 'text-[#C83232]'
                      : 'text-[#1F2937]'
                  }
                >
                  {formatDays(selectedRec.inventory.dos_available)}
                </strong>
              </span>
              <span className="text-[#D1D5DB]">|</span>
              <span>
                含待檢{' '}
                <strong
                  className={hasPhantomGap ? 'text-[#0D9488]' : 'text-[#4B5563]'}
                >
                  {formatDays(selectedRec.inventory.dos_with_iqc)}
                </strong>
              </span>
              <span className="text-[#D1D5DB] hidden sm:inline">|</span>
              <span className="hidden sm:inline text-[#6B7280]">
                SS{' '}
                <strong className="text-[#C83232]">
                  {formatNumber(safetyStock)}
                </strong>{' '}
                / ROP{' '}
                <strong className="text-[#D97706]">
                  {formatNumber(ropQty)}
                </strong>{' '}
                {uom}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ComposedChart with Fixed Explicit Height */}
      {series.length === 0 ? (
        <EmptyState
          title="查無此料號之時序資料"
          description="請切換上方精選追蹤料號或調整全域篩選條件。"
          className="h-[250px]"
        />
      ) : (
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={series}
              margin={{ top: 16, right: 14, left: 2, bottom: 2 }}
            >
              <defs>
                <linearGradient id="availAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#118DFF" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#118DFF" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                vertical={false}
              />
              <XAxis
                dataKey="record_date"
                tickFormatter={formatShortDateLabel}
                tick={{ fontSize: 10.5, fill: '#6B7280' }}
                tickLine={false}
                axisLine={{ stroke: '#D1D5DB' }}
                minTickGap={22}
              />
              <YAxis
                domain={[0, yDomainMax]}
                tickFormatter={formatYAxis}
                tick={{ fontSize: 10.5, fill: '#6B7280' }}
                tickLine={false}
                axisLine={false}
                width={46}
              />
              <Tooltip content={<TrendTooltip uom={uom} />} />
              <Legend
                wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }}
                iconType="plainline"
              />
              <ReferenceLine
                y={ropQty}
                stroke="#D97706"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `ROP ${formatNumber(ropQty)}`,
                  position: 'insideTopLeft',
                  fill: '#92400E',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
              <ReferenceLine
                y={safetyStock}
                stroke="#C83232"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `安全庫存 ${formatNumber(safetyStock)}`,
                  position: safetyLabelPosition,
                  fill: '#991B1B',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
              <Area
                type="monotone"
                dataKey="available_qty"
                name={`可用庫存 (${uom})`}
                stroke="#118DFF"
                strokeWidth={2}
                fill="url(#availAreaGrad)"
                activeDot={{
                  r: 4,
                  fill: '#118DFF',
                  stroke: '#FFFFFF',
                  strokeWidth: 1.5,
                }}
              />
              <Line
                type="monotone"
                dataKey="available_plus_iqc"
                name="含待檢水位 (可用+IQC)"
                stroke="#0D9488"
                strokeWidth={1.8}
                strokeDasharray="5 3"
                dot={false}
                activeDot={{
                  r: 4,
                  fill: '#0D9488',
                  stroke: '#FFFFFF',
                  strokeWidth: 1.5,
                }}
              />
              {annotatedEvents.map((ev) => (
                <ReferenceDot
                  key={ev.record_date}
                  x={ev.record_date}
                  y={
                    ev.available_plus_iqc > ev.available_qty
                      ? ev.available_plus_iqc
                      : ev.available_qty
                  }
                  r={4}
                  fill="#D97706"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Annotated Events Strip */}
      {annotatedEvents.length > 0 && (
        <div className="mt-2 pt-2 border-t border-[#E5E7EB] flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#4B5563]">
            <TrendingDown className="h-3 w-3 text-[#D97706]" />
            區間事件：
          </span>
          {annotatedEvents.map((ev) => (
            <span
              key={ev.record_date}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#FCD34D] bg-[#FEF3C7] px-1.5 py-0.5 text-[10.5px] text-[#92400E]"
            >
              <span className="font-mono font-bold">
                {formatShortDateLabel(ev.record_date)}
              </span>
              <span>{ev.cleanNote}</span>
            </span>
          ))}
        </div>
      )}
    </SectionCard>
  );
}
