import type {
  DashboardBundle,
  FilterOption,
  GlobalFilterState,
  InventoryStatus,
  Material360Record,
  MaterialCategory,
  MaterialPlantScope,
  OemCustomerGroup,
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
  oemCustomer: 'ALL',
  productId: 'ALL',
  category: 'ALL',
  riskTiers: [],
  inventoryStatuses: [],
  searchQuery: '',
};

export const STERILIZATION_SLICER_OPTIONS: FilterOption[] = [
  { value: 'ALL', label_zh: '全部滅菌路線', label_en: 'All Routes' },
  { value: 'STERILE_R', label_zh: '輻射滅菌 (STERILE R)', label_en: 'Gamma / E-Beam' },
  { value: 'STERILE_EO', label_zh: '環氧乙烷 (STERILE EO)', label_en: 'Ethylene Oxide' },
  { value: 'AUTOCLAVE_134C', label_zh: '高壓蒸汽滅菌 (134°C)', label_en: 'Autoclave 134C' },
  { value: 'NON_STERILE', label_zh: '非無菌配件 / 外包材', label_en: 'Non-Sterile' },
];

export function hasActiveFilters(filters: GlobalFilterState): boolean {
  return (
    filters.plant !== 'ALL' ||
    filters.sterilization !== 'ALL' ||
    filters.oemCustomer !== 'ALL' ||
    filters.productId !== 'ALL' ||
    filters.category !== 'ALL' ||
    filters.riskTiers.length > 0 ||
    filters.inventoryStatuses.length > 0 ||
    filters.searchQuery.trim().length > 0
  );
}

export function hasDetailFilters(filters: GlobalFilterState): boolean {
  return (
    (filters.plant !== 'ALL' && filters.includeSharedPlantMaterials) ||
    filters.sterilization !== 'ALL' ||
    filters.oemCustomer !== 'ALL' ||
    filters.productId !== 'ALL' ||
    filters.category !== 'ALL' ||
    filters.riskTiers.length > 0 ||
    filters.inventoryStatuses.length > 0 ||
    filters.searchQuery.trim().length > 0
  );
}

export function countActiveFilters(filters: GlobalFilterState): number {
  let count = 0;
  if (filters.plant !== 'ALL') count += 1;
  if (filters.sterilization !== 'ALL') count += 1;
  if (filters.oemCustomer !== 'ALL') count += 1;
  if (filters.productId !== 'ALL') count += 1;
  if (filters.category !== 'ALL') count += 1;
  if (filters.riskTiers.length > 0) count += 1;
  if (filters.inventoryStatuses.length > 0) count += 1;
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
  // Identifiers & searchable fields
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

  // Plant fields
  plant_code?: PlantCode | null;
  warehouse_plant_code?: PlantCode | null;
  primary_plant_code?: MaterialPlantScope | null;
  applicable_plants?: PlantCode[] | null;

  // Sterilization fields
  sterilization_method?: SterilizationMethod | null;
  sterilization_methods?: SterilizationMethod[] | null;
  sterilization_compatibility?: SterilizationCompatibility | null;

  // OEM & Product fields
  oem_customer_group?: OemCustomerGroup | null;
  oem_customers?: OemCustomerGroup[] | null;
  linked_wo_customer?: OemCustomerGroup | null;
  affected_product_id?: string | null;
  product_ids?: string[] | null;
  linked_wo_product_id?: string | null;

  // Category / Risk / Inventory status
  material_category?: MaterialCategory | null;
  risk_tier?: RiskTier | null;
  inventory_status?: InventoryStatus | null;
}

export interface FilterMatchOptions {
  materialIndex?: Record<string, Material360Record>;
  ignoreInventoryStatus?: boolean;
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

  // 2. Sterilization filter (fixed for NON_STERILE and AUTOCLAVE_134C)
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
      // STERILE_R or STERILE_EO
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

