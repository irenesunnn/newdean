import type {
  DashboardBundle,
  DashboardTabId,
  GlobalFilterState,
} from './dashboard';

export type DashboardTabKey =
  | 'inventory'
  | 'risk_alternates'
  | 'iqc_triage'
  | 'rework_analytics';

export interface NavigateTabOptions {
  highlightMaterialId?: string | null;
  highlightLotId?: string | null;
  scenarioId?: string | null;
}

export interface TabSharedProps {
  bundle: DashboardBundle;
  filters: GlobalFilterState;
  resetNonce: number;
  onUpdateFilters: (patch: Partial<GlobalFilterState>) => void;
  onResetFilters: () => void;
  onSelectMaterial: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
  highlightMaterialId?: string | null;
  highlightLotId?: string | null;
  activeScenarioId?: string | null;
}

export const BUNDLE_TAB_ID_TO_KEY: Record<DashboardTabId, DashboardTabKey> = {
  executive_overview: 'inventory',
  risk_and_alternates: 'risk_alternates',
  iqc_triage: 'iqc_triage',
  rework_analytics: 'rework_analytics',
};

export function mapBundleTabIdToKey(tabId: DashboardTabId): DashboardTabKey {
  return BUNDLE_TAB_ID_TO_KEY[tabId] ?? 'inventory';
}
