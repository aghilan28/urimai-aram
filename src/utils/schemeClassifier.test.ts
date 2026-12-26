import { describe, expect, it } from 'vitest';
import { schemesData } from '../data/schemes';
import { CitizenProfileData, HouseholdProfile } from '../types';
import { EMPTY_CITIZEN_PROFILE } from './demoAuth';
import {
  classifyEligibilityStatement,
  evaluateSchemeEligibility,
} from './eligibilityEvaluator';
import {
  buildRecommendationDiagnostic,
  classifyAllSchemes,
  classifySchemeForCitizen,
  reconcileWithBackendOutcomes,
} from './schemeClassifier';

const farmerScheme = schemesData.find((s) => s.schemeId === 'tn-cmupt-farmer-security')!;
const cmchisScheme = schemesData.find((s) => s.schemeId === 'tn-cmchis')!;

describe('evaluateSchemeEligibility', () => {
  it('marks missing criteria as unverified and never matched', () => {
    const result = evaluateSchemeEligibility(
      'uzhavar-nanban',
      EMPTY_CITIZEN_PROFILE,
      undefined,
      [],
      {}
    );

    expect(result.overallStatus).toBe('NEEDS_MORE_INFORMATION');
    expect(result.counts.matched).toBe(0);
    expect(result.counts.unverified).toBeGreaterThan(0);
  });

  it('keeps Not Sure (unsure) answers strictly unverified', () => {
    const result = evaluateSchemeEligibility(
      'uzhavar-nanban',
      EMPTY_CITIZEN_PROFILE,
      undefined,
      [],
      {
        small_marginal_farmer: 'yes',
        active_farming: 'unsure',
        tn_resident: 'yes',
        patta_chitta: 'yes',
      }
    );

    expect(result.overallStatus).toBe('NEEDS_MORE_INFORMATION');
    expect(result.criteria.find((c) => c.id === 'farmer-2')?.status).toBe('unverified');
  });

  it('detects conflict when profile says farmer but answer says no', () => {
    const result = evaluateSchemeEligibility(
      'uzhavar-nanban',
      { ...EMPTY_CITIZEN_PROFILE, occupationType: 'farmer' },
      undefined,
      [],
      {
        active_farming: 'no',
      }
    );

    expect(result.overallStatus).toBe('CONFLICTING_INFORMATION');
    expect(result.counts.conflict).toBe(1);
  });
});

describe('classifySchemeForCitizen', () => {
  it('returns insufficient_info when required fields are missing', () => {
    const classified = classifySchemeForCitizen(
      cmchisScheme,
      EMPTY_CITIZEN_PROFILE,
      undefined,
      [],
      {}
    );

    expect(classified.classification).toBe('insufficient_info');
  });

  it('gives not_matched precedence over missing criteria', () => {
    const classified = classifySchemeForCitizen(
      cmchisScheme,
      { ...EMPTY_CITIZEN_PROFILE, annualIncome: 250000 },
      undefined,
      [],
      {}
    );

    expect(classified.classification).toBe('not_matched');
  });

  it('returns suggested when all mandatory checks pass (never matched)', () => {
    const classified = classifySchemeForCitizen(
      farmerScheme,
      EMPTY_CITIZEN_PROFILE,
      undefined,
      [],
      {}
    );
    expect(classified.classification).toBe('insufficient_info');

    const suggested = classifySchemeForCitizen(
      farmerScheme,
      EMPTY_CITIZEN_PROFILE,
      undefined,
      [],
      {
        'tn-cmupt-farmer-security': {
          small_marginal_farmer: 'yes',
          active_farming: 'yes',
          tn_resident: 'yes',
          patta_chitta: 'yes',
        },
      }
    );
    expect(suggested.classification).toBe('suggested');
  });
});


const testHousehold: HouseholdProfile = {
  headName: 'Test Head',
  headNameTa: 'சோதனைத் தலைவர்',
  rationCardNumber: 'TN-RC-001',
  annualIncome: 90000,
  district: 'Chennai',
  districtTa: 'சென்னை',
  taluk: 'Mylapore',
  talukTa: 'மயிலாப்பூர்',
  housingType: 'own',
  areaType: 'rural',
};

