import masterSchemesJson from './master_schemes.json';
import tier1SchemesJson from './tier1_records.json';
import tier2SchemesJson from './tier2_records.json';
import tier3SchemesJson from './tier3_records.json';
import tier4SchemesJson from './tier4_records.json';
import tier5SchemesJson from './tier5_records.json';
import tier7SchemesJson from './tier7_records.json';
import { SCHEME_URL_OVERRIDES } from './schemeUrlOverrides';
import {
  SchemeCategory,
  SchemeDetailItem,
  SchemeDocumentEntry,
  SchemeMoneyAmount,
  SchemeProposedChange,
  SchemeQaResult,
  SchemeRecord,
  SchemeSourceEntry,
  SchemeVerificationStatus,
} from '../types';

interface RawResearchScheme {
  id: string;
  identity: {
    name_en: string;
    name_ta: string;
    name_ta_source?: 'OFFICIAL_PUBLISHED' | 'RESEARCH_TRANSLATION';
    tamil_display_name_note?: string | null;
    original_official_name?: string;
    alternative_names?: string[];
    acronym?: string | null;
    former_names?: string[];
    description_en?: string;
    overview_en?: string;
    overview_ta?: string;
  };
  jurisdiction: {
    level: 'TAMIL_NADU' | 'CENTRAL' | 'JOINTLY_IMPLEMENTED' | 'OTHER';
    geographic_applicability?: string;
    urban_rural?: string;
    tamil_nadu_access_note?: string;
  };
  classification: {
    category: string;
    subcategory?: string;
    scheme_type?: string[];
    target_beneficiary_groups?: string[];
    operational_status?: string;
    continuing_or_time_limited?: string;
    launch_date?: string | null;
    rules_year?: string;
  };
  description?: {
    en?: string;
    ta?: string;
  };
  benefits: {
    summary_en: string;
    summary_ta: string;
    amounts?: Array<{
      value: number | null;
      currency: string;
      amount_display: string;
      period: string;
      as_of: string;
      fact_status: string;
    }>;
    proposed_changes?: Array<{
      change: string;
      announced_date?: string;
      effective_date?: string;
      status: string;
      source_ref?: string;
    }>;
    not_provided?: string[];
    important_limitations?: string[];
  };
  eligibility: {
    summary_en: string;
    summary_ta: string;
    criteria?: Array<{
      criterion: string;
      requirement_en: string;
      requirement_ta: string;
      mandatory?: boolean;
      fact_status?: string;
      source_ref?: string;
    }>;
    unknown_criteria?: string[];
  };
  exclusions?: {
    summary_en?: string;
    summary_ta?: string;
    items?: Array<{
      exclusion_en: string;
      exclusion_ta: string;
      basis?: string;
      source_ref?: string;
    }>;
  };
  documents?: Array<{
    document_id: string;
    name_en: string;
    name_ta: string;
    requirement: string;
    purpose: string;
    alternative_accepted?: string | null;
    issuing_authority?: string | null;
  }>;
  application_process?: {
    channel_type?: string;
    official_urls?: string[];
    steps_en?: string[];
    steps_ta?: string[];
    approval_authority?: string | null;
    disbursement?: string | null;
    tracking?: string | null;
    grievance?: string | null;
  };
  deadlines?: {
    current_window?: string;
    deadline_confidence?: string;
  };
  department: {
    ministry?: string | null;
    department?: string | null;
    implementing_agency?: string | null;
    district_office?: string | null;
    helpline?: string | null;
    website?: string | null;
    contact_verification?: string;
  };
  sources: Array<{
    source_id: string;
    title: string;
    issuing_authority: string;
    url: string;
    source_type: string;
    publication_date: string | null;
    last_updated_date: string | null;
    accessed_date: string;
    is_official: boolean;
    evidence_strength: string;
    limitations?: string | null;
  }>;
  verification: {
    status: string;
    qa_result: SchemeQaResult;
    urimai_review_date: string;
    next_review_due?: string;
    evidence_gaps?: string[];
  };
  translations?: {
    title_ta?: string;
    short_description_ta?: string;
    benefits_ta?: string[];
    eligibility_ta?: string[];
    exclusions_ta?: string[];
    documents_ta?: string[];
    application_steps_ta?: string[];
    warnings_ta?: string[];
    review_flags?: string[];
  };
  citizen_answers?: {
    verify_before_applying?: {
      en?: string;
      ta?: string;
    };
  };
}

