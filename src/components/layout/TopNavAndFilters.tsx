import { useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  DashboardBundle,
  DemoScenarioCard,
  GlobalFilterState,
  InventoryStatus,
  MaterialCategory,
  OemCustomerGroup,
  PlantScopeFilter,
  RiskTier,
  SterilizationFilterValue,
} from '../../types/dashboard';
import type { DashboardTabKey, NavigateTabOptions } from '../../types/viewProps';
import {
  STERILIZATION_SLICER_OPTIONS,
  countActiveFilters,
  getCompatibleProductOptions,
  hasActiveFilters,
  matchesGlobalFilters,
} from '../../utils/filterEngine';
import {
  CATEGORY_META,
  INVENTORY_STATUS_META,
  OEM_META,
  PAIN_POINT_LABELS,
  PLANT_META,
  RISK_TIER_META,
  STERILIZATION_META,
  formatDateTime,
  sanitizeDisplayText,
} from '../../utils/formatters';

export interface TopNavAndFiltersProps {
  bundle: DashboardBundle;
  activeTab: DashboardTabKey;
  filters: GlobalFilterState;
  onUpdateFilters: (patch: Partial<GlobalFilterState>) => void;
  onResetFilters: () => void;
  activeScenarioId: string | null;
  onActivateScenario: (scenario: DemoScenarioCard) => void;
  onClearScenario: () => void;
  onSelectMaterial: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
}

const RISK_TIERS: { value: RiskTier; short: string }[] = [
  { value: 'CRITICAL', short: 'Tier A' },
  { value: 'HIGH', short: 'Tier B' },
  { value: 'MEDIUM', short: 'Tier C' },
  { value: 'LOW', short: 'Tier D' },
];

const INVENTORY_STATUSES: InventoryStatus[] = [
  'STOCKOUT',
  'CRITICAL_LOW',
  'WARNING',
  'HEALTHY',
  'EXCESS',
];

