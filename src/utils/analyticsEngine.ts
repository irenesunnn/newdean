import type {
  DailyIqcLoadPoint,
  DashboardBundle,
  EnrichedAlternateRow,
  EnrichedIqcQueueRow,
  EnrichedReworkCaseRow,
  FifoVsSmartSummary,
  InventoryStatus,
  MaterialCategory,
  MaterialMasterRecord,
  PlantScopeFilter,
  RiskMatrixPoint,
  RiskTier,
  SupplierScorecardPoint,
  UrgentLotComparisonPoint,
} from '../types/dashboard';
import { CATEGORY_META } from './formatters';

export interface OverviewLiveKpis {
  totalMaterials: number;
  totalInventoryValueNtd: number;
  totalAnnualSpendNtd: number;
  criticalHighShortageCount: number;
  stockoutCount: number;
  criticalLowCount: number;
  impactedWoCount: number;
  healthyCount: number;
  healthyRatePct: number;
  excessValueSharePct: number;
  iqcOpenLotCount: number;
  iqcBacklogHours: number;
  iqcCapacityHours: number;
  iqcLoadRatioPct: number;
  p0EmergencyLotCount: number;
  fifoLineDowns: number;
  smartLineDowns: number;
  lineDownsPrevented: number;
  p0p1WaitReductionPct: number;
  tierAbCount: number;
  tierAbImmediateAltRatePct: number;
  tierAbNonSubCount: number;
  tierAbSingleSourceCount: number;
  reworkCaseCount: number;
  reworkTotalCopqNtd: number;
  reworkTotalHours: number;
  materialGapCountSharePct: number;
  materialGapCopqSharePct: number;
  iqcRescuableCount: number;
}

export interface SupplierSpendNode {
  supplierName: string;
  annualSpendNtd: number;
  materialCount: number;
  shortageCount: number;
  sharePct: number;
}

export interface CategoryDistributionRow {
  category: MaterialCategory;
  label: string;
  shortLabel: string;
  inventoryValueNtd: number;
  annualSpendNtd: number;
  materialCount: number;
  shortageCount: number;
}

export interface TierStatusMatrixRow {
  tier: RiskTier;
  counts: Record<InventoryStatus, number>;
  total: number;
}

const DAY1_CUTOFF_ISO = '2026-05-14T12:00:00+08:00';
const SNAPSHOT_T0_MS = new Date('2026-05-13T13:00:00+08:00').getTime();

function isOpenIqcLot(lot: EnrichedIqcQueueRow): boolean {
  return lot.queue_status === 'WAITING' || lot.queue_status === 'IN_PROGRESS';
}