/**
 * Legacy route ID aliases so existing bookmarks and links never break (INT-10).
 */
export const LEGACY_SCHEME_ID_MAP: Record<string, string> = {
  cmchis: 'tn-cmchis',
  kmut: 'tn-kalaignar-magalir-urimai-thogai',
  'pm-kisan': 'pm-kisan-samman-nidhi',
  'pudhumai-penn': 'pudhumai-penn-scheme',
  oap: 'tn-social-security-pension-old-age',
  mgnrega: 'vbg-ramg-rural-employment',
};

export function resolveSchemeId(rawId: string): string {
  const key = rawId.trim().toLowerCase();
  return LEGACY_SCHEME_ID_MAP[key] || rawId.trim();
}

function mapCategory(rawCategory: string): {
  category: SchemeCategory;
  labelEn: string;
  labelTa: string;
  icon: SchemeRecord['icon'];
} {
  const lower = rawCategory.toLowerCase();
  if (lower.includes('health') || lower.includes('medical') || lower.includes('maternal')) {
    return { category: 'health', labelEn: 'Healthcare', labelTa: 'மருத்துவம்', icon: 'medical-shield' };
  }
  if (lower.includes('education') || lower.includes('student') || lower.includes('children') || lower.includes('skill') || lower.includes('sports')) {
    return { category: 'education', labelEn: 'Education & Skills', labelTa: 'கல்வி & திறன்', icon: 'graduation-cap' };
  }
  if (lower.includes('agriculture') || lower.includes('farmer') || lower.includes('livestock') || lower.includes('sericulture') || lower.includes('horticulture')) {
    return { category: 'agriculture', labelEn: 'Agriculture & Allied', labelTa: 'விவசாயம் & சார்புத் தொழில்', icon: 'plant' };
  }
  if (lower.includes('fisheries') || lower.includes('marine')) {
    return { category: 'agriculture', labelEn: 'Fisheries', labelTa: 'மீன்வளம்', icon: 'plant' };
  }
  if (lower.includes('housing') || lower.includes('shelter') || lower.includes('amenities') || lower.includes('sanitation') || lower.includes('water') || lower.includes('energy') || lower.includes('utilit') || lower.includes('land')) {
    return { category: 'housing', labelEn: 'Housing & Amenities', labelTa: 'வீட்டு வசதி & அடிப்படை வசதிகள்', icon: 'home' };
  }
  if (lower.includes('food security') || lower.includes('nutrition') || lower.includes('ration') || lower.includes('distribution')) {
    return { category: 'social', labelEn: 'Food Security & PDS', labelTa: 'உணவுப் பாதுகாப்பு & குடும்ப அட்டை', icon: 'people' };
  }
  if (lower.includes('women') || lower.includes('girl')) {
    return { category: 'social', labelEn: 'Women Welfare', labelTa: 'மகளிர் நலன்', icon: 'people' };
  }
  if (lower.includes('senior') || lower.includes('pension')) {
    return { category: 'social', labelEn: 'Senior & Pension', labelTa: 'முதியோர் ஓய்வூதியம்', icon: 'people' };
  }
  if (lower.includes('disability') || lower.includes('differently abled')) {
    return { category: 'social', labelEn: 'Disability Welfare', labelTa: 'மாற்றுத்திறனாளி நலன்', icon: 'people' };
  }
  if (lower.includes('handloom') || lower.includes('handicraft') || lower.includes('textile')) {
    return { category: 'social', labelEn: 'Handloom & Textiles', labelTa: 'கைத்தறி & நெசவு', icon: 'people' };
  }
  if (lower.includes('entrepreneur') || lower.includes('business') || lower.includes('self-employment') || lower.includes('industry') || lower.includes('enterprise') || lower.includes('credit') || lower.includes('financial inclusion')) {
    return { category: 'social', labelEn: 'Enterprise & Credit', labelTa: 'தொழில் & கடன்', icon: 'people' };
  }
  if (lower.includes('disaster') || lower.includes('victim') || lower.includes('justice')) {
    return { category: 'social', labelEn: 'Relief & Support', labelTa: 'நிவாரணம் & ஆதரவு', icon: 'people' };
  }
  if (lower.includes('labour') || lower.includes('worker') || lower.includes('employment') || lower.includes('livelihood')) {
    return { category: 'social', labelEn: 'Labour & Livelihoods', labelTa: 'தொழிலாளர் & வாழ்வாதாரம்', icon: 'people' };
  }
  if (lower.includes('transport') || lower.includes('mobility')) {
    return { category: 'social', labelEn: 'Transport & Mobility', labelTa: 'போக்குவரத்து & பயணம்', icon: 'people' };
  }
  if (lower.includes('tribal') || lower.includes('adi dravidar')) {
    return { category: 'social', labelEn: 'SC / ST Welfare', labelTa: 'ஆதிதிராவிடர் & பழங்குடியினர் நலன்', icon: 'people' };
  }
  return { category: 'social', labelEn: 'Social Welfare', labelTa: 'சமூக நலம்', icon: 'people' };
}

