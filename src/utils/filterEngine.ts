import type {
  FilterOption,
  GlobalFilterState,
  Material360Record,
  MaterialCategory,
  MaterialPlantScope,
  PlantCode,
  RiskTier,
  SterilizationCompatibility,
  SterilizationFilterValue,
  SterilizationMethod,
} from '../types/dashboard';

export const DEFAULT_GLOBAL_FILTERS: GlobalFilterState = {
  plant: 'ALL',
  includeSharedPlantMaterials: false,
  sterilization: 'ALL',
  riskTier: 'ALL',
  searchQuery: '',
};

export const STERILIZATION_FILTER_OPTIONS: FilterOption[] = [
  { value: 'ALL', label_zh: '全部滅菌路線', label_en: 'All Routes' },
  { value: 'STERILE_R', label_zh: '輻射滅菌 (STERILE R)', label_en: 'Gamma / E-Beam' },
  { value: 'STERILE_EO', label_zh: '環氧乙烷 (STERILE EO)', label_en: 'Ethylene Oxide' },
  { value: 'AUTOCLAVE_134C', label_zh: '高壓蒸汽 (134°C)', label_en: 'Autoclave 134C' },
  { value: 'NON_STERILE', label_zh: '非無菌配件 / 外包材', label_en: 'Non-Sterile' },
];

export const RISK_TIER_FILTER_OPTIONS: FilterOption[] = [
  { value: 'ALL', label_zh: '全部風險等級', label_en: 'All Risk Tiers' },
  { value: 'CRITICAL', label_zh: 'Tier A 極高風險', label_en: 'CRITICAL' },
  { value: 'HIGH', label_zh: 'Tier B 中高風險', label_en: 'HIGH' },
  { value: 'MEDIUM', label_zh: 'Tier C 中度風險', label_en: 'MEDIUM' },
  { value: 'LOW', label_zh: 'Tier D 低度風險', label_en: 'LOW' },
];

export function hasActiveFilters(filters: GlobalFilterState): boolean {
  return (
    filters.plant !== 'ALL' ||
    filters.sterilization !== 'ALL' ||
    filters.riskTier !== 'ALL' ||
    filters.searchQuery.trim().length > 0
  );
}

export function hasDetailFilters(filters: GlobalFilterState): boolean {
  return (
    (filters.plant !== 'ALL' && filters.includeSharedPlantMaterials) ||
    filters.sterilization !== 'ALL' ||
    filters.riskTier !== 'ALL' ||
    filters.searchQuery.trim().length > 0
  );
}

export function countActiveFilters(filters: GlobalFilterState): number {
  let count = 0;
  if (filters.plant !== 'ALL') count += 1;
  if (filters.sterilization !== 'ALL') count += 1;
  if (filters.riskTier !== 'ALL') count += 1;
  if (filters.searchQuery.trim().length > 0) count += 1;
  return count;
}

export function matchesSterilizationCompatibility(
  compat: SterilizationCompatibility,
  filterValue: SterilizationFilterValue,
): boolean {
  if (filterValue === 'STERILE_R') {
    return compat === 'STERILE_R_ONLY' || compat === 'BOTH_R_AND_EO';
  }
  if (filterValue === 'STERILE_EO') {
    return compat === 'STERILE_EO_ONLY' || compat === 'BOTH_R_AND_EO';
  }
  if (filterValue === 'AUTOCLAVE_134C') {
    return compat === 'AUTOCLAVE_134C';
  }
  return compat === 'NON_STERILE';
}

export interface FilterableItem {
  material_id?: string | null;
  material_code?: string | null;
  material_name?: string | null;
  supplier_name?: string | null;
  iqc_lot_id?: string | null;
  lot_no?: string | null;
  po_id?: string | null;
  linked_wo_id?: string | null;
  linked_wo_sku_code?: string | null;
  case_id?: string | null;
  ncr_no?: string | null;
  capa_scar_no?: string | null;
  affected_sku_code?: string | null;
  affected_product_name?: string | null;
  failure_description?: string | null;
  material_spec_sensitivity?: string | null;
  iqc_watchpoint?: string | null;
  best_alternate_code?: string | null;
  urgent_iqc_lot_id?: string | null;
  searchText?: string | null;

  plant_code?: PlantCode | null;
  warehouse_plant_code?: PlantCode | null;
  primary_plant_code?: MaterialPlantScope | null;
  applicable_plants?: PlantCode[] | null;

