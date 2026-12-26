import { SchemeRecord } from '../types';
import {
  LEGACY_SCHEME_ID_MAP,
  researchCatalogVersion,
  researchSchemesData,
  resolveSchemeId,
} from './researchCatalogAdapter';

/**
 * Canonical URIMAI ARAM scheme catalogue (218 researched schemes: R2 [155] + Tier 1 [17] + Tier 2 [11] + Tier 3 [20] + Tier 4 [8] + Tier 5 [7], v2.4.1).
 * Backed directly by `master_schemes.json` and `tier1`–`tier5` JSON files via `researchCatalogAdapter.ts`.
 */
const PLACEHOLDER_DOC_RE = /^(not specified|none|none required|n\/a|not available|not publicly specified|unknown)$/i;

export const schemesData: SchemeRecord[] = researchSchemesData.filter(
  (s) =>
    Array.isArray(s.documentsEn) &&
    s.documentsEn.some((d) => d.trim().length > 0 && !PLACEHOLDER_DOC_RE.test(d.trim()))
);
export const catalogVersion: string = researchCatalogVersion;
export { LEGACY_SCHEME_ID_MAP, resolveSchemeId };
