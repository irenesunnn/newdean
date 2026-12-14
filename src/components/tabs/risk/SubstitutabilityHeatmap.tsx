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
  if (count === 0) return { bg: '#FFFFFF', text: '#CBD5E1' };

  if (tier === 'CRITICAL' && status === 'NON_SUBSTITUTABLE') {
    return { bg: '#B91C1C', text: '#FFFFFF' };
  }
  if (
    (tier === 'CRITICAL' || tier === 'HIGH') &&
    (status === 'NON_SUBSTITUTABLE' || status === 'NEEDS_REGULATORY_BIO_CHANGE')
  ) {
    const alpha = Math.min(0.32, 0.12 + pctOfTier / 220);
    return { bg: `rgba(185, 28, 28, ${alpha})`, text: '#7F1D1D' };
  }
  if (status === 'AVL_APPROVED') {
    const alpha = Math.min(0.32, 0.1 + pctOfTier / 220);
    return { bg: `rgba(15, 118, 110, ${alpha})`, text: '#115E59' };
  }
  if (status === 'NEEDS_PQ_VALIDATION') {
    const alpha = Math.min(0.28, 0.08 + pctOfTier / 240);
    return { bg: `rgba(29, 78, 216, ${alpha})`, text: '#1E3A8A' };
  }
  if (status === 'NEEDS_REGULATORY_BIO_CHANGE') {
    const alpha = Math.min(0.3, 0.1 + pctOfTier / 240);
    return { bg: `rgba(180, 83, 9, ${alpha})`, text: '#78350F' };
  }
  return { bg: 'rgba(100, 116, 139, 0.14)', text: '#334155' };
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
      title="風險分級 × 可替代性矩陣"
      badge={
        <span className="inline-block rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold font-mono tabular-nums">
          高危缺口 {blackHoleCount} 項
        </span>
      }
      metaRight="點擊格子篩選下方比對"
      className="h-full"
    >
      <div className="flex-1 flex items-center overflow-x-auto">
        <table className="w-full border-collapse text-[12px] min-w-[380px]">
          <thead>
            <tr>
              <th className="bg-[#F8FAFC] px-2.5 py-2 border border-[#CBD5E1] font-bold text-left text-[#334155]">
                風險 \ 就緒度
              </th>
              {SUB_STATUSES.map((st) => (
                <th
                  key={st}
                  className="bg-[#F8FAFC] px-2 py-2 border border-[#CBD5E1] font-bold text-center text-[#334155] leading-snug"
                >
                  {SUBSTITUTABILITY_META[st].shortLabel}
                </th>
              ))}
              <th className="bg-[#F8FAFC] px-2 py-2 border border-[#CBD5E1] font-bold text-center text-[#334155]">
                合計
              </th>
            </tr>
          </thead>
          <tbody>
            {matrix.map(({ tier, total, cells }) => {
              const tierMeta = RISK_TIER_META[tier];
              return (
                <tr key={tier}>
                  <td className="bg-[#F8FAFC] px-2.5 py-3 border border-[#E2E8F0] font-semibold text-[#0F172A] whitespace-nowrap">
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
                          outline: isActive ? '2px solid #1D4ED8' : undefined,
                          outlineOffset: isActive ? '-2px' : undefined,
                        }}
                        className={`px-2 py-3 border border-[#E2E8F0] text-center font-mono tabular-nums ${
                          cell.count > 0
                            ? 'cursor-pointer hover:ring-2 hover:ring-inset hover:ring-[#1D4ED8]'
                            : ''
                        }`}
                        title={`${tierMeta.label} × ${SUBSTITUTABILITY_META[cell.substitutability_status].label}：${cell.count} 項（${cell.pct.toFixed(1)}%）`}
                      >
                        <div className="text-[14px] font-bold leading-none">
                          {cell.count || '—'}
                        </div>
                        {cell.count > 0 && (
                          <div className="text-[10px] mt-1 opacity-85">
                            {isCriticalHole ? '重點缺口' : `${cell.pct.toFixed(0)}%`}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="bg-[#F8FAFC] px-2 py-3 border border-[#E2E8F0] text-center font-mono font-bold tabular-nums text-[#0F172A]">
                    {total}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}
