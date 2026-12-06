import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthlyReworkTrendPoint } from '../../../types/dashboard';
import {
  formatCompactNtd,
  formatHours,
  formatNtd,
  formatPct,
} from '../../../utils/formatters';
import { EmptyState, SectionCard } from '../../shared/UiPrimitives';

export type ReworkTimeWindowMonths = 3 | 6 | 12;

interface MonthlyReworkTrendChartProps {
  data: MonthlyReworkTrendPoint[];
  windowMonths: ReworkTimeWindowMonths;
  onChangeWindowMonths: (m: ReworkTimeWindowMonths) => void;
  selectedMonth: string | null;
  onToggleMonth: (month: string) => void;
}

interface TooltipPayloadEntry {
  payload?: MonthlyReworkTrendPoint;
}

function CustomMonthlyTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const matShare =
    row.total_copq_ntd > 0
      ? (row.material_gap_copq_ntd / row.total_copq_ntd) * 100
      : 0;

  return (
    <div className="bg-[#1F2937] text-[#F9FAFB] rounded-[2px] border border-[#374151] p-2.5 min-w-[225px] text-[11.5px]">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#374151]">
        <span className="font-mono font-bold tabular-nums">{row.month}</span>
        <span className="rounded-[2px] bg-[#DBEAFE] text-[#1E40AF] px-1.5 py-0.5 text-[10px] font-mono font-bold">
          {row.case_count} 案（材料 {row.material_gap_case_count}）
        </span>
      </div>

      <div className="mt-1.5 space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#D1D5DB]">原料缺口 COPQ</span>
          <span className="font-bold text-[#93C5FD]">
            {formatNtd(row.material_gap_copq_ntd)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#D1D5DB]">其他製程 COPQ</span>
          <span>{formatNtd(row.other_copq_ntd)}</span>
        </div>
        <div className="pt-1 border-t border-[#374151] flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">當月總計</span>
          <span className="font-bold text-white">
            {formatNtd(row.total_copq_ntd)} ({formatPct(matShare)})
          </span>
        </div>
        <div className="flex justify-between gap-3 text-[10.5px] text-[#9CA3AF]">
          <span className="font-sans">重工工時</span>
          <span>{formatHours(row.rework_hours)}</span>
        </div>
      </div>

      <p className="mt-1.5 text-[10px] text-[#93C5FD]">
        點擊月份柱體交叉篩選案例庫
      </p>
    </div>
  );
}

