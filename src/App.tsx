import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';
import type {
  DashboardBundle,
  DemoScenarioCard,
  GlobalFilterState,
  PlantScopeFilter,
} from './types/dashboard';
import {
  mapBundleTabIdToKey,
  type DashboardTabKey,
  type NavigateTabOptions,
  type TabSharedProps,
} from './types/viewProps';
import {
  DEFAULT_GLOBAL_FILTERS,
  matchesGlobalFilters,
} from './utils/filterEngine';
import { TopNavAndFilters } from './components/layout/TopNavAndFilters';
import {
  BottomPageTabs,
  type BottomTabItem,
} from './components/layout/BottomPageTabs';
import { Material360Drawer } from './components/drawer/Material360Drawer';
import { InventoryOverviewTab } from './components/tabs/InventoryOverviewTab';
import { RiskAlternatesTab } from './components/tabs/RiskAlternatesTab';
import { IqcTriageTab } from './components/tabs/IqcTriageTab';
import { ReworkAnalyticsTab } from './components/tabs/ReworkAnalyticsTab';

const SCENARIO_SUGGESTED_PLANT: Record<string, PlantScopeFilter> = {
  'SCENARIO-01': 'CHIAYI_MACHOUHOU',
  'SCENARIO-02': 'TU_CHENG',
  'SCENARIO-03': 'TU_CHENG',
  'SCENARIO-04': 'ALL',
  'SCENARIO-05': 'TU_CHENG',
  'SCENARIO-06': 'ALL',
};

