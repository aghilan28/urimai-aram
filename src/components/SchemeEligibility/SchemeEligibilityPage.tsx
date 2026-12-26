import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  HelpCircle,
  Info,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { getAssistedEligibilityContent } from '../../data/assistedEligibilityData';
import { schemesData } from '../../data/schemes';
import { CitizenProfileData, HouseholdMember, HouseholdProfile, Language } from '../../types';
import {
  evaluateSchemeEligibility,
  loadAllSchemeAnswers,
  saveSchemeAnswer,
  SchemeAnswerValue,
} from '../../utils/eligibilityEvaluator';
import { DashboardHeader } from '../Dashboard/DashboardHeader';
import { AssistedEligibilityPanel } from './AssistedEligibilityPanel';

interface SchemeEligibilityPageProps {
  currentLang: Language;
  schemeId?: string;
  householdProfile?: HouseholdProfile;
  householdMembers?: HouseholdMember[];
  citizenProfile?: CitizenProfileData;
  onNavigateBack: () => void;
  onNavigateHome: () => void;
  onOpenLanguage: () => void;
  onContinueToDocuments?: (schemeId: string) => void;
  onViewAllDocuments?: (schemeId: string) => void;
}

export const SchemeEligibilityPage: React.FC<SchemeEligibilityPageProps> = ({
  currentLang,
  schemeId = 'cmchis',
  householdProfile,
  householdMembers = [],
  citizenProfile,
  onNavigateBack,
  onNavigateHome,
  onOpenLanguage,
  onContinueToDocuments,
}) => {
  const isTamil = currentLang === 'ta';
  const scheme = schemesData.find((s) => s.schemeId.toLowerCase() === schemeId.toLowerCase());

  const [allAnswers, setAllAnswers] = useState<Record<string, Record<string, SchemeAnswerValue>>>(
    () => loadAllSchemeAnswers()
  );
  const [assistedTarget, setAssistedTarget] = useState<{
    questionId: string;
    titleEn: string;
    titleTa: string;
  } | null>(null);

  const schemeAnswers = allAnswers[schemeId] || {};

  const evaluation = useMemo(
    () =>
      evaluateSchemeEligibility(
        schemeId,
        citizenProfile,
        householdProfile,
        householdMembers,
        schemeAnswers
      ),
    [schemeId, citizenProfile, householdProfile, householdMembers, schemeAnswers]
  );

  const handleAnswer = (
    questionId: string,
    value: SchemeAnswerValue,
    fallbackTitleEn?: string,
    fallbackTitleTa?: string
  ) => {
    const next = saveSchemeAnswer(schemeId, questionId, value);
    setAllAnswers(next);
    if (value === 'unsure') {
      setAssistedTarget({
        questionId,
        titleEn: fallbackTitleEn || questionId,
        titleTa: fallbackTitleTa || fallbackTitleEn || questionId,
      });
    }
  };

  if (!scheme) {
    return (
      <div className="w-full min-h-screen bg-[#FBF7EF] text-[#20231F] flex flex-col">
        <DashboardHeader
          currentLang={currentLang}
          unreadCount={0}
          onOpenLanguage={onOpenLanguage}
          onOpenNotifications={() => {}}
          onNavigateHome={onNavigateHome}
        />
        <main className="px-5 pt-6 space-y-4">
          <button
            type="button"
            onClick={onNavigateBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isTamil ? 'திரும்பு' : 'Back'}</span>
          </button>
          <div className="bg-white rounded-2xl border border-[#E5DFD4] p-5 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 text-[#E5A824] mx-auto" />
            <h1 className="text-lg font-bold">
              {isTamil ? 'திட்டம் கிடைக்கவில்லை' : 'Scheme Not Found'}
            </h1>
            <p className="text-xs text-[#555B54]">
              {isTamil
                ? `திட்டக் குறியீடு "${schemeId}" கிடைக்கவில்லை.`
                : `No scheme record found for "${schemeId}".`}
            </p>
          </div>
        </main>
      </div>
    );
  }

  const { overallStatus, counts, criteria, missingQuestions } = evaluation;

  const overallBannerConfig = {
    POTENTIALLY_ELIGIBLE: {
      bg: 'bg-[#E8F3EB] border-[#155B4D]',
      titleColor: 'text-[#155B4D]',
      icon: <CheckCircle2 className="w-6 h-6 text-[#155B4D] shrink-0" />,
      titleEn: 'Potentially Eligible',
      titleTa: 'தகுதி இருக்க வாய்ப்புள்ளது',
      descEn:
        'Based on your supplied information, all mandatory criteria are satisfied. This is not government approval.',
      descTa:
        'நீங்கள் அளித்த தகவல்களின் அடிப்படையில் அனைத்துக் கட்டாய நிபந்தனைகளும் பொருந்துகின்றன. இது அரசு ஒப்புதல் அல்ல.',
    },
    NOT_ELIGIBLE: {
      bg: 'bg-red-50 border-red-300',
      titleColor: 'text-red-800',
      icon: <XCircle className="w-6 h-6 text-red-600 shrink-0" />,
      titleEn: 'Not Eligible Under Known Rules',
      titleTa: 'தற்போதைய விதிகளின்படி தகுதியில்லை',
      descEn:
        'One or more mandatory criteria are definitively not satisfied based on your supplied information.',
      descTa:
        'நீங்கள் அளித்த தகவலின்படி ஒன்று அல்லது அதற்கு மேற்பட்ட கட்டாய நிபந்தனைகள் பொருந்தவில்லை.',
    },
    NEEDS_MORE_INFORMATION: {
      bg: 'bg-[#FFF5D9] border-[#E5A824]',
      titleColor: 'text-[#7A5200]',
      icon: <HelpCircle className="w-6 h-6 text-[#B45309] shrink-0" />,
      titleEn: 'Needs More Information',
      titleTa: 'கூடுதல் தகவல் தேவை',
      descEn:
        'Some mandatory criteria are UNVERIFIED because required information has not been supplied yet.',
      descTa:
        'சில கட்டாய நிபந்தனைகளுக்கு இன்னும் தகவல் வழங்கப்படவில்லை. கீழே உள்ள கேள்விகளுக்குப் பதிலளிக்கவும்.',
    },
    CONFLICTING_INFORMATION: {
      bg: 'bg-orange-50 border-orange-300',
      titleColor: 'text-orange-900',
      icon: <AlertTriangle className="w-6 h-6 text-orange-600 shrink-0" />,
      titleEn: 'Conflicting Information',
      titleTa: 'முரண்பாடான தகவல்',
      descEn:
        'Your profile data conflicts with one or more answers below. Please review and correct.',
      descTa:
        'உங்கள் சுயவிவரத் தகவலும் கீழே உள்ள பதிலும் முரண்படுகின்றன. தயவுசெய்து சரிபார்க்கவும்.',
    },
  }[overallStatus];

  return (
    <div className="w-full min-h-screen bg-[#FBF7EF] text-[#20231F] flex flex-col">
      <DashboardHeader
        currentLang={currentLang}
        unreadCount={0}
        onOpenLanguage={onOpenLanguage}
        onOpenNotifications={() => {}}
        onNavigateHome={onNavigateHome}
      />

      <main className="px-4 sm:px-5 pt-3 pb-10 space-y-4">
        <button
          type="button"
          onClick={onNavigateBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil ? 'முடிவுகளுக்குத் திரும்பு' : 'Back to Results'}
          </span>
        </button>

        {/* Scheme Identity Header */}
        <section className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-1.5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#155B4D]">
            {isTamil ? scheme.categoryLabelTa : scheme.categoryLabelEn}
          </p>
          <h1 className={`text-lg font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? scheme.officialNameTa || scheme.schemeNameTa : scheme.officialName || scheme.schemeName}
          </h1>
          <p className={`text-xs text-[#555B54] flex items-center gap-1.5 ${isTamil ? 'font-tamil' : ''}`}>
            <Building2 className="w-3.5 h-3.5 text-[#155B4D] shrink-0" />
            <span>{isTamil ? scheme.departmentTa || scheme.administeringAuthorityTa : scheme.departmentEn || scheme.administeringAuthority}</span>
          </p>
          <p className={`text-xs text-[#4A524A] pt-1 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? scheme.summaryTa : scheme.summary}
          </p>
        </section>

        {/* Overall Deterministic Result Banner */}
        <section className={`rounded-2xl border p-4 space-y-3 ${overallBannerConfig.bg}`}>
          <div className="flex items-start gap-2.5">
            {overallBannerConfig.icon}
            <div>
              <h2 className={`text-base font-bold ${overallBannerConfig.titleColor} ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? overallBannerConfig.titleTa : overallBannerConfig.titleEn}
              </h2>
              <p className={`text-xs text-[#20231F] mt-0.5 leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? overallBannerConfig.descTa : overallBannerConfig.descEn}
              </p>
            </div>
          </div>

          {/* Transparent Counts (No fake eligibility percentage) */}
          <div className="grid grid-cols-4 gap-1.5 text-center pt-2 border-t border-black/10">
            <div className="bg-white/80 rounded-lg px-1 py-1.5 min-w-0">
              <p className="font-bold text-[#155B4D] text-sm">
                {counts.matched}/{counts.totalMandatory}
              </p>
              <p className={`text-[#555B54] leading-tight break-words ${isTamil ? 'font-tamil text-[9.5px]' : 'text-[10.5px]'}`}>
                {isTamil ? 'பொருந்தும்' : 'Matched'}
              </p>
            </div>
            <div className="bg-white/80 rounded-lg px-1 py-1.5 min-w-0">
              <p className="font-bold text-[#B45309] text-sm">{counts.unverified}</p>
              <p className={`text-[#555B54] leading-tight break-words ${isTamil ? 'font-tamil text-[9.5px]' : 'text-[10.5px]'}`}>
                {isTamil ? 'தகவல் தேவை' : 'Unverified'}
              </p>
            </div>
            <div className="bg-white/80 rounded-lg px-1 py-1.5 min-w-0">
              <p className="font-bold text-red-700 text-sm">{counts.notMatched}</p>
              <p className={`text-[#555B54] leading-tight break-words ${isTamil ? 'font-tamil text-[9.5px]' : 'text-[10.5px]'}`}>
                {isTamil ? 'பொருந்தாது' : 'Not Matched'}
              </p>
            </div>
            <div className="bg-white/80 rounded-lg px-1 py-1.5 min-w-0">
              <p className="font-bold text-orange-700 text-sm">{counts.conflict}</p>
              <p className={`text-[#555B54] leading-tight break-words ${isTamil ? 'font-tamil text-[9.5px]' : 'text-[10.5px]'}`}>
                {isTamil ? 'முரண்பாடு' : 'Conflict'}
              </p>
            </div>
          </div>
        </section>

        {/* Actionable Missing Information / Scheme-Specific Questions */}
        {missingQuestions.length > 0 && (
          <section className="bg-white rounded-2xl border border-[#E5A824] p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 text-[#7A5200]">
              <Info className="w-4 h-4 shrink-0" />
              <h3 className={`text-sm font-bold ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'தேவையான கூடுதல் தகவல்கள்' : 'Information Required'}
              </h3>
            </div>
            <p className={`text-xs text-[#555B54] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'தகுதி மதிப்பீட்டைப் புதுப்பிக்கக் கீழே உள்ள கேள்விகளுக்குப் பதிலளிக்கவும்.'
                : 'Answer these scheme-specific questions to update your eligibility assessment immediately.'}
            </p>

            <div className="space-y-3">
              {missingQuestions.map((q) => {
                const selectedVal = schemeAnswers[q.questionId];
                return (
                  <div key={q.questionId} className="bg-[#FBF7EF] rounded-xl border border-[#E5DFD4] p-3.5 space-y-2.5">
                    <p className={`text-xs font-bold text-[#20231F] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                      {isTamil ? q.labelTa : q.labelEn}
                    </p>
                    <div className="grid grid-cols-[1fr_1fr_1.35fr] gap-2">
                      {q.options.map((opt) => {
                        const active = selectedVal === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleAnswer(q.questionId, opt.value, q.labelEn, q.labelTa)}
                            className={`min-h-[38px] py-2 px-2 rounded-xl border font-bold text-center transition-all cursor-pointer ${
                              isTamil ? 'font-tamil text-[11px] leading-tight' : 'text-xs'
                            } ${
                              active
                                ? 'bg-[#155B4D] text-white border-[#155B4D]'
                                : 'bg-white text-[#20231F] border-[#E5DFD4] hover:border-[#155B4D]'
                            }`}
                          >
                            {isTamil ? opt.labelTa : opt.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Criterion-by-Criterion Breakdown */}
        <section className="space-y-2.5">
          <h3 className={`text-sm font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'தகுதி நிபந்தனை விளக்கம்' : 'Eligibility Criteria Breakdown'}
          </h3>

          {criteria.map((c) => {
            const badge = c.isConflict ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10.5px] font-bold shrink-0">
                <AlertTriangle className="w-3 h-3" />
                <span>{isTamil ? 'முரண்பாடு' : 'CONFLICT'}</span>
              </span>
            ) : c.status === 'matched' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F3EB] text-[#155B4D] text-[10.5px] font-bold shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                <span>{isTamil ? 'பொருந்துகிறது' : 'MATCHED'}</span>
              </span>
            ) : c.status === 'not_matched' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10.5px] font-bold shrink-0">
                <XCircle className="w-3 h-3" />
                <span>{isTamil ? 'பொருந்தாது' : 'NOT MATCHED'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF5D9] text-[#9A6200] text-[10.5px] font-bold shrink-0">
                <AlertCircle className="w-3 h-3" />
                <span>{isTamil ? 'சரிபார்க்கப்படவில்லை' : 'UNVERIFIED'}</span>
              </span>
            );

            return (
              <article
                key={c.id}
                className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-2 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className={`text-sm font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
                    {isTamil ? c.titleTa : c.titleEn}
                  </h4>
                  {badge}
                </div>

                <div className="text-[11.5px] text-[#555B54] space-y-1 bg-[#FBF7EF] p-2.5 rounded-xl border border-[#F0EBE1]">
                  <p>
                    <strong>{isTamil ? 'ஆதாரம்:' : 'Data Source:'}</strong>{' '}
                    {isTamil ? c.sourceLabelTa : c.sourceLabelEn}
                  </p>
                  <p>
                    <strong>{isTamil ? 'உங்கள் தகவல்:' : 'Supplied Value:'}</strong>{' '}
                    {isTamil ? c.suppliedValueTa : c.suppliedValueEn}
                  </p>
                </div>

                <p className={`text-xs text-[#4A524A] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? c.explanationTa : c.explanationEn}
                </p>

                {c.question && (
                  <div className="pt-1 grid grid-cols-[1fr_1fr_1.35fr] gap-1.5">
                    {c.question.options.map((opt) => {
                      const active = schemeAnswers[c.question!.questionId] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleAnswer(c.question!.questionId, opt.value, c.titleEn, c.titleTa)}
                          className={`min-h-[34px] px-2 py-1.5 rounded-xl border font-semibold text-center cursor-pointer transition-colors ${
                            isTamil ? 'font-tamil text-[10.5px] leading-tight' : 'text-[11px]'
                          } ${
                            active
                              ? 'bg-[#155B4D] text-white border-[#155B4D]'
                              : 'bg-white text-[#555B54] border-[#E5DFD4] hover:border-[#155B4D]'
                          }`}
                        >
                          {isTamil ? opt.labelTa : opt.labelEn}
                        </button>
                      );
                    })}
                  </div>
                )}
                {c.status === 'unverified' && c.question && (
                  <button
                    type="button"
                    onClick={() =>
                      setAssistedTarget({
                        questionId: c.question!.questionId,
                        titleEn: c.titleEn,
                        titleTa: c.titleTa,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 text-xs font-bold text-[#155B4D] hover:underline cursor-pointer ${
                      isTamil ? 'font-tamil' : ''
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{isTamil ? 'உதவி பெறுக / இதைத் தெளிவுபடுத்து' : 'Get Assistance / Clarify'}</span>
                  </button>
                )}
              </article>
            );
          })}
        </section>

        {/* Primary CTA: Direct Official Link when 0 documents required, otherwise Document Preparation */}
        {overallStatus !== 'NOT_ELIGIBLE' &&
          (scheme.documentsEn.length === 0 && (scheme.applicationUrl || scheme.sourceUrl) ? (
            <div className="pt-2">
              <a
                href={scheme.applicationUrl || scheme.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold text-[13.5px] sm:text-sm leading-snug flex items-center justify-center gap-2 shadow-sm ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                <span>{isTamil ? 'அதிகாரப்பூர்வ தளம்' : 'Go to Official Scheme Link'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
            </div>
          ) : (
            onContinueToDocuments && (
              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={() => onContinueToDocuments(schemeId)}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold text-[13.5px] sm:text-sm leading-snug flex items-center justify-center gap-2 shadow-sm cursor-pointer ${
                    isTamil ? 'font-tamil' : ''
                  }`}
                >
                  <span>
                    {isTamil ? 'ஆவணங்கள் தயாரிக்க' : 'Continue to Prepare Documents'}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                {(scheme.applicationUrl || scheme.sourceUrl) && (
                  <a
                    href={scheme.applicationUrl || scheme.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full min-h-[46px] px-4 py-3 rounded-xl bg-white hover:bg-[#FBF7EF] border border-[#155B4D] text-[#155B4D] font-bold text-[13.5px] sm:text-sm leading-snug flex items-center justify-center gap-2 ${
                      isTamil ? 'font-tamil' : ''
                    }`}
                  >
                    <span>
                      {isTamil ? 'அதிகாரப்பூர்வ தளம்' : 'Go to Official Scheme Link'}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </a>
                )}
            {overallStatus !== 'POTENTIALLY_ELIGIBLE' && (
              <p className={`text-[11px] text-[#6B726A] text-center ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'நீங்கள் ஆவணங்களை முன்கூட்டியே தயாரிக்கலாம், ஆனால் இறுதித் தகுதிக்கு மேலுள்ள கேள்விகளுக்குப் பதிலளிக்கவும்.'
                  : 'You may prepare documents in advance, but please answer the missing questions above for a complete assessment.'}
              </p>
            )}
              </div>
            )
          ))}
      </main>

      {assistedTarget && (
        <AssistedEligibilityPanel
          currentLang={currentLang}
          content={getAssistedEligibilityContent(
            assistedTarget.questionId,
            assistedTarget.titleEn,
            assistedTarget.titleTa
          )}
          onAnswerNow={() => setAssistedTarget(null)}
          onCheckDocuments={() => {
            setAssistedTarget(null);
            onContinueToDocuments?.(schemeId);
          }}
          onAnswerLater={() => setAssistedTarget(null)}
          onClose={() => setAssistedTarget(null)}
        />
      )}
    </div>
  );
};