export function computeOverviewMetrics(
  bundle: DashboardBundle,
  materials: RiskMatrixPoint[],
  iqcLots: EnrichedIqcQueueRow[],
  reworkCases: EnrichedReworkCaseRow[],
  plantScope: PlantScopeFilter,
  isFiltered: boolean,
): OverviewLiveKpis {
  const exec = bundle.executive_summary[plantScope];
  const capacityHours = bundle.meta.plant_iqc_capacity_hours[plantScope];

  const totalMaterials = materials.length;
  let totalInventoryValueNtd = 0;
  let totalAnnualSpendNtd = 0;
  let excessValueNtd = 0;
  let stockoutCount = 0;
  let criticalLowCount = 0;
  let criticalHighShortageCount = 0;
  let healthyCount = 0;
  let tierAbCount = 0;
  let tierAbAvlCount = 0;
  let tierAbNonSubCount = 0;
  let tierAbSingleSourceCount = 0;
  let iqcRescuableCount = 0;

  for (const m of materials) {
    const rec = bundle.material_360_index[m.material_id];
    const invVal = rec?.inventory.inventory_value_ntd ?? 0;
    totalInventoryValueNtd += invVal;
    totalAnnualSpendNtd += m.annual_spend_ntd;

    if (m.inventory_status === 'STOCKOUT') stockoutCount += 1;
    if (m.inventory_status === 'CRITICAL_LOW') criticalLowCount += 1;
    if (m.inventory_status === 'HEALTHY') healthyCount += 1;
    if (m.inventory_status === 'EXCESS') excessValueNtd += invVal;
    if (m.shortage_diagnosis === 'IQC_BOTTLENECK_RESCUABLE') {
      iqcRescuableCount += 1;
    }

    const isTierAb = m.risk_tier === 'CRITICAL' || m.risk_tier === 'HIGH';
    if (isTierAb) {
      tierAbCount += 1;
      if (
        m.inventory_status === 'STOCKOUT' ||
        m.inventory_status === 'CRITICAL_LOW'
      ) {
        criticalHighShortageCount += 1;
      }
      if (m.substitutability_status === 'AVL_APPROVED') tierAbAvlCount += 1;
      if (m.substitutability_status === 'NON_SUBSTITUTABLE') {
        tierAbNonSubCount += 1;
      }
      if (m.is_single_source) tierAbSingleSourceCount += 1;
    }
  }

  const openLots = iqcLots.filter(isOpenIqcLot);
  const iqcOpenLotCount = openLots.length;
  const iqcBacklogHours = Number(
    openLots.reduce((s, l) => s + l.est_inspection_hours, 0).toFixed(1),
  );
  const p0EmergencyLotCount = openLots.filter(
    (l) => l.priority_band === 'P0_EMERGENCY',
  ).length;
  const fifoLineDowns = openLots.filter(
    (l) => l.fifo_causes_line_down === true,
  ).length;
  const smartLineDowns = openLots.filter(
    (l) => l.smart_causes_line_down === true,
  ).length;
  const lineDownsPrevented = Math.max(0, fifoLineDowns - smartLineDowns);

  const p01Lots = openLots.filter(
    (l) => l.priority_band === 'P0_EMERGENCY' || l.priority_band === 'P1_HIGH',
  );
  const fifoP01Avg =
    p01Lots.length > 0
      ? p01Lots.reduce((s, l) => s + (l.fifo_wait_hours ?? 0), 0) /
        p01Lots.length
      : 0;
  const smartP01Avg =
    p01Lots.length > 0
      ? p01Lots.reduce((s, l) => s + (l.smart_wait_hours ?? 0), 0) /
        p01Lots.length
      : 0;
  const p0p1WaitReductionPct =
    fifoP01Avg > 0 ? ((fifoP01Avg - smartP01Avg) / fifoP01Avg) * 100 : 0;

  // Linked WOs in filtered open lots
  const linkedWoSet = new Set<string>();
  for (const lot of openLots) {
    if (lot.linked_wo_id) linkedWoSet.add(lot.linked_wo_id);
  }

  const reworkCaseCount = reworkCases.length;
  const reworkTotalCopqNtd = reworkCases.reduce(
    (s, c) => s + c.total_copq_ntd,
    0,
  );
  const reworkTotalHours = Number(
    reworkCases.reduce((s, c) => s + c.rework_hours, 0).toFixed(1),
  );
  const matGapCases = reworkCases.filter((c) => c.is_material_mastery_gap);
  const matGapCopqNtd = matGapCases.reduce((s, c) => s + c.total_copq_ntd, 0);
  const materialGapCountSharePct =
    reworkCaseCount > 0 ? (matGapCases.length / reworkCaseCount) * 100 : 0;
  const materialGapCopqSharePct =
    reworkTotalCopqNtd > 0 ? (matGapCopqNtd / reworkTotalCopqNtd) * 100 : 0;

  if (!isFiltered) {
    return {
      totalMaterials: exec.total_materials,
      totalInventoryValueNtd: exec.total_inventory_value_ntd,
      totalAnnualSpendNtd,
      criticalHighShortageCount: exec.critical_high_shortage_count,
      stockoutCount,
      criticalLowCount,
      impactedWoCount: exec.impacted_wo_count,
      healthyCount,
      healthyRatePct: exec.healthy_rate_pct,
      excessValueSharePct: exec.excess_value_share_pct,
      iqcOpenLotCount: exec.iqc_open_lot_count,
      iqcBacklogHours: exec.iqc_backlog_hours,
      iqcCapacityHours: capacityHours,
      iqcLoadRatioPct: exec.iqc_load_ratio_pct,
      p0EmergencyLotCount: exec.p0_emergency_lot_count,
      fifoLineDowns: exec.fifo_line_downs,
      smartLineDowns: exec.smart_line_downs,
      lineDownsPrevented: exec.line_downs_prevented,
      p0p1WaitReductionPct: exec.p0p1_wait_reduction_pct,
      tierAbCount,
      tierAbImmediateAltRatePct: exec.tier_ab_immediate_alt_rate_pct,
      tierAbNonSubCount,
      tierAbSingleSourceCount,
      reworkCaseCount: exec.rework_case_count_12m,
      reworkTotalCopqNtd: exec.rework_total_copq_12m_ntd,
      reworkTotalHours: exec.rework_total_hours_12m,
      materialGapCountSharePct: exec.material_gap_share_pct,
      materialGapCopqSharePct: Number(materialGapCopqSharePct.toFixed(1)),
      iqcRescuableCount,
    };
  }

  return {
    totalMaterials,
    totalInventoryValueNtd: Math.round(totalInventoryValueNtd),
    totalAnnualSpendNtd: Math.round(totalAnnualSpendNtd),
    criticalHighShortageCount,
    stockoutCount,
    criticalLowCount,
    impactedWoCount: linkedWoSet.size,
    healthyCount,
    healthyRatePct:
      totalMaterials > 0
        ? Number(((healthyCount / totalMaterials) * 100).toFixed(1))
        : 0,
    excessValueSharePct:
      totalInventoryValueNtd > 0
        ? Number(((excessValueNtd / totalInventoryValueNtd) * 100).toFixed(1))
        : 0,
    iqcOpenLotCount,
    iqcBacklogHours,
    iqcCapacityHours: capacityHours,
    iqcLoadRatioPct:
      capacityHours > 0
        ? Number(((iqcBacklogHours / capacityHours) * 100).toFixed(1))
        : 0,
    p0EmergencyLotCount,
    fifoLineDowns,
    smartLineDowns,
    lineDownsPrevented,
    p0p1WaitReductionPct: Number(p0p1WaitReductionPct.toFixed(1)),
    tierAbCount,
    tierAbImmediateAltRatePct:
      tierAbCount > 0
        ? Number(((tierAbAvlCount / tierAbCount) * 100).toFixed(1))
        : 0,
    tierAbNonSubCount,
    tierAbSingleSourceCount,
    reworkCaseCount,
    reworkTotalCopqNtd: Math.round(reworkTotalCopqNtd),
    reworkTotalHours,
    materialGapCountSharePct: Number(materialGapCountSharePct.toFixed(1)),
    materialGapCopqSharePct: Number(materialGapCopqSharePct.toFixed(1)),
    iqcRescuableCount,
  };
}

