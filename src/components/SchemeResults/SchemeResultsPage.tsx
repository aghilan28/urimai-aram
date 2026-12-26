import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  GraduationCap,
  HeartPulse,
  Home,
  Info,
  Sparkles,
  Sprout,
  Users,
  XCircle,
} from 'lucide-react';
import {
  CitizenProfileData,
  HouseholdMember,
  HouseholdProfile,
  Language,
  SchemeCategory,
} from '../../types';
import {
  classifyAllSchemes,
  DiscoveryClassification,
  MatchTier,
  reconcileWithBackendOutcomes,
} from '../../utils/schemeClassifier';
import { getCompactSchemeTitle } from '../../utils/schemeCatalog';
import { apiConfig } from '../../services/api/config';
import {
  clearAuthToken,
  DynamicEligibilityQuestion,
  ensureBackendAuth,
  fetchHouseholdEligibilityHub,
  fetchRecommendations,
  HouseholdEligibilityHubResponse,
  HouseholdHubMemberScheme,
  listMyDocuments,
  submitMemberSchemeAnswer,
} from '../../services/api/backendApi';
import { ApiError } from '../../services/api/errors';
import { DashboardHeader } from '../Dashboard/DashboardHeader';

export interface SchemeResultsPageProps {
  currentLang: Language;
  householdProfile?: HouseholdProfile;
  householdMembers?: HouseholdMember[];
  citizenProfile?: CitizenProfileData;
  selectedInterests?: string[];
  onNavigateBack: () => void;
  onNavigateHome: () => void;
  onNavigateToHousehold: () => void;
  onNavigateToScheme: (schemeId: string) => void;
  onModifySearch: () => void;
  onViewDetailedResults: () => void;
  onOpenLanguage: () => void;
}

