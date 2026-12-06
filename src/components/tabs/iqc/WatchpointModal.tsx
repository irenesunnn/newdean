import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  ClipboardCheck,
  ExternalLink,
  Factory,
  FlaskConical,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { EnrichedIqcQueueRow } from '../../../types/dashboard';
import {
  FAILURE_MODE_META,
  INSPECTION_TYPE_META,
  formatHours,
  formatNtd,
} from '../../../utils/formatters';
import { sanitizeProseText } from './sanitizeProseText';
import {
  PlantBadge,
  PriorityBadge,
  RiskBadge,
  SterilizationBadge,
} from '../../shared/UiPrimitives';

interface WatchpointModalProps {
  lot: EnrichedIqcQueueRow | null;
  onClose: () => void;
  onSelectMaterial: (materialId: string) => void;
  onViewReworkHistory: (materialId: string) => void;
}

export function WatchpointModal({
  lot,
  onClose,
  onSelectMaterial,
  onViewReworkHistory,
}: WatchpointModalProps) {
  useEffect(() => {
    if (!lot) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lot, onClose]);

  if (!lot) return null;

  const inspMeta = INSPECTION_TYPE_META[lot.inspection_type];
  const totalWatchpointCopq = lot.watchpoints.reduce(
    (sum, wp) => sum + wp.total_copq_ntd,
    0,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watchpoint-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] flex flex-col bg-white rounded-[2px] border border-[#9CA3AF] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Crisp Dark Header Bar */}
        <div className="px-4 py-3 bg-[#1F2937] text-[#F9FAFB] border-b border-[#111827] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <BellRing className="h-4 w-4 text-[#FCD34D] shrink-0" />
              <h3
                id="watchpoint-modal-title"
                className="text-[13.5px] font-bold"
              >
                歷史重工防呆警示清單 (IQC Watchpoints)
              </h3>
              <span className="rounded-[2px] bg-[#D97706] text-white px-1.5 py-0.5 text-[10.5px] font-mono font-bold">
                {lot.watchpoints.length} 條防呆重點
              </span>
              {lot.skip_lot_revoked_flag && (
                <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#FEE2E2] text-[#991B1B] px-1.5 py-0.5 text-[10.5px] font-bold">
                  <ShieldAlert className="h-3 w-3" />
                  已撤銷跳批資格
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap mt-1 text-[11.5px] text-[#D1D5DB]">
              <span className="font-mono font-bold text-white">
                {lot.iqc_lot_id}
              </span>
              <span className="text-[#6B7280]">|</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectMaterial(lot.material_id);
                }}
                className="inline-flex items-center gap-1 font-mono font-semibold text-[#93C5FD] hover:underline"
              >
                {lot.material_code}
                <ExternalLink className="h-3 w-3" />
              </button>
              <span className="truncate max-w-[340px]">
                {lot.material_name}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] p-1 text-[#9CA3AF] hover:text-white hover:bg-[#374151]"
            aria-label="關閉防呆警示視窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lot Context Strip */}
        <div className="px-4 py-2 bg-[#F3F4F6] border-b border-[#D1D5DB] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <PriorityBadge band={lot.priority_band} compact />
            <PlantBadge plant={lot.plant_code} compact />
            <RiskBadge tier={lot.risk_tier} compact />
            <SterilizationBadge
              value={lot.sterilization_compatibility}
              compact
            />
            <span
              className={`rounded-[2px] border px-1.5 py-0.5 text-[10.5px] font-semibold ${inspMeta.bgClass} ${inspMeta.textClass} ${inspMeta.borderClass}`}
            >
              {inspMeta.label} · {formatHours(lot.est_inspection_hours)}
            </span>
          </div>
          <div className="text-[11px] text-[#4B5563] font-mono tabular-nums">
            12M 關聯重工損失：
            <strong className="text-[#C83232] ml-1">
              {formatNtd(totalWatchpointCopq)}
            </strong>
          </div>
        </div>

        {/* Watchpoints Scrollable List */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#EAEAEA] space-y-2.5">
          {lot.inspector_notes && (
            <div className="rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-[11.5px] text-[#1E3A8A] flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-[#118DFF] shrink-0 mt-0.5" />
              <div>
                <strong>本批品檢備註：</strong>
                <span>{sanitizeProseText(lot.inspector_notes)}</span>
                <span className="ml-2 font-mono text-[11px]">
                  （{lot.aql_plan}，抽樣 {lot.sample_size} 件）
                </span>
              </div>
            </div>
          )}

          {lot.watchpoints.map((wp, idx) => {
            const fmMeta = FAILURE_MODE_META[wp.failure_mode_category];
            return (
              <div
                key={wp.case_id}
                className="rounded-[2px] border border-[#D1D5DB] bg-white overflow-hidden"
              >
                <div className="px-3 py-2 bg-[#F9FAFB] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-[2px] bg-[#1F2937] text-white text-[10.5px] font-mono font-bold">
                      {idx + 1}
                    </span>
                    <span className="font-mono font-bold text-[#1F2937]">
                      {wp.case_id}
                    </span>
                    <span className="font-mono text-[11px] text-[#6B7280]">
                      {wp.occurred_date}
                    </span>
                    <span
                      className={`rounded-[2px] border px-1.5 py-0.5 text-[10.5px] font-bold ${fmMeta.bgClass} ${fmMeta.textClass} ${fmMeta.borderClass}`}
                    >
                      {wp.failure_mode_label_zh || fmMeta.label}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#C83232] tabular-nums">
                    損失 {formatNtd(wp.total_copq_ntd)}
                  </span>
                </div>

                <div className="p-3 space-y-2 text-[11.5px]">
                  <div className="rounded-[2px] bg-[#FEF3C7]/60 border border-[#FCD34D] p-2.5">
                    <div className="flex items-center gap-1.5 font-bold text-[#92400E] mb-0.5">
                      <FlaskConical className="h-3.5 w-3.5 shrink-0" />
                      材料物性敏感點（CTQ 紅線）
                    </div>
                    <p className="text-[#1F2937] leading-relaxed">
                      {sanitizeProseText(wp.material_spec_sensitivity)}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div className="rounded-[2px] bg-[#FEE2E2]/55 border border-[#FCA5A5] p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-[#991B1B] mb-0.5">
                        <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                        進料 IQC 必檢防呆重點
                      </div>
                      <p className="text-[#1F2937] leading-relaxed font-medium">
                        {sanitizeProseText(wp.iqc_watchpoint)}
                      </p>
                    </div>

                    <div className="rounded-[2px] bg-[#EFF6FF] border border-[#BFDBFE] p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-[#1E3A8A] mb-0.5">
                        <Factory className="h-3.5 w-3.5 shrink-0" />
                        產線領料與製程防呆重點
                      </div>
                      <p className="text-[#1F2937] leading-relaxed">
                        {sanitizeProseText(wp.production_watchpoint)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#F3F4F6] border-t border-[#D1D5DB] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectMaterial(lot.material_id);
              }}
              className="inline-flex items-center gap-1 rounded-[2px] bg-[#118DFF] hover:bg-[#0B74D4] text-white px-3 py-1.5 text-[11.5px] font-semibold"
            >
              檢視料號 360° 全景
              <ExternalLink className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewReworkHistory(lot.material_id);
              }}
              className="inline-flex items-center gap-1 rounded-[2px] bg-white hover:bg-[#F9FAFB] text-[#1F2937] border border-[#D1D5DB] px-3 py-1.5 text-[11.5px] font-semibold"
            >
              前往重工分析頁
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] bg-[#E5E7EB] hover:bg-[#D1D5DB] text-[#1F2937] px-3.5 py-1.5 text-[11.5px] font-semibold"
          >
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
