import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  FailureModeCategory,
  ParetoPoint,
  RootCauseCategory,
} from '../../../types/dashboard';
import {
  FAILURE_MODE_META,
  ROOT_CAUSE_META,
  formatCompactNtd,
  formatHours,
  formatNtd,
  formatNumber,
  formatPct,
} from '../../../utils/formatters';
import { EmptyState, SectionCard } from '../../shared/UiPrimitives';

export type ParetoMode = 'failure_mode' | 'root_cause';

interface ReworkParetoChartProps {
  mode: ParetoMode;
  onChangeMode: (mode: ParetoMode) => void;
  failureModeData: ParetoPoint[];
  rootCauseData: ParetoPoint[];
  selectedCategory: string | null;
  onToggleCategory: (category: string) => void;
}

interface ParetoChartDatum extends ParetoPoint {
  shortLabel: string;
  barColor: string;
}

interface TooltipPayloadEntry {
  payload?: ParetoChartDatum;
}

function CustomParetoTooltip({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  mode: ParetoMode;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-[#1F2937] text-[#F9FAFB] rounded-[2px] border border-[#374151] p-2.5 min-w-[235px] max-w-[295px] text-[11.5px]">
      <div className="pb-1.5 border-b border-[#374151] flex items-start justify-between gap-2">
        <p className="font-bold leading-snug">{item.label_zh}</p>
        {mode === 'root_cause' && item.is_material_mastery_gap !== undefined && (
          <span
            className={`shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold ${
              item.is_material_mastery_gap
                ? 'bg-[#DBEAFE] text-[#1E40AF]'
                : 'bg-[#E5E7EB] text-[#374151]'
            }`}
          >
            {item.is_material_mastery_gap ? '材料缺口' : '內部製程'}
          </span>
        )}
      </div>

      <div className="mt-1.5 space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">累計 COPQ</span>
          <span className="font-bold text-[#FCA5A5]">
            {formatNtd(item.total_copq_ntd)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">單項 / 累計佔比</span>
          <span>
            {formatPct(item.copq_share_pct)} /{' '}
            <strong className="text-[#FCD34D]">
              {formatPct(item.cumulative_pct)}
            </strong>
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">案件 / 工時</span>
          <span>
            {item.case_count} 件 · {formatHours(item.total_rework_hours)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">報廢數量</span>
          <span>{formatNumber(item.total_scrapped_qty)} 件</span>
        </div>
      </div>

      <p className="mt-1.5 pt-1 border-t border-[#374151] text-[10px] text-[#93C5FD]">
        點擊柱體交叉篩選整頁重工報表
      </p>
    </div>
  );
}

export function ReworkParetoChart({
  mode,
  onChangeMode,
  failureModeData,
  rootCauseData,
  selectedCategory,
  onToggleCategory,
}: ReworkParetoChartProps) {
  const rawList = mode === 'failure_mode' ? failureModeData : rootCauseData;

  const chartData = useMemo<ParetoChartDatum[]>(() => {
    return rawList.map((pt, idx) => {
      let shortLabel = pt.label_zh;
      let barColor = idx < 3 ? '#12239E' : '#475569';

      if (mode === 'failure_mode') {
        const meta = FAILURE_MODE_META[pt.category as FailureModeCategory];
        if (meta) shortLabel = meta.shortLabel;
        barColor = idx < 3 ? '#12239E' : '#64748B';
      } else {
        const meta = ROOT_CAUSE_META[pt.category as RootCauseCategory];
        if (meta) shortLabel = meta.shortLabel;
        barColor = pt.is_material_mastery_gap ? '#118DFF' : '#94A3B8';
      }

      return { ...pt, shortLabel, barColor };
    });
  }, [rawList, mode]);

  const yMaxCopq = useMemo(() => {
    const maxVal = chartData.reduce(
      (acc, d) => Math.max(acc, d.total_copq_ntd),
      0,
    );
    if (maxVal <= 0) return 100000;
    return Math.ceil((maxVal * 1.15) / 100000) * 100000;
  }, [chartData]);

  return (
    <SectionCard
      title="不良模式 / 根因 Pareto 柏拉圖 (COPQ 與累積 %)"
      subtitle="80/20 關鍵防呆焦點；點擊柱體交叉篩選 KPI、月趨勢與案例知識庫"
      action={
        <div
          className="inline-flex border border-[#D1D5DB] rounded-[2px] overflow-hidden text-[11px]"
          role="tablist"
          aria-label="柏拉圖分析維度切換"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'failure_mode'}
            onClick={() => onChangeMode('failure_mode')}
            className={`px-2.5 py-0.5 font-semibold transition-colors ${
              mode === 'failure_mode'
                ? 'bg-[#118DFF] text-white'
                : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
            }`}
          >
            依失效模式
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'root_cause'}
            onClick={() => onChangeMode('root_cause')}
            className={`px-2.5 py-0.5 font-semibold transition-colors ${
              mode === 'root_cause'
                ? 'bg-[#118DFF] text-white'
                : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
            }`}
          >
            依根本原因
          </button>
        </div>
      }
      className="h-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] text-[#4B5563]">
        <div className="flex flex-wrap items-center gap-3">
          {mode === 'root_cause' ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-[1px] bg-[#118DFF]" />
                材料掌握不足根因
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-[1px] bg-[#94A3B8]" />
                內部/模具製程
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-[1px] bg-[#12239E]" />
                前三大關鍵失效模式
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-[1px] bg-[#64748B]" />
                其餘模式
              </span>
            </>
          )}
          <span className="inline-flex items-center gap-1 text-[#D97706] font-semibold">
            <span className="inline-block w-4 h-0.5 bg-[#D97706]" />
            累積佔比 %
          </span>
        </div>
        {chartData.length > 0 && (
          <span className="font-mono text-[10.5px] text-[#4B5563] tabular-nums">
            Top 3 合計{' '}
            <strong className="text-[#1F2937]">
              {formatPct(
                chartData[Math.min(2, chartData.length - 1)]?.cumulative_pct,
              )}
            </strong>
          </span>
        )}
      </div>

      {chartData.length === 0 ? (
        <EmptyState
          title="目前篩選條件無重工柏拉圖資料"
          description="請放寬全域切片或清除交叉篩選以檢視 80/20 損失結構。"
          className="h-[290px]"
        />
      ) : (
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 12, right: 12, left: 2, bottom: 26 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                vertical={false}
              />
              <XAxis
                dataKey="shortLabel"
                interval={0}
                angle={-20}
                textAnchor="end"
                height={52}
                tick={{ fontSize: 10.5, fill: '#374151' }}
                tickLine={false}
                axisLine={{ stroke: '#D1D5DB' }}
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
                domain={[0, 100]}
                tick={{ fontSize: 10.5, fill: '#D97706' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `${v}%`}
                width={38}
              />
              <Tooltip
                content={<CustomParetoTooltip mode={mode} />}
                cursor={{ fill: 'rgba(17, 141, 255, 0.08)' }}
              />
              <ReferenceLine
                yAxisId="right"
                y={80}
                stroke="#C83232"
                strokeDasharray="4 3"
                strokeWidth={1.3}
                label={{
                  value: '80% 門檻',
                  position: 'insideTopRight',
                  fill: '#991B1B',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="total_copq_ntd"
                name="累計 COPQ"
                maxBarSize={40}
                cursor="pointer"
                onClick={(entry) => {
                  const raw = entry as unknown as {
                    category?: string;
                    payload?: ParetoChartDatum;
                  };
                  const cat = raw?.category ?? raw?.payload?.category;
                  if (cat) onToggleCategory(cat);
                }}
              >
                {chartData.map((entry) => {
                  const isSelected = selectedCategory === entry.category;
                  const dimmed = selectedCategory != null && !isSelected;
                  return (
                    <Cell
                      key={entry.category}
                      fill={entry.barColor}
                      fillOpacity={dimmed ? 0.28 : 0.92}
                      stroke={isSelected ? '#1F2937' : 'none'}
                      strokeWidth={isSelected ? 1.8 : 0}
                    />
                  );
                })}
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="cumulative_pct"
                name="累計佔比 (%)"
                stroke="#D97706"
                strokeWidth={2}
                dot={{ r: 3.5, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                activeDot={{ r: 5, fill: '#92400E' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartData.length > 0 && (
        <div className="mt-1.5 pt-1.5 border-t border-[#E5E7EB] flex items-center justify-between text-[10.5px] text-[#6B7280] font-mono tabular-nums">
          <span>
            首位項目：{chartData[0].shortLabel} (
            {formatCompactNtd(chartData[0].total_copq_ntd)})
          </span>
          <span>共 {chartData.length} 類別</span>
        </div>
      )}
    </SectionCard>
  );
}
