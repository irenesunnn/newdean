import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Download,
  ExternalLink,
  Factory,
  FilterX,
  FlaskConical,
  Search,
  ShieldAlert,
  Wrench,
  XCircle,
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
  formatCompactNtd,
  formatHours,
  formatNtd,
  formatNumber,
} from '../../../utils/formatters';
import { sanitizeProseText } from '../iqc/sanitizeProseText';
import {
  DataBarCell,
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
  selectedMonth: string | null;
  onClearMonth: () => void;
  resetNonce: number;
  highlightMaterialId?: string | null;
  highlightCaseId?: string | null;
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
  selectedMonth,
  onClearMonth,
  resetNonce,
  highlightMaterialId,
  highlightCaseId,
  onSelectMaterial,
  onNavigateTab,
  onResetGlobalFilters,
}: ReworkCaseLibraryProps) {
  const [localSearch, setLocalSearch] = useState('');
  const [materialGapOnly, setMaterialGapOnly] = useState(false);
  const [unverifiedSubOnly, setUnverifiedSubOnly] = useState(false);
  const [openCapaOnly, setOpenCapaOnly] = useState(false);
  const [sortBy, setSortBy] = useState<CaseSortKey>('copq');
  const [expandedCaseIds, setExpandedCaseIds] = useState<
    Record<string, boolean>
  >({});

  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  useEffect(() => {
    setLocalSearch('');
    setMaterialGapOnly(false);
    setUnverifiedSubOnly(false);
    setOpenCapaOnly(false);
    setExpandedCaseIds({});
  }, [resetNonce]);

  useEffect(() => {
    if (!highlightCaseId && !highlightMaterialId) return;

    const primaryTarget =
      (highlightCaseId
        ? cases.find((c) => c.case_id === highlightCaseId)
        : undefined) ??
      (highlightMaterialId
        ? cases.find((c) => c.material_id === highlightMaterialId)
        : undefined);

    if (!primaryTarget) return;

    setLocalSearch('');
    setMaterialGapOnly(false);
    setUnverifiedSubOnly(false);
    setOpenCapaOnly(false);
    setExpandedCaseIds((prev) => ({ ...prev, [primaryTarget.case_id]: true }));

    const timer = window.setTimeout(() => {
      const el = rowRefs.current[primaryTarget.case_id];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 200);

    return () => window.clearTimeout(timer);
  }, [highlightCaseId, highlightMaterialId, cases]);

  const toggleExpand = (caseId: string) => {
    setExpandedCaseIds((prev) => ({ ...prev, [caseId]: !prev[caseId] }));
  };

  // GAP-09: Base cases after failureMode / rootCause / supplier / month / localSearch
  // so the 3 quick toggle chips ALWAYS display accurate counts for the active slice!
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
      if (selectedMonth && c.occurred_month !== selectedMonth) {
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
    selectedMonth,
    localSearch,
  ]);

  const quickCounts = useMemo(
    () => ({
      materialGap: baseCases.filter((c) => c.is_material_mastery_gap).length,
      unverifiedSub: baseCases.filter((c) => c.is_unverified_substitution)
        .length,
      openCapa: baseCases.filter((c) => c.capa_status !== 'VERIFIED_CLOSED')
        .length,
    }),
    [baseCases],
  );

  const filteredCases = useMemo(() => {
    const list = baseCases.filter((c) => {
      if (materialGapOnly && !c.is_material_mastery_gap) return false;
      if (unverifiedSubOnly && !c.is_unverified_substitution) return false;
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
  }, [baseCases, materialGapOnly, unverifiedSubOnly, openCapaOnly, sortBy]);

  const totals = useMemo(() => {
    const totalCopq = filteredCases.reduce((s, c) => s + c.total_copq_ntd, 0);
    const totalHours = filteredCases.reduce((s, c) => s + c.rework_hours, 0);
    const totalScrap = filteredCases.reduce((s, c) => s + c.scrapped_qty, 0);
    const maxCopq = filteredCases.reduce(
      (m, c) => Math.max(m, c.total_copq_ntd),
      1,
    );
    return { totalCopq, totalHours, totalScrap, maxCopq };
  }, [filteredCases]);

  const hasLocalFilters =
    selectedFailureMode !== 'ALL' ||
    selectedRootCause !== 'ALL' ||
    selectedSupplierId !== null ||
    selectedMonth !== null ||
    materialGapOnly ||
    unverifiedSubOnly ||
    openCapaOnly ||
    localSearch.trim().length > 0;

  const clearLocalFilters = () => {
    onChangeFailureMode('ALL');
    onChangeRootCause('ALL');
    onClearSupplier();
    onClearMonth();
    setMaterialGapOnly(false);
    setUnverifiedSubOnly(false);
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
      title="高衝擊品質重工與 CAPA / SCAR 防呆知識庫"
      subtitle={`收錄近 12 個月 ${totalCatalogCount} 件 NCR / CAPA 紀錄；點擊任一列展開 CTQ 紅線、IQC 進料防呆與產線領料防呆`}
      badge={
        <span className="inline-block rounded-[2px] bg-[#E5E7EB] text-[#374151] px-1.5 py-0.5 text-[10.5px] font-mono font-bold tabular-nums">
          {filteredCases.length} / {totalCatalogCount} 案
        </span>
      }
      action={
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex border border-[#D1D5DB] rounded-[2px] overflow-hidden text-[11px]">
            {(
              [
                { id: 'copq', label: '依 COPQ' },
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
                    ? 'bg-[#1F2937] text-white'
                    : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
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
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] disabled:opacity-40 text-[#374151] px-2 py-0.5 text-[11px] font-semibold"
          >
            <Download className="h-3 w-3" />
            匯出 CSV
          </button>
        </div>
      }
      noPadding
    >
      {/* Toolbar */}
      <div className="px-3 py-2 bg-[#F9FAFB] border-b border-[#E5E7EB] space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-[#6B7280] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="搜尋案號 (RWK-2025-018)、料號、鈷、Gamma、5550Vp..."
              className="w-full h-[26px] rounded-[2px] border border-[#D1D5DB] bg-white pl-7 pr-2 text-[11.5px] text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#118DFF]"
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
            className="h-[26px] rounded-[2px] border border-[#D1D5DB] bg-white px-2 text-[11.5px] text-[#1F2937] focus:outline-none focus:border-[#118DFF]"
          >
            <option value="ALL">全部失效模式 (7)</option>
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
            className="h-[26px] rounded-[2px] border border-[#D1D5DB] bg-white px-2 text-[11.5px] text-[#1F2937] focus:outline-none focus:border-[#118DFF]"
          >
            <option value="ALL">全部根本原因 (7)</option>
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
              className="inline-flex items-center gap-1 rounded-[2px] bg-white hover:bg-[#F3F4F6] border border-[#D1D5DB] px-2 py-0.5 text-[11px] font-semibold text-[#374151]"
            >
              <FilterX className="h-3 w-3" />
              清除案例篩選
            </button>
          )}
        </div>

        {/* Synchronized Quick Toggle Chips (GAP-09) */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMaterialGapOnly((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-semibold tabular-nums transition-colors ${
              materialGapOnly
                ? 'bg-[#118DFF] text-white border-[#118DFF]'
                : 'bg-white text-[#1E40AF] border-[#BFDBFE] hover:bg-[#EFF6FF]'
            }`}
          >
            <AlertTriangle className="h-3 w-3" />
            僅看材料掌握缺口 ({quickCounts.materialGap})
          </button>

          <button
            type="button"
            onClick={() => setUnverifiedSubOnly((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-semibold tabular-nums transition-colors ${
              unverifiedSubOnly
                ? 'bg-[#C83232] text-white border-[#C83232]'
                : 'bg-white text-[#991B1B] border-[#FCA5A5] hover:bg-[#FEE2E2]'
            }`}
          >
            <ShieldAlert className="h-3 w-3" />
            未驗證換料 / 跨滅菌誤領 ({quickCounts.unverifiedSub})
          </button>

          <button
            type="button"
            onClick={() => setOpenCapaOnly((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-semibold tabular-nums transition-colors ${
              openCapaOnly
                ? 'bg-[#D97706] text-white border-[#D97706]'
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
              className="inline-flex items-center gap-1 rounded-[2px] bg-[#1F2937] text-white px-2 py-0.5 font-semibold"
            >
              供應商：{selectedSupplierName}
              <FilterX className="h-3 w-3" />
            </button>
          )}

          {selectedMonth && (
            <button
              type="button"
              onClick={onClearMonth}
              className="inline-flex items-center gap-1 rounded-[2px] bg-[#1F2937] text-white px-2 py-0.5 font-mono font-semibold"
            >
              月份：{selectedMonth}
              <FilterX className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {filteredCases.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="查無符合條件的重工案例"
            description="請放寬案例篩選條件或清除全域切片條件。"
            action={
              <div className="flex items-center gap-2">
                {hasLocalFilters && (
                  <button
                    type="button"
                    onClick={clearLocalFilters}
                    className="rounded-[2px] bg-[#118DFF] text-white px-3 py-1 text-[11px] font-semibold"
                  >
                    清除案例庫篩選
                  </button>
                )}
                {onResetGlobalFilters && (
                  <button
                    type="button"
                    onClick={onResetGlobalFilters}
                    className="rounded-[2px] border border-[#D1D5DB] bg-white text-[#374151] px-3 py-1 text-[11px] font-semibold"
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
          <table className="rpt-table min-w-[1080px]">
            <thead>
              <tr>
                <th className="w-[30px]" aria-label="展開" />
                <th>案號 / NCR / 日期</th>
                <th>廠區 / 滅菌</th>
                <th>肇因料號 / 受影響 SKU</th>
                <th>供應商</th>
                <th>失效模式 / 根因</th>
                <th className="text-right">COPQ (NTD)</th>
                <th className="text-right">工時</th>
                <th className="text-center">CAPA</th>
              </tr>
            </thead>
            <tbody>
              {filteredCases.map((c) => {
                const isExpanded = Boolean(expandedCaseIds[c.case_id]);
                const isHighlighted =
                  (highlightCaseId != null && c.case_id === highlightCaseId) ||
                  (highlightMaterialId != null &&
                    c.material_id === highlightMaterialId);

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
                          ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#118DFF]'
                          : isExpanded
                            ? '!bg-[#F3F4F6]'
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
                          className="p-0.5 text-[#6B7280] hover:text-[#1F2937]"
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? '收合' : '展開'}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-[#118DFF]" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-1 font-mono font-bold text-[#1F2937]">
                          <span>{c.case_id}</span>
                          {isHighlighted && (
                            <span className="rounded-[2px] bg-[#118DFF] text-white px-1 py-0 text-[9.5px]">
                              焦點
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-[#6B7280]">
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

                      <td className="max-w-[250px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectMaterial(c.material_id);
                            }}
                            className="inline-flex items-center gap-0.5 font-mono font-bold text-[#1E40AF] hover:text-[#118DFF] hover:underline"
                          >
                            {c.material_code}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </button>
                          <span className="rounded-[2px] bg-[#F3F4F6] border border-[#D1D5DB] px-1 py-0 text-[10px] font-mono font-bold text-[#374151]">
                            {c.affected_sku_code}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[#1F2937] line-clamp-1 mt-0.5">
                          {c.material_name}
                        </div>
                        <div className="text-[10px] text-[#6B7280] line-clamp-1">
                          {sanitizeProseText(c.failure_description)}
                        </div>
                      </td>

                      <td className="max-w-[140px]">
                        <div className="font-medium text-[#1F2937] truncate">
                          {c.supplier_name.split(' ')[0]}
                        </div>
                        <div className="text-[10px] font-mono text-[#6B7280] truncate">
                          {c.lot_no}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`inline-block rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold ${fmMeta.bgClass} ${fmMeta.textClass} ${fmMeta.borderClass}`}
                        >
                          {fmMeta.shortLabel}
                        </span>
                        <div className="mt-0.5 flex items-center gap-1 flex-wrap text-[10px]">
                          <span className="text-[#4B5563]">
                            {rcMeta.shortLabel}
                          </span>
                          {c.is_material_mastery_gap && (
                            <span className="rounded-[2px] bg-[#DBEAFE] text-[#1E40AF] px-1 py-0 font-bold">
                              材料缺口
                            </span>
                          )}
                          {c.is_unverified_substitution && (
                            <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1 py-0 font-bold">
                              未驗證換料
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="text-right">
                        <DataBarCell
                          value={c.total_copq_ntd}
                          maxValue={totals.maxCopq}
                          barColor="#C83232"
                          label={formatNumber(c.total_copq_ntd)}
                          valueClassName="text-[#C83232]"
                        />
                      </td>

                      <td className="text-right font-mono tabular-nums whitespace-nowrap text-[#374151]">
                        {formatHours(c.rework_hours)}
                        {c.scrapped_qty > 0 && (
                          <div className="text-[10px] text-[#6B7280]">
                            報廢 {formatNumber(c.scrapped_qty)}
                          </div>
                        )}
                      </td>

                      <td className="text-center whitespace-nowrap">
                        <span
                          className={`inline-block rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold ${capaMeta.bgClass} ${capaMeta.textClass} ${capaMeta.borderClass}`}
                        >
                          {capaMeta.shortLabel}
                        </span>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="!bg-[#F9FAFB]">
                        <td
                          colSpan={9}
                          className="p-3 border-b border-[#D1D5DB]"
                        >
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] px-2.5 py-1.5">
                                <div className="text-[10px] text-[#6B7280]">
                                  檢出階段
                                </div>
                                <div className="font-bold text-[#1F2937] mt-0.5">
                                  {stageMeta.label}
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] px-2.5 py-1.5">
                                <div className="text-[10px] text-[#6B7280]">
                                  MRB 處置 / 重驗
                                </div>
                                <div className="font-bold text-[#1F2937] mt-0.5 flex items-center gap-1">
                                  <span>{mrbMeta.label}</span>
                                  {c.reverification_passed ? (
                                    <CheckCircle2 className="h-3 w-3 text-[#0D9488]" />
                                  ) : (
                                    <XCircle className="h-3 w-3 text-[#C83232]" />
                                  )}
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] px-2.5 py-1.5 font-mono tabular-nums">
                                <div className="font-sans text-[10px] text-[#6B7280]">
                                  影響 / 救回 / 報廢
                                </div>
                                <div className="font-bold text-[#1F2937] mt-0.5">
                                  {formatNumber(c.affected_qty)} /{' '}
                                  <span className="text-[#065F46]">
                                    {formatNumber(c.reworked_qty)}
                                  </span>{' '}
                                  /{' '}
                                  <span className="text-[#C83232]">
                                    {formatNumber(c.scrapped_qty)}
                                  </span>
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] px-2.5 py-1.5 font-mono tabular-nums">
                                <div className="font-sans text-[10px] text-[#6B7280]">
                                  人工＋重測費
                                </div>
                                <div className="font-bold text-[#1F2937] mt-0.5">
                                  {formatNtd(c.rework_labor_and_test_cost_ntd)}
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] px-2.5 py-1.5 font-mono tabular-nums">
                                <div className="font-sans text-[10px] text-[#6B7280]">
                                  報廢材料損失
                                </div>
                                <div className="font-bold text-[#C83232] mt-0.5">
                                  {formatNtd(c.scrap_cost_ntd)}
                                </div>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] px-2.5 py-1.5 font-mono tabular-nums">
                                <div className="font-sans text-[10px] text-[#6B7280]">
                                  停線 / WI 指導書
                                </div>
                                <div className="font-bold text-[#1F2937] mt-0.5">
                                  {formatHours(c.line_stoppage_hours)} ·{' '}
                                  {c.rework_wi_no}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 text-[11.5px]">
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] p-2.5">
                                <p className="font-bold text-[#1F2937] mb-0.5">
                                  異常摘要（{c.affected_sku_code}{' '}
                                  {c.affected_product_name}）
                                </p>
                                <p className="text-[#374151] leading-relaxed">
                                  {sanitizeProseText(c.failure_description)}
                                </p>
                              </div>
                              <div className="rounded-[2px] bg-white border border-[#D1D5DB] p-2.5">
                                <p className="font-bold text-[#1F2937] mb-0.5">
                                  CAPA 矯正措施（
                                  {c.root_cause_label_zh || rcMeta.label}）
                                </p>
                                <p className="text-[#374151] leading-relaxed">
                                  {sanitizeProseText(c.capa_action_summary)}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 text-[11.5px]">
                              <div className="rounded-[2px] bg-[#FEF3C7]/60 border border-[#FCD34D] p-2.5">
                                <div className="flex items-center gap-1 font-bold text-[#92400E] mb-0.5">
                                  <FlaskConical className="h-3.5 w-3.5 shrink-0" />
                                  材料物性敏感點（CTQ 紅線）
                                </div>
                                <p className="text-[#1F2937] leading-relaxed">
                                  {sanitizeProseText(
                                    c.material_spec_sensitivity,
                                  )}
                                </p>
                              </div>
                              <div className="rounded-[2px] bg-[#FEE2E2]/55 border border-[#FCA5A5] p-2.5">
                                <div className="flex items-center gap-1 font-bold text-[#991B1B] mb-0.5">
                                  <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                                  IQC 進料檢驗防呆重點
                                </div>
                                <p className="text-[#1F2937] leading-relaxed font-medium">
                                  {sanitizeProseText(c.iqc_watchpoint)}
                                </p>
                              </div>
                              <div className="rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] p-2.5">
                                <div className="flex items-center gap-1 font-bold text-[#1E3A8A] mb-0.5">
                                  <Factory className="h-3.5 w-3.5 shrink-0" />
                                  產線領料與製程防呆重點
                                </div>
                                <p className="text-[#1F2937] leading-relaxed">
                                  {sanitizeProseText(c.production_watchpoint)}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectMaterial(c.material_id)}
                                className="inline-flex items-center gap-1 rounded-[2px] bg-[#118DFF] hover:bg-[#0B74D4] text-white px-2.5 py-1 text-[11px] font-semibold"
                              >
                                開啟 {c.material_code} 360°
                                <ExternalLink className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateTab('iqc_triage', {
                                    highlightMaterialId: c.material_id,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-[2px] bg-white hover:bg-[#F3F4F6] border border-[#D1D5DB] text-[#1F2937] px-2.5 py-1 text-[11px] font-semibold"
                              >
                                檢視 IQC 防呆
                                <ArrowUpRight className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateTab('risk_alternates', {
                                    highlightMaterialId: c.material_id,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-[2px] bg-white hover:bg-[#F3F4F6] border border-[#D1D5DB] text-[#1F2937] px-2.5 py-1 text-[11px] font-semibold"
                              >
                                查詢替代料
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
            <tfoot>
              <tr>
                <td colSpan={6}>
                  合計（{filteredCases.length} 筆重工案 · 報廢{' '}
                  {formatNumber(totals.totalScrap)} 件）
                </td>
                <td className="text-right font-mono tabular-nums text-[#C83232]">
                  {formatCompactNtd(totals.totalCopq)}
                </td>
                <td className="text-right font-mono tabular-nums">
                  {formatHours(totals.totalHours)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </SectionCard>
  );
}