export function computeSupplierConcentration(
  materials: RiskMatrixPoint[],
  topN = 8,
): SupplierSpendNode[] {
  const map = new Map<
    string,
    { spend: number; count: number; shortage: number }
  >();
  let grandTotal = 0;

  for (const m of materials) {
    grandTotal += m.annual_spend_ntd;
    const prev = map.get(m.supplier_name) ?? {
      spend: 0,
      count: 0,
      shortage: 0,
    };
    prev.spend += m.annual_spend_ntd;
    prev.count += 1;
    if (
      m.inventory_status === 'STOCKOUT' ||
      m.inventory_status === 'CRITICAL_LOW'
    ) {
      prev.shortage += 1;
    }
    map.set(m.supplier_name, prev);
  }

  return Array.from(map.entries())
    .map(([supplierName, d]) => ({
      supplierName,
      annualSpendNtd: d.spend,
      materialCount: d.count,
      shortageCount: d.shortage,
      sharePct: grandTotal > 0 ? Number(((d.spend / grandTotal) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.annualSpendNtd - a.annualSpendNtd)
    .slice(0, topN);
}

export function computeCategoryDistribution(
  bundle: DashboardBundle,
  materials: RiskMatrixPoint[],
): CategoryDistributionRow[] {
  const map = new Map<
    MaterialCategory,
    { invVal: number; spend: number; count: number; shortage: number }
  >();

  for (const m of materials) {
    const rec = bundle.material_360_index[m.material_id];
    const invVal = rec?.inventory.inventory_value_ntd ?? 0;
    const prev = map.get(m.material_category) ?? {
      invVal: 0,
      spend: 0,
      count: 0,
      shortage: 0,
    };
    prev.invVal += invVal;
    prev.spend += m.annual_spend_ntd;
    prev.count += 1;
    if (
      m.inventory_status === 'STOCKOUT' ||
      m.inventory_status === 'CRITICAL_LOW'
    ) {
      prev.shortage += 1;
    }
    map.set(m.material_category, prev);
  }

  return Array.from(map.entries())
    .map(([category, d]) => ({
      category,
      label: CATEGORY_META[category].label,
      shortLabel: CATEGORY_META[category].shortLabel,
      inventoryValueNtd: Math.round(d.invVal),
      annualSpendNtd: Math.round(d.spend),
      materialCount: d.count,
      shortageCount: d.shortage,
    }))
    .sort((a, b) => b.inventoryValueNtd - a.inventoryValueNtd);
}

export function computeTierStatusMatrix(
  materials: RiskMatrixPoint[],
): TierStatusMatrixRow[] {
  const tiers: RiskTier[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  return tiers.map((tier) => {
    const counts: Record<InventoryStatus, number> = {
      STOCKOUT: 0,
      CRITICAL_LOW: 0,
      WARNING: 0,
      HEALTHY: 0,
      EXCESS: 0,
    };
    let total = 0;
    for (const m of materials) {
      if (m.risk_tier === tier) {
        counts[m.inventory_status] += 1;
        total += 1;
      }
    }
    return { tier, counts, total };
  });
}

// ============================================================================
// Tab 3: Live IQC Metrics, 14-Day Load & Top Urgent Comparison
// ============================================================================

export function computeIqcLiveAnalytics(
  bundle: DashboardBundle,
  filteredQueueRows: EnrichedIqcQueueRow[],
  plantScope: PlantScopeFilter,
  isDetailFiltered: boolean,
): {
  summary: FifoVsSmartSummary;
  dailyLoad: DailyIqcLoadPoint[];
  urgentComparison: UrgentLotComparisonPoint[];
} {
  const baseSummary = bundle.iqc_triage_view.fifo_vs_smart_summary[plantScope];
  const baseDaily = bundle.iqc_triage_view.daily_load_14d[plantScope];
  const capacityHours = bundle.meta.plant_iqc_capacity_hours[plantScope];

  if (!isDetailFiltered) {
    const urgentFiltered =
      plantScope === 'ALL'
        ? bundle.iqc_triage_view.top_urgent_comparison
        : bundle.iqc_triage_view.top_urgent_comparison.filter(
            (it) => it.plant_code === plantScope,
          );
    return {
      summary: baseSummary,
      dailyLoad: baseDaily,
      urgentComparison: urgentFiltered,
    };
  }

  const openLots = filteredQueueRows.filter(isOpenIqcLot);
  const totalBacklogHours = Number(
    openLots.reduce((s, l) => s + l.est_inspection_hours, 0).toFixed(1),
  );
  const loadRatioPct =
    capacityHours > 0
      ? Number(((totalBacklogHours / capacityHours) * 100).toFixed(1))
      : 0;
  const p0Count = openLots.filter(
    (l) => l.priority_band === 'P0_EMERGENCY',
  ).length;
  const fifoLd = openLots.filter((l) => l.fifo_causes_line_down === true).length;
  const smartLd = openLots.filter(
    (l) => l.smart_causes_line_down === true,
  ).length;

  const p01 = openLots.filter(
    (l) => l.priority_band === 'P0_EMERGENCY' || l.priority_band === 'P1_HIGH',
  );
  const fifoP01Avg =
    p01.length > 0
      ? Number(
          (
            p01.reduce((s, l) => s + (l.fifo_wait_hours ?? 0), 0) / p01.length
          ).toFixed(1),
        )
      : 0;
  const smartP01Avg =
    p01.length > 0
      ? Number(
          (
            p01.reduce((s, l) => s + (l.smart_wait_hours ?? 0), 0) / p01.length
          ).toFixed(1),
        )
      : 0;
  const waitRedPct =
    fifoP01Avg > 0
      ? Number((((fifoP01Avg - smartP01Avg) / fifoP01Avg) * 100).toFixed(1))
      : 0;

  const fifoDay1 = openLots.filter(
    (l) =>
      l.fifo_est_complete_datetime &&
      l.fifo_est_complete_datetime <= DAY1_CUTOFF_ISO,
  ).length;
  const smartDay1 = openLots.filter(
    (l) =>
      l.smart_est_complete_datetime &&
      l.smart_est_complete_datetime <= DAY1_CUTOFF_ISO,
  ).length;
  const day1LiftPct =
    fifoDay1 > 0
      ? Number((((smartDay1 - fifoDay1) / fifoDay1) * 100).toFixed(1))
      : smartDay1 > 0
        ? 100
        : 0;

  const calcMaxWaitDays = (key: 'fifo_est_complete_datetime' | 'smart_est_complete_datetime') => {
    let maxDays = 0;
    for (const l of openLots) {
      const endIso = l[key];
      if (!endIso) continue;
      const startMs = new Date(l.arrival_datetime).getTime() || SNAPSHOT_T0_MS;
      const endMs = new Date(endIso).getTime();
      if (Number.isFinite(endMs) && endMs > startMs) {
        const d = (endMs - startMs) / (1000 * 3600 * 24);
        if (d > maxDays) maxDays = d;
      }
    }
    return Number(maxDays.toFixed(1));
  };

  const summary: FifoVsSmartSummary = {
    scope: plantScope,
    open_lot_count: openLots.length,
    total_backlog_hours: totalBacklogHours,
    daily_capacity_hours: capacityHours,
    load_ratio_pct: loadRatioPct,
    p0_emergency_lot_count: p0Count,
    fifo_line_downs: fifoLd,
    smart_line_downs: smartLd,
    line_downs_prevented: Math.max(0, fifoLd - smartLd),
    fifo_p0p1_avg_wait_hours: fifoP01Avg,
    smart_p0p1_avg_wait_hours: smartP01Avg,
    p0p1_wait_reduction_pct: waitRedPct,
    fifo_day1_released_lots: fifoDay1,
    smart_day1_released_lots: smartDay1,
    day1_throughput_lift_pct: day1LiftPct,
    fifo_max_wait_days: calcMaxWaitDays('fifo_est_complete_datetime'),
    smart_max_wait_days: calcMaxWaitDays('smart_est_complete_datetime'),
  };

  // Recompute 14-day load using the exact date buckets from baseDaily
  const dateBuckets = new Map<string, DailyIqcLoadPoint>();
  for (const pt of baseDaily) {
    dateBuckets.set(pt.date, {
      date: pt.date,
      weekday: pt.weekday,
      FULL_100: 0,
      AQL_TIGHTENED: 0,
      AQL_NORMAL: 0,
      SKIP_LOT_DTS: 0,
      total_hours: 0,
      lot_count: 0,
      capacity_hours: capacityHours,
      load_ratio_pct: 0,
    });
  }

  for (const lot of filteredQueueRows) {
    const bucket = dateBuckets.get(lot.arrival_date);
    if (!bucket) continue;
    bucket[lot.inspection_type] = Number(
      (bucket[lot.inspection_type] + lot.est_inspection_hours).toFixed(2),
    );
    bucket.total_hours = Number(
      (bucket.total_hours + lot.est_inspection_hours).toFixed(2),
    );
    bucket.lot_count += 1;
  }

  const dailyLoad = Array.from(dateBuckets.values()).map((b) => ({
    ...b,
    load_ratio_pct:
      b.capacity_hours > 0
        ? Number(((b.total_hours / b.capacity_hours) * 100).toFixed(1))
        : 0,
  }));

  // Derive top urgent comparison from filtered open lots
  const urgentComparison: UrgentLotComparisonPoint[] = openLots
    .filter((l) => l.fifo_wait_hours != null && l.smart_wait_hours != null)
    .sort((a, b) => {
      if (a.is_line_down_override !== b.is_line_down_override) {
        return a.is_line_down_override ? -1 : 1;
      }
      if (b.urgency_score !== a.urgency_score) {
        return b.urgency_score - a.urgency_score;
      }
      return (b.fifo_wait_hours ?? 0) - (a.fifo_wait_hours ?? 0);
    })
    .slice(0, 12)
    .map((l) => ({
      iqc_lot_id: l.iqc_lot_id,
      lot_no: l.lot_no,
      material_id: l.material_id,
      material_code: l.material_code,
      material_name: l.material_name,
      plant_code: l.plant_code,
      priority_band: l.priority_band,
      urgency_score: l.urgency_score,
      linked_wo_id: l.linked_wo_id,
      fifo_wait_hours: l.fifo_wait_hours ?? 0,
      smart_wait_hours: l.smart_wait_hours ?? 0,
      wait_saved_hours: Number(
        Math.max(0, (l.fifo_wait_hours ?? 0) - (l.smart_wait_hours ?? 0)).toFixed(
          1,
        ),
      ),
      fifo_causes_line_down: l.fifo_causes_line_down === true,
      smart_causes_line_down: l.smart_causes_line_down === true,
      est_inspection_hours: l.est_inspection_hours,
    }));

  return { summary, dailyLoad, urgentComparison };
}

// ============================================================================
// Tab 4: Global-Filter-Aware Supplier Scorecards
// ============================================================================

export function computeFilteredSupplierScorecards(
  bundle: DashboardBundle,
  filteredMaterials: RiskMatrixPoint[],
  filteredCases: EnrichedReworkCaseRow[],
  isGlobalFiltered: boolean,
): SupplierScorecardPoint[] {
  const allScorecards = bundle.rework_analytics_view.supplier_scorecards;
  if (!isGlobalFiltered) return allScorecards;

  const matCountBySupId = new Map<string, number>();
  for (const pt of filteredMaterials) {
    const rec = bundle.material_360_index[pt.material_id];
    const supId = rec?.material.primary_supplier_id;
    if (supId) {
      matCountBySupId.set(supId, (matCountBySupId.get(supId) ?? 0) + 1);
    }
  }

  const caseStatsBySupId = new Map<
    string,
    { count: number; gapCount: number; copq: number }
  >();
  for (const c of filteredCases) {
    const prev = caseStatsBySupId.get(c.supplier_id) ?? {
      count: 0,
      gapCount: 0,
      copq: 0,
    };
    prev.count += 1;
    if (c.is_material_mastery_gap) prev.gapCount += 1;
    prev.copq += c.total_copq_ntd;
    caseStatsBySupId.set(c.supplier_id, prev);
  }

  return allScorecards
    .filter(
      (s) =>
        matCountBySupId.has(s.supplier_id) || caseStatsBySupId.has(s.supplier_id),
    )
    .map((s) => {
      const cStats = caseStatsBySupId.get(s.supplier_id);
      return {
        ...s,
        supplied_material_count: matCountBySupId.get(s.supplier_id) ?? 0,
        rework_case_count_12m: cStats?.count ?? 0,
        material_gap_case_count: cStats?.gapCount ?? 0,
        total_copq_ntd: cStats?.copq ?? 0,
      };
    });
}

// ============================================================================
// Tab 2: Alternate Economic Payback & Rescue Margin Helper
// ============================================================================

export interface AlternateEconomics {
  annualCostDeltaNtd: number;
  paybackMonths: number | null;
  fasterThanPoDays: number | null;
}

export function computeAlternateEconomics(
  primary: MaterialMasterRecord,
  nearestPoEtaDays: number | null,
  alt: EnrichedAlternateRow,
): AlternateEconomics {
  const annualCostDeltaNtd = Math.round(
    primary.annual_spend_ntd * (alt.unit_cost_diff_pct / 100),
  );
  let paybackMonths: number | null = null;
  if (annualCostDeltaNtd < 0 && alt.est_validation_cost_ntd > 0) {
    const annualSavings = Math.abs(annualCostDeltaNtd);
    paybackMonths = Number(
      ((alt.est_validation_cost_ntd / annualSavings) * 12).toFixed(1),
    );
  }
  const fasterThanPoDays =
    alt.total_switch_days != null && nearestPoEtaDays != null
      ? nearestPoEtaDays - alt.total_switch_days
      : null;

  return {
    annualCostDeltaNtd,
    paybackMonths,
    fasterThanPoDays,
  };
}
