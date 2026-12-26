import { schemesData } from '../data/schemes';
import { CitizenProfileData, HouseholdMember, HouseholdProfile } from '../types';

export type CriterionStatus = 'matched' | 'not_matched' | 'unverified';
export type OverallEligibilityStatus =
  | 'POTENTIALLY_ELIGIBLE'
  | 'NOT_ELIGIBLE'
  | 'NEEDS_MORE_INFORMATION'
  | 'CONFLICTING_INFORMATION';

export type SchemeAnswerValue = 'yes' | 'no' | 'unsure' | string;

export interface SchemeQuestionOption {
  value: string;
  labelEn: string;
  labelTa: string;
}

export interface SchemeSpecificQuestion {
  questionId: string;
  schemeId: string;
  criterionId: string;
  labelEn: string;
  labelTa: string;
  required: boolean;
  options: SchemeQuestionOption[];
}

export type StatementClassification =
  | 'MANDATORY_ELIGIBILITY'
  | 'OPTIONAL_PREFERENCE'
  | 'EXCLUSION'
  | 'APPLICATION_DOCUMENT'
  | 'APPLICATION_PROCEDURE'
  | 'INFORMATIONAL_DESCRIPTION'
  | 'UNCLASSIFIED_REQUIRES_REVIEW';

export function classifyEligibilityStatement(cond: string): StatementClassification {
  const lower = cond.trim().toLowerCase();
  if (!lower) return 'INFORMATIONAL_DESCRIPTION';

  if (/^(?:preference|priority\s+(?:will\s+be\s+)?given|preferential|subject\s+to\s+availability)\b/i.test(lower)) {
    return 'OPTIONAL_PREFERENCE';
  }
  if (
    /\b(no\s+eligibility|no\s+income,\s*residence|serves\s+anyone|open\s+to\s+all|all\s+citizens|pays\s+the\s+(?:menu\s+)?price\s+at\s+the\s+counter)\b/i.test(
      lower
    )
  ) {
    return 'INFORMATIONAL_DESCRIPTION';
  }
  if (
    !/\b(exceed|not\s+exceed|below|above|rs\.?|₹|lakh|\d)\b/i.test(lower) &&
    /\b(submit|upload|attach|produce|provide|obtain)\b.*\b(certificate|copy|passbook|aadhaar|ration\s+card|identity\s+proof|bonafide|signature|photocopy|challan|receipt)\b/i.test(
      lower
    )
  ) {
    return 'APPLICATION_DOCUMENT';
  }
  const hasSubstantiveRule =
    /\b(income|earning|annual|lakh|rs\.?|₹|age|aged|years?\s+(?:of\s+age|old|and\s+above|below)|senior\s+citizen|sc|st|scheduled\s+caste|scheduled\s+tribe|adi\s+dravidar|mbc|bc|dnc|obc|minority|woman|women|female|girl|girls|widow|transgender|farmer|student|studying|enrolled|higher\s+education|undergraduate|postgraduate|degree|diploma|iti|polytechnic|pre[\s-]?matric|post[\s-]?matric|first[\s-]?generation|hostel(?:ler)?|government[\s-]?school|disab|bpl|tamil\s*nadu|domicile|resident|rural|urban|landholding|acres?|hectares?|unemployed|government\s+employee|not\s+a\s+government|register(?:ed)?\s+with\s+(?:the\s+)?welfare\s+board)\b/i.test(
      lower
    );

  if (
    !hasSubstantiveRule &&
    /\b(apply\s+(?:online|through|via|at)|e-?sevai|portal|submit\s+(?:the\s+)?(?:application|form)|contact\s+(?:the\s+)?(?:district|taluk|ward)|visit\s+(?:the\s+)?welfare\s+board|complete\s+(?:the\s+)?application)\b/i.test(
      lower
    )
  ) {
    return 'APPLICATION_PROCEDURE';
  }
  if (
    /\b(exclud|not\s+eligible|ineligible|should\s+not\s+be|must\s+not\s+be|cannot\s+avail|already\s+availed)\b/i.test(
      lower
    )
  ) {
    return 'EXCLUSION';
  }
  if (hasSubstantiveRule) {
    return 'MANDATORY_ELIGIBILITY';
  }
  return 'UNCLASSIFIED_REQUIRES_REVIEW';
}

export interface EvaluatedCriterion {
  id: string;
  titleEn: string;
  titleTa: string;
  requiredConditionEn: string;
  requiredConditionTa: string;
  sourceLabelEn: string;
  sourceLabelTa: string;
  suppliedValueEn: string;
  suppliedValueTa: string;
  status: CriterionStatus;
  explanationEn: string;
  explanationTa: string;
  isConflict?: boolean;
  evidenceRequired?: boolean;
  mandatory?: boolean;
  statementCategory?: StatementClassification;
  question?: SchemeSpecificQuestion;
}

export interface EligibilityEvaluationResult {
  schemeId: string;
  overallStatus: OverallEligibilityStatus;
  criteria: EvaluatedCriterion[];
  counts: {
    totalMandatory: number;
    matched: number;
    notMatched: number;
    unverified: number;
    conflict: number;
  };
  missingQuestions: SchemeSpecificQuestion[];
  separatedProceduralCount?: number;
  separatedDocumentCount?: number;
}

const ANSWERS_STORAGE_KEY = 'urimai_aram_scheme_answers';

