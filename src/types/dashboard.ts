/**
 * Auto-generated TypeScript data contract (v2.0.0)
 * 大瓏企業電燒刀筆 — 物料與 IQC 管理系統（課程模擬資料）
 * Zero external dependencies. Compatible with TypeScript `strict: true`.
 */

// ============================================================================
// 1. Canonical Enum Union Types
// ============================================================================

export type PlantCode = 'TU_CHENG' | 'CHIAYI_MACHOUHOU';

export type MaterialPlantScope = 'TU_CHENG' | 'CHIAYI_MACHOUHOU' | 'BOTH';

export type PlantScopeFilter = PlantCode | 'ALL';

export type SterilizationMethod = 'STERILE_R' | 'STERILE_EO' | 'NON_STERILE';

export type SterilizationCompatibility =
  | 'STERILE_R_ONLY'
  | 'STERILE_EO_ONLY'
  | 'BOTH_R_AND_EO'
  | 'AUTOCLAVE_134C'
  | 'NON_STERILE';

export type SterilizationFilterValue = SterilizationMethod | 'AUTOCLAVE_134C';

export type OemCustomerGroup =
  | 'MEDTRONIC_VALLEYLAB'
  | 'ETHICON_MEGADYNE'
  | 'E_SURGICAL'
  | 'NEW_DEANTRONICS';

export type MaterialCategory =
  | 'ELECTRODE_AND_COATING'
  | 'MEDICAL_POLYMER_AND_HOUSING'
  | 'SWITCH_AND_ELECTRONICS'
  | 'CABLE_HEATSHRINK_AND_PLUG'
  | 'SMOKE_EVAC_COMPONENTS'
  | 'STERILE_BARRIER_PACKAGING'
  | 'ADHESIVES_AND_CHEMICALS'
  | 'SECONDARY_PACKAGING_AND_ACC';

export type RiskTier = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type SubstitutabilityStatus =
  | 'AVL_APPROVED'
  | 'NEEDS_PQ_VALIDATION'
  | 'NEEDS_REGULATORY_BIO_CHANGE'
  | 'NON_SUBSTITUTABLE';

export type SwitchFeasibility =
  | 'IMMEDIATE_RESCUE'
  | 'CONDITIONAL_BRIDGE'
  | 'STRATEGIC_SECOND_SOURCE'
  | 'BLOCKED';

export type BlockReason =
  | 'NONE'
  | 'INCOMPATIBLE_STERILIZATION'
  | 'OEM_CONTRACT_LOCK'
  | 'PATENT_SINGLE_SOURCE';

export type InspectionType =
  | 'FULL_100'
  | 'AQL_TIGHTENED'
  | 'AQL_NORMAL'
  | 'SKIP_LOT_DTS';

export type PriorityBand = 'P0_EMERGENCY' | 'P1_HIGH' | 'P2_NORMAL';

export type InventoryStatus =
  | 'STOCKOUT'
  | 'CRITICAL_LOW'
  | 'WARNING'
  | 'HEALTHY'
  | 'EXCESS';

export type ShortageDiagnosis =
  | 'NONE'
  | 'IQC_BOTTLENECK_RESCUABLE'
  | 'TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE'
  | 'REORDER_TRIGGERED'
  | 'EXCESS_OR_EXPIRY_RISK';

export type FailureModeCategory =
  | 'COATING_DEFECT'
  | 'SWITCH_ACTUATION'
  | 'HOUSING_MOLDING_WELD'
  | 'CABLE_DIELECTRIC_SR'
  | 'ELECTRODE_DIMENSION'
  | 'STERILE_PACKAGING_SEAL'
  | 'ADHESIVE_CURING';

export type RootCauseCategory =
  | 'MATERIAL_PROPERTY_DRIFT'
  | 'UNVERIFIED_SUB_TIER_CHANGE'
  | 'IMPROPER_ALTERNATE_SWITCH'
  | 'STORAGE_HANDLING_SHELF_LIFE'
  | 'INCOMING_SPEC_GAP'
  | 'SUPPLIER_PROCESS_DEFECT'
  | 'INTERNAL_PROCESS_PARAMETER';

