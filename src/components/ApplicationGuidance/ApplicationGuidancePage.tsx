import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileCheck,
  Globe,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { getSchemeApplicationGuidance } from '../../data/applicationGuidanceData';
import { Language } from '../../types';
import { DashboardHeader } from '../Dashboard/DashboardHeader';

interface ApplicationGuidancePageProps {
  currentLang: Language;
  schemeId: string;
  mandatoryDocCount?: number;
  completedDocCount?: number;
  eligibilitySummary?: string;
  onNavigateBack: () => void;
  onNavigateHome: () => void;
  onExploreSchemes?: () => void;
  onOpenLanguage: () => void;
  onOpenTutorial: (schemeId: string) => void;
}

export const ApplicationGuidancePage: React.FC<ApplicationGuidancePageProps> = ({
  currentLang,
  schemeId,
  mandatoryDocCount,
  completedDocCount,
  eligibilitySummary,
  onNavigateBack,
  onNavigateHome,
  onExploreSchemes,
  onOpenLanguage,
  onOpenTutorial,
}) => {
  const isTamil = currentLang === 'ta';
  const guidance = getSchemeApplicationGuidance(schemeId);

  if (!guidance) {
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
              {isTamil ? 'திட்ட விவரம் கிடைக்கவில்லை' : 'Scheme Guidance Unavailable'}
            </h1>
            <p className="text-xs text-[#555B54]">
              {isTamil
                ? 'தேர்ந்தெடுக்கப்பட்ட திட்டத்திற்கான விண்ணப்ப வழிகாட்டல் தகவல் இல்லை.'
                : `No application guidance record found for scheme ID "${schemeId}".`}
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-[#FBF7EF] text-[#20231F] flex flex-col">
      <DashboardHeader
        currentLang={currentLang}
        unreadCount={0}
        onOpenLanguage={onOpenLanguage}
        onOpenNotifications={() => {}}
        onNavigateHome={onNavigateHome}
      />

      <main className="px-4 sm:px-5 pt-3 pb-8 space-y-4">
        <button
          type="button"
          onClick={onNavigateBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil ? 'ஆவணத் தயாரிப்பிற்குத் திரும்பு' : 'Back to Document Assistance'}
          </span>
        </button>

        <div>
          <h1 className={`text-xl font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'விண்ணப்ப வழிகாட்டல்' : 'Application Guidance'}
          </h1>
          <p className={`text-xs text-[#555B54] mt-1 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'இந்தத் திட்டத்திற்கு அதிகாரப்பூர்வமாக விண்ணப்பிப்பதற்கான வழிகளைப் பாருங்கள்.'
              : 'Review how and where to apply through the official government channel.'}
          </p>
        </div>

        {/* Scheme Summary Card */}
        <section className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-3 shadow-2xs">
          <div>
            <h2 className={`text-base font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? guidance.schemeNameTa : guidance.schemeNameEn}
            </h2>
            <p className={`text-xs text-[#555B54] flex items-center gap-1.5 mt-1 ${isTamil ? 'font-tamil' : ''}`}>
              <Building2 className="w-3.5 h-3.5 text-[#155B4D] shrink-0" />
              <span>{isTamil ? guidance.departmentTa : guidance.departmentEn}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#F0EBE1] text-xs">
            <div className="bg-[#FBF7EF] rounded-xl p-2.5">
              <p className="text-[10.5px] text-[#6B726A] font-semibold">
                {isTamil ? 'தகுதி மதிப்பீடு' : 'Eligibility Status'}
              </p>
              <p className="font-bold text-[#155B4D] mt-0.5 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{eligibilitySummary || (isTamil ? 'பரிந்துரைக்கப்பட்டது' : 'Indicative Match')}</span>
              </p>
            </div>
            <div className="bg-[#FBF7EF] rounded-xl p-2.5">
              <p className="text-[10.5px] text-[#6B726A] font-semibold">
                {isTamil ? 'ஆவணத் தயார்நிலை' : 'Documents Ready'}
              </p>
              <p className="font-bold text-[#155B4D] mt-0.5 flex items-center gap-1">
                <FileCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {mandatoryDocCount !== undefined && completedDocCount !== undefined
                    ? `${completedDocCount} / ${mandatoryDocCount}`
                    : isTamil
                    ? 'தயார்'
                    : 'Prepared'}
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-[#555B54] pt-1">
            <p className="flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-[#155B4D] shrink-0" />
              <span>
                <strong>{isTamil ? 'விண்ணப்ப முறை:' : 'Application Mode:'}</strong>{' '}
                {isTamil ? guidance.applicationModeLabelTa : guidance.applicationModeLabelEn}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#155B4D] shrink-0" />
              <span>
                <strong>{isTamil ? 'கடைசியாகச் சரிபார்க்கப்பட்டது:' : 'Last Verified:'}</strong>{' '}
                {isTamil ? guidance.lastVerifiedTa : guidance.lastVerifiedEn}
              </span>
            </p>
          </div>
        </section>

        {/* Official Website Handoff Card */}
        <section className="bg-white rounded-2xl border border-[#CFE4D4] p-4 space-y-3 shadow-xs">
          <h3 className={`text-sm font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'அதிகாரப்பூர்வ அரசு இணையதளம்' : 'Official Government Website'}
          </h3>

          {guidance.officialUrl ? (
            <>
              <p className="text-xs text-[#555B54] break-all bg-[#FBF7EF] px-3 py-2 rounded-lg border border-[#E5DFD4]">
                {guidance.officialUrl}
              </p>
              <a
                href={guidance.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full px-4 py-3.5 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold flex items-center justify-center gap-2 text-center leading-snug shadow-sm transition-colors ${
                  isTamil ? 'font-tamil text-[13px]' : 'text-sm'
                }`}
              >
                <span className="min-w-0">{isTamil ? 'அதிகாரப்பூர்வ இணையதளத்திற்குச் செல்லவும்' : 'Go to Official Website'}</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            </>
          ) : (
            <div className="p-3 rounded-xl bg-[#FFF5D9] border border-[#E5A824]/40 text-xs text-[#3B3224] flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <p className={isTamil ? 'font-tamil' : ''}>
                {isTamil
                  ? 'இந்தத் திட்டத்திற்கான அதிகாரப்பூர்வ இணையதள முகவரி இன்னும் சரிபார்க்கப்படவில்லை. தயவுசெய்து அருகிலுள்ள இ-சேவை மையத்தை அணுகவும்.'
                  : 'The official application URL for this scheme needs verification. Please check with your nearest e-Sevai centre or department office.'}
              </p>
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] flex items-start gap-2">
            <Info className="w-4 h-4 text-[#155B4D] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className={`text-[11px] text-[#555B54] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'நீங்கள் அதிகாரப்பூர்வ அரசு விண்ணப்பத் தளத்திற்குச் செல்கிறீர்கள். இறுதித் தகுதிச் சரிபார்ப்பு மற்றும் ஒப்புதல் சம்பந்தப்பட்ட அரசுத் துறையால் மட்டுமே வழங்கப்படும்.'
                  : 'You will continue to the official application channel. Final eligibility verification and approval are handled by the concerned government authority.'}
              </p>
              <p className="text-[11px] text-[#555B54]">
                {isTamil ? 'இணைப்பு திறக்கவில்லை என்றால்: ' : 'If the portal link is unavailable, visit: '}
                <a
                  href="https://www.myscheme.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#155B4D] underline"
                >
                  myScheme.gov.in
                </a>{' '}
                /{' '}
                <a
                  href="https://www.tn.gov.in/scheme"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#155B4D] underline"
                >
                  TN.gov.in
                </a>
              </p>
            </div>
          </div>
        </section>

        {/* Secondary CTA: Step-by-Step Tutorial */}
        <section className="bg-white rounded-2xl border border-[#E5DFD4] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-[#155B4D]">
            <BookOpen className="w-4 h-4" />
            <h3 className={`text-sm font-bold ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'விண்ணப்பிக்கும் முன் வழிகாட்டல் தேவையா?' : 'Need help before applying?'}
            </h3>
          </div>
          <p className={`text-xs text-[#555B54] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'தமிழ் மற்றும் ஆங்கிலத்தில் படிப்படியான விண்ணப்ப வழிகாட்டலைப் படிக்கலாம்.'
              : 'Follow our bilingual step-by-step tutorial tailored for this scheme.'}
          </p>
          <button
            type="button"
            onClick={() => onOpenTutorial(guidance.schemeId)}
            className={`w-full py-3 rounded-xl bg-[#FBF7EF] hover:bg-[#E8F3EB] text-[#155B4D] border-[1.5px] border-[#155B4D] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              isTamil ? 'font-tamil' : ''
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{isTamil ? 'படிப்படியாக வழிகாட்டவும்' : 'Guide Me Step by Step'}</span>
          </button>
        </section>

        {/* Loop-back CTA: Explore More Schemes */}
        <button
          type="button"
          onClick={onExploreSchemes || onNavigateHome}
          className={`w-full py-3.5 rounded-xl bg-white hover:bg-[#F3EFE6] text-[#155B4D] border border-[#E5DFD4] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            isTamil ? 'font-tamil' : ''
          }`}
        >
          <span>{isTamil ? 'மேலும் திட்டங்களை ஆராய்க' : 'Explore More Schemes'}</span>
        </button>
      </main>
    </div>
  );
};