function mapVerificationStatus(rawStatus: string): SchemeVerificationStatus {
  switch (rawStatus) {
    case 'VERIFIED':
      return 'verified';
    case 'PARTIALLY_VERIFIED':
      return 'partially_verified';
    case 'NEEDS_CONFIRMATION':
      return 'pending_review';
    case 'OUTDATED':
    case 'DISCONTINUED':
      return 'outdated';
    default:
      return 'demo_unverified';
  }
}

function mapAuthorityLabels(level: RawResearchScheme['jurisdiction']['level']): {
  governmentLevel: 'state' | 'central';
  en: string;
  ta: string;
} {
  if (level === 'CENTRAL') {
    return {
      governmentLevel: 'central',
      en: 'Government of India',
      ta: 'மத்திய அரசு',
    };
  }
  if (level === 'JOINTLY_IMPLEMENTED') {
    return {
      governmentLevel: 'state',
      en: 'Central & Tamil Nadu Governments',
      ta: 'மத்திய & தமிழக அரசு (கூட்டுத் திட்டம்)',
    };
  }
  return {
    governmentLevel: 'state',
    en: 'Government of Tamil Nadu',
    ta: 'தமிழக அரசு',
  };
}

function adaptScheme(raw: RawResearchScheme): SchemeRecord {
  const cat = mapCategory(raw.classification?.category || 'social');
  const auth = mapAuthorityLabels(raw.jurisdiction?.level || 'TAMIL_NADU');
  const rawSources = raw.sources || [];
  const officialSource = rawSources.find((s) => s.is_official) || rawSources[0];
  const primaryUrl = raw.application_process?.official_urls?.[0] || raw.department?.website || officialSource?.url || '';
  const applicationUrl = raw.application_process?.official_urls?.[0] || undefined;

  const amounts: SchemeMoneyAmount[] = (raw.benefits?.amounts ?? []).map((a) => ({
    value: a.value,
    currency: a.currency,
    amountDisplay: a.amount_display,
    period: a.period,
    asOf: a.as_of,
    factStatus: a.fact_status,
  }));

  const proposedChanges: SchemeProposedChange[] = (raw.benefits?.proposed_changes ?? []).map((p) => ({
    change: p.change,
    announcedDate: p.announced_date,
    effectiveDate: p.effective_date,
    status: p.status,
    sourceRef: p.source_ref,
  }));

  const documentItems: SchemeDocumentEntry[] = (raw.documents ?? []).map((d) => ({
    id: d.document_id,
    nameEn: d.name_en,
    nameTa: d.name_ta,
    requirement: d.requirement,
    purpose: d.purpose,
    issuingAuthority: d.issuing_authority ?? null,
    alternativeAccepted: d.alternative_accepted ?? null,
  }));

  const sources: SchemeSourceEntry[] = rawSources.map((s) => ({
    sourceId: s.source_id,
    title: s.title,
    issuingAuthority: s.issuing_authority,
    url: s.url,
    sourceType: s.source_type,
    publicationDate: s.publication_date,
    lastUpdatedDate: s.last_updated_date,
    accessedDate: s.accessed_date,
    isOfficial: s.is_official,
    evidenceStrength: s.evidence_strength,
    limitations: s.limitations ?? null,
  }));

  const criteria = raw.eligibility?.criteria ?? [];
  const eligibilityCardsEn: SchemeDetailItem[] = criteria.map((c) => ({
    title: c.criterion,
    desc: c.requirement_en,
  }));
  const eligibilityCardsTa: SchemeDetailItem[] = criteria.map((c) => ({
    title: c.criterion,
    desc: c.requirement_ta || c.requirement_en,
  }));

  const documentCardsEn: SchemeDetailItem[] = documentItems.map((d) => ({
    title: d.nameEn,
    desc: d.purpose,
  }));
  const documentCardsTa: SchemeDetailItem[] = documentItems.map((d) => ({
    title: d.nameTa || d.nameEn,
    desc: d.purpose,
  }));

  const departmentName = raw.department?.department || raw.department?.ministry || auth.en;
  const firstSourcePubDate = rawSources.find((s) => s.publication_date)?.publication_date || undefined;

  return {
    schemeId: raw.id,
    schemeName: raw.identity.acronym ? `${raw.identity.name_en}` : raw.identity.name_en,
    schemeNameTa: raw.identity.name_ta,
    officialName: raw.identity.original_official_name || raw.identity.name_en,
    officialNameTa: raw.identity.name_ta,
    nameTaSource: raw.identity.name_ta_source,
    alternativeNames: raw.identity.alternative_names ?? [],
    formerNames: raw.identity.former_names ?? [],
    summary: raw.description?.en || raw.identity.description_en || raw.benefits?.summary_en || '',
    summaryTa: raw.description?.ta || raw.translations?.short_description_ta || raw.benefits?.summary_ta || '',
    category: cat.category,
    categoryLabelEn: cat.labelEn,
    categoryLabelTa: cat.labelTa,
    subcategory: raw.classification?.subcategory,
    schemeTypes: raw.classification?.scheme_type ?? [],
    governmentLevel: auth.governmentLevel,
    jurisdictionLevel: raw.jurisdiction?.level || 'TAMIL_NADU',
    jurisdictionState: raw.jurisdiction?.level === 'CENTRAL' ? 'India' : 'Tamil Nadu',
    tamilNaduAccessNote: raw.jurisdiction?.tamil_nadu_access_note,
    operationalStatus: raw.classification?.operational_status,
    continuingOrTimeLimited: raw.classification?.continuing_or_time_limited,
    launchDate: raw.classification?.launch_date || undefined,
    rulesYear: raw.classification?.rules_year,
    administeringAuthority: auth.en,
    administeringAuthorityTa: auth.ta,
    departmentEn: departmentName,
    departmentTa: departmentName,
    districtOffice: raw.department?.district_office || undefined,
    beneficiaryTags: raw.classification?.target_beneficiary_groups ?? [],
    icon: cat.icon,
    officialSource: officialSource?.title || departmentName,
    sourceUrl: SCHEME_URL_OVERRIDES[raw.id]?.officialSource || officialSource?.url || primaryUrl,
    applicationUrl: SCHEME_URL_OVERRIDES[raw.id]?.applicationUrl || applicationUrl,
    sourcePublishedDate: firstSourcePubDate,
    lastReviewedDate: raw.verification?.urimai_review_date,
    nextReviewDue: raw.verification?.next_review_due,
    verificationStatus: mapVerificationStatus(raw.verification?.status || 'PENDING_REVIEW'),
    qaResult: raw.verification?.qa_result,
    publicationStatus: 'published',
    isDemoData: false,
    provenanceNoteEn: raw.identity.tamil_display_name_note || undefined,
    sourceLastVerified: raw.verification?.urimai_review_date,
    lastUpdated: raw.classification?.rules_year || raw.verification?.urimai_review_date,
    activeStatus:
      raw.classification?.operational_status === 'OPERATIONAL' ||
      raw.classification?.operational_status === 'OPERATIONAL_WITH_ANNOUNCED_CHANGES_PENDING',
    benefitEn: raw.benefits?.summary_en || '',
    benefitTa: raw.benefits?.summary_ta || '',
    amounts,
    proposedChanges,
    notProvided: raw.benefits?.not_provided ?? [],
    importantLimitations: raw.benefits?.important_limitations ?? [],
    unknownCriteria: raw.eligibility?.unknown_criteria ?? [],
    verifyBeforeApplyingEn: raw.citizen_answers?.verify_before_applying?.en,
    verifyBeforeApplyingTa: raw.citizen_answers?.verify_before_applying?.ta,
    deadlinesSummary: raw.deadlines?.current_window,
    reviewFlags: raw.translations?.review_flags ?? [],
    purposeEn: raw.identity.overview_en || raw.description?.en || raw.benefits?.summary_en || '',
    purposeTa: raw.identity.overview_ta || raw.description?.ta || raw.benefits?.summary_ta || '',
    keyBenefitsEn: amounts.length > 0 ? amounts.map((a) => `${a.amountDisplay} (as of ${a.asOf})`) : [raw.benefits?.summary_en || ''],
    keyBenefitsTa: raw.translations?.benefits_ta?.length ? raw.translations.benefits_ta : [raw.benefits?.summary_ta || ''],
    eligibilityEn: criteria.length > 0 ? criteria.map((c) => c.requirement_en) : [raw.eligibility?.summary_en || ''],
    eligibilityTa:
      raw.translations?.eligibility_ta?.length
        ? raw.translations.eligibility_ta
        : criteria.length > 0
          ? criteria.map((c) => c.requirement_ta || c.requirement_en)
          : [raw.eligibility?.summary_ta || ''],
    eligibilityCardsEn,
    eligibilityCardsTa,
    exclusionsEn: (raw.exclusions?.items ?? []).map((i) => i.exclusion_en),
    exclusionsTa: (raw.exclusions?.items ?? []).map((i) => i.exclusion_ta || i.exclusion_en),
    documentsEn: documentItems.map((d) => d.nameEn),
    documentsTa: documentItems.map((d) => d.nameTa || d.nameEn),
    documentCardsEn,
    documentCardsTa,
    documentItems,
    applicationStepsEn: raw.application_process?.steps_en ?? [],
    applicationStepsTa: raw.application_process?.steps_ta ?? [],
    sources,
    // INT-09: Helpline defaults strictly to undefined (never fabricated '1100')
    helplineNumber: raw.department?.helpline || undefined,
    helplineTitleEn: raw.department?.helpline ? 'Official Helpline' : 'Local Office Contact',
    helplineTitleTa: raw.department?.helpline ? 'அதிகாரப்பூர்வ உதவி எண்' : 'உள்ளூர் அலுவலகத் தொடர்பு',
    helplineDescEn: raw.department?.helpline
      ? `Contact verification: ${raw.department?.contact_verification || 'NOT_VERIFIED'}`
      : raw.department?.district_office || 'No verified helpline published. Contact your local district or taluk office.',
    helplineDescTa: raw.department?.helpline
      ? 'தொடர்பு எண்ணை அதிகாரப்பூர்வ இணையதளத்தில் உறுதிப்படுத்தவும்.'
      : raw.department?.district_office || 'சரிபார்க்கப்பட்ட உதவி எண் இல்லை. அருகிலுள்ள மாவட்ட/வட்டாட்சியர் அலுவலகத்தைத் தொடர்பு கொள்ளவும்.',
    networkTitleEn: 'District / Local Office',
    networkTitleTa: 'மாவட்ட / உள்ளூர் அலுவலகம்',
    networkDescEn: raw.department?.district_office || raw.application_process?.approval_authority || departmentName,
    networkDescTa: raw.department?.district_office || raw.application_process?.approval_authority || departmentName,
  };
}