export type QueueStatus =
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'COMPLETED_PASS'
  | 'COMPLETED_REJECT';

export type CompatibilityGrade =
  | 'EXACT_DROP_IN'
  | 'MINOR_PARAM_TUNING'
  | 'TOOLING_OR_DESIGN_MOD'
  | 'INCOMPATIBLE';

export type RegulatoryImpact =
  | 'NONE'
  | 'INTERNAL_ECN'
  | 'FDA_LETTER_TO_FILE'
  | 'TFDA_ADMIN_CHANGE'
  | 'NEW_510K_OR_MDR_SIGNIFICANT';

export type SupplierTier =
  | 'OEM_DIRECTED'
  | 'TIER1_COMPONENT'
  | 'TIER2_RAW_MATERIAL'
  | 'PACKAGING_STERILE';

export type AvlStatus =
  | 'APPROVED'
  | 'CONDITIONAL'
  | 'PENDING_QUALIFICATION'
  | 'PEER_BENCHMARK_ONLY';

export type AvlGrade = 'A' | 'B' | 'C';

export type PoStatus =
  | 'OPEN'
  | 'IN_TRANSIT'
  | 'DELAYED'
  | 'PARTIAL_RECEIVED'
  | 'ARRIVED_IN_IQC'
  | 'CLOSED_RECEIVED';

export type DetectionStage =
  | 'IQC'
  | 'IN_PROCESS_ASSEMBLY'
  | 'FINAL_ELECTRICAL_TEST'
  | 'PACKAGING_STERILIZATION'
  | 'CUSTOMER_COMPLAINT';

export type MrbDisposition =
  | 'REWORK'
  | 'SORT_AND_REWORK'
  | 'SCRAP'
  | 'RTV'
  | 'ACCEPT_AS_IS';

export type CapaStatus = 'OPEN' | 'IN_PROGRESS' | 'VERIFIED_CLOSED';

export type ModuleCode =
  | 'M1_HOUSING'
  | 'M2_ELECTRONICS'
  | 'M3_ELECTRODE'
  | 'M4_CABLE_PLUG'
  | 'M5_SMOKE_EVAC'
  | 'M6_ADHESIVE'
  | 'M7_ACCESSORY'
  | 'M8_PACKAGING';

// ============================================================================
// 2. Meta & Global Filter State Interfaces
// ============================================================================

export interface FilterOption {
  value: string;
  label_zh: string;
  label_en: string;
}

export interface DashboardMeta {
  schema_version: string;
  company_name_zh: string;
  company_name_en: string;
  is_simulated_data: boolean;
  simulation_notice_zh: string;
  snapshot_date: string;
  snapshot_datetime: string;
  plant_iqc_capacity_hours: Record<PlantScopeFilter, number>;
  filters: {
    plants: FilterOption[];
    sterilization_methods: FilterOption[];
    categories: FilterOption[];
    risk_tiers: FilterOption[];
  };
}

export interface GlobalFilterState {
  plant: PlantScopeFilter;
  includeSharedPlantMaterials: boolean;
  sterilization: SterilizationFilterValue | 'ALL';
  riskTier: RiskTier | 'ALL';
  searchQuery: string;
}

// ============================================================================
// 3. Executive Summary KPI Interfaces
// ============================================================================

export interface ExecutiveKpiSet {
  total_materials: number;
  critical_high_shortage_count: number;
  impacted_wo_count: number;
  healthy_rate_pct: number;
  excess_value_share_pct: number;
  total_inventory_value_ntd: number;
  iqc_open_lot_count: number;
  iqc_backlog_hours: number;
  iqc_load_ratio_pct: number;
  p0_emergency_lot_count: number;
  line_downs_prevented: number;
  fifo_line_downs: number;
  smart_line_downs: number;
  p0p1_wait_reduction_pct: number;
  tier_ab_immediate_alt_rate_pct: number;
  rework_case_count_12m: number;
  rework_total_copq_12m_ntd: number;
  rework_total_hours_12m: number;
  material_gap_count_share_pct: number;
  material_gap_copq_share_pct: number;
}

