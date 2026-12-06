import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  DailyIqcLoadPoint,
  InspectionType,
  PlantScopeFilter,
} from '../../../types/dashboard';
import {
  INSPECTION_TYPE_META,
  PLANT_META,
  formatHours,
  formatPct,
} from '../../../utils/formatters';
import { EmptyState, SectionCard } from '../../shared/UiPrimitives';

interface DailyIqcLoadChartProps {
  data: DailyIqcLoadPoint[];
  plantScope: PlantScopeFilter;
  capacityHours: number;
  selectedDate: string | null;
  onToggleDate: (date: string) => void;
}

const INSPECTION_STACK_ORDER: InspectionType[] = [
  'FULL_100',
  'AQL_TIGHTENED',
  'AQL_NORMAL',
  'SKIP_LOT_DTS',
];

interface ChartDatum extends DailyIqcLoadPoint {
  axisLabel: string;
}

interface TooltipPayloadItem {
  payload?: ChartDatum;
}

function CustomLoadTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const isOverloaded = row.load_ratio_pct > 100;

  return (
    <div className="bg-[#1F2937] text-[#F9FAFB] rounded-[2px] border border-[#374151] p-2.5 min-w-[220px] text-[11.5px]">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#374151]">
        <div>
          <p className="font-mono font-bold">
            {row.date} ({row.weekday})
          </p>
          <p className="text-[10.5px] text-[#9CA3AF]">
            當日到廠 <strong className="text-white">{row.lot_count}</strong> 批
          </p>
        </div>
        <span
          className={`rounded-[2px] px-1.5 py-0.5 text-[10px] font-mono font-bold ${
            isOverloaded
              ? 'bg-[#FEE2E2] text-[#991B1B]'
              : 'bg-[#DBEAFE] text-[#1E40AF]'
          }`}
        >
          負荷 {formatPct(row.load_ratio_pct)}
        </span>
      </div>

      <div className="mt-1.5 space-y-1 text-[10.5px] tabular-nums">
        {INSPECTION_STACK_ORDER.map((type) => {
          const meta = INSPECTION_TYPE_META[type];
          const hrs = row[type];
          return (
            <div key={type} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-[#D1D5DB]">
                <span
                  className="h-2 w-2 rounded-[1px] shrink-0"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.shortLabel}
              </span>
              <span className="font-mono font-semibold">
                {formatHours(hrs)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-1.5 pt-1.5 border-t border-[#374151] flex items-center justify-between text-[11px] font-mono">
        <span className="font-sans text-[#9CA3AF]">合計 / 日產能</span>
        <span className="font-bold">
          <span className={isOverloaded ? 'text-[#FCA5A5]' : 'text-[#93C5FD]'}>
            {formatHours(row.total_hours)}
          </span>
          <span className="text-[#9CA3AF]"> / {formatHours(row.capacity_hours)}</span>
        </span>
      </div>
      <div className="mt-1 text-[10px] text-[#93C5FD]">
        點擊柱體可交叉篩選下方待檢佇列
      </div>
    </div>
  );
}

export function DailyIqcLoadChart({
  data,
  plantScope,
  capacityHours,
  selectedDate,
  onToggleDate,
}: DailyIqcLoadChartProps) {
  const chartData = useMemo<ChartDatum[]>(() => {
    return data.map((d) => ({
      ...d,
      axisLabel: `${d.date.slice(5).replace('-', '/')} ${d.weekday.replace('週', '')}`,
    }));
  }, [data]);

  const totalLots14d = useMemo(
    () => data.reduce((s, d) => s + d.lot_count, 0),
    [data],
  );

  const surgeStats = useMemo(() => {
    const surgeDays = data.filter(
      (d) => d.date === '2026-05-12' || d.date === '2026-05-13',
    );
    const totalHours = surgeDays.reduce((acc, d) => acc + d.total_hours, 0);
    const totalLots = surgeDays.reduce((acc, d) => acc + d.lot_count, 0);
    const peakMultiple = capacityHours > 0 ? totalHours / capacityHours : 0;
    return { totalHours, totalLots, peakMultiple };
  }, [data, capacityHours]);

  const { yDomainMax, yTicks } = useMemo(() => {
    const maxData = data.reduce(
      (acc, d) =>
        Math.max(
          acc,
          d.total_hours,
          d.FULL_100 + d.AQL_TIGHTENED + d.AQL_NORMAL + d.SKIP_LOT_DTS,
        ),
      0,
    );
    const target = Math.max(maxData, capacityHours) * 1.2;
    const step = target <= 25 ? 5 : target <= 50 ? 10 : target <= 65 ? 15 : 20;
    const max = Math.max(step * 4, Math.ceil(target / step) * step);
    const ticks: number[] = [];
    for (let v = 0; v <= max; v += step) {
      ticks.push(v);
    }
    return { yDomainMax: max, yTicks: ticks };
  }, [data, capacityHours]);

  const handleBarClick = (entry: unknown) => {
    const row = (entry as { date?: string; payload?: ChartDatum }) ?? {};
    const dt = row.date ?? row.payload?.date;
    if (dt) onToggleDate(dt);
  };

  return (
    <SectionCard
      title="近 14 日 IQC 檢驗工時負荷 vs 日產能上限 (紅線)"
      subtitle={`${PLANT_META[plantScope].label}｜點擊日期長條可篩選下方佇列（週二/三集中到貨高峰）`}
      badge={
        surgeStats.totalLots > 0 ? (
          <span className="inline-block rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-mono font-bold tabular-nums">
            5/12–13 湧入 {surgeStats.totalLots} 批 / {formatHours(surgeStats.totalHours)} (
            {surgeStats.peakMultiple.toFixed(1)}×)
          </span>
        ) : null
      }
      className="h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2.5 text-[#4B5563]">
          {INSPECTION_STACK_ORDER.map((type) => {
            const meta = INSPECTION_TYPE_META[type];
            return (
              <span key={type} className="inline-flex items-center gap-1">
                <span
                  className="h-2.5 w-2.5 rounded-[1px]"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.shortLabel}
              </span>
            );
          })}
        </div>
        <span className="inline-flex items-center gap-1.5 text-[#C83232] font-semibold font-mono text-[10.5px]">
          <span className="inline-block w-4 border-t-2 border-dashed border-[#C83232]" />
          日產能 {formatHours(capacityHours)}
        </span>
      </div>

      {totalLots14d === 0 ? (
        <EmptyState
          title="目前篩選條件近 14 日無 IQC 到廠批"
          description="請調整上方切片條件以檢視到貨負荷分佈。"
          className="h-[290px]"
        />
      ) : (
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 18, right: 12, left: 0, bottom: 18 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                vertical={false}
              />
              <XAxis
                dataKey="axisLabel"
                tick={{ fontSize: 10, fill: '#4B5563' }}
                tickLine={false}
                axisLine={{ stroke: '#D1D5DB' }}
                interval={0}
                angle={-25}
                textAnchor="end"
                height={42}
              />
              <YAxis
                domain={[0, yDomainMax]}
                ticks={yTicks}
                allowDataOverflow={false}
                tick={{ fontSize: 10.5, fill: '#6B7280' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `${v}h`}
                width={40}
              />
              <Tooltip
                content={<CustomLoadTooltip />}
                cursor={{ fill: 'rgba(17, 141, 255, 0.08)' }}
              />
              <ReferenceLine
                y={capacityHours}
                stroke="#C83232"
                strokeWidth={1.8}
                strokeDasharray="5 3"
                label={{
                  value: `日產能上限 ${capacityHours} hr`,
                  position: 'insideTopLeft',
                  fill: '#991B1B',
                  fontSize: 10.5,
                  fontWeight: 700,
                }}
              />
              {INSPECTION_STACK_ORDER.map((type) => (
                <Bar
                  key={type}
                  dataKey={type}
                  stackId="hours"
                  name={INSPECTION_TYPE_META[type].label}
                  fill={INSPECTION_TYPE_META[type].color}
                  maxBarSize={28}
                  cursor="pointer"
                  onClick={handleBarClick}
                >
                  {chartData.map((d) => {
                    const isSel = selectedDate === d.date;
                    const dimmed = Boolean(selectedDate && !isSel);
                    return (
                      <Cell
                        key={`${type}-${d.date}`}
                        fill={INSPECTION_TYPE_META[type].color}
                        fillOpacity={dimmed ? 0.28 : 0.92}
                        stroke={isSel ? '#1F2937' : 'none'}
                        strokeWidth={isSel ? 1.5 : 0}
                      />
                    );
                  })}
                </Bar>
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </SectionCard>
  );
}