const rawMaster = masterSchemesJson as unknown as {
  catalogue_version: string;
  schemes: RawResearchScheme[];
};

const rawTier1 = tier1SchemesJson as unknown as {
  catalogue_version: string;
  schemes: RawResearchScheme[];
};

const rawTier2 = tier2SchemesJson as unknown as {
  _meta?: { catalogue_version?: string };
  catalogue_version?: string;
  schemes: RawResearchScheme[];
};

const rawTier3 = tier3SchemesJson as unknown as {
  _meta?: { catalogue_version?: string };
  catalogue_version?: string;
  schemes: RawResearchScheme[];
};

const rawTier4 = tier4SchemesJson as unknown as {
  _meta?: { catalogue_version?: string };
  catalogue_version?: string;
  schemes: RawResearchScheme[];
};

const rawTier5 = tier5SchemesJson as unknown as {
  _meta?: { catalogue_version?: string };
  catalogue_version?: string;
  schemes: RawResearchScheme[];
};

// Merge R2 master (155) + Tier 1 (17) + Tier 2 (11) + Tier 3 (20) + Tier 4 (8) + Tier 5 (7) deduplicating by stable ID
const uniqueSchemes = new Map<string, RawResearchScheme>();
for (const scheme of rawMaster.schemes) {
  if (!uniqueSchemes.has(scheme.id)) {
    uniqueSchemes.set(scheme.id, scheme);
  }
}
for (const scheme of rawTier1.schemes) {
  if (!uniqueSchemes.has(scheme.id)) {
    uniqueSchemes.set(scheme.id, scheme);
  }
}
for (const scheme of rawTier2.schemes) {
  if (!uniqueSchemes.has(scheme.id)) {
    uniqueSchemes.set(scheme.id, scheme);
  }
}
for (const scheme of rawTier3.schemes) {
  if (!uniqueSchemes.has(scheme.id)) {
    uniqueSchemes.set(scheme.id, scheme);
  }
}
for (const scheme of rawTier4.schemes) {
  if (!uniqueSchemes.has(scheme.id)) {
    uniqueSchemes.set(scheme.id, scheme);
  }
}
for (const scheme of rawTier5.schemes) {
  if (!uniqueSchemes.has(scheme.id)) {
    uniqueSchemes.set(scheme.id, scheme);
  }
}
for (const scheme of (tier7SchemesJson as unknown as { schemes: RawResearchScheme[] }).schemes) {
  if (!uniqueSchemes.has(scheme.id)) {
    uniqueSchemes.set(scheme.id, scheme);
  }
}

export const researchCatalogVersion: string =
  rawTier4._meta?.catalogue_version ||
  rawTier4.catalogue_version ||
  rawTier5._meta?.catalogue_version ||
  rawTier5.catalogue_version ||
  rawTier3._meta?.catalogue_version ||
  rawTier3.catalogue_version ||
  rawTier2._meta?.catalogue_version ||
  rawTier2.catalogue_version ||
  rawTier1.catalogue_version ||
  rawMaster.catalogue_version;
export const researchSchemesData: SchemeRecord[] = Array.from(uniqueSchemes.values()).map(adaptScheme);