// ============================================================================
// 4. Tab 1: Overview & Inventory Alerts Interfaces
// ============================================================================

export interface RiskStatusBarPoint {
  risk_tier: RiskTier;
  label_zh: string;
  STOCKOUT: number;
  CRITICAL_LOW: number;
  WARNING: number;
  HEALTHY: number;
  EXCESS: number;
  total: number;
}

export interface ActionableShortageRow {
  material_id: string;
  material_code: string;
  material_name: string;
  material_category: MaterialCategory;
  risk_tier: RiskTier;
  risk_score: number;
  warehouse_plant_code: PlantCode;
  primary_plant_code: MaterialPlantScope;
  sterilization_compatibility: SterilizationCompatibility;
  oem_customer_lock: boolean;
  uom: string;
  on_hand_qty: number;
  allocated_qty: number;
  available_qty: number;
  in_iqc_qty: number;
  quarantine_ncr_qty: number;
  on_order_qty: number;
  safety_stock_qty: number;
  safety_stock_days: number;
  rop_qty: number;
  dos_available: number;
  dos_with_iqc: number;
  nearest_po_eta_days: number | null;
  min_remaining_shelf_life_days: number | null;
  inventory_status: InventoryStatus;
  shortage_diagnosis: ShortageDiagnosis;
  substitutability_status: SubstitutabilityStatus;
  affected_sku_count: number;
  inventory_value_ntd: number;
  urgent_iqc_lot_id: string | null;
  best_alternate_code: string | null;
  best_alternate_feasibility: SwitchFeasibility | null;
  recommended_action_zh: string;
  applicable_plants: PlantCode[];
  product_ids: string[];
  oem_customers: OemCustomerGroup[];
  sterilization_methods: SterilizationMethod[];
}

// ============================================================================
// 5. Tab 2: Risk Matrix & Alternates View Interfaces
// ============================================================================

export interface RiskMatrixPoint {
  material_id: string;
  material_code: string;
  material_name: string;
  material_category: MaterialCategory;
  bom_level: 1 | 2;
  risk_tier: RiskTier;
  risk_score: number;
  supply_vulnerability_score: number;
  regulatory_quality_impact_score: number;
  affected_sku_count: number;
  inventory_status: InventoryStatus;
  shortage_diagnosis: ShortageDiagnosis;
  substitutability_status: SubstitutabilityStatus;
  warehouse_plant_code: PlantCode;
  primary_plant_code: MaterialPlantScope;
  sterilization_compatibility: SterilizationCompatibility;
  oem_customer_lock: boolean;
  is_single_source: boolean;
  pfas_regulated_flag: boolean;
  cmr_cobalt_nickel_flag: boolean;
  dos_available: number;
  rework_case_count_12m: number;
  supplier_name: string;
  product_ids: string[];
  oem_customers: OemCustomerGroup[];
  sterilization_methods: SterilizationMethod[];
}

export interface SubstitutabilityHeatmapCell {
  risk_tier: RiskTier;
  substitutability_status: SubstitutabilityStatus;
  count: number;
  pct_of_tier: number;
  material_ids: string[];
}

export interface EnrichedAlternateRow {
  alternate_id: string;
  primary_material_id: string;
  alt_material_code: string;
  alt_material_name: string;
  alt_supplier_id: string;
  alt_supplier_name: string;
  alt_supplier_country: string;
  alt_supplier_avl_status: AvlStatus;
  alt_supplier_avl_grade: AvlGrade;
  peer_reference_oem: string | null;
  alternate_status: SubstitutabilityStatus;
  sterilization_compatibility: SterilizationCompatibility;
  is_sterilization_compatible: boolean;
  oem_customer_lock_blocked: boolean;
  cmr_cobalt_nickel_change: boolean;
  switch_lead_time_days: number | null;
  alt_procurement_lt_days: number;
  total_switch_days: number | null;
  moq: number;
  unit_cost_ntd: number;
  unit_cost_diff_pct: number;
  est_validation_cost_ntd: number;
  compatibility_grade: CompatibilityGrade;
  compatibility_notes: string;
  regulatory_impact: RegulatoryImpact;
  validation_gaps: string[];
  block_reason: BlockReason;
  switch_feasibility: SwitchFeasibility;
}

