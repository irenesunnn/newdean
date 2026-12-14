import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import type {
  AvlGrade,
  SupplierScorecardPoint,
  SupplierTier,
} from '../../../types/dashboard';
import {
  AVL_GRADE_META,
  AVL_STATUS_META,
  formatCompactNtd,
  formatCountryZh,
  formatNumber,
  formatPct,
} from '../../../utils/formatters';
import { EmptyState, SectionCard } from '../../shared/UiPrimitives';

interface SupplierRiskSectionProps {
  suppliers: SupplierScorecardPoint[];
  resetNonce: number;
  selectedSupplierId: string | null;
  onToggleSupplier: (supplierId: string) => void;
}

type SortKey =
  | 'total_copq_ntd'
  | 'dppm_12m'
  | 'otd_rate_12m_pct'
  | 'rework_case_count_12m'
  | 'avl_grade';

type QuickFilter = 'ALL' | 'A' | 'B' | 'C' | 'SCAR' | 'SKIP_LOT';

const SUPPLIER_TIER_ZH: Record<SupplierTier, string> = {
  OEM_DIRECTED: 'OEM 指定原廠',
  TIER1_COMPONENT: '一階零組件',
  TIER2_RAW_MATERIAL: '二階原料商',
  PACKAGING_STERILE: '無菌包材廠',
};