  sterilization_method?: SterilizationMethod | null;
  sterilization_methods?: SterilizationMethod[] | null;
  sterilization_compatibility?: SterilizationCompatibility | null;

  material_category?: MaterialCategory | null;
  risk_tier?: RiskTier | null;
}

export interface FilterMatchOptions {
  materialIndex?: Record<string, Material360Record>;
  plantMatchMode?: 'warehouse' | 'applicable';
}

export function matchesGlobalFilters(
  item: FilterableItem,
  filters: GlobalFilterState,
  options?: FilterMatchOptions,
): boolean {
  const mat360 =
    item.material_id && options?.materialIndex
      ? options.materialIndex[item.material_id]
      : undefined;

  // 1. Plant filter
  const effectivePlantMode =
    options?.plantMatchMode ??
    (filters.includeSharedPlantMaterials ? 'applicable' : 'warehouse');

  if (filters.plant !== 'ALL') {
    if (item.plant_code) {
      if (item.plant_code !== filters.plant) return false;
    } else if (effectivePlantMode === 'applicable') {
      const plants = item.applicable_plants ?? mat360?.filter_tags.plants;
      if (plants && plants.length > 0) {
        if (!plants.includes(filters.plant)) return false;
      } else if (item.primary_plant_code) {
        if (
          item.primary_plant_code !== 'BOTH' &&
          item.primary_plant_code !== filters.plant
        ) {
          return false;
        }
      } else if (item.warehouse_plant_code) {
        if (item.warehouse_plant_code !== filters.plant) return false;
      }
    } else if (item.warehouse_plant_code) {
      if (item.warehouse_plant_code !== filters.plant) return false;
    } else if (mat360?.inventory.warehouse_plant_code) {
      if (mat360.inventory.warehouse_plant_code !== filters.plant) return false;
    } else if (item.primary_plant_code) {
      if (
        item.primary_plant_code !== 'BOTH' &&
        item.primary_plant_code !== filters.plant
      ) {
        return false;
      }
    }
  }

  // 2. Sterilization filter
  if (filters.sterilization !== 'ALL') {
    const compat =
      item.sterilization_compatibility ??
      mat360?.material.sterilization_compatibility ??
      null;

    if (
      filters.sterilization === 'NON_STERILE' ||
      filters.sterilization === 'AUTOCLAVE_134C'
    ) {
      if (compat) {
        if (compat !== filters.sterilization) return false;
      } else if (item.sterilization_method) {
        if (item.sterilization_method !== filters.sterilization) return false;
      } else {
        return false;
      }
    } else {
      if (item.sterilization_method) {
        if (item.sterilization_method !== filters.sterilization) return false;
      } else if (compat) {
        if (
          !matchesSterilizationCompatibility(compat, filters.sterilization) &&
          !(item.sterilization_methods?.includes(filters.sterilization) ?? false)
        ) {
          return false;
        }
      } else if (
        item.sterilization_methods &&
        item.sterilization_methods.length > 0
      ) {
        if (!item.sterilization_methods.includes(filters.sterilization)) {
          return false;
        }
      } else if (mat360?.filter_tags.sterilization_methods.length) {
        if (
          !mat360.filter_tags.sterilization_methods.includes(
            filters.sterilization,
          )
        ) {
          return false;
        }
      }
    }
  }

  // 3. Risk Tier single-select filter
  if (filters.riskTier !== 'ALL') {
    const tier = item.risk_tier ?? mat360?.material.risk_tier;
    if (tier && tier !== filters.riskTier) return false;
  }

  // 4. Multi-token keyword search
  const rawQuery = filters.searchQuery.trim().toLowerCase();
  if (rawQuery.length > 0) {
    const haystack = [
      item.material_id,
      item.material_code,
      item.material_name,
      item.supplier_name,
      item.iqc_lot_id,
      item.lot_no,
      item.po_id,
      item.linked_wo_id,
      item.linked_wo_sku_code,
      item.case_id,
      item.ncr_no,
      item.capa_scar_no,
      item.affected_sku_code,
      item.affected_product_name,
      item.failure_description,
      item.material_spec_sensitivity,
      item.iqc_watchpoint,
      item.best_alternate_code,
      item.urgent_iqc_lot_id,
      item.searchText,
      mat360?.material.critical_spec_tolerance,
    ]
      .filter((v): v is string => typeof v === 'string' && v.length > 0)
      .join(' ')
      .toLowerCase();

    const tokens = rawQuery.split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      if (!haystack.includes(token)) return false;
    }
  }

  return true;
}
