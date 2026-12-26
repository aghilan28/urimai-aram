import { schemesData } from '../data/schemes';
import { CitizenProfileData, HouseholdMember, HouseholdProfile, SchemeRecord } from '../types';
import { evaluateSchemeEligibility, loadAllSchemeAnswers } from './eligibilityEvaluator';

export type DiscoveryClassification = 'suggested' | 'not_matched' | 'insufficient_info';
export type MatchTier =
  | 'strong_match'
  | 'partial_match'
  | 'potential_match'
  | 'not_matched'
  | 'insufficient_info';

export interface ClassifiedScheme {
  scheme: SchemeRecord;
  classification: DiscoveryClassification;
  matchTier: MatchTier;
  matchScore: number | null;
  reasonEn: string;
  reasonTa: string;
  matchedConditionsEn: string[];
  matchedConditionsTa: string[];
  missingFieldsEn: string[];
  missingFieldsTa: string[];
  knownFailuresEn: string[];
  knownFailuresTa: string[];
}

export interface ClassificationSummary {
  results: ClassifiedScheme[];
  counts: {
    suggested: number;
    not_matched: number;
    insufficient_info: number;
    total: number;
  };
  tierCounts: {
    strong_match: number;
    partial_match: number;
    potential_match: number;
    not_matched: number;
    insufficient_info: number;
  };
}

/**
 * Deterministic 3-category discovery classifier.
 * Precedence:
 *   1. Known mandatory disqualification (NOT_MATCHED) -> 'not_matched'
 *   2. Unresolved / missing / conflicting mandatory info -> 'insufficient_info'
 *   3. Otherwise (no known disqualifying condition & relevant) -> 'suggested'
 *
 * Never returns 'matched', 'eligible', percentages, or scores.
 */
