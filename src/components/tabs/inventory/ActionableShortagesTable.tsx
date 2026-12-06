import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownUp,
  Download,
  Lock,
  RefreshCw,
  Zap,
} from 'lucide-react';
import type {
  ActionableShortageRow,
  DashboardBundle,
  GlobalFilterState,
  InventoryStatus,
  RiskMatrixPoint,
  RiskTier,
} from '../../../types/dashboard';
import type { DashboardTabKey, NavigateTabOptions } from '../../../types/viewProps';
import { exportRowsToCsv } from '../../../utils/csvExport';
import {
  INVENTORY_STATUS_META,
  PLANT_META,
  RISK_TIER_META,
  SHORTAGE_DIAGNOSIS_META,
  formatCompactNtd,
  formatDays,
  formatNumber,
} from '../../../utils/formatters';
import {
  DataBarCell,
  EmptyState,
  PlantBadge,
  RiskBadge,
  SectionCard,
  ShortageDiagnosisBadge,
  StatusBadge,
  SterilizationBadge,
} from '../../shared/UiPrimitives';
import {
  INVENTORY_STATUS_PRIORITY,
  RISK_TIER_PRIORITY,
} from './inventoryHelpers';

export interface BarCrossFilter {
  riskTier: RiskTier | null;
  inventoryStatus: InventoryStatus | null;
}

type LocalFocusMode =
  | 'ALL'
  | 'IQC_RESCUABLE'
  | 'TRUE_SHORTAGE'
  | 'CRITICAL_URGENT'
  | 'WARNING'
  | 'EXCESS'
  | 'NEAR_EXPIRY'
  | 'MRB_HOLD';

type TableScopeMode = 'ACTIONABLE' | 'ALL_MATERIALS';

type SortKey =
  | 'urgency'
  | 'material_code'
  | 'dos_available'
  | 'dos_with_iqc'
  | 'safety_stock_days'
  | 'risk_score'
  | 'affected_sku_count'
  | 'inventory_value_ntd';

interface EnrichedTableRow extends ActionableShortageRow {
  supplier_name: string;
  quarantine_ncr_qty: number;
  min_remaining_shelf_life_days: number | null;
  is_shared_elsewhere: boolean;
}

interface ActionableShortagesTableProps {
  bundle: DashboardBundle;
  filteredMaterials: RiskMatrixPoint[];
  filters: GlobalFilterState;
  resetNonce: number;
  crossFilter: BarCrossFilter;
  onClearCrossFilter: () => void;
  highlightMaterialId?: string | null;
  onSelectMaterial: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
  onFocusTrendMaterial: (materialId: string) => void;
}