export const SchemeResultsPage: React.FC<SchemeResultsPageProps> = ({
  currentLang,
  householdProfile,
  householdMembers = [],
  citizenProfile,
  onNavigateBack,
  onNavigateHome,
  onNavigateToHousehold,
  onNavigateToScheme,
  onOpenLanguage,
}) => {
  const isTamil = currentLang === 'ta';
  const [activeClassification, setActiveClassification] = useState<'all' | DiscoveryClassification>('all');
  const [activeCategory, setActiveCategory] = useState<SchemeCategory>('all');
  const [viewMode, setViewMode] = useState<'individual' | 'household_hub'>('individual');
  const [docFacts, setDocFacts] = useState<Partial<CitizenProfileData>>({});
  const [backendOutcomes, setBackendOutcomes] = useState<Record<string, string>>({});
  const [householdHub, setHouseholdHub] = useState<HouseholdEligibilityHubResponse | null>(null);
  const [selectedHubMemberIds, setSelectedHubMemberIds] = useState<string[]>([]);
  const [isMemberDropdownOpen, setIsMemberDropdownOpen] = useState(false);
  const [activeQuestionScheme, setActiveQuestionScheme] = useState<HouseholdHubMemberScheme | null>(null);
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});
  const [submittingAnswers, setSubmittingAnswers] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState<string | null>(null);

  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    const id = requestAnimationFrame(() => setVisibleCount(300));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!apiConfig.baseUrl) return;

    const withAutoReauth = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
      try {
        await ensureBackendAuth(citizenProfile?.phoneNumber, citizenProfile?.fullName);
        return await fn();
      } catch (err) {
        const is401 =
          err instanceof ApiError && (err.status === 401 || err.code === 'UNAUTHORIZED');
        if (is401) {
          clearAuthToken();
          const refreshed = await ensureBackendAuth(
            citizenProfile?.phoneNumber,
            citizenProfile?.fullName
          );
          if (refreshed) {
            try {
              return await fn();
            } catch {
              return null;
            }
          }
        }
        return null;
      }
    };

    withAutoReauth(() => listMyDocuments()).then((docs) => {
      if (cancelled || !Array.isArray(docs)) return;
      const patch: Partial<CitizenProfileData> = {};
      for (const d of docs) {
        const validation = (d.validation_results_json as Record<string, unknown>) || {};
        const discrepancies = (validation.profile_discrepancies as unknown[]) || [];
        if (d.processing_status !== 'verified' || validation.is_valid_format !== true || discrepancies.length > 0) {
          continue;
        }
        const fields = (d.extracted_fields_json as Record<string, unknown>) || {};
        if (fields.annual_income !== undefined && !patch.annualIncome) {
          patch.annualIncome = String(fields.annual_income);
        }
        if (fields.dob && !patch.dob) {
          patch.dob = String(fields.dob);
        }
        if (fields.computed_age !== undefined && !patch.age) {
          patch.age = String(fields.computed_age);
        }
        if (fields.community_category && !patch.socialCategory) {
          patch.socialCategory = String(fields.community_category) as CitizenProfileData['socialCategory'];
        }
        if (fields.land_extent !== undefined && !patch.landHoldingAcres) {
          patch.landHoldingAcres = String(fields.land_extent);
        }
      }
      if (Object.keys(patch).length > 0) {
        setDocFacts(patch);
      }
    });

    const validUuidHouseholdId =
      householdProfile?.householdId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        householdProfile.householdId
      )
        ? householdProfile.householdId
        : undefined;

    withAutoReauth(() => fetchRecommendations(validUuidHouseholdId)).then((res) => {
      if (cancelled || !Array.isArray(res?.items)) return;
      const map: Record<string, string> = {};
      for (const item of res.items) {
        if (item.scheme_id && item.overall_outcome) {
          map[String(item.scheme_id)] = String(item.overall_outcome);
        }
      }
      setBackendOutcomes(map);
    });

    if (validUuidHouseholdId) {
      withAutoReauth(() => fetchHouseholdEligibilityHub(validUuidHouseholdId)).then((hub) => {
        if (!cancelled && hub) {
          setHouseholdHub(hub);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [
    householdProfile?.householdId,
    citizenProfile?.phoneNumber,
    citizenProfile?.fullName,
    citizenProfile?.annualIncome,
    citizenProfile?.occupationType,
    citizenProfile?.socialCategory,
    householdMembers.length,
  ]);

  const enrichedProfile = useMemo(() => {
    if (!citizenProfile && Object.keys(docFacts).length === 0) return undefined;
    return {
      ...(citizenProfile || ({} as CitizenProfileData)),
      ...(citizenProfile?.annualIncome ? {} : docFacts.annualIncome ? { annualIncome: docFacts.annualIncome } : {}),
      ...(citizenProfile?.dob ? {} : docFacts.dob ? { dob: docFacts.dob } : {}),
      ...(citizenProfile?.age ? {} : docFacts.age ? { age: docFacts.age } : {}),
      ...(citizenProfile?.socialCategory ? {} : docFacts.socialCategory ? { socialCategory: docFacts.socialCategory } : {}),
      ...(citizenProfile?.landHoldingAcres ? {} : docFacts.landHoldingAcres ? { landHoldingAcres: docFacts.landHoldingAcres } : {}),
    };
  }, [citizenProfile, docFacts]);

  const householdDisplayName =
    householdProfile?.householdName ||
    householdProfile?.headName ||
    (isTamil ? 'இணைக்கப்படவில்லை' : 'Not Linked');

  // Centralized 3-category classification summary (reconciled with authoritative backend outcomes)
  const summary = useMemo(() => {
    const base = classifyAllSchemes(enrichedProfile, householdProfile, householdMembers);
    return reconcileWithBackendOutcomes(base, backendOutcomes);
  }, [enrichedProfile, householdProfile, householdMembers, backendOutcomes]);

  // Household Hub member list (prefers backend hub members, falls back to local householdMembers + self)
  const hubMembersList = useMemo(() => {
    if (householdHub?.members && householdHub.members.length > 0) {
      return householdHub.members.map((m) => ({
        id: m.id,
        name: m.name,
        relation: m.relationship,
        age: m.age,
        gender: m.gender,
        individualIncome: m.individual_income ?? undefined,
      }));
    }
    if (householdMembers.length > 0) {
      return householdMembers.map((m) => ({
        id: m.id,
        name: m.name,
        relation: m.relation,
        age: m.age,
        gender: m.gender,
        individualIncome: m.individualIncome,
        socialCategory: m.socialCategory,
      }));
    }
    return [
      {
        id: 'self',
        name: enrichedProfile?.fullName || (isTamil ? 'நீங்கள்' : 'Self'),
        relation: isTamil ? 'சுயம்' : 'Self',
        age: enrichedProfile?.age || 25,
        gender: enrichedProfile?.gender || 'Other',
        individualIncome: enrichedProfile?.annualIncome,
        socialCategory: enrichedProfile?.socialCategory,
        occupation: enrichedProfile?.occupationType,
      },
    ];
  }, [householdHub?.members, householdMembers, enrichedProfile, isTamil]);

  // Evaluate each household member (reconciled with backend hub outcomes when available)
  const hubMemberEvaluations = useMemo(() => {
    const backendByMember: Record<string, Record<string, string>> = {};
    const hubQuestionByMemberScheme: Record<string, HouseholdHubMemberScheme> = {};
    if (householdHub?.individual_priority_schemes) {
      for (const item of householdHub.individual_priority_schemes) {
        backendByMember[item.member_id] = backendByMember[item.member_id] || {};
        backendByMember[item.member_id][item.scheme_id] = item.overall_outcome;
        hubQuestionByMemberScheme[`${item.member_id}::${item.scheme_id}`] = item;
      }
    }

    return hubMembersList.map((member) => {
      const rel = (member.relation || '').trim().toLowerCase();
      const isSelf =
        hubMembersList.length === 1 ||
        rel === 'self' ||
        rel === 'head' ||
        (enrichedProfile?.fullName &&
          member.name.trim().toLowerCase() === enrichedProfile.fullName.trim().toLowerCase());
      const memberProfile = (isSelf && enrichedProfile
        ? enrichedProfile
        : {
            fullName: member.name,
            age: member.age,
            gender: (member.gender as CitizenProfileData['gender']) || 'Other',
            annualIncome: member.individualIncome ?? householdProfile?.annualIncome,
            socialCategory: (member as { socialCategory?: CitizenProfileData['socialCategory'] }).socialCategory || enrichedProfile?.socialCategory,
          }) as CitizenProfileData;
      const base = classifyAllSchemes(memberProfile, householdProfile, householdMembers);
      const memberOutcomes =
        isSelf && hubMembersList.length === 1
          ? backendOutcomes
          : backendByMember[member.id] || {};
      const reconciled = reconcileWithBackendOutcomes(base, memberOutcomes);
      const bySchemeId = new Map(reconciled.results.map((r) => [r.scheme.schemeId, r]));
      return {
        member,
        summary: reconciled,
        bySchemeId,
        hubQuestionByScheme: hubQuestionByMemberScheme,
      };
    });
  }, [hubMembersList, householdHub?.individual_priority_schemes, enrichedProfile, householdProfile, householdMembers]);

  // Active summary for either My Schemes or Household Hub (All Members or specific member)
  const activeDisplaySummary = useMemo(() => {
    if (viewMode === 'individual') {
      return {
        counts: summary.counts,
        results: summary.results.map((r) => ({
          ...r,
          eligibleMemberNames: [] as string[],
          totalMembersCount: 1,
          hubItem: undefined as HouseholdHubMemberScheme | undefined,
        })),
      };
    }

    const activeEvaluations =
      selectedHubMemberIds.length > 0
        ? hubMemberEvaluations.filter((m) => selectedHubMemberIds.includes(m.member.id))
        : hubMemberEvaluations;

    if (activeEvaluations.length === 1 && selectedHubMemberIds.length === 1) {
      const found = activeEvaluations[0];
      return {
        counts: found.summary.counts,
        results: found.summary.results.map((r) => ({
          ...r,
          eligibleMemberNames: r.classification === 'suggested' ? [found.member.name] : [],
          totalMembersCount: 1,
          hubItem: found.hubQuestionByScheme[`${found.member.id}::${r.scheme.schemeId}`],
        })),
      };
    }

    // Multi-Member / All Members Household Aggregation:
    // - All selected members eligible -> Strong Match (suggested)
    // - 1+ selected members eligible -> Suggested (Partial/Member Match with member count & names)
    // - 0 eligible & 1+ insufficient_info -> insufficient_info
    // - All not_matched -> not_matched
    const totalMembers = activeEvaluations.length || 1;
    const baseSchemes = summary.results;
    const aggregated = baseSchemes.map((baseItem) => {
      const eligibleNames: string[] = [];
      let anyInsufficient = false;
      let firstHubQuestionItem: HouseholdHubMemberScheme | undefined;

      for (const mEval of activeEvaluations) {
        const mItem = mEval.bySchemeId.get(baseItem.scheme.schemeId);
        if (!mItem) continue;
        if (mItem.classification === 'suggested') {
          eligibleNames.push(mEval.member.name);
        } else if (mItem.classification === 'insufficient_info') {
          anyInsufficient = true;
        }
        const qItem = mEval.hubQuestionByScheme[`${mEval.member.id}::${baseItem.scheme.schemeId}`];
        if (!firstHubQuestionItem && qItem?.missing_questions && qItem.missing_questions.length > 0) {
          firstHubQuestionItem = qItem;
        }
      }

      const eligibleCount = eligibleNames.length;
      const classification: DiscoveryClassification =
        eligibleCount > 0
          ? 'suggested'
          : anyInsufficient
          ? 'insufficient_info'
          : 'not_matched';

      const matchTier: MatchTier =
        eligibleCount === totalMembers && eligibleCount > 0
          ? 'strong_match'
          : eligibleCount > 0
          ? 'partial_match'
          : anyInsufficient
          ? 'potential_match'
          : 'not_matched';

      const matchScore =
        matchTier === 'strong_match'
          ? 100
          : matchTier === 'partial_match'
          ? Math.round((eligibleCount / totalMembers) * 100)
          : baseItem.matchScore;

      return {
        ...baseItem,
        classification,
        matchTier,
        matchScore,
        eligibleMemberNames: eligibleNames,
        totalMembersCount: totalMembers,
        hubItem: firstHubQuestionItem,
      };
    });

    const orderRank: Record<DiscoveryClassification, number> = {
      suggested: 0,
      insufficient_info: 1,
      not_matched: 2,
    };
    const tierRank: Record<MatchTier, number> = {
      strong_match: 0,
      partial_match: 1,
      potential_match: 2,
      insufficient_info: 3,
      not_matched: 4,
    };
    aggregated.sort((a, b) => {
      const cDiff = orderRank[a.classification] - orderRank[b.classification];
      if (cDiff !== 0) return cDiff;
      const tDiff = (tierRank[a.matchTier] ?? 5) - (tierRank[b.matchTier] ?? 5);
      if (tDiff !== 0) return tDiff;
      const aLow = a.scheme.documentsEn.length === 0 ? 1 : 0;
      const bLow = b.scheme.documentsEn.length === 0 ? 1 : 0;
      return aLow - bLow;
    });

    const counts = {
      suggested: aggregated.filter((a) => a.classification === 'suggested').length,
      insufficient_info: aggregated.filter((a) => a.classification === 'insufficient_info').length,
      not_matched: aggregated.filter((a) => a.classification === 'not_matched').length,
    };

    return { counts, results: aggregated };
  }, [viewMode, summary, selectedHubMemberIds, hubMemberEvaluations]);

  const filteredItems = useMemo(() => {
    return activeDisplaySummary.results
      .filter((item) => {
        if (activeClassification !== 'all' && item.classification !== activeClassification) return false;
        if (activeCategory !== 'all' && item.scheme.category !== activeCategory) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.classification !== b.classification) return 0;
        const aLow = a.scheme.documentsEn.length === 0 ? 1 : 0;
        const bLow = b.scheme.documentsEn.length === 0 ? 1 : 0;
        return aLow - bLow;
      });
  }, [activeDisplaySummary.results, activeClassification, activeCategory]);

  const categories: { id: SchemeCategory; labelEn: string; labelTa: string }[] = [
    { id: 'all', labelEn: 'All', labelTa: 'அனைத்தும்' },
    { id: 'health', labelEn: 'Health', labelTa: 'மருத்துவம்' },
    { id: 'agriculture', labelEn: 'Agriculture', labelTa: 'வேளாண்மை' },
    { id: 'education', labelEn: 'Education', labelTa: 'கல்வி' },
    { id: 'housing', labelEn: 'Housing', labelTa: 'வீட்டுவசதி' },
    { id: 'social', labelEn: 'Social', labelTa: 'சமூக நலம்' },
  ];

  const renderCategoryIcon = (category: SchemeCategory) => {
    switch (category) {
      case 'agriculture':
        return <Sprout className="w-5 h-5" />;
      case 'health':
        return <HeartPulse className="w-5 h-5" />;
      case 'education':
        return <GraduationCap className="w-5 h-5" />;
      case 'housing':
        return <Home className="w-5 h-5" />;
      default:
        return <Users className="w-5 h-5" />;
    }
  };

  const renderBadge = (
    classification: DiscoveryClassification,
    matchTier?: MatchTier,
    matchScore?: number | null
  ) => {
    if (classification === 'suggested') {
      if (matchTier === 'partial_match') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F3EB] text-[#155B4D] text-[10px] font-bold shrink-0">
            <Sparkles className="w-2.5 h-2.5" />
            <span>
              {isTamil
                ? `பகுதி${matchScore !== null && matchScore !== undefined ? ` (${matchScore}%)` : ''}`
                : `Partial Match${matchScore !== null && matchScore !== undefined ? ` (${matchScore}%)` : ''}`}
            </span>
          </span>
        );
      }
      if (matchTier === 'potential_match') {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#155B4D] text-[10px] font-bold shrink-0">
            <Sparkles className="w-2.5 h-2.5" />
            <span>{isTamil ? 'சாத்தியம்' : 'Potential Match'}</span>
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F3EB] text-[#155B4D] text-[10px] font-bold shrink-0">
          <Sparkles className="w-2.5 h-2.5" />
          <span>{isTamil ? 'பொருத்தம்' : 'Strong Match'}</span>
        </span>
      );
    }
    if (matchTier === 'potential_match') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F0EC] text-[#155B4D] text-[10px] font-bold shrink-0">
          <Sparkles className="w-2.5 h-2.5" />
          <span>{isTamil ? 'சாத்தியமான பொருத்தம்' : 'Potential Match'}</span>
        </span>
      );
    }
    if (classification === 'not_matched') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-bold shrink-0">
          <XCircle className="w-2.5 h-2.5" />
          <span>{isTamil ? 'பொருந்தாது' : 'Not Matched'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF5D9] text-[#9A6200] text-[10px] font-bold shrink-0">
        <AlertCircle className="w-2.5 h-2.5" />
        <span>{isTamil ? 'தகவல் தேவை' : 'Insufficient Info'}</span>
      </span>
    );
  };

  return (
    <div className="w-full min-h-screen bg-[#FBF7EF] text-[#20231F] flex flex-col overflow-x-hidden">
      <DashboardHeader
        currentLang={currentLang}
        unreadCount={0}
        onOpenLanguage={onOpenLanguage}
        onOpenNotifications={() => {}}
        onNavigateHome={onNavigateHome}
      />

      <main className="px-4 sm:px-5 pt-3 pb-10 space-y-4">
        {/* Heading */}
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={onNavigateBack}
            aria-label={isTamil ? 'திரும்பு' : 'Back'}
            className="mt-0.5 p-1 -ml-1 text-[#155B4D] hover:bg-[#E8F3EB] rounded-full cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
          </button>
          <div>
            <h1 className={`text-xl font-bold text-[#155B4D] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'திட்ட முடிவுகள்' : 'Scheme Results'}
            </h1>
            <p className={`text-xs text-[#555B54] mt-1 leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'உங்கள் சுயவிவரத்தின் அடிப்படையில் திட்டங்கள் மூன்று பிரிவுகளாக வகைப்படுத்தப்பட்டுள்ளன.'
                : 'Schemes classified into three discovery categories using your available profile information.'}
            </p>
          </div>
        </div>

        {/* Household Summary Card */}
        <button
          type="button"
          onClick={onNavigateToHousehold}
          className="w-full bg-white rounded-2xl border border-[#E5DFD4] hover:border-[#155B4D] p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E8F3EB] text-[#155B4D] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className={`text-sm font-bold text-[#20231F] truncate ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'குடும்பம்:' : 'Household:'} {householdDisplayName}
              </p>
              <p className="text-xs text-[#555B54]">
                {`${householdMembers.length} ${
                  isTamil
                    ? householdMembers.length === 1
                      ? 'உறுப்பினர்'
                      : 'உறுப்பினர்கள்'
                    : householdMembers.length === 1
                    ? 'member'
                    : 'members'
                }`}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6B726A] shrink-0" />
        </button>

        {/* My Schemes vs Household Eligibility Hub Toggle */}
        <div className="grid grid-cols-2 gap-2 bg-[#EFECE6] p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setViewMode('individual')}
            className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'individual'
                ? 'bg-[#155B4D] text-white shadow-2xs'
                : 'text-[#555B54] hover:text-[#20231F]'
            }`}
          >
            {isTamil ? 'எனது திட்டங்கள்' : 'My Schemes'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('household_hub')}
            className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'household_hub'
                ? 'bg-[#155B4D] text-white shadow-2xs'
                : 'text-[#555B54] hover:text-[#20231F]'
            }`}
          >
            {isTamil ? 'குடும்ப தகுதி மையம்' : 'Household Hub'}
          </button>
        </div>

        {viewMode === 'household_hub' && (
          <section aria-label="Select Household Members" className="relative space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedHubMemberIds([]);
                  setIsMemberDropdownOpen(false);
                }}
                className={`shrink-0 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isTamil ? 'font-tamil' : ''
                } ${
                  selectedHubMemberIds.length === 0
                    ? 'bg-[#155B4D] text-white border-[#155B4D]'
                    : 'bg-white text-[#20231F] border-[#E5DFD4]'
                }`}
              >
                {isTamil
                  ? `அனைவரும் (${hubMembersList.length})`
                  : `All Members (${hubMembersList.length})`}
              </button>

              <button
                type="button"
                onClick={() => setIsMemberDropdownOpen((prev) => !prev)}
                className={`flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#E5DFD4] bg-white text-xs font-bold text-[#20231F] flex items-center justify-between gap-2 cursor-pointer ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                <span className="truncate">
                  {selectedHubMemberIds.length === 0
                    ? isTamil
                      ? 'உறுப்பினர்களைத் தேர்ந்தெடு...'
                      : 'Select members...'
                    : isTamil
                    ? `${selectedHubMemberIds.length} உறுப்பினர்(கள்) தேர்வு`
                    : `${selectedHubMemberIds.length} member(s) selected`}
                </span>
                <ChevronRight
                  className={`w-4 h-4 text-[#555B54] shrink-0 transition-transform ${
                    isMemberDropdownOpen ? 'rotate-90' : ''
                  }`}
                />
              </button>
            </div>

            {isMemberDropdownOpen && (
              <div className="bg-white rounded-2xl border border-[#CFE4D4] p-2.5 shadow-md space-y-1.5">
                {hubMembersList.map((m) => {
                  const checked = selectedHubMemberIds.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#FBF7EF] cursor-pointer text-xs font-semibold text-[#20231F]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedHubMemberIds((prev) =>
                            prev.includes(m.id)
                              ? prev.filter((id) => id !== m.id)
                              : [...prev, m.id]
                          )
                        }
                        className="w-4 h-4 accent-[#155B4D] rounded cursor-pointer"
                      />
                      <span className={`flex-1 min-w-0 truncate ${isTamil ? 'font-tamil' : ''}`}>
                        {m.name} ({m.relation})
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* THREE-CATEGORY SCHEME CLASSIFICATION SUMMARY CARD */}
        <section
          aria-label="Scheme classification summary"
          className="bg-[#EFF6ED] rounded-2xl border border-[#CFE4D4] p-3.5 space-y-3 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <h2 className={`text-sm font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'முடிவு சுருக்கம்' : 'Results Summary'}
            </h2>
            <button
              type="button"
              onClick={() => setActiveClassification('all')}
              className={`text-xs font-bold cursor-pointer ${
                activeClassification === 'all' ? 'text-[#155B4D] underline' : 'text-[#555B54]'
              }`}
            >
              {isTamil
                ? `மொத்தம்: ${activeDisplaySummary.results.length}`
                : `All (${activeDisplaySummary.results.length})`}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {/* 1. Suggested */}
            <button
              type="button"
              onClick={() =>
                setActiveClassification((prev) => (prev === 'suggested' ? 'all' : 'suggested'))
              }
              className={`rounded-xl p-2.5 text-center border transition-all cursor-pointer ${
                activeClassification === 'suggested'
                  ? 'bg-[#155B4D] text-white border-[#155B4D] shadow-xs'
                  : 'bg-white text-[#20231F] border-[#CFE4D4]'
              }`}
            >
              <Sparkles
                className={`w-4 h-4 mx-auto mb-1 ${
                  activeClassification === 'suggested' ? 'text-[#FCE8A2]' : 'text-[#155B4D]'
                }`}
              />
              <p className="text-lg font-bold leading-none">{activeDisplaySummary.counts.suggested}</p>
              <p className={`mt-1 leading-tight ${isTamil ? 'font-tamil text-[9.5px]' : 'text-[10.5px] font-semibold'}`}>
                {isTamil ? 'பரிந்துரை' : 'Suggested'}
              </p>
            </button>

            {/* 2. Not Matched */}
            <button
              type="button"
              onClick={() =>
                setActiveClassification((prev) => (prev === 'not_matched' ? 'all' : 'not_matched'))
              }
              className={`rounded-xl p-2.5 text-center border transition-all cursor-pointer ${
                activeClassification === 'not_matched'
                  ? 'bg-red-700 text-white border-red-700 shadow-xs'
                  : 'bg-white text-[#20231F] border-[#E5DFD4]'
              }`}
            >
              <XCircle
                className={`w-4 h-4 mx-auto mb-1 ${
                  activeClassification === 'not_matched' ? 'text-white' : 'text-red-600'
                }`}
              />
              <p className="text-lg font-bold leading-none">{activeDisplaySummary.counts.not_matched}</p>
              <p className={`mt-1 leading-tight ${isTamil ? 'font-tamil text-[9.5px]' : 'text-[10.5px] font-semibold'}`}>
                {isTamil ? 'பொருந்தாது' : 'Not Matched'}
              </p>
            </button>

            {/* 3. Insufficient Info */}
            <button
              type="button"
              onClick={() =>
                setActiveClassification((prev) =>
                  prev === 'insufficient_info' ? 'all' : 'insufficient_info'
                )
              }
              className={`rounded-xl p-2.5 text-center border transition-all cursor-pointer ${
                activeClassification === 'insufficient_info'
                  ? 'bg-[#B45309] text-white border-[#B45309] shadow-xs'
                  : 'bg-white text-[#20231F] border-[#F3DE9C]'
              }`}
            >
              <AlertCircle
                className={`w-4 h-4 mx-auto mb-1 ${
                  activeClassification === 'insufficient_info' ? 'text-white' : 'text-[#B45309]'
                }`}
              />
              <p className="text-lg font-bold leading-none">{activeDisplaySummary.counts.insufficient_info}</p>
              <p className={`mt-1 leading-tight ${isTamil ? 'font-tamil text-[9.5px]' : 'text-[10.5px] font-semibold'}`}>
                {isTamil ? 'தகவல் தேவை' : 'Insufficient Info'}
              </p>
            </button>
          </div>
        </section>

        {/* Honest Disclaimer */}
        <div className="p-2.5 rounded-xl bg-[#FFF5D9] border border-[#E5A824]/40 flex items-start gap-2 text-[11px] text-[#3B3224]">
          <Info className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
          <p className={isTamil ? 'font-tamil' : ''}>
            {isTamil
              ? '"பரிந்துரை" என்பது அரசு ஒப்புதல் அல்ல. விரிவான தகுதி மதிப்பீட்டிற்கு ஒவ்வொரு திட்டத்தையும் திறக்கவும்.'
              : '"Suggested" does NOT mean confirmed eligibility. Open any scheme for a detailed assessment.'}
          </p>
        </div>

        {/* Category Filter Pills (scrollbar hidden) */}
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full border text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isTamil ? 'font-tamil' : ''
                } ${
                  active
                    ? 'bg-[#155B4D] text-white border-[#155B4D]'
                    : 'bg-white text-[#20231F] border-[#E5DFD4]'
                }`}
              >
                {isTamil ? cat.labelTa : cat.labelEn}
              </button>
            );
          })}
        </div>

        {/* Classified Scheme Cards */}
        <section className="space-y-3">
          {filteredItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5DFD4] p-5 text-center text-xs text-[#555B54]">
              {isTamil
                ? 'இந்த வடிகட்டலுக்குத் திட்டங்கள் எதுவும் இல்லை.'
                : 'No schemes match the selected filter.'}
            </div>
          ) : (
            filteredItems.slice(0, visibleCount).map((item) => {
              const {
                scheme,
                classification,
                matchTier,
                matchScore,
                reasonEn,
                reasonTa,
                matchedConditionsEn,
                missingFieldsEn,
              } = item;
              return (
                <button
                  key={scheme.schemeId}
                  type="button"
                  onClick={() => onNavigateToScheme(scheme.schemeId)}
                  className="w-full bg-white rounded-2xl border border-[#E5DFD4] hover:border-[#155B4D] p-4 flex items-start gap-3 text-left shadow-2xs transition-all cursor-pointer overflow-hidden"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#E8F3EB] text-[#155B4D] flex items-center justify-center shrink-0 mt-0.5">
                    {renderCategoryIcon(scheme.category)}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-start justify-between gap-1.5">
                      <h3 className={`text-sm font-bold text-[#20231F] leading-snug min-w-0 flex-1 ${isTamil ? 'font-tamil' : ''}`}>
                        {getCompactSchemeTitle(isTamil ? scheme.schemeNameTa : scheme.schemeName)}
                      </h3>
                      {renderBadge(classification, matchTier, matchScore)}
                    </div>

                    <p className={`text-[11px] font-semibold text-[#6B726A] ${isTamil ? 'font-tamil' : ''}`}>
                      {isTamil ? scheme.administeringAuthorityTa : scheme.administeringAuthority}
                    </p>

                    {viewMode === 'household_hub' && item.eligibleMemberNames.length > 0 && (
                      <p className={`text-[11px] font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
                        {selectedHubMemberIds.length !== 1
                          ? isTamil
                            ? `${item.eligibleMemberNames.length}/${item.totalMembersCount} ${
                                item.eligibleMemberNames.length === 1 ? 'உறுப்பினர்' : 'உறுப்பினர்கள்'
                              } தகுதி: ${item.eligibleMemberNames.join(', ')}`
                            : `${item.eligibleMemberNames.length}/${item.totalMembersCount} ${
                                item.eligibleMemberNames.length === 1 ? 'member' : 'members'
                              } eligible: ${item.eligibleMemberNames.join(', ')}`
                          : isTamil
                          ? `உறுப்பினர்: ${item.eligibleMemberNames[0]}`
                          : `Member: ${item.eligibleMemberNames[0]}`}
                      </p>
                    )}

                    <p className={`text-xs text-[#4A524A] ${isTamil ? 'font-tamil' : ''}`}>
                      {isTamil ? reasonTa : reasonEn}
                    </p>

                    {(matchedConditionsEn.length > 0 || missingFieldsEn.length > 0) && (
                      <p className="text-[11px] text-[#555B54]">
                        {matchedConditionsEn.length > 0
                          ? `${matchedConditionsEn.length} ${isTamil ? 'பொருந்தியது' : 'matched'}`
                          : ''}
                        {matchedConditionsEn.length > 0 && missingFieldsEn.length > 0 ? ' · ' : ''}
                        {missingFieldsEn.length > 0
                          ? `${missingFieldsEn.length} ${isTamil ? 'தகவல் தேவை' : 'info needed'}`
                          : ''}
                        {scheme.documentsEn.length > 0
                          ? ` · ${scheme.documentsEn.length} ${isTamil ? 'ஆவணங்கள்' : 'docs'}`
                          : ''}
                      </p>
                    )}

                    <p className={`text-xs font-bold text-[#155B4D] pt-1 flex items-center gap-1 ${isTamil ? 'font-tamil' : ''}`}>
                      <span>
                        {classification === 'insufficient_info'
                          ? isTamil
                            ? 'தகவலைப் பூர்த்தி செய்க'
                            : 'Complete Information'
                          : classification === 'not_matched'
                          ? isTamil
                            ? 'விவரங்களைப் பார்க்க'
                            : 'View Details'
                          : isTamil
                          ? 'தகுதியைச் சரிபார்க்கவும்'
                          : 'Check My Eligibility'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </section>
      </main>

      {/* Dynamic Missing-Information Collection Modal */}
      {activeQuestionScheme && householdHub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-[430px] bg-[#FAF7EF] rounded-2xl border border-[#E5DFD4] shadow-2xl p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div>
              <p className="text-[11px] font-bold text-[#155B4D] uppercase">
                {activeQuestionScheme.member_name} ({activeQuestionScheme.relation})
              </p>
              <h3 className="text-sm font-bold text-[#20231F] mt-0.5">{activeQuestionScheme.title_en}</h3>
              <p className="text-xs text-[#555B54] mt-1">
                {isTamil
                  ? 'தகுதியை மறுமதிப்பீடு செய்ய கீழ்க்கண்ட விவரங்களை வழங்கவும்.'
                  : 'Answer the missing criteria below to reassess eligibility through the backend engine.'}
              </p>
            </div>

            <div className="space-y-3">
              {(activeQuestionScheme.missing_questions || []).map((q: DynamicEligibilityQuestion) => (
                <div key={q.question_id} className="bg-white rounded-xl border border-[#E5DFD4] p-3 space-y-1.5">
                  <p className="text-xs font-bold text-[#20231F]">{q.label}</p>
                  <p className="text-[11px] text-[#6B726A]">{q.why_needed}</p>
                  <select
                    value={questionDrafts[q.criterion_key] || q.options[0]?.value || 'unsure'}
                    onChange={(e) =>
                      setQuestionDrafts((prev) => ({ ...prev, [q.criterion_key]: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D5DCD2] text-xs font-semibold bg-white"
                  >
                    {q.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {answerFeedback && (
              <p className="text-xs font-semibold text-[#155B4D] bg-[#E8F3EB] rounded-xl px-3 py-2">
                {answerFeedback}
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveQuestionScheme(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#D5DCD2] text-xs font-bold text-[#555B54] cursor-pointer"
              >
                {isTamil ? 'மூடு' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={submittingAnswers}
                onClick={async () => {
                  setSubmittingAnswers(true);
                  setAnswerFeedback(null);
                  try {
                    await ensureBackendAuth(citizenProfile?.phoneNumber, citizenProfile?.fullName);
                    for (const q of activeQuestionScheme.missing_questions || []) {
                      const val = questionDrafts[q.criterion_key] || 'unsure';
                      await submitMemberSchemeAnswer(
                        householdHub.household_id,
                        activeQuestionScheme.member_id,
                        {
                          scheme_id: activeQuestionScheme.scheme_id,
                          criterion_key: q.criterion_key,
                          answer_value: val,
                        }
                      );
                    }
                    const refreshed = await fetchHouseholdEligibilityHub(householdHub.household_id);
                    setHouseholdHub(refreshed);
                    setActiveQuestionScheme(null);
                  } catch (err) {
                    setAnswerFeedback(
                      err instanceof Error ? err.message : 'Unable to save eligibility answers.'
                    );
                  } finally {
                    setSubmittingAnswers(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {submittingAnswers
                  ? isTamil
                    ? 'சேமிக்கிறது...'
                    : 'Saving...'
                  : isTamil
                    ? 'சேமித்து மறுமதிப்பீடு செய்'
                    : 'Save & Reassess'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