export function classifySchemeForCitizen(
  scheme: SchemeRecord,
  citizenProfile: CitizenProfileData | undefined,
  householdProfile: HouseholdProfile | undefined,
  householdMembers: HouseholdMember[],
  allSchemeAnswers: Record<string, Record<string, string>> = {}
): ClassifiedScheme {
  const schemeAnswers = allSchemeAnswers[scheme.schemeId] || {};
  const evaluation = evaluateSchemeEligibility(
    scheme.schemeId,
    citizenProfile,
    householdProfile,
    householdMembers,
    schemeAnswers
  );

  const matchedCriteria = evaluation.criteria.filter((c) => c.status === 'matched' && c.mandatory !== false);
  const failedCriteria = evaluation.criteria.filter((c) => c.status === 'not_matched' && c.mandatory !== false);
  const unverifiedCriteria = evaluation.criteria.filter((c) => c.status === 'unverified' && c.mandatory !== false);
  const conflictCriteria = evaluation.criteria.filter((c) => c.isConflict && c.mandatory !== false);

  const matchedConditionsEn = matchedCriteria.map((c) => c.titleEn);
  const matchedConditionsTa = matchedCriteria.map((c) => c.titleTa);
  const missingFieldsEn = unverifiedCriteria.map((c) => c.titleEn);
  const missingFieldsTa = unverifiedCriteria.map((c) => c.titleTa);
  const assessableMandatory = matchedCriteria.length + unverifiedCriteria.length;
  const nonResidencyMatched = matchedCriteria.filter((c) => !c.id.endsWith('-tn'));
  const rawScore =
    assessableMandatory > 0
      ? Math.round((matchedCriteria.length / assessableMandatory) * 100)
      : null;

  // 1. Known mandatory failure takes highest precedence
  if (failedCriteria.length > 0) {
    return {
      scheme,
      classification: 'not_matched',
      matchTier: 'not_matched',
      matchScore: 0,
      reasonEn: `Based on available profile information, you do not appear to satisfy: ${failedCriteria[0].titleEn}.`,
      reasonTa: `உள்ள தகவலின்படி இந்த நிபந்தனை பொருந்தவில்லை: ${failedCriteria[0].titleTa}.`,
      matchedConditionsEn,
      matchedConditionsTa,
      missingFieldsEn,
      missingFieldsTa,
      knownFailuresEn: failedCriteria.map((c) => c.titleEn),
      knownFailuresTa: failedCriteria.map((c) => c.titleTa),
    };
  }

  // 2. Conflicts always block suggestion
  if (conflictCriteria.length > 0) {
    return {
      scheme,
      classification: 'insufficient_info',
      matchTier: 'insufficient_info',
      matchScore: null,
      reasonEn: 'Conflicting details detected; please clarify before proceeding.',
      reasonTa: 'முரண்பாடான தகவல் கண்டறியப்பட்டது; தொடர்வதற்கு முன் சரிபார்க்கவும்.',
      matchedConditionsEn,
      matchedConditionsTa,
      missingFieldsEn,
      missingFieldsTa,
      knownFailuresEn: [],
      knownFailuresTa: [],
    };
  }

  // 2b. Empty / unstarted profile with no scheme answers must never become 'suggested'
  if (!citizenProfile?.fullName?.trim() && Object.keys(schemeAnswers).length === 0) {
    return {
      scheme,
      classification: 'insufficient_info',
      matchTier: 'insufficient_info',
      matchScore: null,
      reasonEn: 'Complete your citizen profile to discover matching schemes.',
      reasonTa: 'பொருத்தமான திட்டங்களைக் கண்டறிய உங்கள் சுயவிவரத்தைப் பூர்த்தி செய்யவும்.',
      matchedConditionsEn: [],
      matchedConditionsTa: [],
      missingFieldsEn,
      missingFieldsTa,
      knownFailuresEn: [],
      knownFailuresTa: [],
    };
  }

  // 3. Category A — Strong Match (all mandatory criteria matched)
  if (unverifiedCriteria.length === 0 && matchedCriteria.length > 0) {
    return {
      scheme,
      classification: 'suggested',
      matchTier: 'strong_match',
      matchScore: 100,
      reasonEn: 'Strong Match — Profile satisfies all preliminary mandatory discovery checks.',
      reasonTa: 'வலுவான பொருத்தம் — ஆரம்பத் தகுதிச் சரிபார்ப்புகள் அனைத்தும் பொருந்துகின்றன.',
      matchedConditionsEn,
      matchedConditionsTa,
      missingFieldsEn: [],
      missingFieldsTa: [],
      knownFailuresEn: [],
      knownFailuresTa: [],
    };
  }

  // 4. Category B — Partial Match (>= 50% assessable mandatory matched, >= 1 non-residency match, 0 failures)
  if (nonResidencyMatched.length > 0 && rawScore !== null && rawScore >= 50) {
    return {
      scheme,
      classification: 'suggested',
      matchTier: 'partial_match',
      matchScore: rawScore,
      reasonEn: `Partial Match (${rawScore}%) — Additional information required: ${missingFieldsEn[0]}.`,
      reasonTa: `பகுதி பொருத்தம் (${rawScore}%) — கூடுதல் தகவல் தேவை: ${missingFieldsTa[0]}.`,
      matchedConditionsEn,
      matchedConditionsTa,
      missingFieldsEn,
      missingFieldsTa,
      knownFailuresEn: [],
      knownFailuresTa: [],
    };
  }

  // 5. Category C — Potential Match (at least 1 non-residency match, 0 failures -> Suggested)
  if (nonResidencyMatched.length > 0) {
    return {
      scheme,
      classification: 'suggested',
      matchTier: 'potential_match',
      matchScore: rawScore,
      reasonEn: `Potential Match (${rawScore ?? 0}%) — Additional information required: ${missingFieldsEn[0] || 'more details needed'}.`,
      reasonTa: `சாத்தியமான பொருத்தம் (${rawScore ?? 0}%) — கூடுதல் தகவல் தேவை: ${missingFieldsTa[0] || 'கூடுதல் விவரங்கள் தேவை'}.`,
      matchedConditionsEn,
      matchedConditionsTa,
      missingFieldsEn,
      missingFieldsTa,
      knownFailuresEn: [],
      knownFailuresTa: [],
    };
  }

  // 6. Insufficient profile information (no non-residency profile match established)
  return {
    scheme,
    classification: 'insufficient_info',
    matchTier: 'insufficient_info',
    matchScore: rawScore,
    reasonEn: `More information needed: ${missingFieldsEn[0] || 'Please complete your profile details'}.`,
    reasonTa: `கூடுதல் தகவல் தேவை: ${missingFieldsTa[0] || 'உங்கள் சுயவிவர விவரங்களைப் பூர்த்தி செய்யவும்'}.`,
    matchedConditionsEn,
    matchedConditionsTa,
    missingFieldsEn,
    missingFieldsTa,
    knownFailuresEn: [],
    knownFailuresTa: [],
  };
}

function buildCounts(results: ClassifiedScheme[]): Pick<ClassificationSummary, 'counts' | 'tierCounts'> {
  return {
    counts: {
      suggested: results.filter((r) => r.classification === 'suggested').length,
      not_matched: results.filter((r) => r.classification === 'not_matched').length,
      insufficient_info: results.filter((r) => r.classification === 'insufficient_info').length,
      total: results.length,
    },
    tierCounts: {
      strong_match: results.filter((r) => r.matchTier === 'strong_match').length,
      partial_match: results.filter((r) => r.matchTier === 'partial_match').length,
      potential_match: results.filter((r) => r.matchTier === 'potential_match').length,
      not_matched: results.filter((r) => r.matchTier === 'not_matched').length,
      insufficient_info: results.filter((r) => r.matchTier === 'insufficient_info').length,
    },
  };
}