  // 3. OEM Customer filter
  if (filters.oemCustomer !== 'ALL') {
    if (item.oem_customer_group) {
      if (item.oem_customer_group !== filters.oemCustomer) return false;
    } else if (item.oem_customers && item.oem_customers.length > 0) {
      const matched =
        item.oem_customers.includes(filters.oemCustomer) ||
        item.linked_wo_customer === filters.oemCustomer;
      if (!matched) return false;
    } else if (mat360?.filter_tags.oem_customers.length) {
      if (!mat360.filter_tags.oem_customers.includes(filters.oemCustomer)) {
        return false;
      }
    }
  }

  // 4. Finished Product SKU filter
  if (filters.productId !== 'ALL') {
    if (item.affected_product_id) {
      if (item.affected_product_id !== filters.productId) return false;
    } else if (item.product_ids && item.product_ids.length > 0) {
      const matched =
        item.product_ids.includes(filters.productId) ||
        item.linked_wo_product_id === filters.productId;
      if (!matched) return false;
    } else if (mat360?.filter_tags.product_ids.length) {
      if (!mat360.filter_tags.product_ids.includes(filters.productId)) {
        return false;
      }
    }
  }

  // 5. Material Category filter
  if (filters.category !== 'ALL') {
    const cat = item.material_category ?? mat360?.material.material_category;
    if (cat && cat !== filters.category) return false;
  }

  // 6. Risk Tier multi-select filter
  if (filters.riskTiers.length > 0) {
    const tier = item.risk_tier ?? mat360?.material.risk_tier;
    if (tier && !filters.riskTiers.includes(tier)) return false;
  }

  // 7. Inventory Status multi-select filter
  if (filters.inventoryStatuses.length > 0 && !options?.ignoreInventoryStatus) {
    const status = item.inventory_status ?? mat360?.inventory.inventory_status;
    if (status && !filters.inventoryStatuses.includes(status)) return false;
  }

  // 8. Keyword search (multi-token case-insensitive AND match)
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
      mat360?.material.material_name_en,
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

export function matchesMaterial360Filters(
  record: Material360Record,
  filters: GlobalFilterState,
  options?: Pick<FilterMatchOptions, 'ignoreInventoryStatus' | 'plantMatchMode'>,
): boolean {
  return matchesGlobalFilters(
    {
      material_id: record.material.material_id,
      material_code: record.material.material_code,
      material_name: record.material.material_name,
      supplier_name: record.supplier_name,
      warehouse_plant_code: record.inventory.warehouse_plant_code,
      primary_plant_code: record.material.primary_plant_code,
      applicable_plants: record.filter_tags.plants,
      sterilization_methods: record.filter_tags.sterilization_methods,
      sterilization_compatibility: record.material.sterilization_compatibility,
      oem_customers: record.filter_tags.oem_customers,
      product_ids: record.filter_tags.product_ids,
      material_category: record.material.material_category,
      risk_tier: record.material.risk_tier,
      inventory_status: record.inventory.inventory_status,
      searchText: `${record.material.material_name_en} ${record.material.critical_spec_tolerance}`,
    },
    filters,
    options,
  );
}

/**
 * Returns SKU filter options compatible with the currently selected plant & OEM customer,
 * preventing dead-end empty combinations in the cascading slicer.
 */
export function getCompatibleProductOptions(
  bundle: DashboardBundle,
  plant: PlantCode | 'ALL',
  oemCustomer: OemCustomerGroup | 'ALL',
): FilterOption[] {
  const allProducts = bundle.meta.filters.products;
  if (plant === 'ALL' && oemCustomer === 'ALL') return allProducts;

  const validProductIds = new Set<string>();
  for (const rec of Object.values(bundle.material_360_index)) {
    for (const prod of rec.where_used_products) {
      if (plant !== 'ALL' && prod.plant_code !== plant) continue;
      if (oemCustomer !== 'ALL' && prod.oem_customer_group !== oemCustomer) {
        continue;
      }
      validProductIds.add(prod.product_id);
    }
  }

  return allProducts.filter(
    (opt) => opt.value === 'ALL' || validProductIds.has(opt.value),
  );
}
