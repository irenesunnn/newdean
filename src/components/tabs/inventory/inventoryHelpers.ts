import type {
  InventoryStatus,
  RiskTier,
} from '../../../types/dashboard';
import {
  FAILURE_MODE_META,
  INVENTORY_STATUS_META,
} from '../../../utils/formatters';

export const RISK_TIER_ORDER: RiskTier[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export const INVENTORY_STATUS_ORDER: InventoryStatus[] = [
  'STOCKOUT',
  'CRITICAL_LOW',
  'WARNING',
  'HEALTHY',
  'EXCESS',
];

export const INVENTORY_STATUS_PRIORITY: Record<InventoryStatus, number> = {
  STOCKOUT: 0,
  CRITICAL_LOW: 1,
  WARNING: 2,
  EXCESS: 3,
  HEALTHY: 4,
};

export const RISK_TIER_PRIORITY: Record<RiskTier, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export interface SpotlightPreset {
  materialId: string;
  shortTitle: string;
  tag: string;
}

export const TREND_SPOTLIGHT_PRESETS: SpotlightPreset[] = [
  {
    materialId: 'MAT-015',
    shortTitle: 'Tyvek EO 滅菌袋',
    tag: '嘉義 IQC 解套',
  },
  {
    materialId: 'MAT-002',
    shortTitle: 'Omron IP67 開關',
    tag: '延誤 28 天真缺',
  },
  {
    materialId: 'MAT-005',
    shortTitle: '耐輻射 PC/ABS',
    tag: '土城 Gamma 關鍵',
  },
  {
    materialId: 'MAT-007',
    shortTitle: '3.15mm 熱縮套管',
    tag: '耐壓絕緣急料',
  },
];

const ANNOTATION_ENUM_MAP: Record<string, string> = {
  COATING_DEFECT: FAILURE_MODE_META.COATING_DEFECT.shortLabel,
  SWITCH_ACTUATION: FAILURE_MODE_META.SWITCH_ACTUATION.shortLabel,
  HOUSING_MOLDING_WELD: FAILURE_MODE_META.HOUSING_MOLDING_WELD.shortLabel,
  CABLE_DIELECTRIC_SR: FAILURE_MODE_META.CABLE_DIELECTRIC_SR.shortLabel,
  ELECTRODE_DIMENSION: FAILURE_MODE_META.ELECTRODE_DIMENSION.shortLabel,
  STERILE_PACKAGING_SEAL: FAILURE_MODE_META.STERILE_PACKAGING_SEAL.shortLabel,
  ADHESIVE_CURING: FAILURE_MODE_META.ADHESIVE_CURING.shortLabel,
  STOCKOUT: INVENTORY_STATUS_META.STOCKOUT.shortLabel,
  CRITICAL_LOW: INVENTORY_STATUS_META.CRITICAL_LOW.shortLabel,
  WARNING: INVENTORY_STATUS_META.WARNING.shortLabel,
  HEALTHY: INVENTORY_STATUS_META.HEALTHY.shortLabel,
  EXCESS: INVENTORY_STATUS_META.EXCESS.shortLabel,
};

/**
 * Replaces any raw UPPER_SNAKE enum token embedded inside event_annotation
 * strings (e.g. "重工案 RWK-2026-019（SWITCH_ACTUATION）") with natural zh-TW labels.
 */
export function sanitizeEventAnnotation(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(/\b[A-Z]{2,}_[A-Z0-9_]+\b/g, (token) => {
    return ANNOTATION_ENUM_MAP[token] ?? token.replace(/_/g, ' ');
  });
}

export function formatShortDateLabel(isoDate: string): string {
  const m = isoDate.match(/^\d{4}-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  return `${m[1]}/${m[2]}`;
}