export function ActionableShortagesTable({
  bundle,
  filteredMaterials,
  filters,
  resetNonce,
  crossFilter,
  onClearCrossFilter,
  highlightMaterialId,
  onSelectMaterial,
  onNavigateTab,
  onFocusTrendMaterial,
}: ActionableShortagesTableProps) {
  const [scopeMode, setScopeMode] = useState<TableScopeMode>('ACTIONABLE');
  const [focusMode, setFocusMode] = useState<LocalFocusMode>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('urgency');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  useEffect(() => {
    setFocusMode('ALL');
    setScopeMode('ACTIONABLE');
    setSortKey('urgency');
    setSortAsc(true);
  }, [resetNonce]);

  // GAP-08: Automatically switch to ALL_MATERIALS when HEALTHY is selected in matrix or global filter
  useEffect(() => {
    if (
      crossFilter.inventoryStatus === 'HEALTHY' ||
      filters.inventoryStatuses.includes('HEALTHY')
    ) {
      setScopeMode('ALL_MATERIALS');
      setFocusMode('ALL');
    }
  }, [crossFilter.inventoryStatus, filters.inventoryStatuses]);

  const trackedSet = useMemo(
    () => new Set(bundle.inventory_view.tracked_history_material_ids),
    [bundle.inventory_view.tracked_history_material_ids],
  );

  const actionableById = useMemo(() => {
    const map = new Map<string, ActionableShortageRow>();
    for (const r of bundle.inventory_view.actionable_shortages) {
      map.set(r.material_id, r);
    }
    return map;
  }, [bundle.inventory_view.actionable_shortages]);

  // Build unified enriched rows from filteredMaterials (supports both 59 actionable and all 108 materials!)
  const unifiedRows = useMemo<EnrichedTableRow[]>(() => {
    const list: EnrichedTableRow[] = [];
    for (const pt of filteredMaterials) {
      const existing = actionableById.get(pt.material_id);
      const rec = bundle.material_360_index[pt.material_id];
      if (!rec) continue;
      const isSharedElsewhere =
        filters.plant !== 'ALL' &&
        rec.inventory.warehouse_plant_code !== filters.plant;

      if (existing) {
        list.push({
          ...existing,
          supplier_name: rec.supplier_name,
          quarantine_ncr_qty: rec.inventory.quarantine_ncr_qty,
          min_remaining_shelf_life_days:
            rec.inventory.min_remaining_shelf_life_days,
          is_shared_elsewhere: isSharedElsewhere,
        });
      } else {
        const inv = rec.inventory;
        const mat = rec.material;
        const bestAlt = rec.alternates[0] ?? null;
        const urgentLot =
          rec.active_iqc_lots.find(
            (l) =>
              l.queue_status === 'WAITING' || l.queue_status === 'IN_PROGRESS',
          ) ?? null;

        list.push({
          material_id: mat.material_id,
          material_code: mat.material_code,
          material_name: mat.material_name,
          material_category: mat.material_category,
          risk_tier: mat.risk_tier,
          risk_score: mat.risk_score,
          warehouse_plant_code: inv.warehouse_plant_code,
          primary_plant_code: mat.primary_plant_code,
          sterilization_compatibility: mat.sterilization_compatibility,
          oem_customer_lock: mat.oem_customer_lock,
          uom: mat.uom,
          on_hand_qty: inv.on_hand_qty,
          allocated_qty: inv.allocated_qty,
          available_qty: inv.available_qty,
          in_iqc_qty: inv.in_iqc_qty,
          on_order_qty: inv.on_order_qty,
          safety_stock_qty: inv.safety_stock_qty,
          safety_stock_days: inv.safety_stock_days,
          rop_qty: inv.rop_qty,
          dos_available: inv.dos_available,
          dos_with_iqc: inv.dos_with_iqc,
          dos_total_supply: inv.dos_total_supply,
          estimated_stockout_date: inv.estimated_stockout_date,
          nearest_po_eta_days: inv.nearest_po_eta_days,
          inventory_status: inv.inventory_status,
          shortage_diagnosis: inv.shortage_diagnosis,
          substitutability_status: mat.substitutability_status,
          affected_sku_count: mat.affected_sku_count,
          inventory_value_ntd: inv.inventory_value_ntd,
          urgent_iqc_lot_id: urgentLot?.iqc_lot_id ?? null,
          best_alternate_code: bestAlt?.alt_material_code ?? null,
          best_alternate_feasibility: bestAlt?.switch_feasibility ?? null,
          recommended_action_zh:
            inv.inventory_status === 'HEALTHY'
              ? '庫存水位健康，例行滾動監控'
              : SHORTAGE_DIAGNOSIS_META[inv.shortage_diagnosis].label,
          applicable_plants: rec.filter_tags.plants,
          product_ids: rec.filter_tags.product_ids,
          oem_customers: rec.filter_tags.oem_customers,
          sterilization_methods: rec.filter_tags.sterilization_methods,
          supplier_name: rec.supplier_name,
          quarantine_ncr_qty: inv.quarantine_ncr_qty,
          min_remaining_shelf_life_days: inv.min_remaining_shelf_life_days,
          is_shared_elsewhere: isSharedElsewhere,
        });
      }
    }
    return list;
  }, [filteredMaterials, actionableById, bundle.material_360_index, filters.plant]);

  const scopedRows = useMemo(() => {
    if (scopeMode === 'ALL_MATERIALS') return unifiedRows;
    return unifiedRows.filter((r) => r.inventory_status !== 'HEALTHY');
  }, [unifiedRows, scopeMode]);

  const counts = useMemo(() => {
    let iqc = 0;
    let trueShort = 0;
    let urgent = 0;
    let warn = 0;
    let excess = 0;
    let nearExpiry = 0;
    let mrbHold = 0;
    for (const r of scopedRows) {
      if (r.shortage_diagnosis === 'IQC_BOTTLENECK_RESCUABLE') iqc += 1;
      if (r.shortage_diagnosis === 'TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE')
        trueShort += 1;
      if (
        r.inventory_status === 'STOCKOUT' ||
        r.inventory_status === 'CRITICAL_LOW'
      )
        urgent += 1;
      if (r.inventory_status === 'WARNING') warn += 1;
      if (r.inventory_status === 'EXCESS') excess += 1;
      if (
        r.min_remaining_shelf_life_days !== null &&
        r.min_remaining_shelf_life_days < 180
      )
        nearExpiry += 1;
      if (r.quarantine_ncr_qty > 0) mrbHold += 1;
    }
    return {
      all: scopedRows.length,
      actionableTotal: unifiedRows.filter((r) => r.inventory_status !== 'HEALTHY')
        .length,
      allTotal: unifiedRows.length,
      iqc,
      trueShort,
      urgent,
      warn,
      excess,
      nearExpiry,
      mrbHold,
    };
  }, [scopedRows, unifiedRows]);

  const displayedRows = useMemo(() => {
    const filtered = scopedRows.filter((r) => {
      switch (focusMode) {
        case 'IQC_RESCUABLE':
          return r.shortage_diagnosis === 'IQC_BOTTLENECK_RESCUABLE';
        case 'TRUE_SHORTAGE':
          return r.shortage_diagnosis === 'TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE';
        case 'CRITICAL_URGENT':
          return (
            r.inventory_status === 'STOCKOUT' ||
            r.inventory_status === 'CRITICAL_LOW'
          );
        case 'WARNING':
          return r.inventory_status === 'WARNING';
        case 'EXCESS':
          return r.inventory_status === 'EXCESS';
        case 'NEAR_EXPIRY':
          return (
            r.min_remaining_shelf_life_days !== null &&
            r.min_remaining_shelf_life_days < 180
          );
        case 'MRB_HOLD':
          return r.quarantine_ncr_qty > 0;
        default:
          return true;
      }
    });

    return [...filtered].sort((a, b) => {
      if (sortKey === 'urgency' && highlightMaterialId) {
        if (
          a.material_id === highlightMaterialId &&
          b.material_id !== highlightMaterialId
        )
          return -1;
        if (
          b.material_id === highlightMaterialId &&
          a.material_id !== highlightMaterialId
        )
          return 1;
      }

      let cmp = 0;
      if (sortKey === 'urgency') {
        cmp =
          INVENTORY_STATUS_PRIORITY[a.inventory_status] -
          INVENTORY_STATUS_PRIORITY[b.inventory_status];
        if (cmp === 0) cmp = a.dos_available - b.dos_available;
        if (cmp === 0) cmp = b.risk_score - a.risk_score;
      } else if (sortKey === 'material_code') {
        cmp = a.material_code.localeCompare(b.material_code);
      } else if (sortKey === 'dos_available') {
        cmp = a.dos_available - b.dos_available;
      } else if (sortKey === 'dos_with_iqc') {
        cmp = a.dos_with_iqc - b.dos_with_iqc;
      } else if (sortKey === 'safety_stock_days') {
        cmp = a.safety_stock_days - b.safety_stock_days;
      } else if (sortKey === 'risk_score') {
        cmp =
          RISK_TIER_PRIORITY[a.risk_tier] - RISK_TIER_PRIORITY[b.risk_tier] ||
          b.risk_score - a.risk_score;
      } else if (sortKey === 'affected_sku_count') {
        cmp = b.affected_sku_count - a.affected_sku_count;
      } else if (sortKey === 'inventory_value_ntd') {
        cmp = b.inventory_value_ntd - a.inventory_value_ntd;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [scopedRows, focusMode, sortKey, sortAsc, highlightMaterialId]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const totals = useMemo(() => {
    const totalInvVal = displayedRows.reduce(
      (s, r) => s + r.inventory_value_ntd,
      0,
    );
    const avgDos =
      displayedRows.length > 0
        ? displayedRows.reduce((s, r) => s + r.dos_available, 0) /
          displayedRows.length
        : 0;
    const avgDosIqc =
      displayedRows.length > 0
        ? displayedRows.reduce((s, r) => s + r.dos_with_iqc, 0) /
          displayedRows.length
        : 0;
    const maxInvVal = displayedRows.reduce(
      (m, r) => Math.max(m, r.inventory_value_ntd),
      1,
    );
    return { totalInvVal, avgDos, avgDosIqc, maxInvVal };
  }, [displayedRows]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `dalong_inventory_alerts_${bundle.meta.snapshot_date}.csv`,
      [
        '料號ID',
        '料號',
        '物料名稱',
        '主供應商',
        '倉儲廠區',
        '風險分級',
        '風險分',
        '庫存燈號',
        '可用DOS(天)',
        '含IQC_DOS(天)',
        '安全天數',
        '可用量',
        '待檢量',
        'MRB隔離量',
        '最短餘效(天)',
        '庫存金額(NTD)',
        '缺料診斷',
        '處置建議',
      ],
      displayedRows.map((r) => [
        r.material_id,
        r.material_code,
        r.material_name,
        r.supplier_name,
        PLANT_META[r.warehouse_plant_code].shortLabel,
        RISK_TIER_META[r.risk_tier].shortLabel,
        r.risk_score,
        INVENTORY_STATUS_META[r.inventory_status].shortLabel,
        r.dos_available,
        r.dos_with_iqc,
        r.safety_stock_days,
        r.available_qty,
        r.in_iqc_qty,
        r.quarantine_ncr_qty,
        r.min_remaining_shelf_life_days ?? '',
        Math.round(r.inventory_value_ntd),
        SHORTAGE_DIAGNOSIS_META[r.shortage_diagnosis].shortLabel,
        r.recommended_action_zh,
      ]),
    );
  };

  const hasCrossFilter = Boolean(
    crossFilter.riskTier || crossFilter.inventoryStatus,
  );

  const pills: Array<{
    key: LocalFocusMode;
    label: string;
    count: number;
    tone?: 'danger' | 'amber' | 'blue';
  }> = [
    { key: 'ALL', label: '全部', count: counts.all },
    {
      key: 'IQC_RESCUABLE',
      label: 'IQC 卡關可解套',
      count: counts.iqc,
      tone: 'blue',
    },
    {
      key: 'TRUE_SHORTAGE',
      label: '真性缺料需替代',
      count: counts.trueShort,
      tone: 'danger',
    },
    {
      key: 'CRITICAL_URGENT',
      label: '斷料 / 急缺',
      count: counts.urgent,
      tone: 'danger',
    },
    { key: 'WARNING', label: '觸及 ROP', count: counts.warn, tone: 'amber' },
    { key: 'EXCESS', label: '超儲', count: counts.excess },
    {
      key: 'NEAR_EXPIRY',
      label: '近效期 <180天 (FEFO)',
      count: counts.nearExpiry,
      tone: 'amber',
    },
    {
      key: 'MRB_HOLD',
      label: 'MRB 隔離凍結',
      count: counts.mrbHold,
      tone: 'danger',
    },
  ];

  const sortArrow = (k: SortKey) =>
    sortKey === k ? (sortAsc ? ' ▲' : ' ▼') : '';

  return (
    <SectionCard
      title="安全庫存預警與雙口徑診斷明細表 (Safety Stock Alert Table)"
      subtitle="並列對比「可用 DOS」與「含待檢 DOS」，整合 MRB 隔離、近效期 FEFO 警示與跨頁急排/換料按鈕"
      metaRight={`共 ${displayedRows.length} 筆 · 點擊欄標排序`}
      action={
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex border border-[#D1D5DB] rounded-[2px] overflow-hidden text-[11px]">
            <button
              type="button"
              onClick={() => setScopeMode('ACTIONABLE')}
              className={`px-2 py-0.5 font-semibold transition-colors tabular-nums ${
                scopeMode === 'ACTIONABLE'
                  ? 'bg-[#1F2937] text-white'
                  : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              關注料 ({counts.actionableTotal})
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('ALL_MATERIALS')}
              className={`px-2 py-0.5 font-semibold transition-colors tabular-nums ${
                scopeMode === 'ALL_MATERIALS'
                  ? 'bg-[#1F2937] text-white'
                  : 'bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              全部料號 ({counts.allTotal})
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={displayedRows.length === 0}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] disabled:opacity-40 text-[#374151] px-2 py-0.5 text-[11px] font-semibold transition-colors"
            title="匯出目前篩選明細為 UTF-8 CSV 檔"
          >
            <Download className="h-3 w-3" />
            匯出 CSV
          </button>
        </div>
      }
      noPadding
    >
      {/* Focus Filter Toolbar */}
      <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#F9FAFB] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {pills.map((pill) => {
            const active = focusMode === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFocusMode(pill.key)}
                className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold transition-colors tabular-nums ${
                  active
                    ? 'bg-[#118DFF] text-white border-[#118DFF]'
                    : 'bg-white text-[#374151] border-[#D1D5DB] hover:border-[#118DFF]'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`font-mono text-[10px] px-1 rounded-[1px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : pill.tone === 'danger' && pill.count > 0
                        ? 'bg-[#FEE2E2] text-[#991B1B]'
                        : pill.tone === 'amber' && pill.count > 0
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#F3F4F6] text-[#4B5563]'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-[10.5px] text-[#6B7280]">
          點擊料號開啟 360° 全景抽屜
        </span>
      </div>

      {displayedRows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="查無符合條件的庫存料號"
            description="請調整上方診斷條件、切換「全部料號」或清除視覺交叉篩選。"
            action={
              <div className="flex items-center gap-2">
                {scopeMode === 'ACTIONABLE' && counts.allTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setScopeMode('ALL_MATERIALS');
                      setFocusMode('ALL');
                    }}
                    className="rounded-[2px] bg-[#118DFF] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-[#0B74D4]"
                  >
                    切換至全部料號 ({counts.allTotal})
                  </button>
                )}
                {hasCrossFilter && (
                  <button
                    type="button"
                    onClick={onClearCrossFilter}
                    className="rounded-[2px] border border-[#D1D5DB] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#374151] hover:bg-[#F3F4F6]"
                  >
                    清除交叉篩選
                  </button>
                )}
                {focusMode !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setFocusMode('ALL')}
                    className="rounded-[2px] border border-[#D1D5DB] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#374151] hover:bg-[#F3F4F6]"
                  >
                    顯示全部
                  </button>
                )}
              </div>
            }
          />
        </div>
      ) : (
        <div className="overflow-auto max-h-[380px]">
          <table className="rpt-table min-w-[1140px]">
            <thead>
              <tr>
                <th
                  onClick={() => handleSort('material_code')}
                  className="cursor-pointer select-none"
                >
                  料號 / 名稱{sortArrow('material_code')}
                </th>
                <th>廠區 / 滅菌</th>
                <th
                  onClick={() => handleSort('risk_score')}
                  className="cursor-pointer select-none"
                >
                  風險 / 狀態{sortArrow('risk_score')}
                </th>
                <th
                  onClick={() => handleSort('dos_available')}
                  className="cursor-pointer select-none text-right"
                >
                  <span className="inline-flex items-center gap-1 justify-end">
                    可用 DOS{sortArrow('dos_available')}
                    <ArrowDownUp className="h-2.5 w-2.5 opacity-60" />
                  </span>
                </th>
                <th
                  onClick={() => handleSort('dos_with_iqc')}
                  className="cursor-pointer select-none text-right"
                >
                  含 IQC DOS{sortArrow('dos_with_iqc')}
                </th>
                <th
                  onClick={() => handleSort('safety_stock_days')}
                  className="cursor-pointer select-none text-right"
                >
                  安全天數{sortArrow('safety_stock_days')}
                </th>
                <th
                  onClick={() => handleSort('inventory_value_ntd')}
                  className="cursor-pointer select-none text-right"
                >
                  庫存金額 (NTD){sortArrow('inventory_value_ntd')}
                </th>
                <th>跨痛點診斷與處置建議</th>
                <th className="text-right">即時行動</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.map((row) => {
                const isHighlighted = highlightMaterialId === row.material_id;
                const isIqcRescuable =
                  row.shortage_diagnosis === 'IQC_BOTTLENECK_RESCUABLE';
                const isTrueShortage =
                  row.shortage_diagnosis ===
                  'TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE';
                const hasTrend = trackedSet.has(row.material_id);
                const isNearExpiry =
                  row.min_remaining_shelf_life_days !== null &&
                  row.min_remaining_shelf_life_days < 180;

                const dosBarColor =
                  row.dos_available < 7
                    ? '#C83232'
                    : row.dos_available < row.safety_stock_days
                      ? '#D97706'
                      : '#118DFF';

                return (
                  <tr
                    key={row.material_id}
                    className={
                      isHighlighted
                        ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#118DFF]'
                        : ''
                    }
                  >
                    {/* Material Identity */}
                    <td className="max-w-[260px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onSelectMaterial(row.material_id)}
                          className="font-mono font-bold text-[#1E40AF] hover:text-[#118DFF] hover:underline text-left"
                        >
                          {row.material_code}
                        </button>
                        <span className="text-[10px] font-mono text-[#6B7280]">
                          {row.material_id}
                        </span>
                        {isHighlighted && (
                          <span className="rounded-[2px] bg-[#118DFF] px-1 py-0 text-[9.5px] font-bold text-white">
                            焦點
                          </span>
                        )}
                        {hasTrend && (
                          <button
                            type="button"
                            onClick={() =>
                              onFocusTrendMaterial(row.material_id)
                            }
                            title="於上方趨勢圖檢視此料號"
                            className="inline-flex items-center gap-0.5 rounded-[2px] border border-[#D1D5DB] bg-white px-1 py-0 text-[9.5px] font-semibold text-[#4B5563] hover:border-[#118DFF] hover:text-[#1E40AF]"
                          >
                            <Activity className="h-2.5 w-2.5" />
                            趨勢
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectMaterial(row.material_id)}
                        className="text-[11.5px] font-medium text-[#1F2937] hover:text-[#1E40AF] text-left line-clamp-1 mt-0.5"
                        title={row.material_name}
                      >
                        {row.material_name}
                      </button>
                      <div className="flex flex-wrap items-center gap-1 mt-0.5 text-[10px] text-[#6B7280]">
                        <span className="truncate max-w-[140px]">
                          {row.supplier_name.split(' ')[0]}
                        </span>
                        {row.oem_customer_lock && (
                          <span className="inline-flex items-center gap-0.5 rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1 py-0 font-bold">
                            <Lock className="h-2.5 w-2.5" />
                            OEM鎖
                          </span>
                        )}
                        {isNearExpiry && (
                          <span className="rounded-[2px] bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] px-1 py-0 font-bold tabular-nums">
                            近效期 {row.min_remaining_shelf_life_days}d (FEFO)
                          </span>
                        )}
                        {row.quarantine_ncr_qty > 0 && (
                          <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1 py-0 font-semibold tabular-nums">
                            MRB隔離 {formatNumber(row.quarantine_ncr_qty)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Plant & Sterilization */}
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <PlantBadge plant={row.warehouse_plant_code} compact />
                        <SterilizationBadge
                          value={row.sterilization_compatibility}
                          compact
                        />
                        {row.is_shared_elsewhere && (
                          <span className="text-[9.5px] font-semibold text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] px-1 rounded-[2px]">
                            雙廠共用·主倉土城
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Risk & Status */}
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <RiskBadge tier={row.risk_tier} compact />
                        <StatusBadge status={row.inventory_status} compact />
                      </div>
                    </td>

                    {/* Available DOS with Conditional Data Bar */}
                    <td className="text-right">
                      <DataBarCell
                        value={Math.min(60, row.dos_available)}
                        maxValue={60}
                        barColor={dosBarColor}
                        label={`${row.dos_available.toFixed(1)} d`}
                        valueClassName={
                          row.dos_available <= 3
                            ? 'text-[#C83232]'
                            : row.dos_available < row.safety_stock_days
                              ? 'text-[#D97706]'
                              : 'text-[#1F2937]'
                        }
                      />
                    </td>

                    {/* DOS With IQC */}
                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          isIqcRescuable
                            ? 'text-[#0D9488]'
                            : row.dos_with_iqc > row.dos_available
                              ? 'text-[#118DFF]'
                              : 'text-[#4B5563]'
                        }`}
                      >
                        {row.dos_with_iqc.toFixed(1)} d
                      </span>
                      {isIqcRescuable && (
                        <div className="text-[10px] text-[#065F46] font-bold">
                          +{(row.dos_with_iqc - row.dos_available).toFixed(1)}d
                        </div>
                      )}
                    </td>

                    {/* Safety Stock Days */}
                    <td className="text-right font-mono tabular-nums text-[#4B5563] whitespace-nowrap">
                      {row.safety_stock_days.toFixed(1)} d
                    </td>

                    {/* Inventory Value with Conditional Data Bar */}
                    <td className="text-right">
                      <DataBarCell
                        value={row.inventory_value_ntd}
                        maxValue={totals.maxInvVal}
                        barColor="#12239E"
                        label={formatNumber(Math.round(row.inventory_value_ntd))}
                      />
                    </td>

                    {/* Diagnosis & Recommended Action */}
                    <td className="max-w-[240px]">
                      <div className="flex flex-col items-start gap-1">
                        <ShortageDiagnosisBadge
                          diagnosis={row.shortage_diagnosis}
                          compact
                        />
                        <span className="text-[11px] text-[#4B5563] leading-snug line-clamp-2">
                          {row.recommended_action_zh}
                        </span>
                      </div>
                    </td>

                    {/* Immediate Action */}
                    <td className="text-right whitespace-nowrap">
                      <div className="flex flex-col items-end gap-1">
                        {isIqcRescuable ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateTab('iqc_triage', {
                                highlightMaterialId: row.material_id,
                                highlightLotId: row.urgent_iqc_lot_id,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-[2px] bg-[#118DFF] hover:bg-[#0B74D4] text-white px-2 py-1 text-[11px] font-semibold transition-colors"
                          >
                            <Zap className="h-3 w-3" />
                            IQC 急排
                          </button>
                        ) : isTrueShortage ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateTab('risk_alternates', {
                                highlightMaterialId: row.material_id,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-[2px] bg-[#C83232] hover:bg-[#A62626] text-white px-2 py-1 text-[11px] font-semibold transition-colors"
                          >
                            <RefreshCw className="h-3 w-3" />
                            快查替代
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateTab('risk_alternates', {
                                highlightMaterialId: row.material_id,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-[2px] border border-[#D1D5DB] bg-white hover:border-[#118DFF] hover:text-[#1E40AF] text-[#374151] px-2 py-1 text-[11px] font-semibold transition-colors"
                          >
                            替代料
                          </button>
                        )}
                        {row.best_alternate_feasibility === 'IMMEDIATE_RESCUE' &&
                          row.best_alternate_code && (
                            <span className="text-[10px] font-mono font-bold text-[#065F46] bg-[#D1FAE5] px-1 rounded-[2px]">
                              AVL:{row.best_alternate_code}
                            </span>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>
                  總計 / 平均（{displayedRows.length} 料號）
                </td>
                <td className="text-right font-mono tabular-nums">
                  {totals.avgDos.toFixed(1)} d
                </td>
                <td className="text-right font-mono tabular-nums">
                  {totals.avgDosIqc.toFixed(1)} d
                </td>
                <td className="text-right font-mono">—</td>
                <td className="text-right font-mono tabular-nums">
                  {formatCompactNtd(totals.totalInvVal)}
                </td>
                <td colSpan={2} className="text-right text-[10.5px] font-normal text-[#4B5563]">
                  合計在庫 {formatNumber(Math.round(totals.totalInvVal))} NTD ·
                  平均可用 {formatDays(totals.avgDos)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </SectionCard>
  );
}
