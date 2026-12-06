import { useMemo } from 'react';
import type {
  RiskMatrixPoint,
  RiskTier,
  SubstitutabilityStatus,
} from '../../../types/dashboard';
import {
  RISK_TIER_META,
  SUBSTITUTABILITY_META,
} from '../../../utils/formatters';
import { SectionCard } from '../../shared/UiPrimitives';

export interface HeatmapFilter {
  riskTier: RiskTier;
  substitutability: SubstitutabilityStatus;
}

interface SubstitutabilityHeatmapProps {
  points: RiskMatrixPoint[];
  activeCell: HeatmapFilter | null;
  onSelectCell: (cell: HeatmapFilter | null) => void;
}

const TIERS: RiskTier[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const SUB_STATUSES: SubstitutabilityStatus[] = [
  'AVL_APPROVED',
  'NEEDS_PQ_VALIDATION',
  'NEEDS_REGULATORY_BIO_CHANGE',
  'NON_SUBSTITUTABLE',
];

function getCellStyle(
  tier: RiskTier,
  status: SubstitutabilityStatus,
  count: number,
  pctOfTier: number,
): { bg: string; text: string } {
  if (count === 0) return { bg: '#FFFFFF', text: '#D1D5DB' };

  if (tier === 'CRITICAL' && status === 'NON_SUBSTITUTABLE') {
    return { bg: '#C83232', text: '#FFFFFF' };
  }
  if (
    (tier === 'CRITICAL' || tier === 'HIGH') &&
    (status === 'NON_SUBSTITUTABLE' || status === 'NEEDS_REGULATORY_BIO_CHANGE')
  ) {
    const alpha = Math.min(0.36, 0.14 + pctOfTier / 200);
    return { bg: `rgba(200, 50, 50, ${alpha})`, text: '#7F1D1D' };
  }
  if (status === 'AVL_APPROVED') {
    const alpha = Math.min(0.36, 0.12 + pctOfTier / 200);
    return { bg: `rgba(13, 148, 136, ${alpha})`, text: '#065F46' };
  }
  if (status === 'NEEDS_PQ_VALIDATION') {
    const alpha = Math.min(0.32, 0.1 + pctOfTier / 220);
    return { bg: `rgba(17, 141, 255, ${alpha})`, text: '#1E3A8A' };
  }
  if (status === 'NEEDS_REGULATORY_BIO_CHANGE') {
    const alpha = Math.min(0.34, 0.12 + pctOfTier / 220);
    return { bg: `rgba(217, 119, 6, ${alpha})`, text: '#78350F' };
  }
  return { bg: 'rgba(100, 116, 139, 0.15)', text: '#374151' };
}

export function SubstitutabilityHeatmap({
  points,
  activeCell,
  onSelectCell,
}: SubstitutabilityHeatmapProps) {
  const matrix = useMemo(() => {
    const tierTotals: Record<RiskTier, number> = {
      CRITICAL: 0,
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
    };
    const counts: Record<string, number> = {};

    for (const p of points) {
      tierTotals[p.risk_tier] += 1;
      const key = `${p.risk_tier}__${p.substitutability_status}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }

    return TIERS.map((tier) => {
      const total = tierTotals[tier];
      const cells = SUB_STATUSES.map((status) => {
        const count = counts[`${tier}__${status}`] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
        return {
          risk_tier: tier,
          substitutability_status: status,
          count,
          pct,
        };
      });
      return { tier, total, cells };
    });
  }, [points]);

  const blackHoleCount = useMemo(
    () =>
      points.filter(
        (p) =>
          (p.risk_tier === 'CRITICAL' || p.risk_tier === 'HIGH') &&
          (p.substitutability_status === 'NON_SUBSTITUTABLE' ||
            p.substitutability_status === 'NEEDS_REGULATORY_BIO_CHANGE'),
      ).length,
    [points],
  );

  return (
    <SectionCard
      title="4×4 風險分級 × 可替代性矩陣"
      subtitle="點擊儲存格交叉篩選散佈圖、KPI 與下方換料工作台"
      badge={
        <span className="inline-block rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold font-mono tabular-nums">
          高危缺口 {blackHoleCount} 項
        </span>
      }
      metaRight="點擊交叉篩選"
      className="h-full"
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11.5px] min-w-[380px]">
          <thead>
            <tr>
              <th className="bg-[#F3F4F6] px-2 py-1.5 border border-[#D1D5DB] font-bold text-left text-[#1F2937]">
                風險 \ 就緒度
              </th>
              {SUB_STATUSES.map((st) => (
                <th
                  key={st}
                  className="bg-[#F3F4F6] px-1.5 py-1.5 border border-[#D1D5DB] font-bold text-center text-[#1F2937]"
                >
                  {SUBSTITUTABILITY_META[st].shortLabel}
                </th>
              ))}
              <th className="bg-[#F3F4F6] px-1.5 py-1.5 border border-[#D1D5DB] font-bold text-center text-[#1F2937]">
                合計
              </th>
            </tr>
          </thead>
          <tbody>
            {matrix.map(({ tier, total, cells }) => {
              const tierMeta = RISK_TIER_META[tier];
              return (
                <tr key={tier}>
                  <td className="bg-[#F9FAFB] px-2 py-2 border border-[#E5E7EB] font-semibold text-[#1F2937] whitespace-nowrap">
                    {tierMeta.shortLabel}
                  </td>
                  {cells.map((cell) => {
                    const isActive =
                      activeCell?.riskTier === cell.risk_tier &&
                      activeCell?.substitutability ===
                        cell.substitutability_status;
                    const style = getCellStyle(
                      cell.risk_tier,
                      cell.substitutability_status,
                      cell.count,
                      cell.pct,
                    );
                    const isCriticalHole =
                      cell.risk_tier === 'CRITICAL' &&
                      cell.substitutability_status === 'NON_SUBSTITUTABLE' &&
                      cell.count > 0;

                    return (
                      <td
                        key={cell.substitutability_status}
                        onClick={() => {
                          if (cell.count === 0) return;
                          onSelectCell(
                            isActive
                              ? null
                              : {
                                  riskTier: cell.risk_tier,
                                  substitutability: cell.substitutability_status,
                                },
                          );
                        }}
                        style={{
                          backgroundColor: style.bg,
                          color: style.text,
                          outline: isActive ? '2px solid #118DFF' : undefined,
                          outlineOffset: isActive ? '-2px' : undefined,
                        }}
                        className={`px-1.5 py-2 border border-[#E5E7EB] text-center font-mono tabular-nums ${
                          cell.count > 0
                            ? 'cursor-pointer hover:ring-2 hover:ring-inset hover:ring-[#118DFF]'
                            : ''
                        }`}
                        title={`${tierMeta.label} × ${SUBSTITUTABILITY_META[cell.substitutability_status].label}：${cell.count} 項（${cell.pct.toFixed(1)}%）`}
                      >
                        <div className="text-[14px] font-bold leading-none">
                          {cell.count || '—'}
                        </div>
                        {cell.count > 0 && (
                          <div className="text-[9.5px] mt-0.5 opacity-85">
                            {isCriticalHole ? '風險黑洞' : `${cell.pct.toFixed(0)}%`}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="bg-[#F3F4F6] px-1.5 py-2 border border-[#E5E7EB] text-center font-mono font-bold tabular-nums text-[#1F2937]">
                    {total}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 100% Stacked Coverage Bars per Tier */}
      <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] space-y-1.5">
        <div className="flex items-center justify-between text-[10.5px] font-bold text-[#4B5563]">
          <span>各風險層替代就緒度結構 (100%)</span>
          <span className="font-normal text-[#6B7280]">AVL 可切比率</span>
        </div>
        {matrix.map(({ tier, total, cells }) => (
          <div key={tier} className="flex items-center gap-2 text-[11px]">
            <span className="w-[68px] shrink-0 font-semibold text-[#374151]">
              {RISK_TIER_META[tier].shortLabel}
            </span>
            <div className="flex-1 h-2.5 bg-[#F3F4F6] rounded-[1px] overflow-hidden flex">
              {total > 0 &&
                cells.map((c) => {
                  if (c.count === 0) return null;
                  const widthPct = (c.count / total) * 100;
                  return (
                    <div
                      key={c.substitutability_status}
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor:
                          SUBSTITUTABILITY_META[c.substitutability_status].color,
                      }}
                      title={`${SUBSTITUTABILITY_META[c.substitutability_status].shortLabel}：${c.count} 項 (${c.pct.toFixed(1)}%)`}
                    />
                  );
                })}
            </div>
            <span className="w-14 text-right font-mono font-bold text-[#1F2937] tabular-nums shrink-0">
              {total > 0
                ? `${Math.round(((cells[0]?.count ?? 0) / total) * 100)}%`
                : '0%'}
            </span>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
