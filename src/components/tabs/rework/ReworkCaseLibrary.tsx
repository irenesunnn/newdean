import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Download,
  ExternalLink,
  Factory,
  FilterX,
  FlaskConical,
  Search,
  Wrench,
} from 'lucide-react';
import type {
  EnrichedReworkCaseRow,
  FailureModeCategory,
  RootCauseCategory,
} from '../../../types/dashboard';
import type { DashboardTabKey, NavigateTabOptions } from '../../../types/viewProps';
import { exportRowsToCsv } from '../../../utils/csvExport';
import {
  CAPA_STATUS_META,
  DETECTION_STAGE_META,
  FAILURE_MODE_META,
  MRB_DISPOSITION_META,
  PLANT_META,
  ROOT_CAUSE_META,
  formatHours,
  formatNtd,
  formatNumber,
} from '../../../utils/formatters';
import { sanitizeProseText } from '../iqc/sanitizeProseText';
import {
  EmptyState,
  PlantBadge,
  SectionCard,
  SterilizationBadge,
} from '../../shared/UiPrimitives';

interface ReworkCaseLibraryProps {
  cases: EnrichedReworkCaseRow[];
  totalCatalogCount: number;
  selectedFailureMode: FailureModeCategory | 'ALL';
  onChangeFailureMode: (v: FailureModeCategory | 'ALL') => void;
  selectedRootCause: RootCauseCategory | 'ALL';
  onChangeRootCause: (v: RootCauseCategory | 'ALL') => void;
  selectedSupplierId: string | null;
  selectedSupplierName: string | null;
  onClearSupplier: () => void;
  resetNonce: number;
  highlightMaterialId?: string | null;
  onSelectMaterial: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
  onResetGlobalFilters?: () => void;
}

type CaseSortKey = 'copq' | 'date' | 'hours';

const FAILURE_MODE_KEYS = Object.keys(
  FAILURE_MODE_META,
) as FailureModeCategory[];
const ROOT_CAUSE_KEYS = Object.keys(ROOT_CAUSE_META) as RootCauseCategory[];

