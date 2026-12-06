import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, CheckCircle2 } from 'lucide-react';
import type {
  EnrichedIqcQueueRow,
  UrgentLotComparisonPoint,
} from '../../../types/dashboard';
import {
  PLANT_META,
  PRIORITY_BAND_META,
  formatDateTime,
  formatHours,
} from '../../../utils/formatters';
import { EmptyState, SectionCard } from '../../shared/UiPrimitives';

interface UrgentComparisonChartProps {
  items: UrgentLotComparisonPoint[];
  queueByLotId: Record<string, EnrichedIqcQueueRow>;
  selectedLotId: string | null;
  onToggleLot: (lotId: string) => void;
}

interface EnrichedComparisonRow extends UrgentLotComparisonPoint {
  axisLabel: string;
  linked_wo_deadline_datetime: string | null;
  linked_wo_sku_code: string | null;
  rescued: boolean;
}

interface TooltipPayloadEntry {
  payload?: EnrichedComparisonRow;
}

function CustomComparisonTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  const bandMeta = PRIORITY_BAND_META[item.priority_band];
  const plantMeta = PLANT_META[item.plant_code];
  const reductionPct =
    item.fifo_wait_hours > 0
      ? ((item.fifo_wait_hours - item.smart_wait_hours) / item.fifo_wait_hours) *
        100
      : 0;

  return (
    <div className="bg-[#1F2937] text-[#F9FAFB] rounded-[2px] border border-[#374151] p-2.5 max-w-[290px] text-[11.5px]">
      <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-[#374151]">
        <div className="min-w-0">
          <p className="font-mono font-bold tabular-nums">
            {item.iqc_lot_id} · {item.material_code}
          </p>
          <p className="text-[10.5px] text-[#D1D5DB] mt-0.5 line-clamp-2">
            {item.material_name}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold ${bandMeta.bgClass} ${bandMeta.textClass}`}
        >
          {bandMeta.shortLabel}
        </span>
      </div>

      <div className="mt-1.5 space-y-1 text-[10.5px]">
        <div className="flex justify-between gap-3">
          <span className="text-[#9CA3AF]">廠區 / 檢驗工時</span>
          <span className="font-mono">
            {plantMeta.shortLabel} · {formatHours(item.est_inspection_hours)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-[#9CA3AF]">關聯工單 / 死線</span>
          <span className="font-mono text-right">
            {item.linked_wo_id
              ? `${item.linked_wo_id}${
                  item.linked_wo_deadline_datetime
                    ? ` · ${formatDateTime(item.linked_wo_deadline_datetime, 'short')}`
                    : ''
                }`
              : '常規庫存回補'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <div className="rounded-[2px] bg-[#111827] border border-[#374151] px-2 py-1">
            <p className="text-[9.5px] text-[#FCA5A5]">FIFO 等待</p>
            <p className="font-mono text-[12.5px] font-bold text-[#FCA5A5]">
              {formatHours(item.fifo_wait_hours)}
            </p>
          </div>
          <div className="rounded-[2px] bg-[#111827] border border-[#374151] px-2 py-1">
            <p className="text-[9.5px] text-[#93C5FD]">SMART 等待</p>
            <p className="font-mono text-[12.5px] font-bold text-[#93C5FD]">
              {formatHours(item.smart_wait_hours)}
            </p>
          </div>
        </div>

        <div className="text-[#6EE7B7] font-semibold inline-flex items-center gap-1 pt-0.5">
          <ArrowDownRight className="h-3 w-3" />
          縮減 {formatHours(item.wait_saved_hours)} (-{reductionPct.toFixed(1)}%)
        </div>

        {item.rescued && (
          <div className="text-[#6EE7B7] font-bold flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            成功攔截工單斷線！（再點一次取消鎖定）
          </div>
        )}
      </div>
    </div>
  );
}

export function UrgentComparisonChart({
  items,
  queueByLotId,
  selectedLotId,
  onToggleLot,
}: UrgentComparisonChartProps) {
  const chartData = useMemo<EnrichedComparisonRow[]>(() => {
    return items.slice(0, 12).map((it) => {
      const fullLot = queueByLotId[it.iqc_lot_id];
      const rescued = it.fifo_causes_line_down && !it.smart_causes_line_down;
      return {
        ...it,
        axisLabel: `${it.material_code}`,
        linked_wo_deadline_datetime: fullLot?.linked_wo_deadline_datetime ?? null,
        linked_wo_sku_code: fullLot?.linked_wo_sku_code ?? null,
        rescued,
      };
    });
  }, [items, queueByLotId]);

  const rescuedCount = useMemo(
    () => chartData.filter((d) => d.rescued).length,
    [chartData],
  );

  const handleClick = (entry: unknown) => {
    const row = (entry as { iqc_lot_id?: string; payload?: EnrichedComparisonRow }) ?? {};
    const lotId = row.iqc_lot_id ?? row.payload?.iqc_lot_id;
    if (lotId) onToggleLot(lotId);
  };

  return (
    <SectionCard
      title={`Top ${chartData.length} 急料等待時數對比：FIFO vs SMART`}
      subtitle="點擊任一長條於下方佇列鎖定/取消該批號"
      badge={
        rescuedCount > 0 ? (
          <span className="inline-block rounded-[2px] bg-[#D1FAE5] text-[#065F46] px-1.5 py-0.5 text-[10.5px] font-mono font-bold tabular-nums">
            解救 {rescuedCount} 筆斷線
          </span>
        ) : null
      }
      className="h-full"
    >
      <div className="flex flex-wrap items-center gap-3 mb-2 text-[11px] text-[#4B5563]">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-[1px] bg-[#C83232]" />
          FIFO（會釀斷線）
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-[1px] bg-[#94A3B8]" />
          FIFO（未斷線）
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-[1px] bg-[#118DFF]" />
          SMART 智慧排檢
        </span>
      </div>

      {chartData.length === 0 ? (
        <EmptyState
          title="目前篩選條件無待檢急料對比"
          description="請調整上方切片篩選檢視 FIFO vs SMART 等待時數落差。"
          className="h-[290px]"
        />
      ) : (
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 2, bottom: 4 }}
              barGap={2}
              barCategoryGap="18%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                horizontal={false}
              />
              <XAxis
                type="number"
                tick={{ fontSize: 10.5, fill: '#6B7280' }}
                tickLine={false}
                axisLine={{ stroke: '#D1D5DB' }}
                tickFormatter={(v: number) => `${v}h`}
              />
              <YAxis
                type="category"
                dataKey="axisLabel"
                width={118}
                tick={{ fontSize: 10, fill: '#374151', fontWeight: 600 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<CustomComparisonTooltip />}
                cursor={{ fill: 'rgba(17, 141, 255, 0.08)' }}
              />
              <Bar
                dataKey="fifo_wait_hours"
                name="原始 FIFO 等待 (hr)"
                maxBarSize={10}
                cursor="pointer"
                onClick={handleClick}
              >
                {chartData.map((entry) => {
                  const isSel = selectedLotId === entry.iqc_lot_id;
                  const dimmed = Boolean(selectedLotId && !isSel);
                  return (
                    <Cell
                      key={`fifo-${entry.iqc_lot_id}`}
                      fill={entry.fifo_causes_line_down ? '#C83232' : '#94A3B8'}
                      fillOpacity={dimmed ? 0.25 : 0.9}
                      stroke={isSel ? '#1F2937' : 'none'}
                      strokeWidth={isSel ? 1.2 : 0}
                    />
                  );
                })}
              </Bar>
              <Bar
                dataKey="smart_wait_hours"
                name="SMART 智慧等待 (hr)"
                maxBarSize={10}
                cursor="pointer"
                onClick={handleClick}
              >
                {chartData.map((entry) => {
                  const isSel = selectedLotId === entry.iqc_lot_id;
                  const dimmed = Boolean(selectedLotId && !isSel);
                  return (
                    <Cell
                      key={`smart-${entry.iqc_lot_id}`}
                      fill={isSel ? '#12239E' : '#118DFF'}
                      fillOpacity={dimmed ? 0.3 : 0.95}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </SectionCard>
  );
}
