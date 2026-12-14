import type { InventoryStatus, RiskTier } from '../../../types/dashboard';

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
