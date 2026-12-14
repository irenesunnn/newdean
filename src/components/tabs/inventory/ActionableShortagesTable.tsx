import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Download,
  ExternalLink,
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
  formatNumber,
} from '../../../utils/formatters';
import {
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

export interface MatrixFilter {
  riskTier: RiskTier | null;
  inventoryStatus: InventoryStatus | null;
}

type LocalFocusMode =
  | 'ALL'
  | 'IQC_RESCUABLE'
  | 'TRUE_SHORTAGE'
  | 'CRITICAL_URGENT'
  | 'WARNING'
  | 'EXCESS_EXPIRY'
  | 'MRB_HOLD';

type TableScopeMode = 'ACTIONABLE' | 'ALL_MATERIALS';

type SortKey =
  | 'urgency'
  | 'material_code'
  | 'dos_available'
  | 'dos_with_iqc'
  | 'safety_stock_days'
  | 'risk_score';

interface EnrichedTableRow extends ActionableShortageRow {
  supplier_name: string;
  is_shared_elsewhere: boolean;
}

interface ActionableShortagesTableProps {
  bundle: DashboardBundle;
  filteredMaterials: RiskMatrixPoint[];
  filters: GlobalFilterState;
  resetNonce: number;
  crossFilter: MatrixFilter;
  onClearCrossFilter: () => void;
  highlightMaterialId?: string | null;
  onSelectMaterial: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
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

  useEffect(() => {
    if (crossFilter.inventoryStatus === 'HEALTHY') {
      setScopeMode('ALL_MATERIALS');
      setFocusMode('ALL');
    }
  }, [crossFilter.inventoryStatus]);

  const actionableById = useMemo(() => {
    const map = new Map<string, ActionableShortageRow>();
    for (const r of bundle.inventory_view.actionable_shortages) {
      map.set(r.material_id, r);
    }
    return map;
  }, [bundle.inventory_view.actionable_shortages]);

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
          quarantine_ncr_qty: inv.quarantine_ncr_qty,
          on_order_qty: inv.on_order_qty,
          safety_stock_qty: inv.safety_stock_qty,
          safety_stock_days: inv.safety_stock_days,
          rop_qty: inv.rop_qty,
          dos_available: inv.dos_available,
          dos_with_iqc: inv.dos_with_iqc,
          nearest_po_eta_days: inv.nearest_po_eta_days,
          min_remaining_shelf_life_days: inv.min_remaining_shelf_life_days,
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
              ? '庫存水位正常，例行追蹤'
              : SHORTAGE_DIAGNOSIS_META[inv.shortage_diagnosis].label,
          applicable_plants: rec.filter_tags.plants,
          product_ids: rec.filter_tags.product_ids,
          oem_customers: rec.filter_tags.oem_customers,
          sterilization_methods: rec.filter_tags.sterilization_methods,
          supplier_name: rec.supplier_name,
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
    let excessExpiry = 0;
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
      if (
        r.inventory_status === 'EXCESS' ||
        (r.min_remaining_shelf_life_days !== null &&
          r.min_remaining_shelf_life_days < 180)
      ) {
        excessExpiry += 1;
      }
      if (r.quarantine_ncr_qty > 0) mrbHold += 1;
    }
    return {
      all: scopedRows.length,
      actionableTotal: unifiedRows.filter(
        (r) => r.inventory_status !== 'HEALTHY',
      ).length,
      allTotal: unifiedRows.length,
      iqc,
      trueShort,
      urgent,
      warn,
      excessExpiry,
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
        case 'EXCESS_EXPIRY':
          return (
            r.inventory_status === 'EXCESS' ||
            (r.min_remaining_shelf_life_days !== null &&
              r.min_remaining_shelf_life_days < 180)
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
        '庫存狀態',
        '可用DOS(天)',
        '含IQC_DOS(天)',
        '安全天數',
        '可用量',
        '待檢量',
        'MRB隔離量',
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
    { key: 'WARNING', label: '低於再訂購點', count: counts.warn, tone: 'amber' },
    { key: 'EXCESS_EXPIRY', label: '超儲 / 近效期', count: counts.excessExpiry },
    {
      key: 'MRB_HOLD',
      label: 'MRB 隔離',
      count: counts.mrbHold,
      tone: 'danger',
    },
  ];

  const sortArrow = (k: SortKey) =>
    sortKey === k ? (sortAsc ? ' ▲' : ' ▼') : '';

  return (
    <SectionCard
      title="待辦物料預警與缺料診斷清單"
      metaRight={`共 ${displayedRows.length} 筆`}
      action={
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex border border-[#CBD5E1] rounded-[2px] overflow-hidden text-[11px]">
            <button
              type="button"
              onClick={() => setScopeMode('ACTIONABLE')}
              className={`px-2.5 py-1 font-semibold transition-colors tabular-nums ${
                scopeMode === 'ACTIONABLE'
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              待關注 ({counts.actionableTotal})
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('ALL_MATERIALS')}
              className={`px-2.5 py-1 font-semibold transition-colors tabular-nums ${
                scopeMode === 'ALL_MATERIALS'
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              全部料號 ({counts.allTotal})
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={displayedRows.length === 0}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-[#334155] px-2.5 py-1 text-[11px] font-semibold transition-colors"
          >
            <Download className="h-3 w-3" />
            匯出 CSV
          </button>
        </div>
      }
      noPadding
    >
      {/* Quick Focus Toolbar */}
      <div className="px-3 py-2 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {pills.map((pill) => {
            const active = focusMode === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFocusMode(pill.key)}
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold transition-colors tabular-nums ${
                  active
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8]'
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
                          : 'bg-[#F1F5F9] text-[#475569]'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-[#64748B]">
          點選料號查看完整資料與 BOM
        </span>
      </div>

      {displayedRows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="查無符合條件的料號"
            description="請調整篩選標籤、切換「全部料號」或重設篩選條件。"
            action={
              <div className="flex items-center gap-2">
                {scopeMode === 'ACTIONABLE' && counts.allTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setScopeMode('ALL_MATERIALS');
                      setFocusMode('ALL');
                    }}
                    className="rounded-[2px] bg-[#1D4ED8] px-3 py-1 text-[11.5px] font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    顯示全部料號 ({counts.allTotal})
                  </button>
                )}
                {hasCrossFilter && (
                  <button
                    type="button"
                    onClick={onClearCrossFilter}
                    className="rounded-[2px] border border-[#CBD5E1] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    清除矩陣篩選
                  </button>
                )}
                {focusMode !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setFocusMode('ALL')}
                    className="rounded-[2px] border border-[#CBD5E1] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    顯示全部
                  </button>
                )}
              </div>
            }
          />
        </div>
      ) : (
        <div className="overflow-auto max-h-[420px]">
          <table className="rpt-table min-w-[980px]">
            <thead>
              <tr>
                <th
                  onClick={() => handleSort('material_code')}
                  className="cursor-pointer select-none"
                >
                  料號 / 品名{sortArrow('material_code')}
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
                    <ArrowDownUp className="h-3 w-3 opacity-50" />
                  </span>
                </th>
                <th
                  onClick={() => handleSort('dos_with_iqc')}
                  className="cursor-pointer select-none text-right"
                >
                  含待檢 DOS{sortArrow('dos_with_iqc')}
                </th>
                <th
                  onClick={() => handleSort('safety_stock_days')}
                  className="cursor-pointer select-none text-right"
                >
                  安全天數{sortArrow('safety_stock_days')}
                </th>
                <th>缺料診斷</th>
                <th className="text-right">待辦行動</th>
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
                const isNearExpiry =
                  row.min_remaining_shelf_life_days !== null &&
                  row.min_remaining_shelf_life_days < 180;

                return (
                  <tr
                    key={row.material_id}
                    className={
                      isHighlighted
                        ? '!bg-[#EFF6FF] ring-1 ring-inset ring-[#1D4ED8]'
                        : ''
                    }
                  >
                    <td className="max-w-[280px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onSelectMaterial(row.material_id)}
                          className="font-mono font-bold text-[#1D4ED8] hover:underline text-left"
                        >
                          {row.material_code}
                        </button>
                        <span className="text-[10.5px] font-mono text-[#64748B]">
                          {row.material_id}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectMaterial(row.material_id)}
                        className="text-[12px] font-medium text-[#0F172A] hover:text-[#1D4ED8] text-left line-clamp-1 mt-0.5"
                        title={row.material_name}
                      >
                        {row.material_name}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10.5px] text-[#64748B]">
                        <span className="truncate max-w-[150px]">
                          {row.supplier_name.split(' ')[0]}
                        </span>
                        {row.oem_customer_lock && (
                          <span className="inline-flex items-center gap-0.5 rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1 py-0 font-semibold">
                            <Lock className="h-2.5 w-2.5" />
                            OEM 鎖定
                          </span>
                        )}
                        {isNearExpiry && (
                          <span className="rounded-[2px] bg-[#FEF3C7] text-[#92400E] px-1 py-0 font-semibold tabular-nums">
                            餘效 {row.min_remaining_shelf_life_days}d
                          </span>
                        )}
                        {row.quarantine_ncr_qty > 0 && (
                          <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1 py-0 font-semibold tabular-nums">
                            MRB {formatNumber(row.quarantine_ncr_qty)}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <PlantBadge plant={row.warehouse_plant_code} compact />
                        <SterilizationBadge
                          value={row.sterilization_compatibility}
                          compact
                        />
                        {row.is_shared_elsewhere && (
                          <span className="text-[10px] font-semibold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-1 rounded-[2px]">
                            雙廠共用
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <RiskBadge tier={row.risk_tier} compact />
                        <StatusBadge status={row.inventory_status} compact />
                      </div>
                    </td>

                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          row.dos_available <= 3
                            ? 'text-[#B91C1C]'
                            : row.dos_available < row.safety_stock_days
                              ? 'text-[#B45309]'
                              : 'text-[#0F172A]'
                        }`}
                      >
                        {row.dos_available.toFixed(1)} 天
                      </span>
                    </td>

                    <td className="text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          isIqcRescuable
                            ? 'text-[#0F766E]'
                            : row.dos_with_iqc > row.dos_available
                              ? 'text-[#1D4ED8]'
                              : 'text-[#64748B]'
                        }`}
                      >
                        {row.dos_with_iqc.toFixed(1)} 天
                      </span>
                      {isIqcRescuable && (
                        <div className="text-[10px] text-[#0F766E] font-bold">
                          +{(row.dos_with_iqc - row.dos_available).toFixed(1)} 天
                        </div>
                      )}
                    </td>

                    <td className="text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                      {row.safety_stock_days.toFixed(1)} 天
                    </td>

                    <td className="max-w-[230px]">
                      <ShortageDiagnosisBadge
                        diagnosis={row.shortage_diagnosis}
                        compact
                      />
                      <div
                        className="text-[11px] text-[#475569] mt-0.5 line-clamp-1"
                        title={row.recommended_action_zh}
                      >
                        {row.recommended_action_zh}
                      </div>
                    </td>

                    <td className="text-right whitespace-nowrap">
                      {isIqcRescuable ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateTab('iqc_triage', {
                              highlightMaterialId: row.material_id,
                              highlightLotId: row.urgent_iqc_lot_id,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-[2px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-2.5 py-1 text-[11px] font-semibold transition-colors"
                        >
                          <Zap className="h-3 w-3" />
                          急排 IQC
                        </button>
                      ) : isTrueShortage ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateTab('risk_alternates', {
                              highlightMaterialId: row.material_id,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-[2px] bg-[#B91C1C] hover:bg-[#991B1B] text-white px-2.5 py-1 text-[11px] font-semibold transition-colors"
                        >
                          <RefreshCw className="h-3 w-3" />
                          查替代料
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectMaterial(row.material_id)}
                          className="inline-flex items-center gap-1 rounded-[2px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] px-2.5 py-1 text-[11px] font-semibold transition-colors"
                        >
                          明細
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}