const TIER_RANK: Record<MatchTier, number> = {
  strong_match: 0,
  partial_match: 1,
  potential_match: 2,
  insufficient_info: 3,
  not_matched: 4,
};

export function classifyAllSchemes(
  citizenProfile: CitizenProfileData | undefined,
  householdProfile: HouseholdProfile | undefined,
  householdMembers: HouseholdMember[],
  allSchemeAnswers?: Record<string, Record<string, string>>
): ClassificationSummary {
  const answers = allSchemeAnswers ?? loadAllSchemeAnswers();
  const results = schemesData
    .map((scheme) =>
      classifySchemeForCitizen(scheme, citizenProfile, householdProfile, householdMembers, answers)
    )
    .sort((a, b) => {
      const rankDiff = TIER_RANK[a.matchTier] - TIER_RANK[b.matchTier];
      if (rankDiff !== 0) return rankDiff;
      return (b.matchScore ?? -1) - (a.matchScore ?? -1);
    });

  return { results, ...buildCounts(results) };
}

export function reconcileWithBackendOutcomes(
  base: ClassificationSummary,
  backendOutcomes: Record<string, string>
): ClassificationSummary {
  if (Object.keys(backendOutcomes).length === 0) return base;
  const results = base.results.map((item) => {
    const be = backendOutcomes[item.scheme.schemeId];
    if (!be || be === 'UNCONFIGURED' || be === 'REQUIRES_OFFICIAL_VERIFICATION' || be === 'CONDITIONAL') {
      return item;
    }
    if (be === 'NOT_ELIGIBLE_KNOWN_RULES') {
      if (item.knownFailuresEn.length > 0) {
        return {
          ...item,
          classification: 'not_matched' as DiscoveryClassification,
          matchTier: 'not_matched' as MatchTier,
          matchScore: 0,
        };
      }
      // If frontend evaluation found no confirmed failure, keep out of Not Matched
      return item.classification === 'suggested'
        ? {
            ...item,
            classification: 'insufficient_info' as DiscoveryClassification,
            matchTier: 'insufficient_info' as MatchTier,
            matchScore: null,
            reasonEn: 'Additional verification required based on backend eligibility rules.',
            reasonTa: 'பின்தள தகுதி விதிகளின்படி கூடுதல் சரிபார்ப்பு தேவை.',
          }
        : item;
    }
    if (be === 'CONFLICTING_INFORMATION' && item.classification === 'suggested') {
      return {
        ...item,
        classification: 'insufficient_info' as DiscoveryClassification,
        matchTier: 'insufficient_info' as MatchTier,
        matchScore: null,
        reasonEn: 'Conflicting details detected in verified backend records; please clarify.',
        reasonTa: 'சரிபார்க்கப்பட்ட ஆவணங்களில் முரண்பாடு கண்டறியப்பட்டது; தயவுசெய்து சரிபார்க்கவும்.',
      };
    }
    if (be === 'POTENTIALLY_ELIGIBLE') {
      if (item.classification === 'not_matched' || item.knownFailuresEn.length > 0) {
        return {
          ...item,
          reasonEn: `${item.reasonEn} (Backend/frontend rule disagreement recorded; mandatory failure preserved.)`,
        };
      }
      return {
        ...item,
        classification: 'suggested' as DiscoveryClassification,
        matchTier: 'strong_match' as MatchTier,
        matchScore: 100,
      };
    }
    return item;
  });

  return { results, ...buildCounts(results) };
}

export interface SchemeDiagnosticEntry {
  schemeId: string;
  schemeName: string;
  classification: DiscoveryClassification;
  missingCount: number;
  failedCount: number;
  reasonEn: string;
}

export interface RecommendationDiagnosticReport {
  total: number;
  loaded: number;
  evaluated: number;
  suggested: number;
  not_matched: number;
  insufficient_info: number;
  reconciled: boolean;
  entries: SchemeDiagnosticEntry[];
}

export function buildRecommendationDiagnostic(
  summary: ClassificationSummary
): RecommendationDiagnosticReport {
  const { total, suggested, not_matched, insufficient_info } = summary.counts;
  return {
    total,
    loaded: total,
    evaluated: summary.results.length,
    suggested,
    not_matched,
    insufficient_info,
    reconciled: summary.results.length === suggested + not_matched + insufficient_info,
    entries: summary.results.map((r) => ({
      schemeId: r.scheme.schemeId,
      schemeName: r.scheme.schemeName,
      classification: r.classification,
      missingCount: r.missingFieldsEn.length,
      failedCount: r.knownFailuresEn.length,
      reasonEn: r.reasonEn,
    })),
  };
}