// ============================================================================
// 6. Tab 3: IQC Triage View Interfaces
// ============================================================================

export interface DailyIqcLoadPoint {
  date: string;
  weekday: string;
  FULL_100: number;
  AQL_TIGHTENED: number;
  AQL_NORMAL: number;
  SKIP_LOT_DTS: number;
  total_hours: number;
  lot_count: number;
  capacity_hours: number;
  load_ratio_pct: number;
}

export interface FifoVsSmartSummary {
  scope: PlantScopeFilter;
  open_lot_count: number;
  total_backlog_hours: number;
  daily_capacity_hours: number;
  load_ratio_pct: number;
  p0_emergency_lot_count: number;
  fifo_line_downs: number;
  smart_line_downs: number;
  line_downs_prevented: number;
  fifo_p0p1_avg_wait_hours: number;
  smart_p0p1_avg_wait_hours: number;
  p0p1_wait_reduction_pct: number;
  fifo_day1_released_lots: number;
  smart_day1_released_lots: number;
  day1_throughput_lift_pct: number;
  fifo_max_wait_days: number;
  smart_max_wait_days: number;
}

export interface UrgentLotComparisonPoint {
  iqc_lot_id: string;
  lot_no: string;
  material_id: string;
  material_code: string;
  material_name: string;
  plant_code: PlantCode;
  priority_band: PriorityBand;
  days_to_line_down: number;
  linked_wo_id: string | null;
  fifo_wait_hours: number;
  smart_wait_hours: number;
  wait_saved_hours: number;
  fifo_causes_line_down: boolean;
  smart_causes_line_down: boolean;
  est_inspection_hours: number;
}

export interface WatchpointSummary {
  case_id: string;
  occurred_date: string;
  failure_mode_category: FailureModeCategory;
  failure_mode_label_zh: string;
  total_copq_ntd: number;
  material_spec_sensitivity: string;
  iqc_watchpoint: string;
  production_watchpoint: string;
}

export interface IqcLotBaseRecord {
  iqc_lot_id: string;
  lot_no: string;
  po_id: string;
  material_id: string;
  supplier_id: string;
  plant_code: PlantCode;
  arrival_date: string;
  arrival_datetime: string;
  lot_qty: number;
  uom: string;
  inspection_type: InspectionType;
  sample_size: number;
  est_inspection_hours: number;
  skip_lot_revoked_flag: boolean;
  rework_watchpoint_count: number;
  linked_wo_id: string | null;
  linked_wo_deadline_datetime: string | null;
  days_to_line_down: number;
  waiting_days: number;
  aging_guard_triggered: boolean;
  dispatch_rule_reason: string;
  priority_band: PriorityBand;
  queue_status: QueueStatus;
  fifo_plant_rank: number | null;
  fifo_est_complete_datetime: string | null;
  fifo_wait_hours: number | null;
  fifo_causes_line_down: boolean | null;
  smart_plant_rank: number | null;
  smart_est_complete_datetime: string | null;
  smart_wait_hours: number | null;
  smart_causes_line_down: boolean | null;
  actual_completed_datetime: string | null;
  inspector_notes: string | null;
}

export interface EnrichedIqcQueueRow extends IqcLotBaseRecord {
  material_code: string;
  material_name: string;
  material_category: MaterialCategory;
  risk_tier: RiskTier;
  inventory_status: InventoryStatus;
  supplier_name: string;
  sterilization_compatibility: SterilizationCompatibility;
  linked_wo_product_id: string | null;
  linked_wo_sku_code: string | null;
  linked_wo_customer: OemCustomerGroup | null;
  product_ids: string[];
  oem_customers: OemCustomerGroup[];
  watchpoints: WatchpointSummary[];
}

