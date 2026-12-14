import type { DashboardBundle, GlobalFilterState } from './dashboard';

export type DashboardTabKey =
  | 'inventory'
  | 'risk_alternates'
  | 'iqc_triage'
  | 'rework_analytics';

export interface NavigateTabOptions {
  highlightMaterialId?: string | null;
  highlightLotId?: string | null;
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
}