export function ReworkCaseLibrary({
  cases,
  totalCatalogCount,
  selectedFailureMode,
  onChangeFailureMode,
  selectedRootCause,
  onChangeRootCause,
  selectedSupplierId,
  selectedSupplierName,
  onClearSupplier,
  resetNonce,
  highlightMaterialId,
  onSelectMaterial,
  onNavigateTab,
  onResetGlobalFilters,
}: ReworkCaseLibraryProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [materialGapOnly, setMaterialGapOnly] = useState(false);
  const [openCapaOnly, setOpenCapaOnly] = useState(false);
  const [sortBy, setSortBy] = useState<CaseSortKey>('copq');
  const [expandedCaseIds, setExpandedCaseIds] = useState<
    Record<string, boolean>
  >({});

  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  useEffect(() => {
    setLocalSearch('');
    setMaterialGapOnly(false);
    setOpenCapaOnly(false);
    setExpandedCaseIds({});
  }, [resetNonce]);

  useEffect(() => {
    if (!highlightMaterialId) return;
    const primaryTarget = cases.find(
      (c) => c.material_id === highlightMaterialId,
    );
    if (!primaryTarget) return;

    setLocalSearch('');
    setMaterialGapOnly(false);
    setOpenCapaOnly(false);
    setExpandedCaseIds((prev) => ({ ...prev, [primaryTarget.case_id]: true }));

    const timer = window.setTimeout(() => {
      const el = rowRefs.current[primaryTarget.case_id];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 200);

    return () => window.clearTimeout(timer);
  }, [highlightMaterialId, cases]);

  const toggleExpand = (caseId: string) => {
    setExpandedCaseIds((prev) => ({ ...prev, [caseId]: !prev[caseId] }));
  };

  const baseCases = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return cases.filter((c) => {
      if (
        selectedFailureMode !== 'ALL' &&
        c.failure_mode_category !== selectedFailureMode
      ) {
        return false;
      }
      if (
        selectedRootCause !== 'ALL' &&
        c.root_cause_category !== selectedRootCause
      ) {
        return false;
      }
      if (selectedSupplierId && c.supplier_id !== selectedSupplierId) {
        return false;
      }
      if (q) {
        const hay = [
          c.case_id,
          c.ncr_no,
          c.capa_scar_no ?? '',
          c.material_code,
          c.material_name,
          c.supplier_name,
          c.affected_sku_code,
          c.failure_mode_label_zh,
          c.root_cause_label_zh,
          c.failure_description,
          c.material_spec_sensitivity,
          c.iqc_watchpoint,
          c.production_watchpoint,
        ]
          .join(' ')
          .toLowerCase();
        const tokens = q.split(/\s+/).filter(Boolean);
        for (const t of tokens) {
          if (!hay.includes(t)) return false;
        }
      }
      return true;
    });
  }, [
    cases,
    selectedFailureMode,
    selectedRootCause,
    selectedSupplierId,
    localSearch,
  ]);

  const quickCounts = useMemo(
    () => ({
      materialGap: baseCases.filter((c) => c.is_material_mastery_gap).length,
      openCapa: baseCases.filter((c) => c.capa_status !== 'VERIFIED_CLOSED')
        .length,
    }),
    [baseCases],
  );

  const filteredCases = useMemo(() => {
    const list = baseCases.filter((c) => {
      if (materialGapOnly && !c.is_material_mastery_gap) return false;
      if (openCapaOnly && c.capa_status === 'VERIFIED_CLOSED') return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'copq') {
        if (b.total_copq_ntd !== a.total_copq_ntd) {
          return b.total_copq_ntd - a.total_copq_ntd;
        }
      } else if (sortBy === 'hours') {
        if (b.rework_hours !== a.rework_hours) {
          return b.rework_hours - a.rework_hours;
        }
      }
      return b.occurred_date.localeCompare(a.occurred_date);
    });
  }, [baseCases, materialGapOnly, openCapaOnly, sortBy]);

  const hasLocalFilters =
    selectedFailureMode !== 'ALL' ||
    selectedRootCause !== 'ALL' ||
    selectedSupplierId !== null ||
    materialGapOnly ||
    openCapaOnly ||
    localSearch.trim().length > 0;

  const clearLocalFilters = () => {
    onChangeFailureMode('ALL');
    onChangeRootCause('ALL');
    onClearSupplier();
    setMaterialGapOnly(false);
    setOpenCapaOnly(false);
    setLocalSearch('');
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'dalong_rework_cases_2026-05-13.csv',
      [
        '重工單號',
        'NCR編號',
        'SCAR編號',
        '發生日期',
        '廠區',
        '滅菌路線',
        '料號',
        '品名',
        '供應商',
        '受影響SKU',
        '失效模式',
        '根本原因',
        '材料掌握缺口',
        'COPQ(NTD)',
        '重工工時(hr)',
        '報廢數',
        'CAPA狀態',
        'IQC防呆重點',
        '產線防呆重點',
      ],
      filteredCases.map((c) => [
        c.case_id,
        c.ncr_no,
        c.capa_scar_no ?? '',
        c.occurred_date,
        PLANT_META[c.plant_code].shortLabel,
        c.sterilization_method,
        c.material_code,
        c.material_name,
        c.supplier_name,
        c.affected_sku_code,
        FAILURE_MODE_META[c.failure_mode_category].shortLabel,
        ROOT_CAUSE_META[c.root_cause_category].shortLabel,
        c.is_material_mastery_gap ? 'YES' : 'NO',
        c.total_copq_ntd,
        c.rework_hours,
        c.scrapped_qty,
        CAPA_STATUS_META[c.capa_status].shortLabel,
        sanitizeProseText(c.iqc_watchpoint),
        sanitizeProseText(c.production_watchpoint),
      ]),
    );
  };

  return (
    <SectionCard
      title="歷史重工案例與進料 / 產線防呆知識庫"
      badge={
        <span className="inline-block rounded-[2px] bg-[#E2E8F0] text-[#334155] px-1.5 py-0.5 text-[10.5px] font-mono font-bold tabular-nums">
          {filteredCases.length} / {totalCatalogCount} 案
        </span>
      }
      action={
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex border border-[#CBD5E1] rounded-[2px] overflow-hidden text-[11px]">
            {(
              [
                { id: 'copq', label: '依金額' },
                { id: 'date', label: '依日期' },
                { id: 'hours', label: '依工時' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-2 py-0.5 font-semibold transition-colors ${
                  sortBy === opt.id
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-white text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredCases.length === 0}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-[#334155] px-2.5 py-0.5 text-[11px] font-semibold"
          >
            <Download className="h-3 w-3" />
            匯出 CSV
          </button>
        </div>
      }
      noPadding
    >
      {/* Toolbar */}
      <div className="px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="搜尋案號、料號、異常現象或防呆關鍵字..."
              className="w-full h-[28px] rounded-[2px] border border-[#CBD5E1] bg-white pl-7 pr-2 text-[12px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <select
            value={selectedFailureMode}
            onChange={(e) =>
              onChangeFailureMode(
                e.target.value as FailureModeCategory | 'ALL',
              )
            }
            aria-label="篩選失效模式"
            className="h-[28px] rounded-[2px] border border-[#CBD5E1] bg-white px-2 text-[12px] text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">全部失效模式</option>
            {FAILURE_MODE_KEYS.map((key) => (
              <option key={key} value={key}>
                {FAILURE_MODE_META[key].label}
              </option>
            ))}
          </select>

          <select
            value={selectedRootCause}
            onChange={(e) =>
              onChangeRootCause(e.target.value as RootCauseCategory | 'ALL')
            }
            aria-label="篩選根本原因"
            className="h-[28px] rounded-[2px] border border-[#CBD5E1] bg-white px-2 text-[12px] text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">全部根本原因</option>
            {ROOT_CAUSE_KEYS.map((key) => (
              <option key={key} value={key}>
                {ROOT_CAUSE_META[key].label}
              </option>
            ))}
          </select>

          {hasLocalFilters && (
            <button
              type="button"
              onClick={clearLocalFilters}
              className="inline-flex items-center gap-1 rounded-[2px] bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold text-[#334155]"
            >
              <FilterX className="h-3 w-3" />
              清除案例篩選
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMaterialGapOnly((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-semibold tabular-nums transition-colors ${
              materialGapOnly
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                : 'bg-white text-[#1E40AF] border-[#BFDBFE] hover:bg-[#EFF6FF]'
            }`}
          >
            <AlertTriangle className="h-3 w-3" />
            僅看材料掌握缺口 ({quickCounts.materialGap})
          </button>

          <button
            type="button"
            onClick={() => setOpenCapaOnly((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-semibold tabular-nums transition-colors ${
              openCapaOnly
                ? 'bg-[#B45309] text-white border-[#B45309]'
                : 'bg-white text-[#92400E] border-[#FCD34D] hover:bg-[#FEF3C7]'
            }`}
          >
            <Wrench className="h-3 w-3" />
            未結案 CAPA ({quickCounts.openCapa})
          </button>

          {selectedSupplierId && selectedSupplierName && (
            <button
              type="button"
              onClick={onClearSupplier}
              className="inline-flex items-center gap-1 rounded-[2px] bg-[#1E293B] text-white px-2 py-0.5 font-semibold"
            >
              供應商：{selectedSupplierName}
              <FilterX className="h-3 w-3" />
            </button>
          )}

          <span className="ml-auto text-[11px] text-[#64748B]">
            點選任一列展開 CTQ 與進料 / 產線防呆重點
          </span>
        </div>
      </div>

      {filteredCases.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="查無符合條件的重工案例"
            description="請調整篩選條件或重設全域篩選。"
            action={
              <div className="flex items-center gap-2">
                {hasLocalFilters && (
                  <button
                    type="button"
                    onClick={clearLocalFilters}
                    className="rounded-[2px] bg-[#1D4ED8] text-white px-3 py-1 text-[11px] font-semibold"
                  >
                    清除案例篩選
                  </button>
                )}
                {onResetGlobalFilters && (
                  <button
                    type="button"
                    onClick={onResetGlobalFilters}
                    className="rounded-[2px] border border-[#CBD5E1] bg-white text-[#334155] px-3 py-1 text-[11px] font-semibold"
                  >
                    重設全域篩選
                  </button>
                )}
              </div>
            }
          />
        </div>
      ) : (
        <div className="overflow-auto max-h-[460px]">
          <table className="rpt-table min-w-[840px]">
            <thead>
              <tr>
                <th className="w-[30px]" aria-label="展開" />
                <th>案號 / NCR / 日期</th>
                <th>廠區 / 滅菌</th>
                <th>肇因料號 / 受影響 SKU</th>
                <th>供應商</th>
                <th>失效模式 / 根因</th>
                <th className="text-right">COPQ (NTD)</th>
                <th className="text-right">工時 / 報廢</th>
                <th className="text-center">CAPA</th>
              </tr>
            </thead>
            <tbody>
              {filteredCases.map((c) => {
                const isExpanded = Boolean(expandedCaseIds[c.case_id]);
                const isHighlighted =
                  highlightMaterialId != null &&
                  c.material_id === highlightMaterialId;

                const fmMeta = FAILURE_MODE_META[c.failure_mode_category];
                const rcMeta = ROOT_CAUSE_META[c.root_cause_category];
                const capaMeta = CAPA_STATUS_META[c.capa_status];
                const stageMeta = DETECTION_STAGE_META[c.detection_stage];
                const mrbMeta = MRB_DISPOSITION_META[c.mrb_disposition];

                return (
                  <Fragment key={c.case_id}>
                    <tr
                      ref={(el) => {
                        rowRefs.current[c.case_id] = el;
                      }}
                      onClick={() => toggleExpand(c.case_id)}
                      className={`cursor-pointer ${
                        isHighlighted
                          ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#1D4ED8]'
                          : isExpanded
                            ? '!bg-[#F8FAFC]'
                            : ''
                      }`}
                    >
                      <td className="text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpand(c.case_id);
                          }}
                          className="p-0.5 text-[#64748B] hover:text-[#0F172A]"
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? '收合' : '展開'}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-[#1D4ED8]" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="font-mono font-bold text-[#0F172A]">
                          {c.case_id}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#64748B]">
                          {c.occurred_date} · {c.capa_scar_no ?? c.ncr_no}
                        </div>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <PlantBadge plant={c.plant_code} compact />
                          <SterilizationBadge
                            value={c.sterilization_method}
                            compact
                          />
                        </div>
                      </td>

                      <td className="max-w-[200px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectMaterial(c.material_id);
                            }}
                            className="inline-flex items-center gap-0.5 font-mono font-bold text-[#1D4ED8] hover:underline"
                          >
                            {c.material_code}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </button>
                          <span className="rounded-[2px] bg-[#F1F5F9] border border-[#CBD5E1] px-1 py-0 text-[10px] font-mono font-bold text-[#334155]">
                            {c.affected_sku_code}
                          </span>
                        </div>
                        <div className="text-[11.5px] font-medium text-[#0F172A] line-clamp-1 mt-0.5">
                          {c.material_name}
                        </div>
                      </td>

                      <td className="max-w-[140px]">
                        <div className="font-medium text-[#0F172A] truncate">
                          {c.supplier_name.split(' ')[0]}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#64748B] truncate">
                          {c.lot_no}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`inline-block rounded-[2px] border px-1.5 py-0.5 text-[10.5px] font-bold ${fmMeta.bgClass} ${fmMeta.textClass} ${fmMeta.borderClass}`}
                        >
                          {fmMeta.shortLabel}
                        </span>
                        <div className="mt-0.5 flex items-center gap-1 flex-wrap text-[10.5px]">
                          <span className="text-[#475569]">
                            {rcMeta.shortLabel}
                          </span>
                          {c.is_material_mastery_gap && (
                            <span className="rounded-[2px] bg-[#DBEAFE] text-[#1E40AF] px-1 py-0 font-bold">
                              材料缺口
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="text-right font-mono font-bold tabular-nums text-[#B91C1C] whitespace-nowrap">
                        {formatNumber(c.total_copq_ntd)}
                      </td>

                      <td className="text-right font-mono tabular-nums whitespace-nowrap text-[#334155]">
                        {formatHours(c.rework_hours)}
                        {c.scrapped_qty > 0 && (
                          <div className="text-[10.5px] text-[#64748B]">
                            報廢 {formatNumber(c.scrapped_qty)}
                          </div>
                        )}
                      </td>

                      <td className="text-center whitespace-nowrap">
                        <span
                          className={`inline-block rounded-[2px] border px-1.5 py-0.5 text-[10.5px] font-bold ${capaMeta.bgClass} ${capaMeta.textClass} ${capaMeta.borderClass}`}
                        >
                          {capaMeta.shortLabel}
                        </span>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="!bg-[#F8FAFC]">
                        <td
                          colSpan={9}
                          className="p-3 border-b border-[#CBD5E1]"
                        >
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
                              <div className="rounded-[2px] bg-white border border-[#CBD5E1] px-2.5 py-1.5">
                                <div className="text-[10.5px] text-[#64748B]">
                                  檢出階段
                                </div>
                                <div className="font-bold text-[#0F172A] mt-0.5">
                                  {stageMeta.label}
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#CBD5E1] px-2.5 py-1.5">
                                <div className="text-[10.5px] text-[#64748B]">
                                  MRB 處置
                                </div>
                                <div className="font-bold text-[#0F172A] mt-0.5">
                                  {mrbMeta.label}
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#CBD5E1] px-2.5 py-1.5 font-mono tabular-nums">
                                <div className="font-sans text-[10.5px] text-[#64748B]">
                                  人工＋重測費
                                </div>
                                <div className="font-bold text-[#0F172A] mt-0.5">
                                  {formatNtd(c.rework_labor_and_test_cost_ntd)}
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#CBD5E1] px-2.5 py-1.5 font-mono tabular-nums">
                                <div className="font-sans text-[10.5px] text-[#64748B]">
                                  報廢材料損失
                                </div>
                                <div className="font-bold text-[#B91C1C] mt-0.5">
                                  {formatNtd(c.scrap_cost_ntd)}
                                </div>
                              </div>
                            </div>

                            <div className="rounded-[2px] bg-white border border-[#CBD5E1] p-2.5 text-[11.5px]">
                              <p className="font-bold text-[#0F172A] mb-0.5">
                                異常摘要（{c.affected_sku_code}{' '}
                                {c.affected_product_name}）
                              </p>
                              <p className="text-[#334155] leading-relaxed">
                                {sanitizeProseText(c.failure_description)}
                              </p>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 text-[11.5px]">
                              <div className="rounded-[2px] bg-[#FEF3C7]/60 border border-[#FCD34D] p-2.5">
                                <div className="flex items-center gap-1 font-bold text-[#92400E] mb-0.5">
                                  <FlaskConical className="h-3.5 w-3.5 shrink-0" />
                                  材料規格敏感點 (CTQ)
                                </div>
                                <p className="text-[#0F172A] leading-relaxed">
                                  {sanitizeProseText(
                                    c.material_spec_sensitivity,
                                  )}
                                </p>
                              </div>
                              <div className="rounded-[2px] bg-[#FEE2E2]/55 border border-[#FCA5A5] p-2.5">
                                <div className="flex items-center gap-1 font-bold text-[#991B1B] mb-0.5">
                                  <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                                  IQC 進料必檢防呆
                                </div>
                                <p className="text-[#0F172A] leading-relaxed font-medium">
                                  {sanitizeProseText(c.iqc_watchpoint)}
                                </p>
                              </div>
                              <div className="rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] p-2.5">
                                <div className="flex items-center gap-1 font-bold text-[#1E3A8A] mb-0.5">
                                  <Factory className="h-3.5 w-3.5 shrink-0" />
                                  產線領料與製程防呆
                                </div>
                                <p className="text-[#0F172A] leading-relaxed">
                                  {sanitizeProseText(c.production_watchpoint)}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectMaterial(c.material_id)}
                                className="inline-flex items-center gap-1 rounded-[2px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] px-2.5 py-1 text-[11px] font-semibold"
                              >
                                查看物料明細
                                <ExternalLink className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateTab('iqc_triage', {
                                    highlightMaterialId: c.material_id,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-[2px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-2.5 py-1 text-[11px] font-semibold"
                              >
                                查看 IQC 待檢批
                                <ArrowUpRight className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}