export function SupplierRiskSection({
  suppliers,
  resetNonce,
  selectedSupplierId,
  onToggleSupplier,
}: SupplierRiskSectionProps) {
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('total_copq_ntd');
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    setSearch('');
    setQuickFilter('ALL');
  }, [resetNonce]);

  const counts = useMemo(() => {
    return {
      all: suppliers.length,
      A: suppliers.filter((s) => s.avl_grade === 'A').length,
      B: suppliers.filter((s) => s.avl_grade === 'B').length,
      C: suppliers.filter((s) => s.avl_grade === 'C').length,
      scar: suppliers.filter((s) => s.scar_active_count > 0).length,
      skipLot: suppliers.filter((s) => s.skip_lot_eligible).length,
    };
  }, [suppliers]);

  const filteredScorecards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = suppliers.filter((s) => {
      if (quickFilter === 'A' || quickFilter === 'B' || quickFilter === 'C') {
        if (s.avl_grade !== quickFilter) return false;
      } else if (quickFilter === 'SCAR') {
        if (s.scar_active_count <= 0) return false;
      } else if (quickFilter === 'SKIP_LOT') {
        if (!s.skip_lot_eligible) return false;
      }

      if (q) {
        const hay =
          `${s.supplier_id} ${s.supplier_name} ${s.country_region} ${formatCountryZh(s.country_region)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const gradeRank: Record<AvlGrade, number> = { C: 3, B: 2, A: 1 };

    return [...list].sort((a, b) => {
      let diff = 0;
      if (sortKey === 'avl_grade') {
        diff = gradeRank[a.avl_grade] - gradeRank[b.avl_grade];
      } else {
        diff = a[sortKey] - b[sortKey];
      }
      if (diff === 0) diff = a.total_copq_ntd - b.total_copq_ntd;
      return sortAsc ? diff : -diff;
    });
  }, [suppliers, search, quickFilter, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'otd_rate_12m_pct');
    }
  };

  return (
    <SectionCard
      title={`供應商品質與跳批資格表 (${filteredScorecards.length} / ${suppliers.length} 家)`}
      badge={
        counts.scar > 0 ? (
          <span className="inline-block rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold font-mono">
            {counts.scar} 家 SCAR 停權
          </span>
        ) : null
      }
      metaRight="點擊列篩選下方案例"
      noPadding
      className="h-full"
    >
      {/* Filter Strip */}
      <div className="px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          {(
            [
              { id: 'ALL', label: `全部 (${counts.all})` },
              { id: 'A', label: `A級 (${counts.A})` },
              { id: 'B', label: `B級 (${counts.B})` },
              { id: 'C', label: `C級 (${counts.C})` },
              { id: 'SCAR', label: `SCAR (${counts.scar})` },
              { id: 'SKIP_LOT', label: `可跳批 (${counts.skipLot})` },
            ] as const
          ).map((chip) => {
            const active = quickFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setQuickFilter(chip.id)}
                className={`rounded-[2px] border px-2 py-0.5 font-semibold tabular-nums transition-colors ${
                  active
                    ? chip.id === 'SCAR'
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-40">
          <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋供應商..."
            className="w-full h-[26px] rounded-[2px] border border-[#CBD5E1] bg-white pl-7 pr-2 text-[11.5px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      {filteredScorecards.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="查無符合條件的供應商"
            description="請清除關鍵字或切換 AVL 分級條件。"
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setQuickFilter('ALL');
                }}
                className="rounded-[2px] bg-[#1D4ED8] text-white px-3 py-1 text-[11px] font-semibold"
              >
                重設供應商篩選
              </button>
            }
          />
        </div>
      ) : (
        <div className="max-h-[300px] overflow-auto">
          <table className="rpt-table min-w-[580px]">
            <thead>
              <tr>
                <th>供應商 / 國別</th>
                <th
                  onClick={() => handleSort('avl_grade')}
                  className="cursor-pointer select-none"
                >
                  <span className="inline-flex items-center gap-0.5">
                    AVL
                    <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                  </span>
                </th>
                <th
                  onClick={() => handleSort('otd_rate_12m_pct')}
                  className="cursor-pointer select-none text-right"
                >
                  OTD %
                </th>
                <th
                  onClick={() => handleSort('dppm_12m')}
                  className="cursor-pointer select-none text-right"
                >
                  DPPM
                </th>
                <th
                  onClick={() => handleSort('rework_case_count_12m')}
                  className="cursor-pointer select-none text-right"
                >
                  重工
                </th>
                <th
                  onClick={() => handleSort('total_copq_ntd')}
                  className="cursor-pointer select-none text-right"
                >
                  COPQ
                </th>
                <th>跳批 / SCAR</th>
              </tr>
            </thead>
            <tbody>
              {filteredScorecards.map((s) => {
                const gradeMeta = AVL_GRADE_META[s.avl_grade];
                const statusMeta = AVL_STATUS_META[s.avl_status];
                const isSelected = selectedSupplierId === s.supplier_id;

                return (
                  <tr
                    key={s.supplier_id}
                    onClick={() => onToggleSupplier(s.supplier_id)}
                    className={`cursor-pointer ${
                      isSelected
                        ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#1D4ED8]'
                        : ''
                    }`}
                  >
                    <td className="max-w-[180px]">
                      <div className="font-bold text-[#0F172A] truncate">
                        {s.supplier_name}
                      </div>
                      <div className="text-[10.5px] text-[#64748B] truncate">
                        {formatCountryZh(s.country_region)} ·{' '}
                        {SUPPLIER_TIER_ZH[s.supplier_tier]} ·{' '}
                        {statusMeta.shortLabel}
                      </div>
                    </td>

                    <td className="whitespace-nowrap">
                      <span
                        className={`inline-block rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold ${gradeMeta.bgClass} ${gradeMeta.textClass} ${gradeMeta.borderClass}`}
                      >
                        {gradeMeta.shortLabel}
                      </span>
                    </td>

                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          s.otd_rate_12m_pct < 88
                            ? 'font-bold text-[#B91C1C]'
                            : s.otd_rate_12m_pct < 92
                              ? 'font-semibold text-[#B45309]'
                              : 'text-[#0F766E] font-semibold'
                        }
                      >
                        {formatPct(s.otd_rate_12m_pct)}
                      </span>
                    </td>

                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          s.dppm_12m >= 1000
                            ? 'font-bold text-[#B91C1C]'
                            : 'text-[#334155]'
                        }
                      >
                        {formatNumber(s.dppm_12m)}
                      </span>
                    </td>

                    <td className="text-right font-mono tabular-nums">
                      {s.rework_case_count_12m > 0 ? (
                        <strong className="text-[#0F172A]">
                          {s.rework_case_count_12m}
                        </strong>
                      ) : (
                        <span className="text-[#94A3B8]">0</span>
                      )}
                    </td>

                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      {s.total_copq_ntd > 0 ? (
                        <strong className="text-[#B91C1C]">
                          {formatCompactNtd(s.total_copq_ntd).replace(
                            'NT$ ',
                            '',
                          )}
                        </strong>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </td>

                    <td className="whitespace-nowrap">
                      {s.scar_active_count > 0 ? (
                        <span className="inline-flex items-center gap-0.5 rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10px] font-bold">
                          <ShieldAlert className="h-3 w-3" />
                          SCAR ×{s.scar_active_count}
                        </span>
                      ) : s.skip_lot_eligible ? (
                        <span className="inline-flex items-center gap-0.5 rounded-[2px] bg-[#D1FAE5] text-[#065F46] px-1.5 py-0.5 text-[10px] font-bold">
                          <CheckCircle2 className="h-3 w-3" />
                          合格 (連{s.consecutive_accepted_lots})
                        </span>
                      ) : (
                        <span className="text-[10.5px] font-mono text-[#64748B]">
                          標準 (連{s.consecutive_accepted_lots})
                        </span>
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
