import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { DashboardBundle } from '../../types/dashboard';
import type { DashboardTabKey, NavigateTabOptions } from '../../types/viewProps';
import {
  BLOCK_REASON_META,
  CAPA_STATUS_META,
  CATEGORY_META,
  COMPATIBILITY_GRADE_META,
  FAILURE_MODE_META,
  INSPECTION_TYPE_META,
  MODULE_CODE_META,
  OEM_META,
  PO_STATUS_META,
  QUEUE_STATUS_META,
  REGULATORY_IMPACT_META,
  ROOT_CAUSE_META,
  formatCompactNtd,
  formatCountryZh,
  formatDateTime,
  formatHours,
  formatNtd,
  formatNumber,
  formatPct,
  sanitizeDisplayText,
} from '../../utils/formatters';
import {
  FeasibilityBadge,
  PlantBadge,
  PriorityBadge,
  RiskBadge,
  ShortageDiagnosisBadge,
  StatusBadge,
  SterilizationBadge,
  SubstitutabilityBadge,
} from '../shared/UiPrimitives';

export interface Material360DrawerProps {
  bundle: DashboardBundle;
  materialId: string | null;
  onClose: () => void;
  onSelectMaterial: (materialId: string) => void;
  onNavigateTab: (tab: DashboardTabKey, opts?: NavigateTabOptions) => void;
}

