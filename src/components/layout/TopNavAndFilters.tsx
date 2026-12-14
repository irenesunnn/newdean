import { useMemo } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import type {
  DashboardBundle,
  GlobalFilterState,
  PlantScopeFilter,
  RiskTier,
  SterilizationFilterValue,
} from '../../types/dashboard';
import type { DashboardTabKey } from '../../types/viewProps';
import {
  RISK_TIER_FILTER_OPTIONS,
  STERILIZATION_FILTER_OPTIONS,
  countActiveFilters,
  matchesGlobalFilters,
} from '../../utils/filterEngine';

export interface TopTabItem {
  key: DashboardTabKey;
  label: string;
  countText: string;
  tone?: 'danger' | 'warn' | 'neutral';
}

export interface TopNavAndFiltersProps {
  bundle: DashboardBundle;
  tabs: TopTabItem[];
  activeTab: DashboardTabKey;
  onSelectTab: (tab: DashboardTabKey) => void;
  filters: GlobalFilterState;
  onUpdateFilters: (patch: Partial<GlobalFilterState>) => void;
  onResetFilters: () => void;
}

export function TopNavAndFilters({
  bundle,
  tabs,
  activeTab,
  onSelectTab,
  filters,
  onUpdateFilters,
  onResetFilters,
}: TopNavAndFiltersProps) {
  const activeCount = countActiveFilters(filters);

  const matchedMaterialCount = useMemo(() => {
    return bundle.risk_and_alternates_view.scatter_points.filter((pt) =>
      matchesGlobalFilters(pt, filters, {
        materialIndex: bundle.material_360_index,
      }),
    ).length;
  }, [
    bundle.risk_and_alternates_view.scatter_points,
    bundle.material_360_index,
    filters,
  ]);

  const totalMaterialCount = bundle.executive_summary.ALL.total_materials;

  return (
    <div className="sticky top-0 z-40 shadow-sm">
      {/* Row 1: Formal Enterprise Header Bar */}
      <header className="bg-[#1E293B] text-[#F8FAFC] border-b border-[#0F172A] px-4 py-2.5">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            <span className="text-[14px] font-bold tracking-tight text-white">
              大瓏電燒刀筆｜物料與 IQC 管理系統
            </span>
            <span className="inline-flex items-center rounded-[2px] bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] px-2 py-0.5 text-[10.5px] font-bold">
              模擬資料（課程專題展示）
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 text-[11.5px]">
            <span className="text-[#CBD5E1] font-mono tabular-nums hidden sm:inline">
              資料快照：{bundle.meta.snapshot_date}
            </span>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 rounded-[2px] bg-[#334155] hover:bg-[#475569] border border-[#475569] text-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-medium transition-colors"
              title="重設所有篩選條件"
            >
              <RotateCcw className="h-3 w-3" />
              <span>重設篩選</span>
              {activeCount > 0 && (
                <span className="ml-0.5 rounded-[2px] bg-[#2563EB] px-1.5 text-[10px] font-bold font-mono text-white">
                  {activeCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Row 2: Clean Enterprise Primary Navigation Tabs */}
      <nav
        className="bg-white border-b border-[#CBD5E1] px-4"
        aria-label="主功能導覽"
      >
        <div className="max-w-[1440px] mx-auto flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.key === activeTab;
            const badgeClass = isActive
              ? 'bg-[#DBEAFE] text-[#1D4ED8]'
              : tab.tone === 'danger'
                ? 'bg-[#FEE2E2] text-[#991B1B]'
                : tab.tone === 'warn'
                  ? 'bg-[#FEF3C7] text-[#92400E]'
                  : 'bg-[#F1F5F9] text-[#475569]';

            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-[12.5px] whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#1D4ED8] text-[#1D4ED8] font-bold bg-[#F8FAFC]'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] font-medium'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-[2px] px-1.5 py-0.5 text-[10.5px] font-mono font-bold tabular-nums ${badgeClass}`}
                >
                  {tab.countText}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Row 3: Compact 4-Control Global Filter Bar */}
      <div className="bg-[#F8FAFC] border-b border-[#CBD5E1] px-4 py-2">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.2fr_0.95fr_0.95fr_1.5fr_auto] gap-2 items-center">
          {/* Filter 1: Plant */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="filter-plant"
              className="text-[11px] font-semibold text-[#475569] whitespace-nowrap"
            >
              廠區
            </label>
            <select
              id="filter-plant"
              value={filters.plant}
              onChange={(e) =>
                onUpdateFilters({
                  plant: e.target.value as PlantScopeFilter,
                })
              }
              className="flex-1 h-[30px] border border-[#CBD5E1] rounded-[2px] px-2 text-[12px] text-[#0F172A] bg-white focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="ALL">
                全部廠區（土城 + 嘉義 · {bundle.meta.plant_iqc_capacity_hours.ALL}h）
              </option>
              <option value="TU_CHENG">
                土城廠 Gamma（{bundle.meta.plant_iqc_capacity_hours.TU_CHENG}h）
              </option>
              <option value="CHIAYI_MACHOUHOU">
                嘉義廠 EO（{bundle.meta.plant_iqc_capacity_hours.CHIAYI_MACHOUHOU}h）
              </option>
            </select>
            {filters.plant !== 'ALL' && (
              <button
                type="button"
                onClick={() =>
                  onUpdateFilters({
                    includeSharedPlantMaterials:
                      !filters.includeSharedPlantMaterials,
                  })
                }
                title="納入跨廠共用料號"
                className={`h-[30px] px-2 rounded-[2px] border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  filters.includeSharedPlantMaterials
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#1D4ED8]'
                }`}
              >
                {filters.includeSharedPlantMaterials ? '含共用料' : '+共用料'}
              </button>
            )}
          </div>

          {/* Filter 2: Risk Tier */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="filter-risk-tier"
              className="text-[11px] font-semibold text-[#475569] whitespace-nowrap"
            >
              風險
            </label>
            <select
              id="filter-risk-tier"
              value={filters.riskTier}
              onChange={(e) =>
                onUpdateFilters({
                  riskTier: e.target.value as RiskTier | 'ALL',
                })
              }
              className="flex-1 h-[30px] border border-[#CBD5E1] rounded-[2px] px-2 text-[12px] text-[#0F172A] bg-white focus:border-[#1D4ED8] focus:outline-none"
            >
              {RISK_TIER_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label_zh}
                </option>
              ))}
            </select>
          </div>

          {/* Filter 3: Sterilization */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="filter-sterilization"
              className="text-[11px] font-semibold text-[#475569] whitespace-nowrap"
            >
              滅菌
            </label>
            <select
              id="filter-sterilization"
              value={filters.sterilization}
              onChange={(e) =>
                onUpdateFilters({
                  sterilization: e.target.value as
                    | SterilizationFilterValue
                    | 'ALL',
                })
              }
              className="flex-1 h-[30px] border border-[#CBD5E1] rounded-[2px] px-2 text-[12px] text-[#0F172A] bg-white focus:border-[#1D4ED8] focus:outline-none"
            >
              {STERILIZATION_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label_zh}
                </option>
              ))}
            </select>
          </div>

          {/* Filter 4: Keyword Search */}
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="filter-search"
              type="text"
              value={filters.searchQuery}
              onChange={(e) =>
                onUpdateFilters({ searchQuery: e.target.value })
              }
              placeholder="搜尋料號、品名、供應商、IQC 批號或 NCR..."
              className="w-full h-[30px] border border-[#CBD5E1] rounded-[2px] pl-8 pr-7 text-[12px] text-[#0F172A] bg-white placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none"
            />
            {filters.searchQuery && (
              <button
                type="button"
                onClick={() => onUpdateFilters({ searchQuery: '' })}
                aria-label="清除搜尋文字"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Matched Counter */}
          <div
            className="text-[11.5px] font-mono tabular-nums text-[#475569] whitespace-nowrap justify-self-end"
            data-testid="slicer-material-count"
          >
            符合{' '}
            <strong className="text-[#1D4ED8] font-bold">
              {matchedMaterialCount}
            </strong>{' '}
            / {totalMaterialCount} 料
          </div>
        </div>
      </div>
    </div>
  );
}
