import { useMemo } from 'react';
import {
  CartesianGrid,
  Cell,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Lock } from 'lucide-react';
import type { RiskMatrixPoint, RiskTier } from '../../../types/dashboard';
import {
  INVENTORY_STATUS_META,
  PLANT_META,
  RISK_TIER_META,
  STERILIZATION_META,
  SUBSTITUTABILITY_META,
  formatCompactNtd,
  formatDays,
} from '../../../utils/formatters';
import { EmptyState, SectionCard } from '../../shared/UiPrimitives';
import type { HeatmapFilter } from './SubstitutabilityHeatmap';

const RISK_TIER_ORDER: RiskTier[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

interface RiskScatterMatrixProps {
  points: RiskMatrixPoint[];
  selectedMaterialId: string;
  heatmapFilter: HeatmapFilter | null;
  onSelectBubble: (materialId: string) => void;
}

interface ScatterTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: RiskMatrixPoint;
  }>;
}

function ScatterCustomTooltip({ active, payload }: ScatterTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const tierMeta = RISK_TIER_META[pt.risk_tier];
  const invMeta = INVENTORY_STATUS_META[pt.inventory_status];
  const subMeta = SUBSTITUTABILITY_META[pt.substitutability_status];
  const sterMeta = STERILIZATION_META[pt.sterilization_compatibility];

  return (
    <div className="bg-[#1F2937] text-[#F9FAFB] border border-[#374151] rounded-[2px] p-2.5 text-[11.5px] min-w-[250px] max-w-[310px]">
      <div className="flex items-start justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#374151]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono">
            <span className="font-bold text-white">{pt.material_code}</span>
            <span className="text-[10.5px] text-[#9CA3AF]">
              {pt.material_id}
            </span>
          </div>
          <div className="font-semibold text-[#E5E7EB] mt-0.5 leading-snug">
            {pt.material_name}
          </div>
        </div>
        <span
          className={`shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold ${tierMeta.bgClass} ${tierMeta.textClass}`}
        >
          {tierMeta.shortLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums text-[10.5px]">
        <div className="flex justify-between">
          <span className="text-[#9CA3AF]">供應脆弱度 (X)</span>
          <span className="font-mono font-bold">
            {pt.supply_vulnerability_score.toFixed(1)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#9CA3AF]">法規品質衝擊 (Y)</span>
          <span className="font-mono font-bold">
            {pt.regulatory_quality_impact_score.toFixed(1)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#9CA3AF]">影響 SKU</span>
          <span className="font-mono font-bold text-[#93C5FD]">
            {pt.affected_sku_count} 款
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#9CA3AF]">可用 DOS</span>
          <span className="font-mono font-bold">
            {formatDays(pt.dos_available)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#9CA3AF]">年採購額</span>
          <span className="font-mono">
            {formatCompactNtd(pt.annual_spend_ntd).replace('NT$ ', '')}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#9CA3AF]">倉儲廠區</span>
          <span>{PLANT_META[pt.warehouse_plant_code].shortLabel}</span>
        </div>
      </div>

      <div className="mt-1.5 pt-1.5 border-t border-[#374151] flex flex-wrap items-center gap-1">
        <span
          className={`rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold ${invMeta.bgClass} ${invMeta.textClass}`}
        >
          {invMeta.shortLabel}
        </span>
        <span
          className={`rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold ${subMeta.bgClass} ${subMeta.textClass}`}
        >
          {subMeta.shortLabel}
        </span>
        <span className="rounded-[2px] bg-[#374151] text-[#E5E7EB] px-1.5 py-0.5 text-[10px]">
          {sterMeta.shortLabel}
        </span>
        {pt.oem_customer_lock && (
          <span className="inline-flex items-center gap-0.5 rounded-[2px] bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-bold text-[#991B1B]">
            <Lock className="h-2.5 w-2.5" />
            OEM 鎖定
          </span>
        )}
      </div>

      <div className="mt-1.5 text-[10px] text-[#93C5FD]">
        點擊氣泡於下方工作台比對替代方案
      </div>
    </div>
  );
}

export function RiskScatterMatrix({
  points,
  selectedMaterialId,
  heatmapFilter,
  onSelectBubble,
}: RiskScatterMatrixProps) {
  const byTier = useMemo(() => {
    const map: Record<RiskTier, RiskMatrixPoint[]> = {
      CRITICAL: [],
      HIGH: [],
      MEDIUM: [],
      LOW: [],
    };
    for (const p of points) {
      map[p.risk_tier].push(p);
    }
    return map;
  }, [points]);

  const redZoneCount = useMemo(
    () =>
      points.filter(
        (p) =>
          p.supply_vulnerability_score >= 55 &&
          p.regulatory_quality_impact_score >= 55,
      ).length,
    [points],
  );

  return (
    <SectionCard
      title="關鍵物料雙軸風險矩陣（供應脆弱度 × 法規品質衝擊）"
      subtitle="氣泡大小 = 影響電燒刀筆 SKU 數；點擊任一氣泡即刻展開下方替代料對比"
      badge={
        <span className="inline-block rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold font-mono tabular-nums">
          高危紅區 {redZoneCount} 項
        </span>
      }
      action={
        <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
          {RISK_TIER_ORDER.map((tier) => {
            const meta = RISK_TIER_META[tier];
            return (
              <span
                key={tier}
                className="inline-flex items-center gap-1 text-[#4B5563] font-medium tabular-nums"
              >
                <span
                  className="h-2 w-2 rounded-[1px]"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.shortLabel} ({byTier[tier].length})
              </span>
            );
          })}
        </div>
      }
      className="h-full"
    >
      {/* Quadrant Guide Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2 text-[10.5px]">
        <div className="rounded-[2px] bg-[#FEE2E2]/70 border border-[#FCA5A5] px-2 py-0.5 text-[#991B1B] font-semibold truncate">
          右上｜建立二源 / 防呆紅區
        </div>
        <div className="rounded-[2px] bg-[#FEF3C7]/70 border border-[#FCD34D] px-2 py-0.5 text-[#92400E] font-semibold truncate">
          左上｜法規驗證瓶頸區
        </div>
        <div className="rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 text-[#1E40AF] font-semibold truncate">
          右下｜交期波動監控區
        </div>
        <div className="rounded-[2px] bg-[#F3F4F6] border border-[#D1D5DB] px-2 py-0.5 text-[#374151] font-semibold truncate">
          左下｜常規採購區
        </div>
      </div>

      {points.length === 0 ? (
        <div className="h-[310px] flex items-center justify-center">
          <EmptyState
            title="無符合篩選條件的風險物料"
            description="請調整上方全域切片條件以檢視完整風險氣泡分佈。"
            className="w-full"
          />
        </div>
      ) : (
        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 12, right: 16, bottom: 22, left: 4 }}>
              <ReferenceArea
                x1={55}
                x2={100}
                y1={55}
                y2={100}
                fill="#FEE2E2"
                fillOpacity={0.5}
                label={{
                  value: '第二供應商 / 防呆紅區',
                  position: 'insideBottomRight',
                  fill: '#991B1B',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
              <ReferenceArea
                x1={0}
                x2={55}
                y1={55}
                y2={100}
                fill="#FEF3C7"
                fillOpacity={0.35}
                label={{
                  value: '法規驗證瓶頸區',
                  position: 'insideTopLeft',
                  fill: '#92400E',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
              <ReferenceArea
                x1={55}
                x2={100}
                y1={0}
                y2={55}
                fill="#EFF6FF"
                fillOpacity={0.45}
                label={{
                  value: '交期波動監控區',
                  position: 'insideBottomRight',
                  fill: '#1E40AF',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
              <ReferenceArea
                x1={0}
                x2={55}
                y1={0}
                y2={55}
                fill="#F9FAFB"
                fillOpacity={0.6}
                label={{
                  value: '常規採購區',
                  position: 'insideBottomLeft',
                  fill: '#4B5563',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#D1D5DB"
                strokeOpacity={0.7}
              />
              <ReferenceLine x={55} stroke="#9CA3AF" strokeDasharray="4 4" />
              <ReferenceLine y={55} stroke="#9CA3AF" strokeDasharray="4 4" />

              <XAxis
                type="number"
                dataKey="supply_vulnerability_score"
                name="供應脆弱度"
                domain={[0, 100]}
                ticks={[0, 20, 40, 55, 75, 100]}
                tick={{ fontSize: 10.5, fill: '#4B5563' }}
                axisLine={{ stroke: '#D1D5DB' }}
                tickLine={false}
                label={{
                  value: '供應脆弱度（單源＋交期＋波動）→',
                  position: 'insideBottom',
                  offset: -14,
                  fontSize: 10.5,
                  fill: '#4B5563',
                  fontWeight: 600,
                }}
              />
              <YAxis
                type="number"
                dataKey="regulatory_quality_impact_score"
                name="法規品質衝擊"
                domain={[0, 100]}
                ticks={[0, 20, 40, 55, 75, 100]}
                tick={{ fontSize: 10.5, fill: '#4B5563' }}
                axisLine={{ stroke: '#D1D5DB' }}
                tickLine={false}
                width={40}
                label={{
                  value: '法規與品質衝擊 ↑',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 8,
                  style: {
                    textAnchor: 'middle',
                    fontSize: 10.5,
                    fill: '#4B5563',
                    fontWeight: 600,
                  },
                }}
              />
              <ZAxis
                type="number"
                dataKey="affected_sku_count"
                range={[65, 380]}
                name="影響 SKU 數"
              />
              <Tooltip
                content={<ScatterCustomTooltip />}
                cursor={{ strokeDasharray: '3 3', stroke: '#118DFF' }}
              />

              {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as RiskTier[]).map(
                (tier) => {
                  const meta = RISK_TIER_META[tier];
                  const seriesData = byTier[tier];
                  return (
                    <Scatter
                      key={tier}
                      name={meta.shortLabel}
                      data={seriesData}
                      fill={meta.color}
                      className="cursor-pointer"
                      onClick={(node) => {
                        const raw = node as unknown as {
                          material_id?: string;
                          payload?: RiskMatrixPoint;
                        };
                        const matId =
                          raw?.material_id ?? raw?.payload?.material_id;
                        if (matId) onSelectBubble(matId);
                      }}
                    >
                      {seriesData.map((pt) => {
                        const isSelected = pt.material_id === selectedMaterialId;
                        const matchesHeatmap =
                          !heatmapFilter ||
                          (pt.risk_tier === heatmapFilter.riskTier &&
                            pt.substitutability_status ===
                              heatmapFilter.substitutability);
                        return (
                          <Cell
                            key={pt.material_id}
                            fill={meta.color}
                            fillOpacity={
                              isSelected ? 1 : matchesHeatmap ? 0.8 : 0.16
                            }
                            stroke={isSelected ? '#1F2937' : '#FFFFFF'}
                            strokeWidth={isSelected ? 2.5 : 1.2}
                          />
                        );
                      })}
                    </Scatter>
                  );
                },
              )}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </SectionCard>
  );
}