export function Material360Drawer({
  bundle,
  materialId,
  onClose,
  onSelectMaterial,
  onNavigateTab,
}: Material360DrawerProps) {
  const record = materialId ? bundle.material_360_index[materialId] : null;

  useEffect(() => {
    if (!materialId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [materialId, onClose]);

  if (!materialId || !record) return null;

  const {
    material,
    supplier_name,
    risk_4d_breakdown,
    where_used_products,
    parent_components,
    child_raw_materials,
    inventory,
    open_pos,
    active_iqc_lots,
    alternates,
    rework_history,
  } = record;

  const isNearExpiry =
    inventory.min_remaining_shelf_life_days != null &&
    inventory.min_remaining_shelf_life_days < 180;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`物料明細檔案：${material.material_code}`}
    >
      <div className="fixed inset-0 bg-[#0F172A]/45" onClick={onClose} />

      <aside className="relative z-10 w-full max-w-2xl bg-[#F1F5F9] h-full shadow-2xl border-l border-[#94A3B8] flex flex-col animate-drawer-in">
        {/* Top Bar */}
        <div className="bg-[#1E293B] text-[#F8FAFC] px-4 py-2.5 border-b border-[#0F172A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="rounded-[2px] bg-[#2563EB] px-1.5 py-0.5 text-[10.5px] font-mono font-bold text-white shrink-0">
              {material.material_id}
            </span>
            <span className="font-mono text-[13px] font-bold truncate">
              {material.material_code}
            </span>
            <span className="text-[11px] text-[#94A3B8] hidden sm:inline">
              物料明細檔案
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉物料明細"
            className="rounded-[2px] p-1 text-[#94A3B8] hover:text-white hover:bg-[#334155] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sticky White Header Summary */}
        <div className="bg-white border-b border-[#CBD5E1] px-4 py-3 shrink-0 space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="rounded-[2px] bg-[#F1F5F9] border border-[#CBD5E1] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#334155]">
              BOM 第 {material.bom_level} 階
            </span>
            <RiskBadge tier={material.risk_tier} compact />
            <StatusBadge status={inventory.inventory_status} compact />
            <PlantBadge plant={inventory.warehouse_plant_code} compact />
            <SterilizationBadge
              value={material.sterilization_compatibility}
              compact
            />
            {isNearExpiry && (
              <span className="rounded-[2px] bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] px-1.5 py-0.5 text-[10.5px] font-bold font-mono">
                餘效 {inventory.min_remaining_shelf_life_days}d (FEFO)
              </span>
            )}
          </div>

          <div>
            <h2 className="text-[14.5px] font-bold text-[#0F172A] leading-snug">
              {material.material_name}
            </h2>
            <p className="text-[11.5px] text-[#64748B] mt-0.5">
              主供應商：<strong className="text-[#0F172A]">{supplier_name}</strong>{' '}
              ｜ {CATEGORY_META[material.material_category].label}
            </p>
          </div>

          {/* Compliance Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {material.oem_customer_lock && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold">
                <Lock className="h-3 w-3" />
                OEM 合約鎖定
              </span>
            )}
            {material.is_single_source && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] px-1.5 py-0.5 text-[10.5px] font-bold">
                <AlertTriangle className="h-3 w-3" />
                單一供應源
              </span>
            )}
            {material.cmr_cobalt_nickel_flag && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold">
                <ShieldAlert className="h-3 w-3" />
                Co/Ni CMR (EU MDR)
              </span>
            )}
            {material.pfas_regulated_flag && (
              <span className="rounded-[2px] bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] px-1.5 py-0.5 text-[10.5px] font-bold">
                PFAS 管制預警
              </span>
            )}
            {material.iso10993_required && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#DBEAFE] border border-[#93C5FD] text-[#1E40AF] px-1.5 py-0.5 text-[10.5px] font-semibold">
                <ShieldCheck className="h-3 w-3" />
                ISO 10993 生物相容性
              </span>
            )}
          </div>

          <div className="rounded-[2px] bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1.5 text-[11.5px] text-[#334155] leading-relaxed">
            <strong className="text-[#0F172A] mr-1">關鍵規格 (CTQ)：</strong>
            {sanitizeDisplayText(material.critical_spec_tolerance)}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {/* 1. Inventory Accounting (ISO 13485 Segregated) */}
          <div className="bg-white rounded-[2px] border border-[#CBD5E1] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E2E8F0]">
              <h3 className="text-[12.5px] font-bold text-[#0F172A]">
                庫存隔離帳務與安全水位 ({material.uom})
              </h3>
              <ShortageDiagnosisBadge
                diagnosis={inventory.shortage_diagnosis}
                compact
              />
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              <MetricMini
                label="現有良品"
                value={formatNumber(inventory.on_hand_qty)}
              />
              <MetricMini
                label="工單保留"
                value={formatNumber(inventory.allocated_qty)}
              />
              <MetricMini
                label="即時可用"
                value={formatNumber(inventory.available_qty)}
                tone="blue"
              />
              <MetricMini
                label="待檢 In-IQC"
                value={formatNumber(inventory.in_iqc_qty)}
                tone={inventory.in_iqc_qty > 0 ? 'teal' : undefined}
              />
              <MetricMini
                label="MRB 隔離"
                value={formatNumber(inventory.quarantine_ncr_qty)}
                tone={inventory.quarantine_ncr_qty > 0 ? 'crimson' : undefined}
              />
              <MetricMini
                label="在途 PO"
                value={formatNumber(inventory.on_order_qty)}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] font-mono tabular-nums">
              <div className="rounded-[2px] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-1.5">
                <div className="font-sans text-[10px] text-[#64748B]">
                  可用 / 含待檢 DOS
                </div>
                <div className="font-bold mt-0.5">
                  <span
                    className={
                      inventory.dos_available <= 3
                        ? 'text-[#B91C1C]'
                        : inventory.dos_available < inventory.safety_stock_days
                          ? 'text-[#B45309]'
                          : 'text-[#0F172A]'
                    }
                  >
                    {inventory.dos_available.toFixed(1)}d
                  </span>{' '}
                  /{' '}
                  <span className="text-[#0F766E]">
                    {inventory.dos_with_iqc.toFixed(1)}d
                  </span>
                </div>
              </div>
              <div className="rounded-[2px] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-1.5">
                <div className="font-sans text-[10px] text-[#64748B]">
                  安全庫存 SS / 天數
                </div>
                <div className="font-bold text-[#0F172A] mt-0.5">
                  {formatNumber(inventory.safety_stock_qty)} ({inventory.safety_stock_days.toFixed(1)}d)
                </div>
              </div>
              <div className="rounded-[2px] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-1.5">
                <div className="font-sans text-[10px] text-[#64748B]">
                  再訂購點 ROP
                </div>
                <div className="font-bold text-[#0F172A] mt-0.5">
                  {formatNumber(inventory.rop_qty)}
                </div>
              </div>
              <div className="rounded-[2px] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-1.5">
                <div className="font-sans text-[10px] text-[#64748B]">
                  日均耗用 ADU / 在庫值
                </div>
                <div className="font-bold text-[#0F172A] mt-0.5">
                  {formatNumber(inventory.avg_daily_usage, 1)} ·{' '}
                  {formatCompactNtd(inventory.inventory_value_ntd).replace(
                    'NT$ ',
                    '',
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Transparent 4D Kraljic Risk Breakdown + Key Specs */}
          <div className="bg-white rounded-[2px] border border-[#CBD5E1] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E2E8F0]">
              <h3 className="text-[12.5px] font-bold text-[#0F172A]">
                四維 Kraljic 風險評分拆解與採購參數
              </h3>
              <div className="flex items-center gap-1.5">
                {material.risk_tier_override_flag && (
                  <span className="rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10px] font-bold">
                    單源＋高法規強制 Tier A
                  </span>
                )}
                <span className="rounded-[2px] bg-[#1E293B] text-white px-2 py-0.5 text-[11px] font-mono font-bold tabular-nums">
                  總分 {material.risk_score.toFixed(1)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Transparent 4-Factor Table */}
              <div>
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr className="bg-[#F8FAFC]">
                      <th className="px-2 py-1 border border-[#E2E8F0] text-left text-[#475569]">
                        構面
                      </th>
                      <th className="px-2 py-1 border border-[#E2E8F0] text-center text-[#475569]">
                        軸向
                      </th>
                      <th className="px-2 py-1 border border-[#E2E8F0] text-right text-[#475569]">
                        權重
                      </th>
                      <th className="px-2 py-1 border border-[#E2E8F0] text-right text-[#475569]">
                        分數
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {risk_4d_breakdown.map((item) => (
                      <tr key={item.key}>
                        <td className="px-2 py-1.5 border border-[#E2E8F0] font-medium text-[#0F172A]">
                          {item.label_zh}
                        </td>
                        <td className="px-2 py-1.5 border border-[#E2E8F0] text-center font-mono text-[#475569]">
                          {item.axis} 軸
                        </td>
                        <td className="px-2 py-1.5 border border-[#E2E8F0] text-right font-mono text-[#64748B]">
                          {item.weight_pct}%
                        </td>
                        <td className="px-2 py-1.5 border border-[#E2E8F0] text-right font-mono font-bold text-[#0F172A]">
                          {item.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#F8FAFC] font-mono text-[11px]">
                      <td
                        colSpan={4}
                        className="px-2 py-1.5 border border-[#E2E8F0] text-[#334155]"
                      >
                        X 供應 {material.supply_vulnerability_score.toFixed(1)} ·
                        Y 法規品質{' '}
                        {material.regulatory_quality_impact_score.toFixed(1)} ·
                        平均總分 {material.risk_score.toFixed(1)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Core Procurement & IQC Parameters */}
              <div className="space-y-1 text-[11.5px]">
                <SpecRow
                  label="單價 / MOQ"
                  value={`NT$ ${formatNumber(material.unit_cost_ntd, 2)} / ${formatNumber(material.moq)} ${material.uom}`}
                />
                <SpecRow
                  label="有效交期 (採購＋檢驗)"
                  value={`${inventory.effective_lt_days} 天（${material.lead_time_days}＋${material.std_iqc_turnaround_days}）`}
                />
                <SpecRow
                  label="標準檢驗模式"
                  value={`${INSPECTION_TYPE_META[material.std_inspection_type].shortLabel}（${formatHours(material.std_inspection_hours)}）`}
                />
                <SpecRow
                  label="12M 品質 DPPM / 重工"
                  value={`${formatNumber(material.dppm_12m)} DPPM · ${material.rework_case_count_12m} 案`}
                />
                <SpecRow
                  label="替代就緒度"
                  value={
                    <SubstitutabilityBadge
                      status={material.substitutability_status}
                      compact
                    />
                  }
                />
                <SpecRow
                  label="保存期限"
                  value={
                    material.shelf_life_months
                      ? `${material.shelf_life_months} 個月${
                          inventory.min_remaining_shelf_life_days != null
                            ? `（餘效 ${inventory.min_remaining_shelf_life_days}d）`
                            : ''
                        }`
                      : '無效期限制'
                  }
                />
              </div>
            </div>
          </div>

          {/* 3. BOM Where-Used Products & Relations */}
          <div className="bg-white rounded-[2px] border border-[#CBD5E1] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E2E8F0]">
              <h3 className="text-[12.5px] font-bold text-[#0F172A]">
                影響成品 SKU、TFDA 許可證與上下階 BOM
              </h3>
              <span className="rounded-[2px] bg-[#DBEAFE] text-[#1E40AF] px-1.5 py-0.5 text-[10.5px] font-mono font-bold">
                {where_used_products.length} 款 SKU
              </span>
            </div>

            {where_used_products.length > 0 ? (
              <div className="space-y-1.5">
                {where_used_products.map((prod) => (
                  <div
                    key={prod.product_id}
                    className="rounded-[2px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[11.5px] font-bold text-[#0F172A]">
                          {prod.sku_code}
                        </span>
                        <span className="text-[10.5px] font-semibold text-[#475569]">
                          {OEM_META[prod.oem_customer_group].shortLabel}
                        </span>
                        <PlantBadge plant={prod.plant_code} compact />
                        <SterilizationBadge
                          value={prod.sterilization_method}
                          compact
                        />
                      </div>
                      <div className="text-[11px] text-[#475569] mt-0.5 truncate">
                        {prod.product_name}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-[2px] bg-white border border-[#CBD5E1] px-1.5 py-0.5 text-[10.5px] font-mono text-[#334155] shrink-0">
                      <FileCheck2 className="h-3 w-3 text-[#1D4ED8]" />
                      {prod.tfda_license_no}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11.5px] text-[#64748B]">無直接關聯成品 SKU。</div>
            )}

            {(parent_components.length > 0 ||
              child_raw_materials.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E2E8F0]">
                <div>
                  <div className="text-[11px] font-bold text-[#334155] mb-1">
                    上階應用組件 ({parent_components.length})
                  </div>
                  {parent_components.length > 0 ? (
                    <div className="space-y-1">
                      {parent_components.map((rel) => (
                        <button
                          key={rel.material_id}
                          type="button"
                          onClick={() => onSelectMaterial(rel.material_id)}
                          className="w-full text-left rounded-[2px] border border-[#CBD5E1] bg-white hover:border-[#1D4ED8] hover:bg-[#EFF6FF] px-2 py-1 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[10.5px]">
                            <strong className="text-[#1D4ED8]">
                              {rel.material_code}
                            </strong>
                            <span className="text-[#64748B]">
                              {MODULE_CODE_META[rel.module_code].shortLabel}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#334155] truncate">
                            {rel.material_name}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#64748B]">一階直接裝配組件</p>
                  )}
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#334155] mb-1">
                    下階上游原料 ({child_raw_materials.length})
                  </div>
                  {child_raw_materials.length > 0 ? (
                    <div className="space-y-1">
                      {child_raw_materials.map((rel) => (
                        <button
                          key={rel.material_id}
                          type="button"
                          onClick={() => onSelectMaterial(rel.material_id)}
                          className="w-full text-left rounded-[2px] border border-[#CBD5E1] bg-white hover:border-[#1D4ED8] hover:bg-[#EFF6FF] px-2 py-1 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[10.5px]">
                            <strong className="text-[#1D4ED8]">
                              {rel.material_code}
                            </strong>
                            <span className="text-[#64748B]">
                              {rel.qty_per_parent} {rel.uom}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#334155] truncate">
                            {rel.material_name}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#64748B]">二階基礎原物料</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 4. Open POs & Active IQC Lots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white rounded-[2px] border border-[#CBD5E1] p-3 space-y-2">
              <h3 className="text-[12.5px] font-bold text-[#0F172A] pb-1.5 border-b border-[#E2E8F0]">
                在途採購單 ({open_pos.length})
              </h3>
              {open_pos.length > 0 ? (
                <div className="space-y-1.5">
                  {open_pos.map((po) => {
                    const poMeta = PO_STATUS_META[po.po_status];
                    return (
                      <div
                        key={po.po_id}
                        className={`rounded-[2px] border p-2 text-[11px] space-y-1 ${
                          po.is_delayed
                            ? 'bg-[#FEE2E2]/45 border-[#FCA5A5]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono font-bold text-[#0F172A]">
                            {po.po_id}
                          </span>
                          <span
                            className={`rounded-[2px] border px-1.5 py-0 text-[10px] font-bold ${poMeta.bgClass} ${poMeta.textClass} ${poMeta.borderClass}`}
                          >
                            {poMeta.shortLabel}
                            {po.is_delayed ? ` +${po.delay_days}d` : ''}
                          </span>
                        </div>
                        <div className="flex justify-between font-mono text-[#475569]">
                          <span>
                            未交 {formatNumber(po.open_qty)} {material.uom}
                          </span>
                          <span>ETA {po.expected_delivery_date}</span>
                        </div>
                        {po.delay_reason && (
                          <div className="text-[10.5px] text-[#991B1B] font-semibold pt-1 border-t border-[#FCA5A5]">
                            延誤：{sanitizeDisplayText(po.delay_reason)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-[#64748B]">目前無在途採購單</p>
              )}
            </div>

            <div className="bg-white rounded-[2px] border border-[#CBD5E1] p-3 space-y-2">
              <h3 className="text-[12.5px] font-bold text-[#0F172A] pb-1.5 border-b border-[#E2E8F0]">
                待檢 IQC 批次 ({active_iqc_lots.length})
              </h3>
              {active_iqc_lots.length > 0 ? (
                <div className="space-y-1.5">
                  {active_iqc_lots.map((lot) => {
                    const qMeta = QUEUE_STATUS_META[lot.queue_status];
                    return (
                      <div
                        key={lot.iqc_lot_id}
                        className="rounded-[2px] border border-[#E2E8F0] bg-[#F8FAFC] p-2 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1 flex-wrap">
                          <span className="font-mono font-bold text-[#0F172A]">
                            {lot.iqc_lot_id}
                          </span>
                          <div className="flex items-center gap-1">
                            <PriorityBadge band={lot.priority_band} compact />
                            <span
                              className={`rounded-[2px] border px-1 py-0 text-[10px] font-semibold ${qMeta.bgClass} ${qMeta.textClass} ${qMeta.borderClass}`}
                            >
                              {qMeta.shortLabel}
                            </span>
                          </div>
                        </div>
                        <div className="text-[10.5px] text-[#475569]">
                          {INSPECTION_TYPE_META[lot.inspection_type].shortLabel}{' '}
                          ({formatHours(lot.est_inspection_hours)}) ·{' '}
                          {lot.dispatch_rule_reason}
                        </div>
                        <div className="flex justify-between font-mono text-[10.5px]">
                          <span className="text-[#64748B]">
                            FIFO {formatHours(lot.fifo_wait_hours)}
                          </span>
                          <span className="text-[#0F766E] font-bold">
                            智慧 {formatHours(lot.smart_wait_hours)}
                            {lot.smart_est_complete_datetime
                              ? ` (${formatDateTime(lot.smart_est_complete_datetime, 'short')})`
                              : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateTab('iqc_triage', {
                              highlightLotId: lot.iqc_lot_id,
                              highlightMaterialId: material.material_id,
                            });
                          }}
                          className="w-full mt-1 inline-flex items-center justify-center gap-1 rounded-[2px] bg-white border border-[#93C5FD] hover:bg-[#EFF6FF] text-[#1D4ED8] text-[10.5px] font-semibold py-1"
                        >
                          定位 IQC 佇列
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-[#64748B]">目前無待檢批次</p>
              )}
            </div>
          </div>

          {/* 5. Candidate Alternates */}
          <div className="bg-white rounded-[2px] border border-[#CBD5E1] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E2E8F0]">
              <h3 className="text-[12.5px] font-bold text-[#0F172A]">
                候選替代料方案 ({alternates.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTab('risk_alternates', {
                    highlightMaterialId: material.material_id,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-[2px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-semibold px-2.5 py-1"
              >
                前往完整比對
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {alternates.length > 0 ? (
              <div className="space-y-1.5">
                {alternates.map((alt) => {
                  const isBlocked = alt.switch_feasibility === 'BLOCKED';
                  return (
                    <div
                      key={alt.alternate_id}
                      className={`rounded-[2px] border p-2.5 text-[11px] space-y-1 ${
                        isBlocked
                          ? 'bg-[#FEE2E2]/45 border-[#FCA5A5]'
                          : alt.switch_feasibility === 'IMMEDIATE_RESCUE'
                            ? 'bg-[#D1FAE5]/35 border-[#99F6E4]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[#0F172A]">
                              {alt.alt_material_code}
                            </span>
                            {alt.peer_reference_oem && (
                              <span className="rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] px-1.5 py-0 text-[10px] font-semibold">
                                同業參考：{alt.peer_reference_oem}
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-[#0F172A] mt-0.5">
                            {alt.alt_material_name}
                          </div>
                          <div className="text-[10.5px] text-[#64748B]">
                            {alt.alt_supplier_name}（
                            {formatCountryZh(alt.alt_supplier_country)}）
                          </div>
                        </div>
                        <FeasibilityBadge
                          feasibility={alt.switch_feasibility}
                          compact
                        />
                      </div>

                      {isBlocked && alt.block_reason !== 'NONE' && (
                        <div className="rounded-[2px] bg-[#FEE2E2] border border-[#FCA5A5] px-2 py-1 text-[10.5px] text-[#991B1B] font-bold flex items-center gap-1">
                          <ShieldAlert className="h-3 w-3 shrink-0" />
                          {BLOCK_REASON_META[alt.block_reason].label}
                        </div>
                      )}

                      <div className="flex items-center gap-2.5 flex-wrap text-[10.5px] font-mono text-[#475569] pt-0.5 tabular-nums">
                        <SterilizationBadge
                          value={alt.sterilization_compatibility}
                          compact
                        />
                        <span>
                          切換：
                          <strong className="text-[#0F172A]">
                            {alt.total_switch_days != null
                              ? `${alt.total_switch_days}d`
                              : '不可切'}
                          </strong>
                        </span>
                        <span>
                          價差：
                          <strong
                            className={
                              alt.unit_cost_diff_pct < 0
                                ? 'text-[#0F766E]'
                                : alt.unit_cost_diff_pct > 10
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#0F172A]'
                            }
                          >
                            {formatPct(alt.unit_cost_diff_pct, 1, true)}
                          </strong>
                        </span>
                        <span>
                          {
                            COMPATIBILITY_GRADE_META[alt.compatibility_grade]
                              .shortLabel
                          }
                        </span>
                        <span>
                          {
                            REGULATORY_IMPACT_META[alt.regulatory_impact]
                              .shortLabel
                          }
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-[#64748B]">尚無建置候選替代方案。</p>
            )}
          </div>

          {/* 6. Historical Rework Watchpoints */}
          <div className="bg-white rounded-[2px] border border-[#CBD5E1] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#E2E8F0]">
              <h3 className="text-[12.5px] font-bold text-[#0F172A]">
                歷史重工與防呆重點 ({rework_history.length})
              </h3>
              {rework_history.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateTab('rework_analytics', {
                      highlightMaterialId: material.material_id,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-[11px] font-semibold px-2 py-0.5"
                >
                  檢視重工紀錄
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>

            {rework_history.length > 0 ? (
              <div className="space-y-2">
                {rework_history.map((rwk) => {
                  const capaMeta = CAPA_STATUS_META[rwk.capa_status];
                  return (
                    <div
                      key={rwk.case_id}
                      className="rounded-[2px] border border-[#FCD34D] bg-[#FEF3C7]/35 p-2.5 text-[11px] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#0F172A]">
                            {rwk.case_id}
                          </span>
                          <span className="font-mono text-[#64748B]">
                            {rwk.occurred_date}
                          </span>
                          <span className="rounded-[2px] bg-white border border-[#FCD34D] px-1.5 py-0 text-[10px] font-semibold text-[#92400E]">
                            {
                              FAILURE_MODE_META[rwk.failure_mode_category]
                                .shortLabel
                            }
                          </span>
                          <span
                            className={`rounded-[2px] border px-1.5 py-0 text-[10px] font-bold ${capaMeta.bgClass} ${capaMeta.textClass} ${capaMeta.borderClass}`}
                          >
                            {capaMeta.shortLabel}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-[#B91C1C] tabular-nums">
                          {formatNtd(rwk.total_copq_ntd)}
                        </span>
                      </div>

                      <div className="text-[#334155] leading-relaxed">
                        <strong className="text-[#0F172A]">
                          根因 ({ROOT_CAUSE_META[rwk.root_cause_category].shortLabel})：
                        </strong>
                        {sanitizeDisplayText(rwk.material_spec_sensitivity)}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <div className="rounded-[2px] bg-white border border-[#FCA5A5] p-2">
                          <div className="text-[10px] font-bold text-[#991B1B] mb-0.5">
                            IQC 進料必檢防呆
                          </div>
                          <div className="text-[10.5px] text-[#334155] leading-relaxed">
                            {sanitizeDisplayText(rwk.iqc_watchpoint)}
                          </div>
                        </div>
                        <div className="rounded-[2px] bg-white border border-[#BFDBFE] p-2">
                          <div className="text-[10px] font-bold text-[#1E3A8A] mb-0.5">
                            產線領料防呆
                          </div>
                          <div className="text-[10.5px] text-[#334155] leading-relaxed">
                            {sanitizeDisplayText(rwk.production_watchpoint)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[2px] bg-[#D1FAE5]/35 border border-[#99F6E4] px-2.5 py-2 text-[11px] text-[#065F46] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                近 12 個月無重大重工或 NCR 紀錄。
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function SpecRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[#E2E8F0] last:border-b-0">
      <span className="text-[#64748B] shrink-0">{label}</span>
      <span className="font-semibold text-[#0F172A] text-right">{value}</span>
    </div>
  );
}

function MetricMini({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'blue' | 'teal' | 'crimson';
}) {
  const valClass =
    tone === 'blue'
      ? 'text-[#1D4ED8]'
      : tone === 'teal'
        ? 'text-[#0F766E]'
        : tone === 'crimson'
          ? 'text-[#B91C1C]'
          : 'text-[#0F172A]';

  return (
    <div className="rounded-[2px] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-1.5">
      <div className="text-[10px] text-[#64748B]">{label}</div>
      <div
        className={`text-[12px] font-mono font-bold tabular-nums mt-0.5 truncate ${valClass}`}
        title={value}
      >
        {value}
      </div>
    </div>
  );
}