export function TopNavAndFilters({
  bundle,
  activeTab,
  filters,
  onUpdateFilters,
  onResetFilters,
  activeScenarioId,
  onActivateScenario,
  onClearScenario,
  onSelectMaterial,
  onNavigateTab,
}: TopNavAndFiltersProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [scenariosOpen, setScenariosOpen] = useState(false);

  const activeCount = countActiveFilters(filters);
  const filtersActive = hasActiveFilters(filters);

  const activeScenario =
    bundle.meta.demo_scenarios.find((s) => s.scenario_id === activeScenarioId) ??
    null;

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

  const compatibleProducts = useMemo(
    () =>
      getCompatibleProductOptions(bundle, filters.plant, filters.oemCustomer),
    [bundle, filters.plant, filters.oemCustomer],
  );

  const handlePlantChange = (plant: PlantScopeFilter) => {
    const nextProducts = getCompatibleProductOptions(
      bundle,
      plant,
      filters.oemCustomer,
    );
    const keepProduct = nextProducts.some((p) => p.value === filters.productId);
    onUpdateFilters({
      plant,
      productId: keepProduct ? filters.productId : 'ALL',
    });
  };

  const handleOemChange = (oemCustomer: OemCustomerGroup | 'ALL') => {
    const nextProducts = getCompatibleProductOptions(
      bundle,
      filters.plant,
      oemCustomer,
    );
    const keepProduct = nextProducts.some((p) => p.value === filters.productId);
    onUpdateFilters({
      oemCustomer,
      productId: keepProduct ? filters.productId : 'ALL',
    });
  };

  const toggleRiskTier = (tier: RiskTier) => {
    const exists = filters.riskTiers.includes(tier);
    onUpdateFilters({
      riskTiers: exists
        ? filters.riskTiers.filter((t) => t !== tier)
        : [...filters.riskTiers, tier],
    });
  };

  const toggleInventoryStatus = (status: InventoryStatus) => {
    const exists = filters.inventoryStatuses.includes(status);
    onUpdateFilters({
      inventoryStatuses: exists
        ? filters.inventoryStatuses.filter((s) => s !== status)
        : [...filters.inventoryStatuses, status],
    });
  };

  const hasAdvancedValues =
    filters.oemCustomer !== 'ALL' ||
    filters.productId !== 'ALL' ||
    filters.inventoryStatuses.length > 0 ||
    filters.searchQuery.trim().length > 0;

  return (
    <>
      {/* Fixed Slim Dark Top Enterprise Service Bar (42px) */}
      <header className="fixed top-0 left-0 right-0 h-[42px] bg-[#1F2937] text-[#F9FAFB] border-b border-[#111827] px-3.5 flex items-center justify-between gap-3 z-50">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Neutral Steel-Blue Analytics Mark */}
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="10" width="4" height="8" rx="1" fill="#60A5FA" />
            <rect x="8" y="6" width="4" height="12" rx="1" fill="#118DFF" />
            <rect x="14" y="2" width="4" height="16" rx="1" fill="#93C5FD" />
          </svg>
          <span className="text-[13px] font-semibold text-[#F9FAFB] truncate">
            大瓏企業醫材供應鏈分析報表
          </span>
          <span className="text-[#6B7280] hidden sm:inline">|</span>
          <span className="text-[11.5px] text-[#9CA3AF] hidden md:inline truncate">
            New Deantronics · 電燒刀筆雙廠區（土城 Gamma／嘉義 EO）
          </span>
          <span className="hidden xl:inline-block text-[10.5px] font-mono text-[#D1D5DB] bg-[#111827] border border-[#374151] rounded-[2px] px-1.5 py-0.5">
            ISO 13485 · FDA QMSR · EU MDR
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-block text-[11px] text-[#D1D5DB] font-mono tabular-nums px-2 py-0.5 bg-[#111827] border border-[#374151] rounded-[2px]">
            資料基準: {formatDateTime(bundle.meta.snapshot_datetime, 'full')}
          </span>

          <button
            type="button"
            onClick={() => setScenariosOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11.5px] font-medium transition-colors ${
              scenariosOpen || activeScenario
                ? 'bg-[#118DFF] border-[#118DFF] text-white'
                : 'bg-[#374151] border-[#4B5563] text-[#F9FAFB] hover:bg-[#4B5563]'
            }`}
          >
            <Bookmark className="h-3 w-3" />
            <span>實務劇本 ({bundle.meta.demo_scenarios.length})</span>
            {scenariosOpen ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>

          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 rounded-[2px] bg-[#374151] hover:bg-[#4B5563] border border-[#4B5563] text-[#F9FAFB] px-2.5 py-1 text-[11.5px] font-medium transition-colors"
            title="重設全部篩選器與劇本導覽"
          >
            <RotateCcw className="h-3 w-3" />
            <span>重設篩選</span>
            {activeCount > 0 && (
              <span className="ml-0.5 rounded-[2px] bg-[#118DFF] px-1 text-[10px] font-bold font-mono text-white">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Canvas Top Slicer Bar + Compact Scenario Bookmarks */}
      <div className="w-full max-w-[1540px] mx-auto px-2.5 pt-[50px] space-y-2">
        {/* Primary Horizontal Slicer Bar (5-column enterprise report slicer strip) */}
        <section
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.08fr_1.08fr_1.22fr_1.65fr_auto] gap-2 items-stretch"
          aria-label="報表全域切片篩選列"
        >
          {/* Slicer 1: Plant (+ Shared Material Toggle when single plant selected) */}
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 flex flex-col justify-center">
            <div className="flex items-center justify-between gap-1 mb-1">
              <label
                htmlFor="slicer-plant"
                className="text-[10.5px] font-bold text-[#4B5563] uppercase tracking-[0.02em]"
              >
                廠區 (Plant)
              </label>
              {filters.plant !== 'ALL' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateFilters({
                      includeSharedPlantMaterials:
                        !filters.includeSharedPlantMaterials,
                    })
                  }
                  title="開啟後將納入主倉在土城但跨廠供應本廠 SKU 的 50 項雙廠共用料"
                  className={`rounded-[2px] border px-1.5 py-0 text-[10px] font-semibold transition-colors ${
                    filters.includeSharedPlantMaterials
                      ? 'bg-[#118DFF] text-white border-[#118DFF]'
                      : 'bg-[#F9FAFB] text-[#4B5563] border-[#D1D5DB] hover:border-[#118DFF]'
                  }`}
                >
                  {filters.includeSharedPlantMaterials ? '含共用料 ✓' : '+含共用料'}
                </button>
              )}
            </div>
            <select
              id="slicer-plant"
              value={filters.plant}
              onChange={(e) =>
                handlePlantChange(e.target.value as PlantScopeFilter)
              }
              className="w-full h-[26px] border border-[#D1D5DB] rounded-[2px] px-1.5 text-[12px] text-[#1F2937] bg-[#FAFAFA] focus:border-[#118DFF] focus:bg-white focus:outline-none"
            >
              <option value="ALL">
                全部（土城 + 嘉義 · {bundle.meta.plant_iqc_capacity_hours.ALL}h）
              </option>
              <option value="TU_CHENG">
                新北土城廠 (STERILE R ·{' '}
                {bundle.meta.plant_iqc_capacity_hours.TU_CHENG}h)
              </option>
              <option value="CHIAYI_MACHOUHOU">
                嘉義馬稠後廠 (STERILE EO ·{' '}
                {bundle.meta.plant_iqc_capacity_hours.CHIAYI_MACHOUHOU}h)
              </option>
            </select>
          </div>

          {/* Slicer 2: Sterilization */}
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 flex flex-col justify-center">
            <label
              htmlFor="slicer-sterilization"
              className="text-[10.5px] font-bold text-[#4B5563] uppercase tracking-[0.02em] mb-1"
            >
              滅菌別 (Sterilization)
            </label>
            <select
              id="slicer-sterilization"
              value={filters.sterilization}
              onChange={(e) =>
                onUpdateFilters({
                  sterilization: e.target.value as
                    | SterilizationFilterValue
                    | 'ALL',
                })
              }
              className="w-full h-[26px] border border-[#D1D5DB] rounded-[2px] px-1.5 text-[12px] text-[#1F2937] bg-[#FAFAFA] focus:border-[#118DFF] focus:bg-white focus:outline-none"
            >
              {STERILIZATION_SLICER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label_zh}
                </option>
              ))}
            </select>
          </div>

          {/* Slicer 3: Material Category */}
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 flex flex-col justify-center">
            <label
              htmlFor="slicer-category"
              className="text-[10.5px] font-bold text-[#4B5563] uppercase tracking-[0.02em] mb-1"
            >
              物料類別 (Category)
            </label>
            <select
              id="slicer-category"
              value={filters.category}
              onChange={(e) =>
                onUpdateFilters({
                  category: e.target.value as MaterialCategory | 'ALL',
                })
              }
              className="w-full h-[26px] border border-[#D1D5DB] rounded-[2px] px-1.5 text-[12px] text-[#1F2937] bg-[#FAFAFA] focus:border-[#118DFF] focus:bg-white focus:outline-none"
            >
              {bundle.meta.filters.categories.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label_zh}
                </option>
              ))}
            </select>
          </div>

          {/* Slicer 4: Risk Tier Buttons */}
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 flex flex-col justify-center">
            <div className="text-[10.5px] font-bold text-[#4B5563] uppercase tracking-[0.02em] mb-1">
              風險等級 (Risk Tier)
            </div>
            <div className="flex gap-1 flex-wrap" role="group" aria-label="風險等級切片">
              <button
                type="button"
                onClick={() => onUpdateFilters({ riskTiers: [] })}
                className={`flex-1 min-w-[44px] h-[26px] border rounded-[2px] text-[11.5px] font-semibold transition-colors ${
                  filters.riskTiers.length === 0
                    ? 'bg-[#118DFF] text-white border-[#118DFF]'
                    : 'bg-[#F9FAFB] text-[#1F2937] border-[#D1D5DB] hover:border-[#118DFF]'
                }`}
              >
                全部
              </button>
              {RISK_TIERS.map((tier) => {
                const active = filters.riskTiers.includes(tier.value);
                return (
                  <button
                    key={tier.value}
                    type="button"
                    onClick={() => toggleRiskTier(tier.value)}
                    className={`flex-1 min-w-[48px] h-[26px] border rounded-[2px] text-[11.5px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#118DFF] text-white border-[#118DFF]'
                        : 'bg-[#F9FAFB] text-[#1F2937] border-[#D1D5DB] hover:border-[#118DFF]'
                    }`}
                  >
                    {tier.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slicer 5: Filtered Material Counter + More Filters Toggle */}
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] px-2.5 py-1.5 flex items-center justify-between gap-3 min-w-[186px]">
            <div>
              <div className="text-[10.5px] font-bold text-[#4B5563] uppercase tracking-[0.02em]">
                篩選料號
              </div>
              <div
                className="text-[16px] font-bold text-[#118DFF] font-mono tabular-nums leading-tight mt-0.5"
                data-testid="slicer-material-count"
              >
                {matchedMaterialCount} / {totalMaterialCount}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                advancedOpen || hasAdvancedValues
                  ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E40AF]'
                  : 'bg-[#F9FAFB] border-[#D1D5DB] text-[#374151] hover:border-[#118DFF]'
              }`}
              title="展開 OEM 客戶、成品 SKU、庫存燈號與關鍵字搜尋"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>進階</span>
              {advancedOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>
        </section>

        {/* Secondary Slicer Drawer (OEM, Product SKU, Inventory Status, Keyword Search) */}
        {advancedOpen && (
          <section className="bg-white border border-[#D1D5DB] rounded-[2px] px-3 py-2.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="slicer-oem"
                  className="block text-[10.5px] font-bold text-[#4B5563] uppercase mb-1"
                >
                  OEM 客戶 / 品牌
                </label>
                <select
                  id="slicer-oem"
                  value={filters.oemCustomer}
                  onChange={(e) =>
                    handleOemChange(e.target.value as OemCustomerGroup | 'ALL')
                  }
                  className="w-full h-[26px] border border-[#D1D5DB] rounded-[2px] px-1.5 text-[12px] text-[#1F2937] bg-[#FAFAFA] focus:border-[#118DFF] focus:bg-white focus:outline-none"
                >
                  {bundle.meta.filters.oem_customers.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label_zh}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="slicer-sku"
                  className="block text-[10.5px] font-bold text-[#4B5563] uppercase mb-1"
                >
                  電燒刀筆成品 SKU（已連動廠區/客戶）
                </label>
                <select
                  id="slicer-sku"
                  value={filters.productId}
                  onChange={(e) =>
                    onUpdateFilters({ productId: e.target.value })
                  }
                  className="w-full h-[26px] border border-[#D1D5DB] rounded-[2px] px-1.5 text-[12px] text-[#1F2937] bg-[#FAFAFA] focus:border-[#118DFF] focus:bg-white focus:outline-none"
                >
                  {compatibleProducts.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label_zh}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="slicer-search"
                  className="block text-[10.5px] font-bold text-[#4B5563] uppercase mb-1"
                >
                  關鍵字全域檢索（料號 / 品名 / 供應商 / IQC 批號 / NCR / 規格）
                </label>
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-[#6B7280] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="slicer-search"
                    type="text"
                    value={filters.searchQuery}
                    onChange={(e) =>
                      onUpdateFilters({ searchQuery: e.target.value })
                    }
                    placeholder="輸入如 MAT-015、Tyvek、Omron、2.38、5550Vp..."
                    className="w-full h-[26px] border border-[#D1D5DB] rounded-[2px] pl-7 pr-7 text-[12px] text-[#1F2937] bg-[#FAFAFA] placeholder:text-[#9CA3AF] focus:border-[#118DFF] focus:bg-white focus:outline-none"
                  />
                  {filters.searchQuery && (
                    <button
                      type="button"
                      onClick={() => onUpdateFilters({ searchQuery: '' })}
                      aria-label="清除搜尋文字"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10.5px] font-bold text-[#4B5563] uppercase mr-1">
                  庫存水位狀態：
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateFilters({ inventoryStatuses: [] })}
                  className={`h-[24px] px-2 rounded-[2px] border text-[11px] font-semibold transition-colors ${
                    filters.inventoryStatuses.length === 0
                      ? 'bg-[#118DFF] text-white border-[#118DFF]'
                      : 'bg-[#F9FAFB] text-[#374151] border-[#D1D5DB] hover:border-[#118DFF]'
                  }`}
                >
                  全部狀態
                </button>
                {INVENTORY_STATUSES.map((st) => {
                  const selected = filters.inventoryStatuses.includes(st);
                  const meta = INVENTORY_STATUS_META[st];
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleInventoryStatus(st)}
                      className={`h-[24px] px-2 rounded-[2px] border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                        selected
                          ? 'bg-[#118DFF] text-white border-[#118DFF]'
                          : 'bg-[#F9FAFB] text-[#374151] border-[#D1D5DB] hover:border-[#118DFF]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-[1px] ${
                          selected ? 'bg-white' : meta.dotClass
                        }`}
                      />
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>

              {filtersActive && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="text-[11px] font-semibold text-[#1E40AF] hover:underline"
                >
                  清除全部篩選條件
                </button>
              )}
            </div>
          </section>
        )}

        {/* Active Advanced Filter Summary Chips (when advanced panel collapsed) */}
        {!advancedOpen && hasAdvancedValues && (
          <div className="bg-white border border-[#D1D5DB] rounded-[2px] px-2.5 py-1 flex items-center gap-1.5 flex-wrap text-[11px]">
            <span className="text-[#6B7280] font-semibold mr-0.5">
              進階條件：
            </span>
            {filters.oemCustomer !== 'ALL' && (
              <SlicerChip
                label={`客戶：${OEM_META[filters.oemCustomer].shortLabel}`}
                onRemove={() => handleOemChange('ALL')}
              />
            )}
            {filters.productId !== 'ALL' && (
              <SlicerChip
                label={`SKU：${
                  bundle.meta.filters.products
                    .find((p) => p.value === filters.productId)
                    ?.label_zh.split('｜')[0] ?? filters.productId
                }`}
                onRemove={() => onUpdateFilters({ productId: 'ALL' })}
              />
            )}
            {filters.inventoryStatuses.map((st) => (
              <SlicerChip
                key={st}
                label={`水位：${INVENTORY_STATUS_META[st].shortLabel}`}
                onRemove={() => toggleInventoryStatus(st)}
              />
            ))}
            {filters.searchQuery.trim() && (
              <SlicerChip
                label={`關鍵字：「${filters.searchQuery.trim()}」`}
                onRemove={() => onUpdateFilters({ searchQuery: '' })}
              />
            )}
          </div>
        )}

        {/* Compact 6-Scenario Bookmark Strip (Enterprise Flat Style) */}
        {scenariosOpen && (
          <section
            className="bg-white border border-[#D1D5DB] rounded-[2px] px-2.5 py-2"
            aria-label="六大實務劇本快選"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="font-bold text-[#1F2937] uppercase tracking-[0.02em]">
                  營運分析劇本書籤 (6 大實務案例)
                </span>
                <span className="text-[#6B7280] hidden md:inline">
                  點選任一書籤自動切換目標報表頁、廠區切片並鎖定核心料號 / IQC 批號
                </span>
              </div>
              {activeScenario && (
                <button
                  type="button"
                  onClick={onClearScenario}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#D1D5DB] bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#374151] px-2 py-0.5 text-[11px] font-semibold"
                >
                  <RotateCcw className="h-3 w-3" />
                  關閉劇本
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-1.5">
              {bundle.meta.demo_scenarios.map((scenario, idx) => {
                const isSelected = activeScenarioId === scenario.scenario_id;
                return (
                  <button
                    key={scenario.scenario_id}
                    type="button"
                    data-scenario-id={scenario.scenario_id}
                    onClick={() => onActivateScenario(scenario)}
                    title={`${scenario.title_zh}\n${sanitizeDisplayText(scenario.summary_zh)}`}
                    className={`text-left rounded-[2px] border px-2 py-1.5 transition-colors flex flex-col justify-between gap-0.5 ${
                      isSelected
                        ? 'bg-[#1F2937] text-white border-[#118DFF] ring-1 ring-[#118DFF]'
                        : 'bg-[#FAFAFA] text-[#1F2937] border-[#D1D5DB] hover:border-[#118DFF] hover:bg-[#EFF6FF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                      <span
                        className={`font-bold px-1 rounded-[1px] ${
                          isSelected
                            ? 'bg-[#118DFF] text-white'
                            : 'bg-[#E5E7EB] text-[#374151]'
                        }`}
                      >
                        S{idx + 1}
                      </span>
                      <span
                        className={
                          isSelected ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
                        }
                      >
                        {scenario.highlight_material_id}
                      </span>
                    </div>
                    <div
                      className={`text-[11.5px] font-semibold leading-snug line-clamp-1 ${
                        isSelected ? 'text-white' : 'text-[#1F2937]'
                      }`}
                    >
                      {scenario.title_zh}
                    </div>
                    <div
                      className={`text-[10px] font-mono truncate tabular-nums ${
                        isSelected ? 'text-[#93C5FD]' : 'text-[#1E40AF]'
                      }`}
                    >
                      {scenario.kpi_highlight}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Scenario Narrative Banner */}
            {activeScenario && (
              <div className="mt-2 rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] border-l-[3px] border-l-[#118DFF] px-3 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="rounded-[2px] bg-[#1F2937] text-white px-1.5 py-0.5 text-[10.5px] font-mono font-bold">
                      {activeScenario.scenario_id}
                    </span>
                    {activeScenario.pain_points.map((pp) => (
                      <span
                        key={pp}
                        className="rounded-[2px] bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] px-1.5 py-0.5 text-[10.5px] font-semibold"
                      >
                        {PAIN_POINT_LABELS[pp] ?? pp}
                      </span>
                    ))}
                    <span className="rounded-[2px] bg-[#D1FAE5] text-[#065F46] border border-[#A7F3D0] px-1.5 py-0.5 text-[10.5px] font-bold font-mono tabular-nums">
                      {activeScenario.kpi_highlight}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#1F2937] leading-relaxed">
                    <strong className="font-bold mr-1">
                      {activeScenario.title_zh}：
                    </strong>
                    {sanitizeDisplayText(activeScenario.summary_zh)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {activeScenario.scenario_id === 'SCENARIO-04' && (
                    <span className="rounded-[2px] bg-[#DBEAFE] text-[#1E40AF] border border-[#93C5FD] px-1.5 py-0.5 text-[10px] font-mono font-semibold">
                      代表急批：IQC-2026-061 (嘉義) / IQC-2026-066 (土城 MAT-016)
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onSelectMaterial(activeScenario.highlight_material_id)
                    }
                    className="inline-flex items-center gap-1 rounded-[2px] bg-[#118DFF] hover:bg-[#0B74D4] text-white text-[11px] font-semibold px-2.5 py-1 transition-colors"
                  >
                    <ExternalLink className="h-3 w-3" />
                    開啟 {activeScenario.highlight_material_id} 360°
                  </button>
                  {activeScenario.highlight_lot_id &&
                    activeTab !== 'iqc_triage' && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateTab('iqc_triage', {
                            highlightLotId: activeScenario.highlight_lot_id,
                            highlightMaterialId:
                              activeScenario.highlight_material_id,
                            scenarioId: activeScenario.scenario_id,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-[2px] bg-white hover:bg-[#F9FAFB] text-[#1F2937] border border-[#D1D5DB] text-[11px] font-semibold px-2.5 py-1 transition-colors"
                      >
                        定位 {activeScenario.highlight_lot_id}
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={onClearScenario}
                    className="inline-flex items-center gap-1 rounded-[2px] bg-white hover:bg-[#F3F4F6] text-[#4B5563] border border-[#D1D5DB] text-[11px] font-semibold px-2 py-1 transition-colors"
                  >
                    <X className="h-3 w-3" />
                    結束
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Active Global Scope Hint when non-default primary slicers applied */}
        {filtersActive && (
          <div className="hidden" aria-hidden="true">
            {PLANT_META[filters.plant].shortLabel}
            {filters.category !== 'ALL' ? CATEGORY_META[filters.category].shortLabel : ''}
            {filters.sterilization !== 'ALL'
              ? STERILIZATION_META[filters.sterilization].shortLabel
              : ''}
            {filters.riskTiers.map((t) => RISK_TIER_META[t].shortLabel).join(',')}
          </div>
        )}
      </div>
    </>
  );
}

function SlicerChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] px-1.5 py-0.5 font-semibold">
      {label}
      <button
        type="button"
        onClick={onRemove}
        className="text-[#118DFF] hover:text-[#1E3A8A]"
        aria-label={`移除 ${label}`}
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}