export function MonthlyReworkTrendChart({
  data,
  windowMonths,
  onChangeWindowMonths,
  selectedMonth,
  onToggleMonth,
}: MonthlyReworkTrendChartProps) {
  const stats = useMemo(() => {
    const totalCases = data.reduce((acc, d) => acc + d.case_count, 0);
    const peakMonth = data.reduce<MonthlyReworkTrendPoint | null>(
      (best, d) => (!best || d.total_copq_ntd > best.total_copq_ntd ? d : best),
      null,
    );
    const maxCopq = data.reduce((acc, d) => Math.max(acc, d.total_copq_ntd), 0);
    const maxCases = data.reduce((acc, d) => Math.max(acc, d.case_count), 0);
    return { totalCases, peakMonth, maxCopq, maxCases };
  }, [data]);

  const yMaxCopq =
    stats.maxCopq > 0
      ? Math.ceil((stats.maxCopq * 1.18) / 100000) * 100000
      : 100000;
  const yMaxCases = Math.max(4, Math.ceil(stats.maxCases * 1.25));

  const handleBarClick = (entry: unknown) => {
    const raw = entry as { month?: string; payload?: MonthlyReworkTrendPoint };
    const m = raw?.month ?? raw?.payload?.month;
    if (m) onToggleMonth(m);
  };

  return (
    <SectionCard
      title={`近 ${windowMonths} 個月重工 COPQ 趨勢（原料缺口 vs 其他）`}
      subtitle="點擊任一月份柱體可交叉篩選下方案例庫與柏拉圖"
      badge={
        stats.peakMonth && stats.peakMonth.total_copq_ntd > 0 ? (
          <span className="inline-block rounded-[2px] bg-[#FEF3C7] text-[#92400E] px-1.5 py-0.5 text-[10.5px] font-mono font-bold tabular-nums">
            峰值 {stats.peakMonth.month} (
            {formatCompactNtd(stats.peakMonth.total_copq_ntd)})
          </span>
        ) : null
      }
      action={
        <div className="inline-flex border border-[#D1D5DB] rounded-[2px] overflow-hidden text-[11px]">
          {([3, 6, 12] as ReworkTimeWindowMonths[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeWindowMonths(m)}
              className={`px-2 py-0.5 font-mono font-semibold transition-colors ${
                windowMonths === m
                  ? 'bg-[#118DFF] text-white'
                  : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              {m}M
            </button>
          ))}
        </div>
      }
      className="h-full"
    >
      <div className="flex flex-wrap items-center gap-3 mb-2 text-[11px] text-[#4B5563]">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-[1px] bg-[#118DFF]" />
          原料掌握缺口 COPQ
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-[1px] bg-[#94A3B8]" />
          其他製程 COPQ
        </span>
        <span className="inline-flex items-center gap-1 text-[#12239E] font-semibold">
          <span className="inline-block w-4 h-0.5 bg-[#12239E]" />
          月案件數 (右軸)
        </span>
      </div>

      {stats.totalCases === 0 ? (
        <EmptyState
          title={`目前篩選範圍近 ${windowMonths} 個月無重工紀錄`}
          description="請切換時間視窗或調整全域切片條件。"
          className="h-[290px]"
        />
      ) : (
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 12, right: 10, left: 2, bottom: 14 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 10.5, fill: '#4B5563' }}
                tickLine={false}
                axisLine={{ stroke: '#D1D5DB' }}
                tickFormatter={(m: string) => m.slice(2)}
              />
              <YAxis
                yAxisId="left"
                domain={[0, yMaxCopq]}
                tick={{ fontSize: 10.5, fill: '#6B7280' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) =>
                  v === 0 ? '0' : `${Math.round(v / 10000)}萬`
                }
                width={44}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, yMaxCases]}
                allowDecimals={false}
                tick={{ fontSize: 10.5, fill: '#12239E' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `${v}件`}
                width={36}
              />
              <Tooltip
                content={<CustomMonthlyTooltip />}
                cursor={{ fill: 'rgba(17, 141, 255, 0.08)' }}
              />
              <Bar
                yAxisId="left"
                stackId="copq"
                dataKey="material_gap_copq_ntd"
                name="原料缺口 COPQ"
                fill="#118DFF"
                maxBarSize={26}
                cursor="pointer"
                onClick={handleBarClick}
              >
                {data.map((d) => {
                  const isSel = selectedMonth === d.month;
                  const dimmed = Boolean(selectedMonth && !isSel);
                  return (
                    <Cell
                      key={`gap-${d.month}`}
                      fill="#118DFF"
                      fillOpacity={dimmed ? 0.28 : 0.92}
                      stroke={isSel ? '#1F2937' : 'none'}
                      strokeWidth={isSel ? 1.5 : 0}
                    />
                  );
                })}
              </Bar>
              <Bar
                yAxisId="left"
                stackId="copq"
                dataKey="other_copq_ntd"
                name="其他製程 COPQ"
                fill="#94A3B8"
                maxBarSize={26}
                cursor="pointer"
                onClick={handleBarClick}
              >
                {data.map((d) => {
                  const isSel = selectedMonth === d.month;
                  const dimmed = Boolean(selectedMonth && !isSel);
                  return (
                    <Cell
                      key={`oth-${d.month}`}
                      fill="#94A3B8"
                      fillOpacity={dimmed ? 0.28 : 0.9}
                    />
                  );
                })}
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="case_count"
                name="每月案件數"
                stroke="#12239E"
                strokeWidth={2}
                dot={{ r: 3, fill: '#12239E', stroke: '#FFFFFF', strokeWidth: 1.2 }}
                activeDot={{ r: 5, fill: '#118DFF' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-1.5 pt-1.5 border-t border-[#E5E7EB] flex items-center justify-between text-[10.5px] text-[#6B7280] font-mono tabular-nums">
        <span>
          區間：{data[0]?.month ?? '—'} ～ {data[data.length - 1]?.month ?? '—'}
        </span>
        <span>
          區間合計 <strong className="text-[#1F2937]">{stats.totalCases} 件</strong>
        </span>
      </div>
    </SectionCard>
  );
}
