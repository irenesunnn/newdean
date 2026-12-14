import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';
import type { DashboardBundle, GlobalFilterState } from './types/dashboard';
import type {
  DashboardTabKey,
  NavigateTabOptions,
  TabSharedProps,
} from './types/viewProps';
import {
  DEFAULT_GLOBAL_FILTERS,
  matchesGlobalFilters,
} from './utils/filterEngine';
import {
  TopNavAndFilters,
  type TopTabItem,
} from './components/layout/TopNavAndFilters';
import { Material360Drawer } from './components/drawer/Material360Drawer';
import { InventoryOverviewTab } from './components/tabs/InventoryOverviewTab';
import { RiskAlternatesTab } from './components/tabs/RiskAlternatesTab';
import { IqcTriageTab } from './components/tabs/IqcTriageTab';
import { ReworkAnalyticsTab } from './components/tabs/ReworkAnalyticsTab';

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
  const [resetNonce, setResetNonce] = useState(0);

  const loadBundle = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(
        `${import.meta.env.BASE_URL}data/dashboard_bundle.json`,
      );
      if (!resp.ok) {
        throw new Error(`無法載入資料包 (HTTP ${resp.status})`);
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
      setHighlightMaterialId(opts?.highlightMaterialId ?? null);
      setHighlightLotId(opts?.highlightLotId ?? null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const navTabs = useMemo<TopTabItem[]>(() => {
    if (!bundle) return [];
    const mats = bundle.risk_and_alternates_view.scatter_points.filter((pt) =>
      matchesGlobalFilters(pt, filters, {
        materialIndex: bundle.material_360_index,
      }),
    );
    const shortageCount = mats.filter(
      (m) =>
        m.inventory_status === 'STOCKOUT' ||
        m.inventory_status === 'CRITICAL_LOW',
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
        label: '總覽與待辦',
        countText: `${shortageCount} 急缺`,
        tone: shortageCount > 0 ? 'danger' : 'neutral',
      },
      {
        key: 'risk_alternates',
        label: '缺料與替代料',
        countText: `${mats.length} 料`,
        tone: 'neutral',
      },
      {
        key: 'iqc_triage',
        label: 'IQC 排檢分流',
        countText: `${openLots.length} 待檢`,
        tone: loadPct >= 150 ? 'warn' : 'neutral',
      },
      {
        key: 'rework_analytics',
        label: '重工與防呆紀錄',
        countText: `${cases.length} 案`,
        tone: 'neutral',
      },
    ];
  }, [bundle, filters]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-6">
        <div className="bg-white rounded-[2px] border border-[#CBD5E1] border-t-[3px] border-t-[#1D4ED8] p-6 max-w-md w-full space-y-3">
          <div className="space-y-1">
            <h1 className="text-[14px] font-bold text-[#0F172A]">
              大瓏電燒刀筆｜物料與 IQC 管理系統
            </h1>
            <p className="text-[12px] text-[#64748B]">
              正在載入模擬資料集...
            </p>
          </div>
          <div className="h-1.5 w-full bg-[#E2E8F0] overflow-hidden">
            <div className="h-full w-2/3 bg-[#1D4ED8] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-6">
        <div className="bg-white rounded-[2px] border border-[#FCA5A5] border-t-[3px] border-t-[#B91C1C] p-6 max-w-md w-full space-y-3">
          <div className="flex items-center gap-2 text-[#B91C1C]">
            <AlertOctagon className="h-5 w-5" />
            <h1 className="text-[14px] font-bold text-[#0F172A]">
              無法載入系統資料
            </h1>
          </div>
          <p className="text-[12px] text-[#475569] leading-relaxed">
            {error ??
              `找不到 ${import.meta.env.BASE_URL}data/dashboard_bundle.json 資料檔。`}
          </p>
          <button
            type="button"
            onClick={() => void loadBundle()}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[12px] font-semibold px-3.5 py-1.5 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重新載入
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
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A] flex flex-col">
      <TopNavAndFilters
        bundle={bundle}
        tabs={navTabs}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setHighlightMaterialId(null);
          setHighlightLotId(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        filters={filters}
        onUpdateFilters={handleUpdateFilters}
        onResetFilters={handleResetFilters}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 py-4">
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

      <footer className="bg-white border-t border-[#CBD5E1] px-4 py-2 text-[11px] text-[#64748B]">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>{bundle.meta.simulation_notice_zh}</span>
          <span className="font-mono tabular-nums">
            IQC 日產能 {bundle.meta.plant_iqc_capacity_hours.ALL}h（土城{' '}
            {bundle.meta.plant_iqc_capacity_hours.TU_CHENG}h／嘉義{' '}
            {bundle.meta.plant_iqc_capacity_hours.CHIAYI_MACHOUHOU}h） · v
            {bundle.meta.schema_version}
          </span>
        </div>
      </footer>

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