export function loadAllSchemeAnswers(): Record<string, Record<string, SchemeAnswerValue>> {
  try {
    const raw = localStorage.getItem(ANSWERS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {};
}

export function saveSchemeAnswer(
  schemeId: string,
  questionId: string,
  value: SchemeAnswerValue
): Record<string, Record<string, SchemeAnswerValue>> {
  const all = loadAllSchemeAnswers();
  const next = {
    ...all,
    [schemeId]: {
      ...(all[schemeId] || {}),
      [questionId]: value,
    },
  };
  try {
    localStorage.setItem(ANSWERS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const YES_NO_OPTIONS: SchemeQuestionOption[] = [
  { value: 'yes', labelEn: 'Yes', labelTa: 'ஆம்' },
  { value: 'no', labelEn: 'No', labelTa: 'இல்லை' },
  { value: 'unsure', labelEn: 'Not sure', labelTa: 'தெரியாது' },
];

function translateEligibilityConditionToTa(
  cond: string,
  eligibilityTaList?: string[],
  idx?: number
): string {
  const direct = idx !== undefined ? eligibilityTaList?.[idx] : undefined;
  if (direct && /[\u0B80-\u0BFF]/.test(direct)) {
    return direct;
  }
  const c = cond.trim();
  const lower = c.toLowerCase();

  if (/\benterprise\s+must\s+be\s+new\b/i.test(lower)) {
    return 'தொழில் புதியதாக இருக்க வேண்டும்.';
  }
  if (/\b5%\s+for\s+special\s+category\b/i.test(lower) && /\b10%\s+for\s+general\s+category\b/i.test(lower)) {
    return 'சிறப்புப் பிரிவினருக்கு 5% மற்றும் பொதுப் பிரிவினருக்கு 10% சொந்தப் பங்கு.';
  }
  if (/\bmust\s+be\s+unemployed\b/i.test(lower)) {
    return 'விண்ணப்பிக்கும் போது வேலையில்லாதவராக இருக்க வேண்டும்.';
  }
  if (/\bresident\s+of\s+tamil\s*nadu\b/i.test(lower)) {
    return 'தமிழ்நாட்டில் வசிப்பவராக இருக்க வேண்டும்.';
  }
  if (/\bno\s+income\s+(?:ceiling|limit)\b/i.test(lower)) {
    return 'வருமான உச்சவரம்பு இல்லை.';
  }
  if (/\bno\s+(?:education|educational)\s+qualification\s+required\b/i.test(lower)) {
    return 'கல்வித் தகுதி தேவையில்லை.';
  }
  if (/\baadhaar[\s-]+linked\s+bank\s+account\b/i.test(lower)) {
    return 'ஆதார் இணைக்கப்பட்ட வங்கிக் கணக்கு இருக்க வேண்டும்.';
  }
  if (/\bno\s+benefit\s+under\s+another\b/i.test(lower) || /\bshould\s+not\s+have\s+availed\b/i.test(lower)) {
    return 'இதே போன்ற பிற திட்டங்களில் பயன் பெற்றிருக்கக் கூடாது.';
  }
  if (/\bannual\s+(?:family\s+|household\s+)?income\b/i.test(lower)) {
    return `ஆண்டு குடும்ப வருமான நிபந்தனை: ${c}`;
  }
  if (/\bage\b|\byears\s+of\s+age\b|\b18\s+to\s+35\b|\b18\s+to\s+45\b/i.test(lower)) {
    return `வயது வரம்பு நிபந்தனை: ${c}`;
  }
  return `தகுதி நிபந்தனை: ${c}`;
}

export function evaluateSchemeEligibility(
  schemeId: string,
  citizenProfile: CitizenProfileData | undefined,
  householdProfile: HouseholdProfile | undefined,
  householdMembers: HouseholdMember[],
  schemeAnswers: Record<string, SchemeAnswerValue> = {}
): EligibilityEvaluationResult {
  const criteria: EvaluatedCriterion[] = [];
  const stateVal = householdProfile?.state?.trim() || '';
  const districtVal = householdProfile?.district?.trim() || '';
  const incomeRaw = citizenProfile?.isStep3Unknown
    ? null
    : householdProfile?.annualIncome
      ? Number(householdProfile.annualIncome)
      : citizenProfile?.annualIncome !== '' && citizenProfile?.annualIncome !== undefined
        ? Number(citizenProfile.annualIncome)
        : null;

  const evalTamilNaduResidency = (id: string): EvaluatedCriterion => {
    const ans = schemeAnswers['tn_resident'];
    const profileSaysTN =
      stateVal.toLowerCase().includes('tamil nadu') ||
      (districtVal !== '' && stateVal === '');

    if (ans === 'yes') {
      return {
        id,
        titleEn: 'Resident of Tamil Nadu',
        titleTa: 'தமிழ்நாடு குடியிருப்பாளர்',
        requiredConditionEn: 'Applicant must reside in Tamil Nadu.',
        requiredConditionTa: 'விண்ணப்பதாரர் தமிழ்நாட்டில் வசிப்பவராக இருக்க வேண்டும்.',
        sourceLabelEn: 'Scheme Question Declaration',
        sourceLabelTa: 'திட்டக் கேள்வி அறிவிப்பு',
        suppliedValueEn: 'Yes (self-declared)',
        suppliedValueTa: 'ஆம் (சுய அறிவிப்பு)',
        status: 'matched',
        explanationEn: 'Based on your supplied answer confirming Tamil Nadu residency.',
        explanationTa: 'நீங்கள் அளித்த தகவலின் அடிப்படையில் தமிழ்நாடு குடியிருப்பு பொருந்துகிறது.',
        question: {
          questionId: 'tn_resident',
          schemeId,
          criterionId: id,
          labelEn: 'Are you a permanent resident of Tamil Nadu?',
          labelTa: 'நீங்கள் தமிழ்நாட்டின் நிரந்தரக் குடியிருப்பாளரா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      };
    }

    if (ans === 'no') {
      const isConflict = profileSaysTN;
      return {
        id,
        titleEn: 'Resident of Tamil Nadu',
        titleTa: 'தமிழ்நாடு குடியிருப்பாளர்',
        requiredConditionEn: 'Applicant must reside in Tamil Nadu.',
        requiredConditionTa: 'விண்ணப்பதாரர் தமிழ்நாட்டில் வசிப்பவராக இருக்க வேண்டும்.',
        sourceLabelEn: isConflict ? 'Household Profile vs. Question' : 'Scheme Question Declaration',
        sourceLabelTa: isConflict ? 'குடும்ப விவரம் மற்றும் கேள்வி' : 'திட்டக் கேள்வி அறிவிப்பு',
        suppliedValueEn: isConflict ? `Conflict: Profile says ${stateVal || districtVal}, answer says No` : 'No',
        suppliedValueTa: isConflict ? `முரண்பாடு: விவரம் (${stateVal || districtVal}), பதில்: இல்லை` : 'இல்லை',
        status: isConflict ? 'unverified' : 'not_matched',
        isConflict,
        explanationEn: isConflict
          ? 'Your household address conflicts with your answer. Please clarify your residential state.'
          : 'You indicated that you do not reside in Tamil Nadu.',
        explanationTa: isConflict
          ? 'உங்கள் குடும்ப முகவரியும் பதிலும் முரண்படுகின்றன. தயவுசெய்து சரிபார்க்கவும்.'
          : 'நீங்கள் தமிழ்நாட்டில் வசிக்கவில்லை என்று குறிப்பிட்டுள்ளீர்கள்.',
        question: {
          questionId: 'tn_resident',
          schemeId,
          criterionId: id,
          labelEn: 'Are you a permanent resident of Tamil Nadu?',
          labelTa: 'நீங்கள் தமிழ்நாட்டின் நிரந்தரக் குடியிருப்பாளரா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      };
    }

    if (profileSaysTN && stateVal.toLowerCase().includes('tamil nadu')) {
      return {
        id,
        titleEn: 'Resident of Tamil Nadu',
        titleTa: 'தமிழ்நாடு குடியிருப்பாளர்',
        requiredConditionEn: 'Applicant must reside in Tamil Nadu.',
        requiredConditionTa: 'விண்ணப்பதாரர் தமிழ்நாட்டில் வசிப்பவராக இருக்க வேண்டும்.',
        sourceLabelEn: 'Household Profile',
        sourceLabelTa: 'குடும்ப சுயவிவரம்',
        suppliedValueEn: `${stateVal}${districtVal ? `, ${districtVal}` : ''}`,
        suppliedValueTa: `${stateVal}${districtVal ? `, ${districtVal}` : ''}`,
        status: 'matched',
        explanationEn: 'Based on your saved household state (self-declared, not government verified).',
        explanationTa: 'சேமிக்கப்பட்ட குடும்ப மாநிலத்தின் அடிப்படையில் (அரசு சரிபார்ப்பு அல்ல).',
      };
    }

    return {
      id,
      titleEn: 'Resident of Tamil Nadu',
      titleTa: 'தமிழ்நாடு குடியிருப்பாளர்',
      requiredConditionEn: 'Applicant must reside in Tamil Nadu.',
      requiredConditionTa: 'விண்ணப்பதாரர் தமிழ்நாட்டில் வசிப்பவராக இருக்க வேண்டும்.',
      sourceLabelEn: 'Missing Information',
      sourceLabelTa: 'தகவல் இல்லை',
      suppliedValueEn: 'Not provided',
      suppliedValueTa: 'வழங்கப்படவில்லை',
      status: 'unverified',
      explanationEn: 'We need your residential state to evaluate this condition.',
      explanationTa: 'இந்த நிபந்தனையை மதிப்பிட உங்கள் குடியிருப்பு மாநிலத் தகவல் தேவை.',
      question: {
        questionId: 'tn_resident',
        schemeId,
        criterionId: id,
        labelEn: 'Are you a permanent resident of Tamil Nadu?',
        labelTa: 'நீங்கள் தமிழ்நாட்டின் நிரந்தரக் குடியிருப்பாளரா?',
        required: true,
        options: YES_NO_OPTIONS,
      },
    };
  };

  let separatedProceduralCount = 0;
  let separatedDocumentCount = 0;

  if (schemeId === 'uzhavar-nanban' || schemeId === 'tn-cmupt-farmer-security') {
    // 1. Small/marginal farmer
    const landRaw = citizenProfile?.landHoldingAcres;
    const landAns = schemeAnswers['small_marginal_farmer'];
    if (landAns === 'yes') {
      criteria.push({
        id: 'farmer-1',
        titleEn: 'Registered small / marginal farmer',
        titleTa: 'சிறு / குறு விவசாயி',
        requiredConditionEn: 'Landholding within small/marginal farmer limit (up to 5 acres).',
        requiredConditionTa: '5 ஏக்கருக்குள் விவசாய நிலம் வைத்திருக்கும் சிறு/குறு விவசாயி.',
        sourceLabelEn: 'Scheme Question Declaration',
        sourceLabelTa: 'திட்டக் கேள்வி அறிவிப்பு',
        suppliedValueEn: 'Yes (self-declared)',
        suppliedValueTa: 'ஆம் (சுய அறிவிப்பு)',
        status: 'matched',
        explanationEn: 'Based on your supplied answer.',
        explanationTa: 'நீங்கள் அளித்த பதிலின் அடிப்படையில்.',
        question: {
          questionId: 'small_marginal_farmer',
          schemeId,
          criterionId: 'farmer-1',
          labelEn: 'Do you belong to the small or marginal farmer category (up to 5 acres)?',
          labelTa: 'நீங்கள் சிறு அல்லது குறு விவசாயி (5 ஏக்கருக்குள்) வகையைச் சேர்ந்தவரா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    } else if (landAns === 'no') {
      criteria.push({
        id: 'farmer-1',
        titleEn: 'Registered small / marginal farmer',
        titleTa: 'சிறு / குறு விவசாயி',
        requiredConditionEn: 'Landholding within small/marginal farmer limit (up to 5 acres).',
        requiredConditionTa: '5 ஏக்கருக்குள் விவசாய நிலம் வைத்திருக்கும் சிறு/குறு விவசாயி.',
        sourceLabelEn: 'Scheme Question Declaration',
        sourceLabelTa: 'திட்டக் கேள்வி அறிவிப்பு',
        suppliedValueEn: 'No',
        suppliedValueTa: 'இல்லை',
        status: 'not_matched',
        explanationEn: 'You indicated that you do not meet the small/marginal farmer category.',
        explanationTa: 'நீங்கள் சிறு/குறு விவசாயி வகையைச் சேர்ந்தவர் அல்ல என்று குறிப்பிட்டுள்ளீர்கள்.',
        question: {
          questionId: 'small_marginal_farmer',
          schemeId,
          criterionId: 'farmer-1',
          labelEn: 'Do you belong to the small or marginal farmer category (up to 5 acres)?',
          labelTa: 'நீங்கள் சிறு அல்லது குறு விவசாயி (5 ஏக்கருக்குள்) வகையைச் சேர்ந்தவரா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    } else if (landRaw !== '' && landRaw !== undefined && landRaw !== null && Number(landRaw) > 0) {
      const acres = Number(landRaw);
      criteria.push({
        id: 'farmer-1',
        titleEn: 'Registered small / marginal farmer',
        titleTa: 'சிறு / குறு விவசாயி',
        requiredConditionEn: 'Landholding within small/marginal farmer limit (up to 5 acres).',
        requiredConditionTa: '5 ஏக்கருக்குள் விவசாய நிலம் வைத்திருக்கும் சிறு/குறு விவசாயி.',
        sourceLabelEn: 'Citizen Profile (Income & Livelihood)',
        sourceLabelTa: 'குடிமக்கள் சுயவிவரம்',
        suppliedValueEn: `${acres} acres`,
        suppliedValueTa: `${acres} ஏக்கர்`,
        status: acres <= 5 ? 'matched' : 'not_matched',
        explanationEn:
          acres <= 5
            ? `Reported landholding (${acres} acres) is within the 5-acre limit.`
            : `Reported landholding (${acres} acres) exceeds the 5-acre limit.`,
        explanationTa:
          acres <= 5
            ? `குறிப்பிடப்பட்ட நிலம் (${acres} ஏக்கர்) 5 ஏக்கர் வரம்பிற்குள் உள்ளது.`
            : `குறிப்பிடப்பட்ட நிலம் (${acres} ஏக்கர்) 5 ஏக்கர் வரம்பை விட அதிகம்.`,
      });
    } else {
      criteria.push({
        id: 'farmer-1',
        titleEn: 'Registered small / marginal farmer',
        titleTa: 'சிறு / குறு விவசாயி',
        requiredConditionEn: 'Landholding within small/marginal farmer limit (up to 5 acres).',
        requiredConditionTa: '5 ஏக்கருக்குள் விவசாய நிலம் வைத்திருக்கும் சிறு/குறு விவசாயி.',
        sourceLabelEn: 'Missing Information',
        sourceLabelTa: 'தகவல் இல்லை',
        suppliedValueEn: 'Not provided',
        suppliedValueTa: 'வழங்கப்படவில்லை',
        status: 'unverified',
        explanationEn: 'Please provide your small/marginal farmer status or landholding.',
        explanationTa: 'சிறு/குறு விவசாயி நிலை குறித்த தகவல் தேவை.',
        question: {
          questionId: 'small_marginal_farmer',
          schemeId,
          criterionId: 'farmer-1',
          labelEn: 'Do you belong to the small or marginal farmer category (up to 5 acres)?',
          labelTa: 'நீங்கள் சிறு அல்லது குறு விவசாயி (5 ஏக்கருக்குள்) வகையைச் சேர்ந்தவரா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    }

    // 2. Active farming occupation (separate from land ownership!)
    const activeAns = schemeAnswers['active_farming'];
    const profileIsFarmer =
      citizenProfile?.occupationType === 'farmer' ||
      citizenProfile?.occupationType === 'agricultural_labour';

    if (activeAns === 'yes') {
      criteria.push({
        id: 'farmer-2',
        titleEn: 'Actively engaged in farming',
        titleTa: 'தற்போது விவசாயத்தில் ஈடுபட்டுள்ளார்',
        requiredConditionEn: 'Applicant must be actively engaged in farming.',
        requiredConditionTa: 'விண்ணப்பதாரர் தற்போது விவசாயத் தொழிலில் ஈடுபட்டிருக்க வேண்டும்.',
        sourceLabelEn: 'Scheme Question Declaration',
        sourceLabelTa: 'திட்டக் கேள்வி அறிவிப்பு',
        suppliedValueEn: 'Yes (self-declared)',
        suppliedValueTa: 'ஆம் (சுய அறிவிப்பு)',
        status: 'matched',
        explanationEn: 'You confirmed active farming occupation.',
        explanationTa: 'நீங்கள் தற்போது விவசாயத்தில் ஈடுபடுவதை உறுதிப்படுத்தியுள்ளீர்கள்.',
        question: {
          questionId: 'active_farming',
          schemeId,
          criterionId: 'farmer-2',
          labelEn: 'Are you currently engaged in active farming?',
          labelTa: 'நீங்கள் தற்போது நேரடியாக விவசாயத் தொழிலில் ஈடுபட்டுள்ளீர்களா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    } else if (activeAns === 'no') {
      const isConflict = profileIsFarmer;
      criteria.push({
        id: 'farmer-2',
        titleEn: 'Actively engaged in farming',
        titleTa: 'தற்போது விவசாயத்தில் ஈடுபட்டுள்ளார்',
        requiredConditionEn: 'Applicant must be actively engaged in farming.',
        requiredConditionTa: 'விண்ணப்பதாரர் தற்போது விவசாயத் தொழிலில் ஈடுபட்டிருக்க வேண்டும்.',
        sourceLabelEn: isConflict ? 'Profile vs. Scheme Question' : 'Scheme Question Declaration',
        sourceLabelTa: isConflict ? 'சுயவிவரம் மற்றும் கேள்வி' : 'திட்டக் கேள்வி அறிவிப்பு',
        suppliedValueEn: isConflict ? 'Conflict: Profile lists farmer, answer says No' : 'No',
        suppliedValueTa: isConflict ? 'முரண்பாடு: சுயவிவரத்தில் விவசாயி, பதில்: இல்லை' : 'இல்லை',
        status: isConflict ? 'unverified' : 'not_matched',
        isConflict,
        explanationEn: isConflict
          ? 'Your profile occupation conflicts with your answer. Please clarify.'
          : 'You indicated that you are not actively engaged in farming.',
        explanationTa: isConflict
          ? 'உங்கள் சுயவிவரத் தொழிலும் பதிலும் முரண்படுகின்றன.'
          : 'நீங்கள் தற்போது விவசாயத்தில் ஈடுபடவில்லை என்று குறிப்பிட்டுள்ளீர்கள்.',
        question: {
          questionId: 'active_farming',
          schemeId,
          criterionId: 'farmer-2',
          labelEn: 'Are you currently engaged in active farming?',
          labelTa: 'நீங்கள் தற்போது நேரடியாக விவசாயத் தொழிலில் ஈடுபட்டுள்ளீர்களா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    } else if (activeAns !== 'unsure' && profileIsFarmer && !citizenProfile?.isStep3Unknown) {
      criteria.push({
        id: 'farmer-2',
        titleEn: 'Actively engaged in farming',
        titleTa: 'தற்போது விவசாயத்தில் ஈடுபட்டுள்ளார்',
        requiredConditionEn: 'Applicant must be actively engaged in farming.',
        requiredConditionTa: 'விண்ணப்பதாரர் தற்போது விவசாயத் தொழிலில் ஈடுபட்டிருக்க வேண்டும்.',
        sourceLabelEn: 'Citizen Profile',
        sourceLabelTa: 'குடிமக்கள் சுயவிவரம்',
        suppliedValueEn:
          citizenProfile?.occupationType === 'agricultural_labour'
            ? 'Agricultural Labourer (self-declared)'
            : 'Farmer (self-declared)',
        suppliedValueTa:
          citizenProfile?.occupationType === 'agricultural_labour'
            ? 'விவசாயத் தொழிலாளர் (சுய அறிவிப்பு)'
            : 'விவசாயி (சுய அறிவிப்பு)',
        status: 'matched',
        explanationEn: 'Based on your saved occupation profile (self-declared, not government verified).',
        explanationTa: 'உங்கள் சுயவிவரத் தொழில் தகவலின் அடிப்படையில் (அரசு சரிபார்ப்பு அல்ல).',
      });
    } else if (
      activeAns !== 'unsure' &&
      !citizenProfile?.isStep3Unknown &&
      Boolean(citizenProfile?.fullName?.trim()) &&
      Boolean(citizenProfile?.occupationType)
    ) {
      criteria.push({
        id: 'farmer-2',
        titleEn: 'Actively engaged in farming',
        titleTa: 'தற்போது விவசாயத்தில் ஈடுபட்டுள்ளார்',
        requiredConditionEn: 'Applicant must be actively engaged in farming.',
        requiredConditionTa: 'விண்ணப்பதாரர் தற்போது விவசாயத் தொழிலில் ஈடுபட்டிருக்க வேண்டும்.',
        sourceLabelEn: 'Citizen Profile',
        sourceLabelTa: 'குடிமக்கள் சுயவிவரம்',
        suppliedValueEn: String(citizenProfile?.occupationType),
        suppliedValueTa: String(citizenProfile?.occupationType),
        status: 'not_matched',
        explanationEn: 'Your saved occupation profile is not farming or agricultural labour.',
        explanationTa: 'உங்கள் சுயவிவரத் தொழில் விவசாயம் அல்லது விவசாயக் கூலி அல்ல.',
      });
    } else {
      criteria.push({
        id: 'farmer-2',
        titleEn: 'Actively engaged in farming',
        titleTa: 'தற்போது விவசாயத்தில் ஈடுபட்டுள்ளார்',
        requiredConditionEn: 'Applicant must be actively engaged in farming.',
        requiredConditionTa: 'விண்ணப்பதாரர் தற்போது விவசாயத் தொழிலில் ஈடுபட்டிருக்க வேண்டும்.',
        sourceLabelEn: 'Missing Information',
        sourceLabelTa: 'தகவல் இல்லை',
        suppliedValueEn: 'Not answered',
        suppliedValueTa: 'பதிலளிக்கப்படவில்லை',
        status: 'unverified',
        explanationEn: 'We need confirmation of your active farming occupation to evaluate this condition.',
        explanationTa: 'இதை மதிப்பிட உங்கள் தற்போதைய விவசாயத் தொழில் குறித்த தகவல் தேவை.',
        question: {
          questionId: 'active_farming',
          schemeId,
          criterionId: 'farmer-2',
          labelEn: 'Are you currently engaged in active farming?',
          labelTa: 'நீங்கள் தற்போது நேரடியாக விவசாயத் தொழிலில் ஈடுபட்டுள்ளீர்களா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    }

    // 3. Tamil Nadu residency
    criteria.push(evalTamilNaduResidency('farmer-3'));

    // 4. Patta / Chitta records
    const pattaAns = schemeAnswers['patta_chitta'];
    if (pattaAns === 'yes') {
      criteria.push({
        id: 'farmer-4',
        titleEn: 'Patta / Chitta revenue records',
        titleTa: 'பட்டா / சிட்டா வருவாய்த் துறை ஆவணங்கள்',
        requiredConditionEn: 'Relevant Patta / Chitta revenue records for the agricultural land.',
        requiredConditionTa: 'விவசாய நிலத்திற்கான பட்டா / சிட்டா ஆவணங்கள்.',
        sourceLabelEn: 'Self-Declaration (Evidence separate)',
        sourceLabelTa: 'சுய அறிவிப்பு (ஆவணம் தனி)',
        suppliedValueEn: 'Yes, records available (unverified by govt)',
        suppliedValueTa: 'ஆம், ஆவணங்கள் உள்ளன (அரசு சரிபார்ப்பு அல்ல)',
        status: 'matched',
        evidenceRequired: true,
        explanationEn: 'Declaration recorded. Document readiness must still be completed on the next page.',
        explanationTa: 'அறிவிப்புப் பதிவு செய்யப்பட்டது. அடுத்த பக்கத்தில் ஆவணத் தயார்நிலையைப் பூர்த்தி செய்யவும்.',
        question: {
          questionId: 'patta_chitta',
          schemeId,
          criterionId: 'farmer-4',
          labelEn: 'Do you have the relevant Patta / Chitta revenue records for your agricultural land?',
          labelTa: 'உங்கள் விவசாய நிலத்திற்கான பட்டா / சிட்டா ஆவணங்கள் உள்ளனவா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    } else if (pattaAns === 'no') {
      criteria.push({
        id: 'farmer-4',
        titleEn: 'Patta / Chitta revenue records',
        titleTa: 'பட்டா / சிட்டா வருவாய்த் துறை ஆவணங்கள்',
        requiredConditionEn: 'Relevant Patta / Chitta revenue records for the agricultural land.',
        requiredConditionTa: 'விவசாய நிலத்திற்கான பட்டா / சிட்டா ஆவணங்கள்.',
        sourceLabelEn: 'Scheme Question Declaration',
        sourceLabelTa: 'திட்டக் கேள்வி அறிவிப்பு',
        suppliedValueEn: 'No',
        suppliedValueTa: 'இல்லை',
        status: 'not_matched',
        evidenceRequired: true,
        explanationEn: 'You indicated that you do not have the required Patta / Chitta records.',
        explanationTa: 'தேவையான பட்டா / சிட்டா ஆவணங்கள் இல்லை என்று குறிப்பிட்டுள்ளீர்கள்.',
        question: {
          questionId: 'patta_chitta',
          schemeId,
          criterionId: 'farmer-4',
          labelEn: 'Do you have the relevant Patta / Chitta revenue records for your agricultural land?',
          labelTa: 'உங்கள் விவசாய நிலத்திற்கான பட்டா / சிட்டா ஆவணங்கள் உள்ளனவா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    } else {
      criteria.push({
        id: 'farmer-4',
        titleEn: 'Patta / Chitta revenue records',
        titleTa: 'பட்டா / சிட்டா வருவாய்த் துறை ஆவணங்கள்',
        requiredConditionEn: 'Relevant Patta / Chitta revenue records for the agricultural land.',
        requiredConditionTa: 'விவசாய நிலத்திற்கான பட்டா / சிட்டா ஆவணங்கள்.',
        sourceLabelEn: 'Missing Information',
        sourceLabelTa: 'தகவல் இல்லை',
        suppliedValueEn: 'Not answered',
        suppliedValueTa: 'பதிலளிக்கப்படவில்லை',
        status: 'unverified',
        evidenceRequired: true,
        explanationEn: 'Please confirm whether you hold Patta / Chitta revenue records.',
        explanationTa: 'பட்டா / சிட்டா ஆவணங்கள் உள்ளதா என்பதைத் தெரிவிக்கவும்.',
        question: {
          questionId: 'patta_chitta',
          schemeId,
          criterionId: 'farmer-4',
          labelEn: 'Do you have the relevant Patta / Chitta revenue records for your agricultural land?',
          labelTa: 'உங்கள் விவசாய நிலத்திற்கான பட்டா / சிட்டா ஆவணங்கள் உள்ளனவா?',
          required: true,
          options: YES_NO_OPTIONS,
        },
      });
    }
  } else if (schemeId === 'cmchis' || schemeId === 'tn-cmchis') {
    // 1. Annual household income <= 1,20,000
    if (incomeRaw !== null && !Number.isNaN(incomeRaw) && incomeRaw > 0) {
      criteria.push({
        id: 'cmchis-1',
        titleEn: 'Annual household income limit',
        titleTa: 'குடும்ப ஆண்டு வருமான வரம்பு',
        requiredConditionEn: 'Annual household income below ₹1,20,000.',
        requiredConditionTa: 'குடும்ப ஆண்டு வருமானம் ₹1,20,000-க்குள் இருக்க வேண்டும்.',
        sourceLabelEn: 'Household / Citizen Profile',
        sourceLabelTa: 'குடும்ப / குடிமக்கள் சுயவிவரம்',
        suppliedValueEn: `₹${incomeRaw.toLocaleString()}`,
        suppliedValueTa: `₹${incomeRaw.toLocaleString()}`,
        status: incomeRaw <= 120000 ? 'matched' : 'not_matched',
        evidenceRequired: true,
        explanationEn:
          incomeRaw <= 120000
            ? `Reported income (₹${incomeRaw.toLocaleString()}) is within ₹1,20,000.`
            : `Reported income (₹${incomeRaw.toLocaleString()}) exceeds ₹1,20,000.`,
        explanationTa:
          incomeRaw <= 120000
            ? `குறிப்பிடப்பட்ட வருமானம் (₹${incomeRaw.toLocaleString()}) ₹1,20,000 வரம்பிற்குள் உள்ளது.`
            : `குறிப்பிடப்பட்ட வருமானம் (₹${incomeRaw.toLocaleString()}) ₹1,20,000 வரம்பை விட அதிகம்.`,
      });
    } else {
      criteria.push({
        id: 'cmchis-1',
        titleEn: 'Annual household income limit',
        titleTa: 'குடும்ப ஆண்டு வருமான வரம்பு',
        requiredConditionEn: 'Annual household income below ₹1,20,000.',
        requiredConditionTa: 'குடும்ப ஆண்டு வருமானம் ₹1,20,000-க்குள் இருக்க வேண்டும்.',
        sourceLabelEn: 'Missing Information',
        sourceLabelTa: 'தகவல் இல்லை',
        suppliedValueEn: 'Not provided',
        suppliedValueTa: 'வழங்கப்படவில்லை',
        status: 'unverified',
        evidenceRequired: true,
        explanationEn: 'Please provide your annual household income in Household Management or Profile.',
        explanationTa: 'குடும்ப ஆண்டு வருமானத்தைச் சுயவிவரத்தில் அல்லது குடும்ப மேலாண்மையில் உள்ளிடவும்.',
      });
    }

    // 2. Tamil Nadu residency
    criteria.push(evalTamilNaduResidency('cmchis-2'));

    // 3. Smart Family Ration Card
    const hasRationCard =
      householdProfile?.hasRationCard === true ||
      Boolean(householdProfile?.rationCardNumber?.trim()) ||
      schemeAnswers['has_ration_card'] === 'yes';
    const noRationCard =
      householdProfile?.hasRationCard === false || schemeAnswers['has_ration_card'] === 'no';

    criteria.push({
      id: 'cmchis-3',
      titleEn: 'Tamil Nadu Smart Family Ration Card',
      titleTa: 'தமிழ்நாடு ஸ்மார்ட் குடும்ப அட்டை',
      requiredConditionEn: 'Listed on a valid Tamil Nadu Smart Family Card.',
      requiredConditionTa: 'தமிழ்நாடு ஸ்மார்ட் குடும்ப அட்டையில் பெயர் இடம்பெற்றிருக்க வேண்டும்.',
      sourceLabelEn: hasRationCard || noRationCard ? 'Household Profile / Question' : 'Missing Information',
      sourceLabelTa: hasRationCard || noRationCard ? 'குடும்ப விவரம் / கேள்வி' : 'தகவல் இல்லை',
      suppliedValueEn: hasRationCard ? 'Yes (available)' : noRationCard ? 'No' : 'Not provided',
      suppliedValueTa: hasRationCard ? 'ஆம் (உள்ளது)' : noRationCard ? 'இல்லை' : 'வழங்கப்படவில்லை',
      status: hasRationCard ? 'matched' : noRationCard ? 'not_matched' : 'unverified',
      evidenceRequired: true,
      explanationEn: hasRationCard
        ? 'Ration card availability recorded (not government verified).'
        : noRationCard
          ? 'You indicated that no ration card is available.'
          : 'Please confirm whether your household has a Smart Ration Card.',
      explanationTa: hasRationCard
        ? 'குடும்ப அட்டை உள்ளதாகப் பதிவு செய்யப்பட்டுள்ளது.'
        : noRationCard
          ? 'குடும்ப அட்டை இல்லை என்று குறிப்பிட்டுள்ளீர்கள்.'
          : 'ஸ்மார்ட் குடும்ப அட்டை உள்ளதா என்பதைத் தெரிவிக்கவும்.',
      question: {
        questionId: 'has_ration_card',
        schemeId,
        criterionId: 'cmchis-3',
        labelEn: 'Does your household have a Tamil Nadu Smart Family Ration Card?',
        labelTa: 'உங்கள் குடும்பத்திடம் தமிழ்நாடு ஸ்மார்ட் குடும்ப அட்டை உள்ளதா?',
        required: true,
        options: YES_NO_OPTIONS,
      },
    });
  } else {
    // Deterministic, household-aware evaluation of scheme conditions across all schemes
    const scheme = schemesData.find((s) => s.schemeId === schemeId);
    const rawSourceConditions = scheme?.eligibilityEn || [];
    const rawConditions = rawSourceConditions.flatMap((c) =>
      c.includes(';')
        ? c.split(';').map((part) => part.trim()).filter(Boolean)
        : [c]
    );
    const allCondLower = rawConditions.join(' ').toLowerCase();

    const explicitNoDomicile =
      /\b(no\s+(?:domicile|residence)\s+(?:restriction|condition|test)|no\s+requirement\s+to\s+be\s+a\s+tamil\s+nadu\s+resident|no\s+tamil\s+nadu\s+residence|open\s+to\s+eligible\s+indian\s+citizens|available\s+nationally)\b/i.test(
        allCondLower
      );
    const isCentralWithoutStateRule =
      scheme?.jurisdictionLevel === 'CENTRAL' &&
      !/\b(tamil\s*nadu\s+(?:resident|domicile|nativity)|resident\s+of\s+tamil\s*nadu)\b/i.test(allCondLower);

    const requiresResidencyCheck = /\b(tamil\s*nadu|domicile|resident|nativity|native)\b/i.test(allCondLower);

    if (!explicitNoDomicile && !isCentralWithoutStateRule && requiresResidencyCheck) {
      criteria.push(evalTamilNaduResidency(`${schemeId}-tn`));
    }

    const rawIncome =
      citizenProfile?.annualIncome !== '' && citizenProfile?.annualIncome !== undefined
        ? Number(citizenProfile.annualIncome)
        : householdProfile?.annualIncome;
    const hasIncome = rawIncome !== undefined && rawIncome !== null && !Number.isNaN(Number(rawIncome)) && !citizenProfile?.isStep3Unknown;

    const rawAge =
      citizenProfile?.age !== '' && citizenProfile?.age !== undefined
        ? Number(citizenProfile.age)
        : undefined;
    const hasAge = rawAge !== undefined && !Number.isNaN(rawAge) && rawAge > 0 && !citizenProfile?.isStep1Unknown;

    const seenConditions = new Set<string>();
    rawConditions.forEach((cond, idx) => {
      const normCond = cond.trim().toLowerCase();
      if (!normCond || seenConditions.has(normCond)) return;
      seenConditions.add(normCond);

      const stmtCategory = classifyEligibilityStatement(cond);
      if (stmtCategory === 'APPLICATION_PROCEDURE') {
        separatedProceduralCount += 1;
        return;
      }
      if (stmtCategory === 'APPLICATION_DOCUMENT') {
        separatedDocumentCount += 1;
        return;
      }
      if (stmtCategory === 'INFORMATIONAL_DESCRIPTION') {
        return;
      }

      const isOptionalPreference = stmtCategory === 'OPTIONAL_PREFERENCE';
      const qId = `generic_cond_${idx + 1}`;
      const ans = schemeAnswers[qId];
      const condTa = translateEligibilityConditionToTa(cond, scheme?.eligibilityTa, idx);
      const lower = normCond;

      let autoStatus: CriterionStatus | null = null;
      let sourceEn = 'Citizen Profile';
      let sourceTa = 'குடிமகன் சுயவிவரம்';
      let suppliedEn = '';
      let suppliedTa = '';
      let explainEn = '';
      let explainTa = '';

      // 1. Explicit answer overrides or conflicts
      if (ans === 'no') {
        autoStatus = 'not_matched';
        sourceEn = 'Scheme Question Declaration';
        sourceTa = 'திட்டக் கேள்வி அறிவிப்பு';
        suppliedEn = 'No';
        suppliedTa = 'இல்லை';
        explainEn = 'You indicated this condition is not met.';
        explainTa = 'இந்த நிபந்தனை பொருந்தாது என்று குறிப்பிட்டுள்ளீர்கள்.';
      } else if (ans === 'unsure') {
        autoStatus = 'unverified';
        sourceEn = 'Scheme Question Declaration';
        sourceTa = 'திட்டக் கேள்வி அறிவிப்பு';
        suppliedEn = 'Not Sure';
        suppliedTa = 'தெரியவில்லை';
        explainEn = 'Marked as Not Sure; clarification or supporting document needed.';
        explainTa = 'தெரியவில்லை எனக் குறிக்கப்பட்டது; கூடுதல் தகவல் அல்லது ஆவணம் தேவை.';
      } else if (ans === 'yes') {
        autoStatus = 'matched';
        sourceEn = 'Scheme Question Declaration';
        sourceTa = 'திட்டக் கேள்வி அறிவிப்பு';
        suppliedEn = 'Yes';
        suppliedTa = 'ஆம்';
        explainEn = 'Based on your self-declared answer.';
        explainTa = 'நீங்கள் அளித்த பதிலின் அடிப்படையில்.';
      }

      // 1b. Universal / Open / No-Restriction / Indian Citizenship Conditions
      const hasProfileIdentity =
        Boolean(citizenProfile?.fullName?.trim()) || Object.keys(schemeAnswers).length > 0;
      if (
        autoStatus === null &&
        hasProfileIdentity &&
        (/\b(no\s+eligibility|no\s+income,\s*residence|serves\s+anyone|open\s+to\s+all|all\s+citizens|all\s+categories|no\s+age\s+limit|no\s+income\s+(?:limit|ceiling|test)|irrespective\s+of\s+income|citizen\s+of\s+india|indian\s+citizen)\b/i.test(lower) ||
          /\bpays\s+the\s+(?:menu\s+)?price\s+at\s+the\s+counter\b/i.test(lower))
      ) {
        autoStatus = 'matched';
        sourceEn = 'Scheme Open Eligibility';
        sourceTa = 'அனைவருக்கும் திறந்த தகுதி';
        suppliedEn = 'Open to all';
        suppliedTa = 'அனைவருக்கும் பொருந்தும்';
        explainEn = 'Open / unrestricted condition satisfied.';
        explainTa = 'அனைவருக்கும் பொருந்தும் நிபந்தனை பூர்த்தியாகிறது.';
      }

      // 2. Deterministic Income Threshold Evaluation
      if (autoStatus === null && /\b(income|earning|annual|lakh|rs\.?|₹)\b/i.test(lower)) {
        const lakhMatch = cond.match(/(\d+(?:\.\d+)?)\s*lakh/i);
        const rsMatch = cond.match(/(?:₹|rs\.?|inr)\s*([0-9,]{4,10})/i);
        let limit: number | null = null;
        if (lakhMatch) {
          limit = parseFloat(lakhMatch[1]) * 100000;
        } else if (rsMatch) {
          limit = parseInt(rsMatch[1].replace(/,/g, ''), 10);
          if (/per\s+month|monthly/i.test(lower) && limit < 100000) {
            limit = limit * 12;
          }
        }
        if (limit !== null && hasIncome) {
          const inc = Number(rawIncome);
          const ok = inc <= limit;
          autoStatus = ok ? 'matched' : 'not_matched';
          sourceEn = 'Income & Livelihood Profile';
          sourceTa = 'வருமான விவரம்';
          suppliedEn = `₹${inc.toLocaleString('en-IN')}/year`;
          suppliedTa = `₹${inc.toLocaleString('en-IN')}/ஆண்டு`;
          explainEn = ok
            ? `Annual income (₹${inc.toLocaleString('en-IN')}) is within the ₹${limit.toLocaleString('en-IN')} limit.`
            : `Annual income (₹${inc.toLocaleString('en-IN')}) exceeds the ₹${limit.toLocaleString('en-IN')} limit.`;
          explainTa = ok
            ? `ஆண்டு வருமானம் (₹${inc.toLocaleString('en-IN')}) ₹${limit.toLocaleString('en-IN')} வரம்பிற்குள் உள்ளது.`
            : `ஆண்டு வருமானம் (₹${inc.toLocaleString('en-IN')}) ₹${limit.toLocaleString('en-IN')} வரம்பை மீறுகிறது.`;
        }
      }

      // 3. Deterministic Age Evaluation (Applicant or Household Member)
      if (
        autoStatus === null &&
        /\b(age|aged|senior\s+citizen|\d{1,2}\s*(?:to|-|–|and)\s*\d{1,2}\s*years?|(?:above|minimum|at\s+least|>=|below|under|up\s+to|maximum|<=)\s*\d{1,2}\s*years?|\d{1,2}\s*years?\s*(?:and\s+above|or\s+above|\+|old))\b/i.test(
          lower
        )
      ) {
        const rangeMatch = cond.match(/(\d{1,2})\s*(?:to|-|–|and)\s*(\d{1,2})\s*years/i);
        const minMatch = cond.match(/(?:above|minimum|at\s+least|>=|aged|completed)\s*(\d{1,2})\s*years/i) || cond.match(/(\d{1,2})\s*years?\s*(?:and\s+above|or\s+above|\+)/i);
        const maxMatch = cond.match(/(?:below|under|up\s+to|maximum|<=)\s*(\d{1,2})\s*years/i);

        let minAge: number | null = rangeMatch ? parseInt(rangeMatch[1], 10) : minMatch ? parseInt(minMatch[1], 10) : null;
        let maxAge: number | null = rangeMatch ? parseInt(rangeMatch[2], 10) : maxMatch ? parseInt(maxMatch[1], 10) : null;
        if (minAge === null && /\bsenior\s+citizen\b/i.test(lower)) {
          minAge = 60;
        }

        if (minAge !== null || maxAge !== null) {
          const checkAge = (a: number) => (minAge === null || a >= minAge) && (maxAge === null || a <= maxAge);
          const isMemberEligible = /\b(member|parent|senior|child|daughter|son|dependent)\b/i.test(lower);
          const qualMember = isMemberEligible
            ? householdMembers.find((m) => typeof m.age === 'number' && checkAge(m.age))
            : undefined;

          if (hasAge) {
            const ok = checkAge(rawAge!);
            if (ok) {
              autoStatus = 'matched';
              suppliedEn = `${rawAge} years (Applicant)`;
              suppliedTa = `${rawAge} வயது (விண்ணப்பதாரர்)`;
              explainEn = `Applicant age (${rawAge}) satisfies the age requirement.`;
              explainTa = `விண்ணப்பதாரரின் வயது (${rawAge}) தகுதி வரம்பிற்குள் உள்ளது.`;
            } else if (qualMember) {
              autoStatus = 'matched';
              sourceEn = 'Household Member Profile';
              sourceTa = 'குடும்ப உறுப்பினர் விவரம்';
              suppliedEn = `${qualMember.age} years (${qualMember.name} · ${qualMember.relation})`;
              suppliedTa = `${qualMember.age} வயது (${qualMember.name})`;
              explainEn = `Satisfied by household member ${qualMember.name} (${qualMember.age} yrs).`;
              explainTa = `குடும்ப உறுப்பினர் ${qualMember.name} (${qualMember.age} வயது) மூலம் பொருந்துகிறது.`;
            } else {
              autoStatus = 'not_matched';
              suppliedEn = `${rawAge} years`;
              suppliedTa = `${rawAge} வயது`;
              explainEn = `Age (${rawAge}) does not meet the required range.`;
              explainTa = `வயது (${rawAge}) தேவையான வரம்பிற்குள் இல்லை.`;
            }
          }
        }
      }

      // 4. Deterministic Social Category & Minority Evaluation
      if (autoStatus === null && /\b(minority|notified\s+minority)\b/i.test(lower)) {
        if (citizenProfile?.isMinorityCommunity === true) {
          autoStatus = 'matched';
          sourceEn = 'Other Details Profile';
          sourceTa = 'பிற விவரங்கள்';
          suppliedEn = 'Minority community confirmed';
          suppliedTa = 'சிறுபான்மையினர் என உறுதிப்படுத்தப்பட்டது';
          explainEn = 'Minority community eligibility is satisfied.';
          explainTa = 'சிறுபான்மையினர் பிரிவு தகுதி பொருந்துகிறது.';
        } else if (citizenProfile?.isMinorityCommunity === false) {
          autoStatus = 'not_matched';
          sourceEn = 'Other Details Profile';
          sourceTa = 'பிற விவரங்கள்';
          suppliedEn = 'Not a minority community';
          suppliedTa = 'சிறுபான்மையினர் அல்ல';
          explainEn = 'This scheme is restricted to notified minority communities.';
          explainTa = 'இந்தத் திட்டம் சிறுபான்மையினருக்கு மட்டுமே.';
        }
      } else if (autoStatus === null && /\b(all\s+communit|all\s+categor|irrespective\s+of\s+(?:caste|communit))/i.test(lower)) {
        autoStatus = 'matched';
        sourceEn = 'Scheme Open Eligibility';
        sourceTa = 'அனைத்துப் பிரிவுகளுக்கும்';
        suppliedEn = 'All categories eligible';
        suppliedTa = 'அனைத்துப் பிரிவுகளும் தகுதியானவை';
        explainEn = 'Scheme is open to all social categories.';
        explainTa = 'இந்தத் திட்டம் அனைத்து சமூகப் பிரிவினருக்கும் பொருந்தும்.';
      } else if (autoStatus === null && /\b(sc|st|scheduled\s+caste|scheduled\s+tribe|adi\s+dravidar|mbc|bc|dnc|obc|backward\s+class|general|oc)\b/i.test(lower)) {
        const cat = citizenProfile?.socialCategory;
        if (cat && !citizenProfile?.isStep5Unknown) {
          const allowed: string[] = [];
          if (/\b(sc|scheduled\s+caste|adi\s+dravidar)\b/i.test(lower)) allowed.push('sc');
          if (/\b(st|scheduled\s+tribe)\b/i.test(lower)) allowed.push('st');
          if (/\b(mbc|most\s+backward)\b/i.test(lower)) allowed.push('mbc', 'mbc_dnc');
          if (/\b(bc|backward\s+class)\b/i.test(lower)) allowed.push('bc');
          if (/\b(dnc|denotified)\b/i.test(lower)) allowed.push('dnc', 'mbc_dnc');
          if (/\b(obc)\b/i.test(lower)) allowed.push('obc');
          if (/\b(general|oc)\b/i.test(lower)) allowed.push('general', 'oc');
          if (allowed.length > 0) {
            const ok = allowed.includes(cat.toLowerCase());
            autoStatus = ok ? 'matched' : 'not_matched';
            sourceEn = 'Social Category Profile';
            sourceTa = 'சமூகப் பிரிவு விவரம்';
            suppliedEn = cat.toUpperCase();
            suppliedTa = cat.toUpperCase();
            explainEn = ok
              ? `Social category (${cat.toUpperCase()}) matches the eligible category.`
              : `Social category (${cat.toUpperCase()}) is not in the eligible categories (${allowed.map((x) => x.toUpperCase()).join(', ')}).`;
            explainTa = ok
              ? `சமூகப் பிரிவு (${cat.toUpperCase()}) தகுதியான பிரிவுடன் பொருந்துகிறது.`
              : `சமூகப் பிரிவு (${cat.toUpperCase()}) இந்தத் திட்டப் பிரிவுடன் பொருந்தவில்லை.`;
          }
        }
      }

      // 5. Deterministic Gender / Women / Marital Status Evaluation
      if (autoStatus === null && /\b(widow|widowed|destitute\s+widow)\b/i.test(lower)) {
        if (citizenProfile?.gender === 'Male') {
          autoStatus = 'not_matched';
          suppliedEn = 'Male';
          suppliedTa = 'ஆண்';
          explainEn = 'This requirement applies to widows.';
          explainTa = 'இந்த நிபந்தனை விதவைப் பெண்களுக்கு மட்டுமே பொருந்தும்.';
        } else if (citizenProfile?.maritalStatus && !citizenProfile.isStep1Unknown) {
          const ok = citizenProfile.maritalStatus === 'widowed';
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = citizenProfile.maritalStatus;
          suppliedTa = citizenProfile.maritalStatus;
          explainEn = ok ? 'Widow status matches profile.' : 'This requirement applies to widows.';
          explainTa = ok ? 'விதவை நிலை பொருந்துகிறது.' : 'இந்த நிபந்தனை விதவைப் பெண்களுக்கு மட்டுமே பொருந்தும்.';
        }
      } else if (autoStatus === null && /\b(woman|women|female|girl|girls|daughter|pregnant|lactating|mother|bride)\b/i.test(lower)) {
        const g = citizenProfile?.gender;
        const hasFemaleMember = householdMembers.some((m) => m.gender === 'Female');
        if (g && !citizenProfile?.isStep1Unknown) {
          const isGirlMemberScheme = /\b(girl\s+child|daughter)\b/i.test(lower);
          const ok = g === 'Female' || (isGirlMemberScheme && hasFemaleMember);
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = g === 'Female' ? 'Female' : hasFemaleMember ? 'Female household member' : g;
          suppliedTa = g === 'Female' ? 'பெண்' : hasFemaleMember ? 'பெண் குடும்ப உறுப்பினர்' : g;
          explainEn = ok ? 'Gender requirement is satisfied.' : 'This requirement applies to female applicants/beneficiaries.';
          explainTa = ok ? 'பாலின நிபந்தனை பொருந்துகிறது.' : 'இந்த நிபந்தனை பெண் பயனாளிகளுக்கு மட்டுமே பொருந்தும்.';
        }
      }

      // 6. Deterministic Occupation / Farmer / Student Evaluation
      if (autoStatus === null && /\b(farmer|agriculturist|cultivator|small\s+and\s+marginal)\b/i.test(lower)) {
        const occ = citizenProfile?.occupationType;
        if (occ && !citizenProfile?.isStep2Unknown) {
          const allowsAgriLabour = /\b(agricultural\s+labou?r|landless\s+labou?r|farm\s+worker)\b/i.test(lower);
          const allowsStudent = /\b(student|studying|enrolled)\b/i.test(lower) && (occ === 'student' || citizenProfile?.isStudentEnrolled);
          const ok = occ === 'farmer' || (allowsAgriLabour && occ === 'agricultural_labour') || allowsStudent;
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = occ;
          suppliedTa = occ;
          explainEn = ok ? 'Occupation matches eligible category.' : `Occupation (${occ}) is not Farmer.`;
          explainTa = ok ? 'தொழில் தகுதியுடன் பொருந்துகிறது.' : `தொழில் (${occ}) விவசாயம் அல்ல.`;
        }
      } else if (autoStatus === null && /\b(first[\s-]?generation\s+graduate)\b/i.test(lower)) {
        if (citizenProfile?.isFirstGenerationGraduate === true) {
          autoStatus = 'matched';
          sourceEn = 'Education & Work Profile';
          sourceTa = 'கல்வி & தொழில் விவரம்';
          suppliedEn = 'First-generation graduate';
          suppliedTa = 'முதல் தலைமுறைப் பட்டதாரி';
          explainEn = 'First-generation graduate status confirmed in profile.';
          explainTa = 'முதல் தலைமுறைப் பட்டதாரி நிலை உறுதிப்படுத்தப்பட்டது.';
        } else if (citizenProfile?.isFirstGenerationGraduate === false) {
          autoStatus = 'not_matched';
          sourceEn = 'Education & Work Profile';
          sourceTa = 'கல்வி & தொழில் விவரம்';
          suppliedEn = 'Not first-generation graduate';
          suppliedTa = 'முதல் தலைமுறைப் பட்டதாரி அல்ல';
          explainEn = 'This scheme is restricted to first-generation graduates.';
          explainTa = 'இந்தத் திட்டம் முதல் தலைமுறைப் பட்டதாரிகளுக்கு மட்டுமே.';
        }
      } else if (autoStatus === null && /\b(hostel(?:ler)?)\b/i.test(lower)) {
        if (citizenProfile?.isHosteller === true) {
          autoStatus = 'matched';
          sourceEn = 'Education & Work Profile';
          sourceTa = 'கல்வி & தொழில் விவரம்';
          suppliedEn = 'Hosteller';
          suppliedTa = 'விடுதி மாணவர்';
          explainEn = 'Hosteller status matches requirement.';
          explainTa = 'விடுதி மாணவர் நிலை பொருந்துகிறது.';
        } else if (citizenProfile?.isHosteller === false) {
          autoStatus = 'not_matched';
          sourceEn = 'Education & Work Profile';
          sourceTa = 'கல்வி & தொழில் விவரம்';
          suppliedEn = 'Day scholar';
          suppliedTa = 'நாள்படிப்பு மாணவர்';
          explainEn = 'This requirement applies to hostellers.';
          explainTa = 'இந்த நிபந்தனை விடுதி மாணவர்களுக்கு மட்டுமே.';
        }
      } else if (autoStatus === null && /\b(government[\s-]?school|govt\.?\s+school)\b/i.test(lower)) {
        if (citizenProfile?.institutionType) {
          const ok = citizenProfile.institutionType === 'government';
          autoStatus = ok ? 'matched' : 'not_matched';
          sourceEn = 'Education & Work Profile';
          sourceTa = 'கல்வி & தொழில் விவரம்';
          suppliedEn = citizenProfile.institutionType;
          suppliedTa = citizenProfile.institutionType;
          explainEn = ok ? 'Government school attendance matches requirement.' : 'Applies to government-school students.';
          explainTa = ok ? 'அரசுப் பள்ளி மாணவர் நிலை பொருந்துகிறது.' : 'அரசுப் பள்ளி மாணவர்களுக்கு மட்டுமே.';
        }
      } else if (
        autoStatus === null &&
        /\b(student|enrolled|studying|school|college|higher\s+education|undergraduate|postgraduate|ug|pg|degree|diploma|iti|polytechnic|pre[\s-]?matric|post[\s-]?matric|professional\s+course)\b/i.test(
          lower
        )
      ) {
        const occ = citizenProfile?.occupationType;
        const isStudent = occ === 'student' || citizenProfile?.isStudentEnrolled;
        const studentMember = householdMembers.find((m) => (m.relation === 'Son' || m.relation === 'Daughter' || m.relation === 'Child') && m.age >= 5 && m.age <= 25);
        if (occ && !citizenProfile?.isStep2Unknown) {
          if (isStudent) {
            autoStatus = 'matched';
            suppliedEn = 'Student / Enrolled';
            suppliedTa = 'மாணவர் / கல்வி பயிலுபவர்';
            explainEn = 'Applicant is a student.';
            explainTa = 'விண்ணப்பதாரர் மாணவர்.';
          } else if (studentMember && /\b(child|daughter|son|ward|family|household)\b/i.test(lower)) {
            autoStatus = 'matched';
            suppliedEn = `Student member: ${studentMember.name}`;
            suppliedTa = `மாணவ உறுப்பினர்: ${studentMember.name}`;
            explainEn = `Household member ${studentMember.name} is a student.`;
            explainTa = `குடும்ப உறுப்பினர் ${studentMember.name} மாணவர்.`;
          } else {
            autoStatus = 'not_matched';
            suppliedEn = occ;
            suppliedTa = occ;
            explainEn = 'Requires student enrolment.';
            explainTa = 'மாணவர் சேர்க்கை தேவை.';
          }
        }
      }

      // 6b. Deterministic Non-Government / Specific Occupation Evaluation (applicant-only, never parent)
      if (
        autoStatus === null &&
        !/\b(parent|parents|father|mother|guardian)\b/i.test(lower) &&
        /\b(not\s+(?:a\s+)?government\s+(?:employee|servant)|non[\s-]?government|excluding\s+government|should\s+not\s+be\s+(?:a\s+)?government)\b/i.test(lower)
      ) {
        const occ = citizenProfile?.occupationType;
        if (occ && !citizenProfile?.isStep2Unknown) {
          const ok = occ !== 'government';
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = occ;
          suppliedTa = occ;
          explainEn = ok ? 'Applicant is not a government employee.' : 'Government employees are excluded.';
          explainTa = ok ? 'அரசு ஊழியர் அல்ல.' : 'அரசு ஊழியர்களுக்குத் தகுதி இல்லை.';
        }
      } else if (autoStatus === null && /\b(unemployed|jobless|seeking\s+employment)\b/i.test(lower)) {
        const occ = citizenProfile?.occupationType;
        if (occ && !citizenProfile?.isStep2Unknown) {
          const ok = occ === 'unemployed';
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = occ;
          suppliedTa = occ;
          explainEn = ok ? 'Occupation is Unemployed.' : `Occupation (${occ}) is not Unemployed.`;
          explainTa = ok ? 'வேலைவாய்ப்பற்றவர் நிலை பொருந்துகிறது.' : `தொழில் (${occ}) பொருந்தவில்லை.`;
        }
      } else if (autoStatus === null && /\b(agricultural\s+labou?r(?:er)?|farm\s+worker)\b/i.test(lower)) {
        const occ = citizenProfile?.occupationType;
        if (occ && !citizenProfile?.isStep2Unknown) {
          const ok = occ === 'agricultural_labour' || occ === 'farmer';
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = occ;
          suppliedTa = occ;
          explainEn = ok ? 'Agricultural occupation matches.' : `Occupation (${occ}) is not agricultural.`;
          explainTa = ok ? 'விவசாயத் தொழில் பொருந்துகிறது.' : `தொழில் (${occ}) விவசாயம் அல்ல.`;
        }
      }

      // 7. Deterministic Disability Evaluation
      if (autoStatus === null && /\b(disab|differently[\s-]?abled|handicapped|udid)\b/i.test(lower)) {
        if (citizenProfile && !citizenProfile.isStep5Unknown) {
          const ok = Boolean(citizenProfile.differentlyAbled);
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = ok ? 'Differently Abled' : 'No disability recorded';
          suppliedTa = ok ? 'மாற்றுத்திறனாளி' : 'இல்லை';
          explainEn = ok ? 'Disability criterion satisfied.' : 'Applies to persons with disability.';
          explainTa = ok ? 'மாற்றுத்திறனாளி நிபந்தனை பொருந்துகிறது.' : 'மாற்றுத்திறனாளிகளுக்கு மட்டுமே பொருந்தும்.';
        }
      }

      // 8. Deterministic BPL Evaluation
      if (autoStatus === null && /\b(bpl|below\s+poverty\s+line)\b/i.test(lower)) {
        if (citizenProfile && !citizenProfile.isStep3Unknown) {
          const ok = Boolean(citizenProfile.bplStatus);
          autoStatus = ok ? 'matched' : 'not_matched';
          suppliedEn = ok ? 'BPL Household' : 'Non-BPL';
          suppliedTa = ok ? 'வறுமைக் கோட்டிற்குக் கீழ்' : 'இல்லை';
          explainEn = ok ? 'BPL status confirmed in profile.' : 'Requires Below Poverty Line (BPL) status.';
          explainTa = ok ? 'வறுமைக் கோட்டிற்குக் கீழ் உள்ள குடும்பம்.' : 'வறுமைக் கோட்டிற்குக் கீழ் உள்ளவர்களுக்கு மட்டுமே.';
        }
      }

      // 9. Deterministic Tamil Nadu Residency / Domicile Evaluation
      if (autoStatus === null && /\b(tamil\s*nadu|domicile|resident|nativity)\b/i.test(lower)) {
        const stateStr = (householdProfile?.state || '').trim().toLowerCase();
        const districtStr = (householdProfile?.district || '').trim();
        if (stateStr.includes('tamil nadu') || (stateStr === '' && districtStr !== '')) {
          autoStatus = 'matched';
          sourceEn = 'Household Profile';
          sourceTa = 'குடும்ப சுயவிவரம்';
          suppliedEn = householdProfile?.state ? `${householdProfile.state}${districtStr ? `, ${districtStr}` : ''}` : `${districtStr}, Tamil Nadu`;
          suppliedTa = suppliedEn;
          explainEn = 'Tamil Nadu residency satisfied by your household address.';
          explainTa = 'குடும்ப முகவரியின் அடிப்படையில் தமிழ்நாடு குடியிருப்பு பொருந்துகிறது.';
        } else if (stateStr !== '' && !stateStr.includes('tamil nadu')) {
          autoStatus = 'not_matched';
          sourceEn = 'Household Profile';
          sourceTa = 'குடும்ப சுயவிவரம்';
          suppliedEn = householdProfile?.state || stateStr;
          suppliedTa = suppliedEn;
          explainEn = 'Household state is outside Tamil Nadu.';
          explainTa = 'குடும்ப மாநிலம் தமிழ்நாட்டிற்கு வெளியே உள்ளது.';
        }
      }

      // 10. Deterministic Bank Account Evaluation
      if (autoStatus === null && /\b(bank\s+account|passbook|ifsc|aadhaar[\s-]?seeded)\b/i.test(lower)) {
        if (citizenProfile && !citizenProfile.isStep5Unknown && citizenProfile.bankAccountLinked !== undefined) {
          const ok = Boolean(citizenProfile.bankAccountLinked);
          autoStatus = ok ? 'matched' : 'not_matched';
          sourceEn = 'Other Details Profile';
          sourceTa = 'பிற விவரங்கள்';
          suppliedEn = ok ? 'Bank account linked' : 'Not linked';
          suppliedTa = ok ? 'வங்கிக் கணக்கு இணைக்கப்பட்டுள்ளது' : 'இணைக்கப்படவில்லை';
          explainEn = ok ? 'Active bank account recorded in profile.' : 'Requires an active bank account.';
          explainTa = ok ? 'வங்கிக் கணக்கு விவரம் பதிவு செய்யப்பட்டுள்ளது.' : 'செயலில் உள்ள வங்கிக் கணக்கு தேவை.';
        }
      }

      // 11. Deterministic Ration / Family Card Evaluation
      if (autoStatus === null && /\b(ration\s+card|smart\s+card|family\s+card)\b/i.test(lower)) {
        const hasRc = householdProfile?.hasRationCard === true || Boolean(householdProfile?.rationCardNumber?.trim());
        const noRc = householdProfile?.hasRationCard === false;
        if (hasRc || noRc) {
          autoStatus = hasRc ? 'matched' : 'not_matched';
          sourceEn = 'Household Profile';
          sourceTa = 'குடும்ப சுயவிவரம்';
          suppliedEn = hasRc ? 'Ration card available' : 'No ration card';
          suppliedTa = hasRc ? 'குடும்ப அட்டை உள்ளது' : 'குடும்ப அட்டை இல்லை';
          explainEn = hasRc ? 'Smart Family Ration Card recorded in household profile.' : 'Requires a Smart Family Ration Card.';
          explainTa = hasRc ? 'குடும்ப அட்டை விவரம் பதிவு செய்யப்பட்டுள்ளது.' : 'ஸ்மார்ட் குடும்ப அட்டை தேவை.';
        }
      }

      // 12. Deterministic Landholding Evaluation
      if (autoStatus === null && /\b(acres?|hectares?|landholding|land\s+holding)\b/i.test(lower)) {
        const rawLand = citizenProfile?.landHoldingAcres;
        if (rawLand !== '' && rawLand !== undefined && !citizenProfile?.isStep3Unknown) {
          const acres = Number(rawLand);
          const acreMatch = cond.match(/(\d+(?:\.\d+)?)\s*acres?/i);
          const hectMatch = cond.match(/(\d+(?:\.\d+)?)\s*hectares?/i);
          const maxAcres = acreMatch ? parseFloat(acreMatch[1]) : hectMatch ? parseFloat(hectMatch[1]) * 2.47105 : null;
          if (!Number.isNaN(acres) && maxAcres !== null) {
            const ok = acres <= maxAcres;
            autoStatus = ok ? 'matched' : 'not_matched';
            sourceEn = 'Income & Livelihood Profile';
            sourceTa = 'வருமான விவரம்';
            suppliedEn = `${acres} acres`;
            suppliedTa = `${acres} ஏக்கர்`;
            explainEn = ok ? `Landholding (${acres} acres) is within the ${maxAcres.toFixed(1)}-acre limit.` : `Landholding (${acres} acres) exceeds the ${maxAcres.toFixed(1)}-acre limit.`;
            explainTa = ok ? `நில அளவு (${acres} ஏக்கர்) வரம்பிற்குள் உள்ளது.` : `நில அளவு (${acres} ஏக்கர்) வரம்பை மீறுகிறது.`;
          }
        }
      }

      // 13. Deterministic Rural / Urban Area Evaluation
      if (autoStatus === null && /\b(rural\s+area|rural\s+household|village\s+panchayat|gram\s+panchayat)\b/i.test(lower) && !/\burban\b/i.test(lower)) {
        if (householdProfile?.areaType) {
          const ok = householdProfile.areaType === 'rural';
          autoStatus = ok ? 'matched' : 'not_matched';
          sourceEn = 'Household Profile';
          sourceTa = 'குடும்ப சுயவிவரம்';
          suppliedEn = householdProfile.areaType;
          suppliedTa = householdProfile.areaType;
          explainEn = ok ? 'Household is in a rural area.' : 'This requirement applies to rural households.';
          explainTa = ok ? 'குடும்பம் கிராமப்புறப் பகுதியில் உள்ளது.' : 'இந்த நிபந்தனை கிராமப்புறக் குடும்பங்களுக்கு மட்டுமே.';
        }
      } else if (autoStatus === null && /\b(urban\s+area|municipality|municipal\s+corporation|town\s+panchayat)\b/i.test(lower) && !/\brural\b/i.test(lower)) {
        if (householdProfile?.areaType) {
          const ok = householdProfile.areaType === 'urban';
          autoStatus = ok ? 'matched' : 'not_matched';
          sourceEn = 'Household Profile';
          sourceTa = 'குடும்ப சுயவிவரம்';
          suppliedEn = householdProfile.areaType;
          suppliedTa = householdProfile.areaType;
          explainEn = ok ? 'Household is in an urban area.' : 'This requirement applies to urban households.';
          explainTa = ok ? 'குடும்பம் நகர்ப்புறப் பகுதியில் உள்ளது.' : 'இந்த நிபந்தனை நகர்ப்புறக் குடும்பங்களுக்கு மட்டுமே.';
        }
      }

      // 14. Deterministic Housing / Electricity / LPG / Aadhaar ID Evaluation
      if (autoStatus === null && /\b(houseless|homeless|kutcha\s+house|dilapidated\s+house|no\s+pucca\s+house)\b/i.test(lower)) {
        if (citizenProfile && !citizenProfile.isStep4Unknown && citizenProfile.roofType) {
          const ok = citizenProfile.roofType === 'kutcha' || citizenProfile.housingType === 'homeless';
          autoStatus = ok ? 'matched' : 'not_matched';
          sourceEn = 'Housing & Assets Profile';
          sourceTa = 'வீடு & சொத்து விவரம்';
          suppliedEn = `${citizenProfile.housingType || ''} (${citizenProfile.roofType})`.trim();
          suppliedTa = suppliedEn;
          explainEn = ok ? 'Housing vulnerability condition satisfied.' : 'Applies to houseless/kutcha-house households.';
          explainTa = ok ? 'வீட்டு நிலை நிபந்தனை பொருந்துகிறது.' : 'கூரை வீடு/வீடற்றவர்களுக்கு மட்டுமே பொருந்தும்.';
        }
      } else if (autoStatus === null && /\b(aadhaar\s+card|valid\s+aadhaar|aadhaar\s+number|possess\s+aadhaar)\b/i.test(lower)) {
        if (citizenProfile?.idDocType === 'aadhaar') {
          autoStatus = 'matched';
          sourceEn = 'Personal Identity Profile';
          sourceTa = 'அடையாள விவரம்';
          suppliedEn = 'Aadhaar selected';
          suppliedTa = 'ஆதார் தேர்வு செய்யப்பட்டது';
          explainEn = 'Aadhaar ID recorded in your citizen profile.';
          explainTa = 'உங்கள் சுயவிவரத்தில் ஆதார் அடையாளம் பதிவு செய்யப்பட்டுள்ளது.';
        }
      }

      const finalStatus: CriterionStatus = autoStatus ?? 'unverified';
      criteria.push({
        id: `${schemeId}-c-${idx + 1}`,
        titleEn: cond,
        titleTa: condTa,
        requiredConditionEn: cond,
        requiredConditionTa: condTa,
        sourceLabelEn: autoStatus ? sourceEn : 'Missing Information',
        sourceLabelTa: autoStatus ? sourceTa : 'தகவல் இல்லை',
        suppliedValueEn: autoStatus ? suppliedEn : 'Not answered',
        suppliedValueTa: autoStatus ? suppliedTa : 'பதிலளிக்கப்படவில்லை',
        status: finalStatus,
        mandatory: !isOptionalPreference,
        statementCategory: stmtCategory,
        explanationEn: autoStatus
          ? explainEn
          : isOptionalPreference
            ? 'Optional preference condition; does not block eligibility.'
            : 'Please answer this question to evaluate this criterion.',
        explanationTa: autoStatus
          ? explainTa
          : isOptionalPreference
            ? 'விருப்ப முன்னுரிமை நிபந்தனை; தகுதியைத் தடுக்காது.'
            : 'இந்த நிபந்தனையை மதிப்பிடப் பதிலளிக்கவும்.',
        question: {
          questionId: qId,
          schemeId,
          criterionId: `${schemeId}-c-${idx + 1}`,
          labelEn: `Do you meet this requirement: "${cond}"?`,
          labelTa: `இந்த நிபந்தனை உங்களுக்குப் பொருந்துமா: "${condTa}"?`,
          required: !isOptionalPreference,
          options: YES_NO_OPTIONS,
        },
      });
    });

    // Open-access / informational-only schemes for started profiles ONLY when explicitly open-access
    const isExplicitOpenAccess = /\b(no\s+eligibility|no\s+income,\s*residence|serves\s+anyone|open\s+to\s+all|all\s+citizens|all\s+categories|no\s+age\s+limit|no\s+income\s+(?:limit|ceiling|test)|irrespective\s+of\s+income)\b/i.test(
      allCondLower
    );
    if (
      criteria.length === 0 &&
      rawConditions.length > 0 &&
      (Boolean(citizenProfile?.fullName?.trim()) || Object.keys(schemeAnswers).length > 0)
    ) {
      if (isExplicitOpenAccess) {
        criteria.push({
          id: `${schemeId}-open`,
          titleEn: 'Open access / No restrictive eligibility',
          titleTa: 'அனைவருக்கும் திறந்த தகுதி',
          requiredConditionEn: rawConditions[0],
          requiredConditionTa: scheme?.eligibilityTa?.[0] || rawConditions[0],
          sourceLabelEn: 'Scheme Open Eligibility',
          sourceLabelTa: 'அனைவருக்கும் திறந்த தகுதி',
          suppliedValueEn: 'Open to all',
          suppliedValueTa: 'அனைவருக்கும் பொருந்தும்',
          status: 'matched',
          mandatory: true,
          explanationEn: 'This scheme is open without restrictive income, age, or category barriers.',
          explanationTa: 'இந்தத் திட்டம் வருமானம், வயது அல்லது பிரிவு வரம்பின்றி அனைவருக்கும் பொருந்தும்.',
        });
      } else {
        const cond = rawConditions[0];
        const condTa = scheme?.eligibilityTa?.[0] || cond;
        const ans = schemeAnswers['generic_cond_1'];
        criteria.push({
          id: `${schemeId}-c-1`,
          titleEn: cond.length > 72 ? `${cond.slice(0, 69)}...` : cond,
          titleTa: condTa.length > 72 ? `${condTa.slice(0, 69)}...` : condTa,
          requiredConditionEn: cond,
          requiredConditionTa: condTa,
          sourceLabelEn: ans ? 'Scheme Question Declaration' : 'Citizen Profile',
          sourceLabelTa: ans ? 'திட்டக் கேள்வி அறிவிப்பு' : 'குடிமகன் சுயவிவரம்',
          suppliedValueEn: ans === 'yes' ? 'Yes' : ans === 'no' ? 'No' : 'Verification needed',
          suppliedValueTa: ans === 'yes' ? 'ஆம்' : ans === 'no' ? 'இல்லை' : 'சரிபார்ப்பு தேவை',
          status: ans === 'yes' ? 'matched' : ans === 'no' ? 'not_matched' : 'unverified',
          mandatory: true,
          explanationEn: 'Please confirm whether you satisfy this scheme requirement.',
          explanationTa: 'இந்த நிபந்தனையை மதிப்பிடப் பதிலளிக்கவும்.',
          question: {
            questionId: 'generic_cond_1',
            schemeId,
            criterionId: `${schemeId}-c-1`,
            labelEn: `Do you meet this requirement: "${cond}"?`,
            labelTa: `இந்த நிபந்தனை உங்களுக்குப் பொருந்துமா: "${condTa}"?`,
            required: true,
            options: YES_NO_OPTIONS,
          },
        });
      }
    }
  }

  const matched = criteria.filter((c) => c.status === 'matched').length;
  const notMatched = criteria.filter((c) => c.status === 'not_matched' && c.mandatory !== false).length;
  const conflict = criteria.filter((c) => c.isConflict && c.mandatory !== false).length;
  const unverified = criteria.filter((c) => c.status === 'unverified' && !c.isConflict && c.mandatory !== false).length;

  // Deterministic precedence: Conflict -> Not Eligible -> Needs More Info -> Potentially Eligible
  let overallStatus: OverallEligibilityStatus = 'POTENTIALLY_ELIGIBLE';
  if (conflict > 0) {
    overallStatus = 'CONFLICTING_INFORMATION';
  } else if (notMatched > 0) {
    overallStatus = 'NOT_ELIGIBLE';
  } else if (unverified > 0) {
    overallStatus = 'NEEDS_MORE_INFORMATION';
  }

  const missingQuestions = criteria
    .filter((c) => c.status === 'unverified' && c.mandatory !== false && c.question)
    .map((c) => c.question!);

  return {
    schemeId,
    overallStatus,
    criteria,
    counts: {
      totalMandatory: criteria.filter((c) => c.mandatory !== false).length,
      matched,
      notMatched,
      unverified,
      conflict,
    },
    missingQuestions,
    separatedProceduralCount,
    separatedDocumentCount,
  };
}