// ============================================================================
// 7. Tab 4: Rework Analytics View Interfaces
// ============================================================================

export interface ParetoPoint {
  category: string;
  label_zh: string;
  case_count: number;
  total_copq_ntd: number;
  total_rework_hours: number;
  total_scrapped_qty: number;
  copq_share_pct: number;
  cumulative_pct: number;
  is_material_mastery_gap?: boolean;
}

export interface SupplierScorecardPoint {
  supplier_id: string;
  supplier_name: string;
  country_region: string;
  supplier_tier: SupplierTier;
  avl_status: AvlStatus;
  avl_grade: AvlGrade;
  iso13485_certified: boolean;
  otd_rate_12m_pct: number;
  dppm_12m: number;
  consecutive_accepted_lots: number;
  skip_lot_eligible: boolean;
  scar_active_count: number;
  supplied_material_count: number;
  rework_case_count_12m: number;
  material_gap_case_count: number;
  total_copq_ntd: number;
}

export interface EnrichedReworkCaseRow {
  case_id: string;
  ncr_no: string;
  capa_scar_no: string | null;
  occurred_date: string;
  plant_code: PlantCode;
  sterilization_method: SterilizationMethod;
  material_id: string;
  material_code: string;
  material_name: string;
  material_category: MaterialCategory;
  risk_tier: RiskTier;
  lot_no: string;
  supplier_id: string;
  supplier_name: string;
  affected_product_id: string;
  affected_sku_code: string;
  affected_product_name: string;
  oem_customer_group: OemCustomerGroup;
  detection_stage: DetectionStage;
  failure_mode_category: FailureModeCategory;
  failure_mode_label_zh: string;
  failure_description: string;
  root_cause_category: RootCauseCategory;
  root_cause_label_zh: string;
  is_material_mastery_gap: boolean;
  mrb_disposition: MrbDisposition;
  capa_status: CapaStatus;
  scrapped_qty: number;
  rework_hours: number;
  rework_labor_and_test_cost_ntd: number;
  scrap_cost_ntd: number;
  total_copq_ntd: number;
  material_spec_sensitivity: string;
  iqc_watchpoint: string;
  production_watchpoint: string;
}

// ============================================================================
// 8. Drill-Down View: Material Detail Drawer Interfaces
// ============================================================================

export interface RiskFactorItem {
  key: 'sourcing' | 'leadtime' | 'regulatory' | 'quality';
  axis: 'X' | 'Y';
  label_zh: string;
  weight_pct: number;
  score: number;
}

export interface BomWhereUsedItem {
  product_id: string;
  sku_code: string;
  product_name: string;
  oem_customer_group: OemCustomerGroup;
  plant_code: PlantCode;
  sterilization_method: SterilizationMethod;
  tfda_license_no: string;
  bom_level: 1 | 2;
  effective_qty_per_sku: number;
}

export interface BomMaterialRelationItem {
  material_id: string;
  material_code: string;
  material_name: string;
  bom_level: 1 | 2;
  qty_per_parent: number;
  effective_qty_per_parent: number;
  uom: string;
  module_code: ModuleCode;
}

export interface MaterialMasterRecord {
  material_id: string;
  material_code: string;
  material_name: string;
  material_category: MaterialCategory;
  bom_level: 1 | 2;
  uom: string;
  primary_plant_code: MaterialPlantScope;
  sterilization_compatibility: SterilizationCompatibility;
  oem_customer_lock: boolean;
  is_single_source: boolean;
  iso10993_required: boolean;
  cmr_cobalt_nickel_flag: boolean;
  pfas_regulated_flag: boolean;
  critical_spec_tolerance: string;
  shelf_life_months: number | null;
  primary_supplier_id: string;
  unit_cost_ntd: number;
  moq: number;
  lead_time_days: number;
  lead_time_std_days: number;
  std_iqc_turnaround_days: number;
  std_inspection_type: InspectionType;
  std_inspection_hours: number;
  dppm_12m: number;
  rework_case_count_12m: number;
  score_sourcing: number;
  score_regulatory: number;
  score_leadtime: number;
  score_quality: number;
  risk_score: number;
  risk_tier_override_flag: boolean;
  risk_tier: RiskTier;
  supply_vulnerability_score: number;
  regulatory_quality_impact_score: number;
  substitutability_status: SubstitutabilityStatus;
  affected_sku_count: number;
}

