import { useEffect, useMemo, useState } from 'react';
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
  formatNtd,
  formatNumber,
  formatPct,
} from '../../../utils/formatters';
import { DataBarCell, EmptyState, SectionCard } from '../../shared/UiPrimitives';

interface SupplierRiskSectionProps {
  suppliers: SupplierScorecardPoint[];
  totalCatalogSuppliers: number;
  isGlobalFiltered: boolean;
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

interface ScatterDatum extends SupplierScorecardPoint {
  bubbleWeight: number;
  gradeColor: string;
}

interface ScatterTooltipPayload {
  payload?: ScatterDatum;
}

function getGradeColor(grade: AvlGrade): string {
  return AVL_GRADE_META[grade]?.color ?? '#64748B';
}

function CustomSupplierTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ScatterTooltipPayload[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const s = payload[0]?.payload;
  if (!s) return null;

  const gradeMeta = AVL_GRADE_META[s.avl_grade];

  return (
    <div className="bg-[#1F2937] text-[#F9FAFB] rounded-[2px] border border-[#374151] p-2.5 min-w-[235px] max-w-[295px] text-[11.5px]">
      <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-[#374151]">
        <div className="min-w-0">
          <p className="font-bold">{s.supplier_name}</p>
          <p className="text-[10.5px] text-[#9CA3AF]">
            {formatCountryZh(s.country_region)} · {SUPPLIER_TIER_ZH[s.supplier_tier]}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold ${gradeMeta.bgClass} ${gradeMeta.textClass}`}
        >
          {gradeMeta.shortLabel}
        </span>
      </div>

      <div className="mt-1.5 space-y-1 font-mono tabular-nums text-[10.5px]">
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">12M 準交率 OTD</span>
          <span className={s.otd_rate_12m_pct < 90 ? 'text-[#FCA5A5] font-bold' : 'text-[#6EE7B7] font-bold'}>
            {formatPct(s.otd_rate_12m_pct)}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">進料不良率 DPPM</span>
          <span className={s.dppm_12m >= 1000 ? 'text-[#FCA5A5] font-bold' : ''}>
            {formatNumber(s.dppm_12m)} DPPM
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="font-sans text-[#9CA3AF]">範圍重工 / COPQ</span>
          <span className="font-bold text-[#FCA5A5]">
            {s.rework_case_count_12m} 件 · {formatNtd(s.total_copq_ntd)}
          </span>
        </div>
      </div>

      <p className="mt-1.5 text-[10px] text-[#93C5FD]">
        點擊氣泡交叉篩選該供應商之重工與趨勢
      </p>
    </div>
  );
}

export function SupplierRiskSection({
  suppliers,
  totalCatalogSuppliers,
  isGlobalFiltered,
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

  const { maxDppm, dppmTicks } = useMemo(() => {
    const highest = suppliers.reduce((m, s) => Math.max(m, s.dppm_12m), 0);
    const max = Math.max(2500, Math.ceil((highest * 1.25) / 500) * 500);
    const step = max / 5;
    const ticks: number[] = [];
    for (let v = 0; v <= max; v += step) {
      ticks.push(Math.round(v));
    }
    return { maxDppm: max, dppmTicks: ticks };
  }, [suppliers]);

  const scatterData = useMemo<ScatterDatum[]>(() => {
    return suppliers.map((s) => ({
      ...s,
      bubbleWeight: Math.max(80_000, s.total_copq_ntd),
      gradeColor: getGradeColor(s.avl_grade),
    }));
  }, [suppliers]);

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
          `${s.supplier_id} ${s.supplier_name} ${s.supplier_name_en} ${s.country_region} ${formatCountryZh(s.country_region)}`.toLowerCase();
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

  const totals = useMemo(() => {
    const avgOtd =
      filteredScorecards.length > 0
        ? filteredScorecards.reduce((s, x) => s + x.otd_rate_12m_pct, 0) /
          filteredScorecards.length
        : 0;
    const totRwk = filteredScorecards.reduce(
      (s, x) => s + x.rework_case_count_12m,
      0,
    );
    const totCopq = filteredScorecards.reduce(
      (s, x) => s + x.total_copq_ntd,
      0,
    );
    const maxCopq = filteredScorecards.reduce(
      (m, x) => Math.max(m, x.total_copq_ntd),
      1,
    );
    const maxDppmRow = filteredScorecards.reduce(
      (m, x) => Math.max(m, x.dppm_12m),
      1,
    );
    return { avgOtd, totRwk, totCopq, maxCopq, maxDppmRow };
  }, [filteredScorecards]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-stretch">
      {/* Left: Supplier Quality Risk Scatter (5 cols) */}
      <div className="xl:col-span-5 flex flex-col">
        <SectionCard
          title="供應商 OTD % vs DPPM 四象限分佈"
          subtitle={
            isGlobalFiltered
              ? `已依全域切片連動（${suppliers.length} / ${totalCatalogSuppliers} 家，氣泡 = 篩選範圍 COPQ）`
              : 'X 軸準交率 OTD%、Y 軸進料 DPPM、氣泡 = 12M COPQ；點擊氣泡交叉篩選'
          }
          metaRight="氣泡=COPQ"
          className="h-full"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] text-[#4B5563]">
            <div className="flex items-center gap-2.5">
              {(['A', 'B', 'C'] as AvlGrade[]).map((grade) => {
                const meta = AVL_GRADE_META[grade];
                return (
                  <span key={grade} className="inline-flex items-center gap-1">
                    <span
                      className="h-2.5 w-2.5 rounded-[1px]"
                      style={{ backgroundColor: meta.color }}
                    />
                    {meta.shortLabel}
                  </span>
                );
              })}
            </div>
            <span className="text-[10.5px] font-mono text-[#6B7280]">
              {suppliers.length} 家供應商
            </span>
          </div>

          {scatterData.length === 0 ? (
            <EmptyState
              title="目前切片條件無符合供應商"
              description="請調整上方全域篩選條件檢視供應商風險分佈。"
              className="h-[310px]"
            />
          ) : (
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  margin={{ top: 20, right: 16, bottom: 20, left: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <ReferenceArea
                    x1={74}
                    x2={90}
                    y1={1000}
                    y2={maxDppm}
                    fill="#FEE2E2"
                    fillOpacity={0.55}
                    label={{
                      value: '高風險整頓區',
                      position: 'insideTopLeft',
                      fill: '#991B1B',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  />
                  <ReferenceArea
                    x1={94.5}
                    x2={100}
                    y1={0}
                    y2={480}
                    fill="#D1FAE5"
                    fillOpacity={0.6}
                    label={{
                      value: '跳批標竿區',
                      position: 'insideTopRight',
                      fill: '#065F46',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  />
                  <XAxis
                    type="number"
                    dataKey="otd_rate_12m_pct"
                    name="準交率 OTD"
                    domain={[74, 100]}
                    tick={{ fontSize: 10.5, fill: '#6B7280' }}
                    tickFormatter={(v: number) => `${v}%`}
                    label={{
                      value: '12M 準交率 OTD (%)',
                      position: 'insideBottom',
                      offset: -10,
                      fill: '#4B5563',
                      fontSize: 10.5,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="dppm_12m"
                    name="DPPM"
                    domain={[0, maxDppm]}
                    ticks={dppmTicks}
                    tick={{ fontSize: 10.5, fill: '#6B7280' }}
                    width={44}
                  />
                  <ZAxis
                    type="number"
                    dataKey="bubbleWeight"
                    range={[55, 420]}
                    name="累計 COPQ"
                  />
                  <ReferenceLine
                    x={90}
                    stroke="#D97706"
                    strokeDasharray="4 4"
                    strokeWidth={1.2}
                  />
                  <ReferenceLine
                    y={1000}
                    stroke="#C83232"
                    strokeDasharray="4 4"
                    strokeWidth={1.2}
                  />
                  <Tooltip
                    content={<CustomSupplierTooltip />}
                    cursor={{ strokeDasharray: '3 3' }}
                  />
                  <Scatter
                    name="供應商品質風險"
                    data={scatterData}
                    cursor="pointer"
                    onClick={(entry) => {
                      const raw = entry as unknown as {
                        supplier_id?: string;
                        payload?: ScatterDatum;
                      };
                      const supId =
                        raw?.supplier_id ?? raw?.payload?.supplier_id;
                      if (supId) onToggleSupplier(supId);
                    }}
                  >
                    {scatterData.map((s) => {
                      const isSelected = selectedSupplierId === s.supplier_id;
                      const dimmed = selectedSupplierId != null && !isSelected;
                      return (
                        <Cell
                          key={s.supplier_id}
                          fill={s.gradeColor}
                          fillOpacity={dimmed ? 0.22 : 0.82}
                          stroke={isSelected ? '#1F2937' : '#FFFFFF'}
                          strokeWidth={isSelected ? 2.5 : 1.2}
                        />
                      );
                    })}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Right: Sortable Supplier Scorecard Table with Conditional Data Bars & Empty State (7 cols) */}
      <div className="xl:col-span-7 flex flex-col">
        <SectionCard
          title={`合格供應商 (AVL) 績效評分表 (${filteredScorecards.length} / ${suppliers.length} 家)`}
          subtitle="依 ISO 2859-3 追蹤跳批放行與 SCAR 停權；點擊列交叉篩選整頁重工報表"
          badge={
            counts.scar > 0 ? (
              <span className="inline-block rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold font-mono">
                {counts.scar} 家 SCAR 停權
              </span>
            ) : null
          }
          noPadding
          className="h-full"
        >
          {/* Filter Strip */}
          <div className="px-3 py-2 bg-[#F9FAFB] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              {(
                [
                  { id: 'ALL', label: `全部 (${counts.all})` },
                  { id: 'A', label: `A級 (${counts.A})` },
                  { id: 'B', label: `B級 (${counts.B})` },
                  { id: 'C', label: `C級 (${counts.C})` },
                  { id: 'SCAR', label: `SCAR停權 (${counts.scar})` },
                  { id: 'SKIP_LOT', label: `跳批合格 (${counts.skipLot})` },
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
                          ? 'bg-[#C83232] text-white border-[#C83232]'
                          : 'bg-[#118DFF] text-white border-[#118DFF]'
                        : 'bg-white text-[#374151] border-[#D1D5DB] hover:border-[#118DFF]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-44">
              <Search className="h-3.5 w-3.5 text-[#6B7280] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜尋供應商或國別..."
                className="w-full h-[24px] rounded-[2px] border border-[#D1D5DB] bg-white pl-7 pr-2 text-[11.5px] text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#118DFF]"
              />
            </div>
          </div>

          {filteredScorecards.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="查無符合條件的供應商"
                description="請清除供應商關鍵字或切換 AVL 分級篩選條件。"
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setQuickFilter('ALL');
                    }}
                    className="rounded-[2px] bg-[#118DFF] text-white px-3 py-1 text-[11px] font-semibold"
                  >
                    重設供應商篩選
                  </button>
                }
              />
            </div>
          ) : (
            <div className="max-h-[322px] overflow-auto">
              <table className="rpt-table min-w-[660px]">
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
                      12M OTD %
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
                      重工案
                    </th>
                    <th
                      onClick={() => handleSort('total_copq_ntd')}
                      className="cursor-pointer select-none text-right"
                    >
                      COPQ (NTD)
                    </th>
                    <th>Skip-Lot / SCAR</th>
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
                            ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#118DFF]'
                            : ''
                        }`}
                      >
                        <td className="max-w-[190px]">
                          <div className="font-bold text-[#1F2937] truncate">
                            {s.supplier_name}
                          </div>
                          <div className="text-[10px] text-[#6B7280] truncate">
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

                        <td className="text-right">
                          <DataBarCell
                            value={s.otd_rate_12m_pct}
                            maxValue={100}
                            barColor={
                              s.otd_rate_12m_pct >= 92
                                ? '#0D9488'
                                : s.otd_rate_12m_pct >= 88
                                  ? '#D97706'
                                  : '#C83232'
                            }
                            label={formatPct(s.otd_rate_12m_pct)}
                          />
                        </td>

                        <td className="text-right">
                          <DataBarCell
                            value={s.dppm_12m}
                            maxValue={totals.maxDppmRow}
                            barColor={
                              s.dppm_12m >= 1000
                                ? '#C83232'
                                : s.dppm_12m >= 500
                                  ? '#D97706'
                                  : '#64748B'
                            }
                            label={formatNumber(s.dppm_12m)}
                            valueClassName={
                              s.dppm_12m >= 1000 ? 'text-[#C83232]' : ''
                            }
                          />
                        </td>

                        <td className="text-right font-mono tabular-nums">
                          {s.rework_case_count_12m > 0 ? (
                            <strong className="text-[#1F2937]">
                              {s.rework_case_count_12m}
                            </strong>
                          ) : (
                            <span className="text-[#9CA3AF]">0</span>
                          )}
                        </td>

                        <td className="text-right">
                          {s.total_copq_ntd > 0 ? (
                            <DataBarCell
                              value={s.total_copq_ntd}
                              maxValue={totals.maxCopq}
                              barColor="#C83232"
                              label={formatCompactNtd(s.total_copq_ntd).replace(
                                'NT$ ',
                                '',
                              )}
                              valueClassName="text-[#C83232]"
                            />
                          ) : (
                            <span className="font-mono text-[#9CA3AF]">—</span>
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
                            <span className="text-[10.5px] font-mono text-[#6B7280]">
                              標準 (連{s.consecutive_accepted_lots})
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2}>
                      總計 / 平均 ({filteredScorecards.length} 家)
                    </td>
                    <td className="text-right font-mono tabular-nums">
                      {formatPct(totals.avgOtd)}
                    </td>
                    <td className="text-right font-mono">—</td>
                    <td className="text-right font-mono tabular-nums">
                      {totals.totRwk}
                    </td>
                    <td className="text-right font-mono tabular-nums text-[#C83232]">
                      {formatCompactNtd(totals.totCopq).replace('NT$ ', '')}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