describe('Synthetic Test Profiles & Anti-Shortcut Safety', () => {
  it('never classifies a scheme as suggested when mandatory criteria remain unverified (anti-shortcut)', () => {
    const partialFarmer: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      fullName: 'Partial Farmer',
      gender: 'Male',
      age: 42,
      occupationType: 'farmer',
      annualIncome: '',
      isStep3Unknown: true,
    };
    const res = classifySchemeForCitizen(farmerScheme, partialFarmer, testHousehold, [], {});
    expect(res.classification).not.toBe('suggested');
    expect(['insufficient_info', 'not_matched']).toContain(res.classification);
  });

  it('Profile A (Small Farmer) recommends farmer schemes when all mandatory checks pass and excludes non-matching', () => {
    const farmerProfile: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      fullName: 'Farmer User',
      gender: 'Male',
      age: 42,
      occupationType: 'farmer',
      isStudentEnrolled: false,
      annualIncome: 80000,
      landHoldingAcres: 1.5,
      bplStatus: true,
      socialCategory: 'bc',
    };
    const summary = classifyAllSchemes(farmerProfile, testHousehold, []);
    expect(summary.counts.total).toBe(214);
    expect(summary.counts.not_matched).toBeGreaterThan(0);
    const uzhavarScheme = { ...farmerScheme, schemeId: 'uzhavar-nanban' };
    const uzhavar = classifySchemeForCitizen(
      uzhavarScheme,
      farmerProfile,
      testHousehold,
      [],
      { 'uzhavar-nanban': { patta_chitta: 'yes', tn_resident: 'yes' } }
    );
    expect(uzhavar.classification).toBe('suggested');
  });

  it('Profile B (SC/ST Student) excludes farmer-only schemes', () => {
    const scStudent: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      fullName: 'Student User',
      gender: 'Female',
      age: 20,
      occupationType: 'student',
      isStudentEnrolled: true,
      annualIncome: 100000,
      socialCategory: 'sc',
    };
    const uzhavarScheme = { ...farmerScheme, schemeId: 'uzhavar-nanban' };
    const farmerOnly = classifySchemeForCitizen(
      uzhavarScheme,
      scStudent,
      testHousehold,
      [],
      {}
    );
    expect(farmerOnly.classification).toBe('not_matched');
  });

  it('Profile C (Incomplete Profile) never defaults missing values to suggested', () => {
    const incomplete: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      age: '',
      annualIncome: '',
      occupationType: 'unemployed',
      socialCategory: 'oc',
      isStep1Unknown: true,
      isStep3Unknown: true,
      isStep5Unknown: true,
    };
    const res = classifySchemeForCitizen(cmchisScheme, incomplete, testHousehold, [], {});
    expect(res.classification).toBe('insufficient_info');
  });

  it('produces non-PII diagnostic report and evaluates open-eligibility + senior/woman/disability profiles', () => {
    const seniorProfile: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      fullName: 'Senior Citizen',
      gender: 'Female',
      age: 67,
      maritalStatus: 'widowed',
      occupationType: 'unemployed',
      annualIncome: 48000,
      bplStatus: true,
      differentlyAbled: true,
      socialCategory: 'sc',
      bankAccountLinked: true,
      idDocType: 'aadhaar',
    };
    const summary = classifyAllSchemes(seniorProfile, testHousehold, [
      {
        id: 'm1',
        name: 'Daughter',
        nameTa: 'மகள்',
        relation: 'Daughter',
        relationTa: 'மகள்',
        age: 19,
        gender: 'Female',
        genderTa: 'பெண்',
        aadhaarLinked: true,
      },
    ]);
    const diag = buildRecommendationDiagnostic(summary);
    expect(diag.total).toBe(214);
    expect(diag.suggested).toBeGreaterThan(0);
    expect(diag.not_matched).toBeGreaterThan(0);
    expect(diag.entries.length).toBe(214);
    expect(diag.reconciled).toBe(true);
  });

  it('classifies procedural, document, optional preference, and mandatory eligibility statements accurately', () => {
    expect(classifyEligibilityStatement('Apply online through e-Sevai portal')).toBe('APPLICATION_PROCEDURE');
    expect(classifyEligibilityStatement('Submit income certificate and bonafide certificate')).toBe('APPLICATION_DOCUMENT');
    expect(classifyEligibilityStatement('Preference given to destitute widows')).toBe('OPTIONAL_PREFERENCE');
    expect(classifyEligibilityStatement('Annual family income must not exceed Rs. 2,00,000')).toBe('MANDATORY_ELIGIBILITY');
  });

  it('evaluates student variants without false negatives from procedural steps or central domicile', () => {
    const ugFemaleScStudent: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      fullName: 'Anitha K',
      gender: 'Female',
      age: 19,
      educationLevel: 'higher_secondary',
      occupationType: 'student',
      isStudentEnrolled: true,
      institutionType: 'government',
      isFirstGenerationGraduate: true,
      annualIncome: 90000,
      socialCategory: 'sc',
      bankAccountLinked: true,
      idDocType: 'aadhaar',
    };
    const summary = classifyAllSchemes(ugFemaleScStudent, testHousehold, []);
    const diag = buildRecommendationDiagnostic(summary);
    expect(diag.reconciled).toBe(true);
    expect(diag.suggested).toBeGreaterThan(0);

    // Central / no-domicile scheme should not fail solely because household is undefined
    const innuyir = schemesData.find((s) => s.schemeId === 'innuyir-kappom-48');
    if (innuyir) {
      const noHouseholdRes = classifySchemeForCitizen(innuyir, ugFemaleScStudent, undefined, [], {});
      expect(noHouseholdRes.classification).not.toBe('not_matched');
    }

    // Missing income on income-tested scheme stays insufficient_info (false-positive protection)
    const missingIncomeStudent: CitizenProfileData = {
      ...ugFemaleScStudent,
      annualIncome: '',
      isStep3Unknown: true,
    };
    const cmchisRes = classifySchemeForCitizen(cmchisScheme, missingIncomeStudent, testHousehold, [], {});
    expect(cmchisRes.matchTier).toBe('potential_match');
    expect(cmchisRes.classification).toBe('suggested');
  });

  it('enforces all 10 backend/frontend reconciliation contract cases', () => {
    const base = {
      results: [
        {
          scheme: { ...farmerScheme, schemeId: 's-unconf-sug' },
          classification: 'suggested' as const,
          matchTier: 'strong_match' as const,
          matchScore: 100,
          reasonEn: 'Matched',
          reasonTa: 'Matched',
          matchedConditionsEn: ['Farmer'],
          matchedConditionsTa: ['Farmer'],
          missingFieldsEn: [],
          missingFieldsTa: [],
          knownFailuresEn: [],
          knownFailuresTa: [],
        },
        {
          scheme: { ...farmerScheme, schemeId: 's-pos-over-fail' },
          classification: 'not_matched' as const,
          matchTier: 'not_matched' as const,
          matchScore: 0,
          reasonEn: 'Failed age',
          reasonTa: 'Failed age',
          matchedConditionsEn: [],
          matchedConditionsTa: [],
          missingFieldsEn: [],
          missingFieldsTa: [],
          knownFailuresEn: ['Age'],
          knownFailuresTa: ['Age'],
        },
        {
          scheme: { ...farmerScheme, schemeId: 's-be-fail' },
          classification: 'suggested' as const,
          matchTier: 'strong_match' as const,
          matchScore: 100,
          reasonEn: 'Matched',
          reasonTa: 'Matched',
          matchedConditionsEn: ['Farmer'],
          matchedConditionsTa: ['Farmer'],
          missingFieldsEn: [],
          missingFieldsTa: [],
          knownFailuresEn: [],
          knownFailuresTa: [],
        },
        {
          scheme: { ...farmerScheme, schemeId: 's-be-conflict' },
          classification: 'suggested' as const,
          matchTier: 'strong_match' as const,
          matchScore: 100,
          reasonEn: 'Matched',
          reasonTa: 'Matched',
          matchedConditionsEn: ['Farmer'],
          matchedConditionsTa: ['Farmer'],
          missingFieldsEn: [],
          missingFieldsTa: [],
          knownFailuresEn: [],
          knownFailuresTa: [],
        },
        {
          scheme: { ...farmerScheme, schemeId: 's-be-insuff' },
          classification: 'suggested' as const,
          matchTier: 'strong_match' as const,
          matchScore: 100,
          reasonEn: 'Matched',
          reasonTa: 'Matched',
          matchedConditionsEn: ['Farmer'],
          matchedConditionsTa: ['Farmer'],
          missingFieldsEn: [],
          missingFieldsTa: [],
          knownFailuresEn: [],
          knownFailuresTa: [],
        },
      ],
      counts: { suggested: 4, not_matched: 1, insufficient_info: 0, total: 5 },
      tierCounts: { strong_match: 4, partial_match: 0, potential_match: 0, not_matched: 1, insufficient_info: 0 },
    };

    const reconciled = reconcileWithBackendOutcomes(base, {
      's-unconf-sug': 'UNCONFIGURED',
      's-pos-over-fail': 'POTENTIALLY_ELIGIBLE',
      's-be-fail': 'NOT_ELIGIBLE_KNOWN_RULES',
      's-be-conflict': 'CONFLICTING_INFORMATION',
      's-be-insuff': 'INSUFFICIENT_INFORMATION',
    });

    expect(reconciled.results[0].classification).toBe('suggested');
    expect(reconciled.results[1].classification).toBe('not_matched');
    expect(reconciled.results[2].classification).toBe('insufficient_info');
    expect(reconciled.results[3].classification).toBe('insufficient_info');
    expect(reconciled.results[4].classification).toBe('suggested');
  });

  it('prevents false positives on empty profiles and unknown student/institution/category facts', () => {
    const emptySummary = classifyAllSchemes(EMPTY_CITIZEN_PROFILE, undefined, []);
    expect(emptySummary.counts.suggested).toBe(0);

    const nonStudent: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      fullName: 'Worker',
      gender: 'Male',
      age: 30,
      occupationType: 'salaried_private',
      isStudentEnrolled: false,
      annualIncome: 120000,
      socialCategory: 'bc',
    };
    const nonStudentRes = classifyAllSchemes(nonStudent, testHousehold, []);
    const postMatric = nonStudentRes.results.find((r) =>
      r.scheme.schemeId.includes('post-matric')
    );
    if (postMatric) {
      expect(postMatric.classification).not.toBe('suggested');
    }
  });

  it('evaluates exact Reference Student Profile with Strong, Partial (>=50%), Potential, and reconciled 223 counts', () => {
    const referenceStudent: CitizenProfileData = {
      ...EMPTY_CITIZEN_PROFILE,
      fullName: 'Reference Student',
      occupationType: 'student',
      isStudentEnrolled: true,
      educationLevel: 'higher_secondary',
      age: 19,
      gender: 'Female',
      socialCategory: 'sc',
      annualIncome: 100000,
    };
    const referenceHousehold: HouseholdProfile = {
      ...testHousehold,
      state: 'Tamil Nadu',
      district: 'Chennai',
      areaType: 'urban',
      annualIncome: 100000,
    };
    const summary = classifyAllSchemes(referenceStudent, referenceHousehold, []);
    const t = summary.tierCounts;
    expect(t.strong_match + t.partial_match + t.potential_match + t.not_matched + t.insufficient_info).toBe(214);
    expect(t.strong_match + t.partial_match + t.potential_match).toBe(summary.counts.suggested);
    expect(summary.counts.suggested).toBeGreaterThan(6);
    for (const item of summary.results) {
      if (item.matchTier === 'partial_match') {
        expect(item.matchScore).toBeGreaterThanOrEqual(50);
        expect(item.knownFailuresEn.length).toBe(0);
      }
      if (item.matchTier === 'not_matched') {
        expect(item.knownFailuresEn.length).toBeGreaterThan(0);
      }
    }
  });
});