export interface InventorySnapshotRecord {
  material_id: string;
  snapshot_date: string;
  warehouse_plant_code: PlantCode;
  on_hand_qty: number;
  allocated_qty: number;
  available_qty: number;
  in_iqc_qty: number;
  quarantine_ncr_qty: number;
  on_order_qty: number;
  nearest_po_eta_days: number | null;
  adu_hist_60d: number;
  adu_forecast_30d: number;
  avg_daily_usage: number;
  daily_usage_std: number;
  effective_lt_days: number;
  safety_stock_qty: number;
  safety_stock_days: number;
  rop_qty: number;
  max_stock_qty: number;
  dos_available: number;
  dos_with_iqc: number;
  min_remaining_shelf_life_days: number | null;
  inventory_status: InventoryStatus;
  shortage_diagnosis: ShortageDiagnosis;
  inventory_value_ntd: number;
}

export interface PurchaseOrderRecord {
  po_id: string;
  material_id: string;
  supplier_id: string;
  plant_code: PlantCode;
  original_eta_date: string;
  expected_delivery_date: string;
  actual_arrival_date: string | null;
  order_qty: number;
  received_qty: number;
  open_qty: number;
  po_amount_ntd: number;
  po_status: PoStatus;
  is_delayed: boolean;
  delay_days: number;
  delay_reason: string | null;
}

export interface MaterialFilterTags {
  plants: PlantCode[];
  sterilization_methods: SterilizationMethod[];
  oem_customers: OemCustomerGroup[];
  product_ids: string[];
}

export interface Material360Record {
  material: MaterialMasterRecord;
  supplier_name: string;
  risk_4d_breakdown: RiskFactorItem[];
  where_used_products: BomWhereUsedItem[];
  parent_components: BomMaterialRelationItem[];
  child_raw_materials: BomMaterialRelationItem[];
  inventory: InventorySnapshotRecord;
  open_pos: PurchaseOrderRecord[];
  active_iqc_lots: IqcLotBaseRecord[];
  alternates: EnrichedAlternateRow[];
  rework_history: EnrichedReworkCaseRow[];
  shortage_wo_ids: string[];
  filter_tags: MaterialFilterTags;
}

// ============================================================================
// 9. Root Bundle Interface
// ============================================================================

export interface DashboardBundle {
  meta: DashboardMeta;
  executive_summary: Record<PlantScopeFilter, ExecutiveKpiSet>;
  inventory_view: {
    risk_status_matrix: RiskStatusBarPoint[];
    actionable_shortages: ActionableShortageRow[];
  };
  risk_and_alternates_view: {
    scatter_points: RiskMatrixPoint[];
    substitutability_heatmap: SubstitutabilityHeatmapCell[];
    alternates_by_material: Record<string, EnrichedAlternateRow[]>;
  };
  iqc_triage_view: {
    daily_load_14d: Record<PlantScopeFilter, DailyIqcLoadPoint[]>;
    fifo_vs_smart_summary: Record<PlantScopeFilter, FifoVsSmartSummary>;
    top_urgent_comparison: UrgentLotComparisonPoint[];
    queue_items: EnrichedIqcQueueRow[];
  };
  rework_analytics_view: {
    pareto_by_failure_mode: ParetoPoint[];
    pareto_by_root_cause: ParetoPoint[];
    supplier_scorecards: SupplierScorecardPoint[];
    cases: EnrichedReworkCaseRow[];
  };
  material_360_index: Record<string, Material360Record>;
}