export default function App() {
  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTabKey>('inventory');
  const [filters, setFilters] = useState<GlobalFilterState>(
    DEFAULT_GLOBAL_FILTERS,
  );
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(
    null,
  );
  const [highlightMaterialId, setHighlightMaterialId] = useState<string | null>(
    null,
  );
  const [highlightLotId, setHighlightLotId] = useState<string | null>(null);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const loadBundle = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(
        `${import.meta.env.BASE_URL}data/dashboard_bundle.json`,
      );
      if (!resp.ok) {
        throw new Error(`無法載入報表資料包 (HTTP ${resp.status})`);
      }
      const data = (await resp.json()) as DashboardBundle;
      setBundle(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '載入物料資料包時發生未知錯誤',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBundle();
  }, [loadBundle]);

  const handleUpdateFilters = useCallback(
    (patch: Partial<GlobalFilterState>) => {
      setFilters((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_GLOBAL_FILTERS);
    setActiveScenarioId(null);
    setHighlightMaterialId(null);
    setHighlightLotId(null);
    setResetNonce((n) => n + 1);
  }, []);

  const handleSelectMaterial = useCallback((materialId: string) => {
    setSelectedMaterialId(materialId);
  }, []);

  const handleNavigateTab = useCallback(
    (tab: DashboardTabKey, opts?: NavigateTabOptions) => {
      setActiveTab(tab);
      if (opts) {
        setHighlightMaterialId(opts.highlightMaterialId ?? null);
        setHighlightLotId(opts.highlightLotId ?? null);
        setActiveScenarioId(opts.scenarioId ?? null);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const handleActivateScenario = useCallback((scenario: DemoScenarioCard) => {
    const targetTab = mapBundleTabIdToKey(scenario.target_tab);
    const suggestedPlant =
      SCENARIO_SUGGESTED_PLANT[scenario.scenario_id] ?? 'ALL';

    setFilters({
      ...DEFAULT_GLOBAL_FILTERS,
      plant: suggestedPlant,
    });
    setActiveTab(targetTab);
    setActiveScenarioId(scenario.scenario_id);
    setHighlightMaterialId(scenario.highlight_material_id);
    setHighlightLotId(scenario.highlight_lot_id);
    setSelectedMaterialId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleClearScenario = useCallback(() => {
    setActiveScenarioId(null);
    setHighlightMaterialId(null);
    setHighlightLotId(null);
    setFilters(DEFAULT_GLOBAL_FILTERS);
    setResetNonce((n) => n + 1);
  }, []);

  // Live badge counts for bottom report page tabs (react to ALL global filters)
  const bottomTabs = useMemo<BottomTabItem[]>(() => {
    if (!bundle) return [];
    const mats = bundle.risk_and_alternates_view.scatter_points.filter((pt) =>
      matchesGlobalFilters(pt, filters, {
        materialIndex: bundle.material_360_index,
      }),
    );
    const shortageCount = mats.filter(
      (m) =>
        (m.risk_tier === 'CRITICAL' || m.risk_tier === 'HIGH') &&
        (m.inventory_status === 'STOCKOUT' ||
          m.inventory_status === 'CRITICAL_LOW'),
    ).length;

    const openLots = bundle.iqc_triage_view.queue_items.filter(
      (lot) =>
        (lot.queue_status === 'WAITING' ||
          lot.queue_status === 'IN_PROGRESS') &&
        matchesGlobalFilters(lot, filters, {
          materialIndex: bundle.material_360_index,
        }),
    );

    const openHours = openLots.reduce((s, l) => s + l.est_inspection_hours, 0);
    const cap = bundle.meta.plant_iqc_capacity_hours[filters.plant];
    const loadPct = cap > 0 ? (openHours / cap) * 100 : 0;

    const cases = bundle.rework_analytics_view.cases.filter((c) =>
      matchesGlobalFilters(c, filters, {
        materialIndex: bundle.material_360_index,
      }),
    );

    return [
      {
        key: 'inventory',
        label: '庫存總覽',
        countText: `${shortageCount} 急缺`,
        tone: shortageCount > 0 ? 'danger' : 'neutral',
      },
      {
        key: 'risk_alternates',
        label: '風險與替代料',
        countText: `${mats.length} 料`,
        tone: 'neutral',
      },
      {
        key: 'iqc_triage',
        label: 'IQC 分流',
        countText: `${openLots.length} 待檢`,
        tone: loadPct >= 150 ? 'warn' : 'neutral',
      },
      {
        key: 'rework_analytics',
        label: '重工分析',
        countText: `${cases.length} 案`,
        tone: 'neutral',
      },
    ];
  }, [bundle, filters]);

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-[#EAEAEA] flex items-center justify-center p-6">
        <div className="bg-white rounded-[2px] border border-[#D1D5DB] border-t-[3px] border-t-[#118DFF] p-6 max-w-md w-full space-y-3">
          <div className="space-y-1">
            <h1 className="text-[14px] font-bold text-[#1F2937]">
              大瓏企業醫材供應鏈分析報表
            </h1>
            <p className="text-[12px] text-[#6B7280]">
              正在載入雙廠區電燒刀筆物料營運資料模型...
            </p>
          </div>
          <div className="h-1.5 w-full bg-[#E5E7EB] overflow-hidden">
            <div className="h-full w-2/3 bg-[#118DFF] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // Error State
  if (error || !bundle) {
    return (
      <div className="min-h-screen bg-[#EAEAEA] flex items-center justify-center p-6">
        <div className="bg-white rounded-[2px] border border-[#FCA5A5] border-t-[3px] border-t-[#C83232] p-6 max-w-md w-full space-y-3">
          <div className="flex items-center gap-2 text-[#C83232]">
            <AlertOctagon className="h-5 w-5" />
            <h1 className="text-[14px] font-bold text-[#1F2937]">
              無法載入報表資料
            </h1>
          </div>
          <p className="text-[12px] text-[#4B5563] leading-relaxed">
            {error ??
              `找不到 ${import.meta.env.BASE_URL}data/dashboard_bundle.json 資料檔。`}
          </p>
          <button
            type="button"
            onClick={() => void loadBundle()}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#118DFF] hover:bg-[#0B74D4] text-white text-[12px] font-semibold px-3.5 py-1.5 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重新載入資料包
          </button>
        </div>
      </div>
    );
  }

  const sharedTabProps: TabSharedProps = {
    bundle,
    filters,
    resetNonce,
    onUpdateFilters: handleUpdateFilters,
    onResetFilters: handleResetFilters,
    onSelectMaterial: handleSelectMaterial,
    onNavigateTab: handleNavigateTab,
    highlightMaterialId,
    highlightLotId,
    activeScenarioId,
  };

  const capSummary = `IQC 日產能 ${bundle.meta.plant_iqc_capacity_hours.ALL}h (土城 ${bundle.meta.plant_iqc_capacity_hours.TU_CHENG}h / 嘉義 ${bundle.meta.plant_iqc_capacity_hours.CHIAYI_MACHOUHOU}h)`;

  return (
    <div className="min-h-screen bg-[#EAEAEA] text-[#1F2937] flex flex-col">
      <TopNavAndFilters
        bundle={bundle}
        activeTab={activeTab}
        filters={filters}
        onUpdateFilters={handleUpdateFilters}
        onResetFilters={handleResetFilters}
        activeScenarioId={activeScenarioId}
        onActivateScenario={handleActivateScenario}
        onClearScenario={handleClearScenario}
        onSelectMaterial={handleSelectMaterial}
        onNavigateTab={handleNavigateTab}
      />

      <main className="flex-1 w-full max-w-[1540px] mx-auto px-2.5 pt-2 pb-[52px]">
        {activeTab === 'inventory' && (
          <InventoryOverviewTab {...sharedTabProps} />
        )}
        {activeTab === 'risk_alternates' && (
          <RiskAlternatesTab {...sharedTabProps} />
        )}
        {activeTab === 'iqc_triage' && <IqcTriageTab {...sharedTabProps} />}
        {activeTab === 'rework_analytics' && (
          <ReworkAnalyticsTab {...sharedTabProps} />
        )}
      </main>

      <BottomPageTabs
        tabs={bottomTabs}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        capacitySummary={capSummary}
        schemaVersion={bundle.meta.schema_version}
      />

      <Material360Drawer
        bundle={bundle}
        materialId={selectedMaterialId}
        onClose={() => setSelectedMaterialId(null)}
        onSelectMaterial={handleSelectMaterial}
        onNavigateTab={handleNavigateTab}
      />
    </div>
  );
}
