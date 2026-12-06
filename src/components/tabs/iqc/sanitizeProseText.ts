/**
 * Translates any embedded UPPER_SNAKE_CASE canonical enum tokens in prose fields
 * (such as failure descriptions, CAPA actions, and watchpoints) into natural
 * Traditional Chinese / standard medical-device notation without underscores.
 */
const ENUM_REPLACEMENTS: ReadonlyArray<readonly [string, string]> = [
  ['TRUE_SHORTAGE_NEEDS_ALT_OR_EXPEDITE', '真性缺料（需替代料或催單）'],
  ['NEEDS_REGULATORY_BIO_CHANGE', '需法規與生物相容性變更'],
  ['INCOMPATIBLE_STERILIZATION', '「跨滅菌不相容阻擋」'],
  ['IQC_BOTTLENECK_RESCUABLE', 'IQC 卡關可急排解套'],
  ['STRATEGIC_SECOND_SOURCE', '中長期第二供應源'],
  ['STERILE_PACKAGING_SEAL', '無菌包裝封口滲漏'],
  ['PATENT_SINGLE_SOURCE', '專利單源限制'],
  ['HOUSING_MOLDING_WELD', '殼體射出熔接異常'],
  ['NEEDS_PQ_VALIDATION', '需試產 PQ 驗證'],
  ['ELECTRODE_DIMENSION', '電極尺寸公差異常'],
  ['CABLE_DIELECTRIC_SR', '導線絕緣擊穿異常'],
  ['CONDITIONAL_BRIDGE', '有條件銜接備援'],
  ['OEM_CONTRACT_LOCK', 'OEM 合約指定鎖定'],
  ['NON_SUBSTITUTABLE', '不可替代'],
  ['SWITCH_ACTUATION', '開關按鍵卡滯異常'],
  ['IMMEDIATE_RESCUE', '可立即救援切換'],
  ['STERILE_EO_ONLY', '僅限 EO 滅菌'],
  ['ADHESIVE_CURING', '膠材固化與氣密異常'],
  ['STERILE_R_ONLY', '僅限 Gamma 滅菌'],
  ['COATING_DEFECT', '電極塗層不良'],
  ['AUTOCLAVE_134C', '134°C 高壓蒸汽滅菌'],
  ['BOTH_R_AND_EO', 'Gamma / EO 雙滅菌相容'],
  ['AVL_APPROVED', 'AVL 已驗證可切換'],
  ['CRITICAL_LOW', '低於安全水位'],
  ['NON_STERILE', '非無菌'],
  ['STERILE_EO', 'STERILE EO'],
  ['STERILE_R', 'STERILE R'],
];

const ENUM_REGEX = new RegExp(
  `\\b(${ENUM_REPLACEMENTS.map(([token]) => token).join('|')})\\b`,
  'g',
);

const ENUM_MAP = new Map<string, string>(ENUM_REPLACEMENTS);

export function sanitizeProseText(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(ENUM_REGEX, (match) => ENUM_MAP.get(match) ?? match);
}
