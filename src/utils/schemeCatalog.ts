import { SchemeRecord } from '../types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Unicode NFC normalization + trim + lowercase for reliable Tamil and English matching.
 */
export function normalizeSearchText(value: string): string {
  return value.normalize('NFC').trim().toLowerCase();
}

/**
 * Checks whether a scheme matches a free-text query across relevant bilingual metadata.
 */
export function matchesSchemeSearch(scheme: SchemeRecord, rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;

  const fields: (string | undefined)[] = [
    scheme.schemeName,
    scheme.schemeNameTa,
    scheme.officialName,
    scheme.officialNameTa,
    ...(scheme.alternativeNames ?? []),
    ...(scheme.formerNames ?? []),
    scheme.subcategory,
    scheme.summary,
    scheme.summaryTa,
    scheme.category,
    scheme.categoryLabelEn,
    scheme.categoryLabelTa,
    scheme.administeringAuthority,
    scheme.administeringAuthorityTa,
    scheme.departmentEn,
    scheme.departmentTa,
    scheme.benefitEn,
    scheme.benefitTa,
    scheme.purposeEn,
    scheme.purposeTa,
    ...(scheme.keyBenefitsEn ?? []),
    ...(scheme.keyBenefitsTa ?? []),
    ...(scheme.eligibilityEn ?? []),
    ...(scheme.eligibilityTa ?? []),
    ...(scheme.documentsEn ?? []),
    ...(scheme.documentsTa ?? []),
    ...(scheme.beneficiaryTags ?? []),
  ];

  return fields.some((field) => {
    if (!field) return false;
    return normalizeSearchText(field).includes(q);
  });
}

/**
 * Returns a valid ISO YYYY-MM-DD timestamp for sorting, or null when absent/invalid.
 * Prefers URIMAI review date over source publication date without conflating the two.
 */
export function getSortableIsoDate(scheme: SchemeRecord): number | null {
  const candidate = scheme.lastReviewedDate ?? scheme.sourcePublishedDate;
  if (!candidate || !ISO_DATE_RE.test(candidate)) return null;
  const parsed = Date.parse(`${candidate}T00:00:00Z`);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Sorts schemes by valid ISO date descending. Records without valid dates always follow dated ones.
 */
export function sortSchemesByRecentlyUpdated(schemes: SchemeRecord[]): SchemeRecord[] {
  return [...schemes].sort((a, b) => {
    const timeA = getSortableIsoDate(a);
    const timeB = getSortableIsoDate(b);
    if (timeA === null && timeB === null) return 0;
    if (timeA === null) return 1;
    if (timeB === null) return -1;
    return timeB - timeA;
  });
}

/**
 * Deduplicates saved IDs and excludes stale/removed IDs not present in the current catalogue.
 * Does not mutate localStorage.
 */
export function filterValidSavedSchemeIds(savedIds: string[], schemes: SchemeRecord[]): string[] {
  const validIds = new Set(schemes.map((s) => s.schemeId));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of savedIds) {
    if (validIds.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

/**
 * Parses a raw scheme route segment into a non-empty ID or undefined.
 * Never defaults to a hardcoded scheme such as 'cmchis'.
 */
export function parseSchemeRouteId(raw: string): string | undefined {
  const cleaned = raw.trim().replace(/\/+$/, '').trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

/**
 * Returns true when a scheme is explicitly marked as demo or not verified.
 */
export function isSchemeUnverifiedOrDemo(scheme: SchemeRecord): boolean {
  return Boolean(
    scheme.isDemoData ||
      scheme.verificationStatus === 'demo_unverified' ||
      scheme.verificationStatus === 'pending_review' ||
      scheme.verificationStatus === 'outdated' ||
      scheme.verificationStatus === 'conflicting'
  );
}

/**
 * Returns a concise, readable scheme title for card views (Explorer & Results)
 * by stripping verbose em-dash/en-dash descriptions and long parentheticals,
 * while preserving the full title inside SchemeDetailPage.
 */
export function getCompactSchemeTitle(rawTitle: string): string {
  const title = (rawTitle || '').trim();
  if (!title) return title;

  // Strip verbose explanation paragraphs after em-dash / en-dash (keep short subtitles like "Widow Pension")
  const dashMatch = title.match(/^(.{12,}?)\s+[—–]\s+(.+)$/);
  let clean = title;
  if (dashMatch && dashMatch[2].length > 35) {
    clean = dashMatch[1].trim();
  }

  // Strip long explanatory parentheticals like "(formerly ...)" or "(with ...)" when title is long
  if (clean.length > 65) {
    clean = clean.replace(/\s*\([^)]{18,}\)\s*$/g, '').trim();
  }

  return clean;
}

/**
 * INT-04: Returns true when a scheme must NOT show an Apply / Check Eligibility action.
 */
export function isSchemeRestrictedFromApply(scheme: SchemeRecord): boolean {
  if (scheme.qaResult === 'RESEARCH_REQUIRED' || scheme.qaResult === 'REJECTED') {
    return true;
  }
  if (
    scheme.operationalStatus &&
    scheme.operationalStatus !== 'OPERATIONAL' &&
    scheme.operationalStatus !== 'OPERATIONAL_WITH_ANNOUNCED_CHANGES_PENDING'
  ) {
    return true;
  }
  return false;
}

/**
 * INT-05: Primary visual badge for financial type so loans/in-kind benefits are never confused with grants.
 */
export function getSchemeTypeBadge(scheme: SchemeRecord): {
  labelEn: string;
  labelTa: string;
  className: string;
} | null {
  const types = scheme.schemeTypes ?? [];
  if (types.includes('LOAN') || types.includes('CREDIT_GUARANTEE')) {
    return {
      labelEn: 'Loan / Credit',
      labelTa: 'கடன் திட்டம்',
      className: 'bg-[#FFF1EC] text-[#9A3412] border-[#F6C8B6]',
    };
  }
  if (types.includes('PENSION')) {
    return {
      labelEn: 'Pension',
      labelTa: 'ஓய்வூதியம்',
      className: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
    };
  }
  if (types.includes('INSURANCE')) {
    return {
      labelEn: 'Insurance',
      labelTa: 'காப்பீடு',
      className: 'bg-[#ECFEFF] text-[#155E75] border-[#A5F3FC]',
    };
  }
  if (types.includes('SCHOLARSHIP')) {
    return {
      labelEn: 'Scholarship',
      labelTa: 'கல்வி உதவி',
      className: 'bg-[#FEF5E2] text-[#92400E] border-[#F5E2BE]',
    };
  }
  if (types.includes('ENTITLEMENT_IN_KIND') || types.includes('SUBSIDY_IN_KIND')) {
    return {
      labelEn: 'In-Kind / Subsidy',
      labelTa: 'பொருள் / மானியம்',
      className: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]',
    };
  }
  return null;
}
