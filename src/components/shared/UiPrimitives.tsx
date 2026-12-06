import type { ReactNode } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  ShieldAlert,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  InventoryStatus,
  MaterialPlantScope,
  PlantCode,
  PlantScopeFilter,
  PriorityBand,
  RiskTier,
  ShortageDiagnosis,
  SubstitutabilityStatus,
  SwitchFeasibility,
} from '../../types/dashboard';
import {
  INVENTORY_STATUS_META,
  PLANT_META,
  PRIORITY_BAND_META,
  RISK_TIER_META,
  SHORTAGE_DIAGNOSIS_META,
  STERILIZATION_META,
  SUBSTITUTABILITY_META,
  SWITCH_FEASIBILITY_META,
  type SterilizationKey,
} from '../../utils/formatters';

// ============================================================================
// SectionCard -> Crisp 2px Enterprise Visual Tile
// ============================================================================

export interface SectionCardProps {
  title: string;
  subtitle?: string;
  /** Kept optional for backward compatibility; intentionally not rendered as colored icon box */
  icon?: ReactNode;
  action?: ReactNode;
  badge?: ReactNode;
  metaRight?: string;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  noPadding?: boolean;
}

export function SectionCard({
  title,
  subtitle,
  action,
  badge,
  metaRight,
  children,
  className = '',
  bodyClassName = '',
  noPadding = false,
}: SectionCardProps) {
  return (
    <section
      className={`bg-white rounded-[2px] border border-[#D1D5DB] flex flex-col overflow-hidden ${className}`}
    >
      <div className="px-3 py-2 border-b border-[#E5E7EB] flex flex-wrap items-baseline justify-between gap-2 bg-white">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[12.5px] font-bold text-[#1F2937] leading-tight tracking-tight">
              {title}
            </h2>
            {badge}
          </div>
          {subtitle && (
            <p className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
              {subtitle}
            </p>
          )}
        </div>
        {(action || metaRight) && (
          <div className="flex items-center gap-2 shrink-0">
            {metaRight && (
              <span className="text-[10.5px] text-[#6B7280] font-mono">
                {metaRight}
              </span>
            )}
            {action}
          </div>
        )}
      </div>
      <div
        className={
          noPadding ? `flex-1 ${bodyClassName}` : `p-3 flex-1 ${bodyClassName}`
        }
      >
        {children}
      </div>
    </section>
  );
}

// ============================================================================
// KpiStatCard -> Sharp 2px KPI Tile with 3px Colored Top Border
// ============================================================================

export type KpiAccent =
  | 'blue'
  | 'steel'
  | 'teal'
  | 'rose'
  | 'crimson'
  | 'amber'
  | 'emerald'
  | 'sky'
  | 'slate';

const KPI_TOP_BORDER: Record<KpiAccent, string> = {
  blue: 'border-t-[#118DFF]',
  sky: 'border-t-[#118DFF]',
  steel: 'border-t-[#12239E]',
  teal: 'border-t-[#0D9488]',
  emerald: 'border-t-[#0D9488]',
  crimson: 'border-t-[#C83232]',
  rose: 'border-t-[#C83232]',
  amber: 'border-t-[#D97706]',
  slate: 'border-t-[#475569]',
};

const KPI_BADGE_STYLE: Record<KpiAccent, string> = {
  blue: 'bg-[#DBEAFE] text-[#1E40AF]',
  sky: 'bg-[#DBEAFE] text-[#1E40AF]',
  steel: 'bg-[#EFF6FF] text-[#1E3A8A]',
  teal: 'bg-[#D1FAE5] text-[#065F46]',
  emerald: 'bg-[#D1FAE5] text-[#065F46]',
  crimson: 'bg-[#FEE2E2] text-[#991B1B]',
  rose: 'bg-[#FEE2E2] text-[#991B1B]',
  amber: 'bg-[#FEF3C7] text-[#92400E]',
  slate: 'bg-[#E5E7EB] text-[#374151]',
};

export interface KpiStatCardProps {
  label: string;
  value: string | number;
  unit?: string;
  sublabel?: string;
  trendBadge?: string;
  accent?: KpiAccent;
  /** Retained in props for API compatibility; omitted from visual to match flat analytics report style */
  icon?: ReactNode;
  footer?: ReactNode;
  onClick?: () => void;
  className?: string;
}

export function KpiStatCard({
  label,
  value,
  unit,
  sublabel,
  trendBadge,
  accent = 'blue',
  footer,
  onClick,
  className = '',
}: KpiStatCardProps) {
  const topBorderClass = KPI_TOP_BORDER[accent];
  const badgeClass = KPI_BADGE_STYLE[accent];
  const interactive = Boolean(onClick);

  const inner = (
    <div className="px-3 py-2.5 flex flex-col justify-between flex-1 gap-1.5">
      <div className="flex items-start justify-between gap-1.5">
        <span className="text-[11px] font-semibold text-[#4B5563] leading-snug">
          {label}
        </span>
        {trendBadge && (
          <span
            className={`inline-block rounded-[2px] px-1.5 py-0.5 text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0 ${badgeClass}`}
          >
            {trendBadge}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-1 min-w-0">
        <span className="text-[21px] xl:text-[23px] font-bold text-[#1F2937] tracking-tight tabular-nums leading-[1.15] whitespace-nowrap">
          {value}
        </span>
        {unit && (
          <span className="text-[11.5px] font-medium text-[#6B7280] whitespace-nowrap">
            {unit}
          </span>
        )}
      </div>

      {sublabel && (
        <div className="text-[11px] text-[#6B7280] leading-snug truncate" title={sublabel}>
          {sublabel}
        </div>
      )}

      {footer && (
        <div className="pt-1.5 mt-0.5 border-t border-[#E5E7EB] text-[10.5px] text-[#4B5563]">
          {footer}
        </div>
      )}
    </div>
  );

  const baseClass = `bg-white rounded-[2px] border border-[#D1D5DB] border-t-[3px] ${topBorderClass} flex flex-col text-left transition-colors ${
    interactive
      ? 'cursor-pointer hover:bg-[#F9FAFB] hover:border-[#9CA3AF] focus:outline-none focus:ring-1 focus:ring-[#118DFF]'
      : ''
  } ${className}`;

  if (interactive) {
    return (
      <button type="button" onClick={onClick} className={baseClass}>
        {inner}
      </button>
    );
  }

  return <div className={baseClass}>{inner}</div>;
}

// ============================================================================
// CrossFilterStrip -> Crisp Light-Blue Active Visual Cross-Filter Bar
// ============================================================================

export function CrossFilterStrip({
  labels,
  onClear,
}: {
  labels: string[];
  onClear: () => void;
}) {
  if (labels.length === 0) return null;
  return (
    <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-[2px] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#1E40AF]">
      <span>
        <strong className="font-bold mr-1">視覺交叉篩選中：</strong>
        {labels.join(' · ')}
      </span>
      <button
        type="button"
        onClick={onClear}
        className="bg-white border border-[#93C5FD] text-[#1E40AF] hover:bg-[#DBEAFE] rounded-[2px] px-2 py-0.5 text-[11px] font-semibold transition-colors"
      >
        清除交叉篩選
      </button>
    </div>
  );
}

// ============================================================================
// DataBarCell -> Conditional Data-Bar inside Table Cells
// ============================================================================

export function DataBarCell({
  value,
  maxValue,
  barColor,
  label,
  align = 'right',
  valueClassName = '',
}: {
  value: number;
  maxValue: number;
  barColor: string;
  label: string;
  align?: 'left' | 'right';
  valueClassName?: string;
}) {
  const pct = maxValue > 0 ? Math.max(0, Math.min(100, (value / maxValue) * 100)) : 0;
  return (
    <div
      className={`rpt-dbar-cell px-1.5 py-0.5 min-w-[74px] ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <div
        className="rpt-dbar-bg"
        style={{
          width: `${pct.toFixed(0)}%`,
          backgroundColor: barColor,
        }}
      />
      <span
        className={`rpt-dbar-val font-mono tabular-nums text-[11.5px] font-semibold ${valueClassName}`}
      >
        {label}
      </span>
    </div>
  );
}

// ============================================================================
// Flat Semantic Badges (2px radius, restrained enterprise palette)
// ============================================================================

export interface BadgeSizeProps {
  compact?: boolean;
  className?: string;
}

export function RiskBadge({
  tier,
  compact = false,
  className = '',
}: { tier: RiskTier } & BadgeSizeProps) {
  const meta = RISK_TIER_META[tier];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-bold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
      title={meta.description}
    >
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function StatusBadge({
  status,
  compact = false,
  className = '',
}: { status: InventoryStatus } & BadgeSizeProps) {
  const meta = INVENTORY_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-bold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
      title={meta.description}
    >
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function SterilizationBadge({
  value,
  compact = false,
  className = '',
}: { value: SterilizationKey } & BadgeSizeProps) {
  const meta = STERILIZATION_META[value];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-semibold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function FeasibilityBadge({
  feasibility,
  compact = false,
  className = '',
}: { feasibility: SwitchFeasibility } & BadgeSizeProps) {
  const meta = SWITCH_FEASIBILITY_META[feasibility];
  const Icon =
    feasibility === 'IMMEDIATE_RESCUE'
      ? CheckCircle2
      : feasibility === 'CONDITIONAL_BRIDGE'
        ? Clock
        : feasibility === 'STRATEGIC_SECOND_SOURCE'
          ? TrendingUp
          : ShieldAlert;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-bold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
      title={meta.description}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function PriorityBadge({
  band,
  compact = false,
  className = '',
}: { band: PriorityBand } & BadgeSizeProps) {
  const meta = PRIORITY_BAND_META[band];
  const Icon =
    band === 'P0_EMERGENCY'
      ? AlertOctagon
      : band === 'P1_HIGH'
        ? AlertTriangle
        : null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-bold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      {Icon && (
        <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      )}
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function PlantBadge({
  plant,
  compact = true,
  className = '',
}: { plant: PlantCode | MaterialPlantScope | PlantScopeFilter } & BadgeSizeProps) {
  const meta = PLANT_META[plant];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-semibold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-[1px] shrink-0 ${meta.dotClass}`} />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function SubstitutabilityBadge({
  status,
  compact = false,
  className = '',
}: { status: SubstitutabilityStatus } & BadgeSizeProps) {
  const meta = SUBSTITUTABILITY_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-semibold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
      title={meta.description}
    >
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function ShortageDiagnosisBadge({
  diagnosis,
  compact = false,
  className = '',
}: { diagnosis: ShortageDiagnosis } & BadgeSizeProps) {
  const meta = SHORTAGE_DIAGNOSIS_META[diagnosis];
  const isIqc = diagnosis === 'IQC_BOTTLENECK_RESCUABLE';
  const isTrue = diagnosis === 'TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border font-bold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-[11px]'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${className}`}
      title={meta.description}
    >
      {isIqc ? (
        <Zap className="h-3 w-3 shrink-0" />
      ) : isTrue ? (
        <AlertTriangle className="h-3 w-3 shrink-0" />
      ) : null}
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

// ============================================================================
// EmptyState
// ============================================================================

export interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title = '查無符合條件的資料',
  description = '請調整上方切片器篩選條件或清除關鍵字搜尋後重新檢視。',
  icon,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-8 px-5 rounded-[2px] border border-dashed border-[#D1D5DB] bg-[#FAFAFA] ${className}`}
    >
      <div className="h-9 w-9 rounded-[2px] bg-white border border-[#D1D5DB] flex items-center justify-center text-[#6B7280] mb-2.5">
        {icon ?? <Inbox className="h-4 w-4" />}
      </div>
      <h3 className="text-[12.5px] font-bold text-[#1F2937]">{title}</h3>
      <p className="text-[11.5px] text-[#6B7280] mt-1 max-w-md leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
