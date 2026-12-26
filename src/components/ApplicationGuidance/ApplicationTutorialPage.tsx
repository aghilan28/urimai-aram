import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Languages,
} from 'lucide-react';
import { getSchemeApplicationGuidance } from '../../data/applicationGuidanceData';
import { Language } from '../../types';
import { DashboardHeader } from '../Dashboard/DashboardHeader';

interface ApplicationTutorialPageProps {
  currentLang: Language;
  schemeId: string;
  onNavigateBack: () => void;
  onNavigateHome: () => void;
  onOpenLanguage: () => void;
}

export const ApplicationTutorialPage: React.FC<ApplicationTutorialPageProps> = ({
  currentLang,
  schemeId,
  onNavigateBack,
  onNavigateHome,
  onOpenLanguage,
}) => {
  const isTamil = currentLang === 'ta';
  const guidance = getSchemeApplicationGuidance(schemeId);
  const [stepIndex, setStepIndex] = useState(0);

  if (!guidance || guidance.tutorialSteps.length === 0) {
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
          <p className="text-sm text-[#555B54]">
            {isTamil ? 'இந்தத் திட்டத்திற்கான வழிகாட்டல் கிடைக்கவில்லை.' : 'Tutorial not available for this scheme.'}
          </p>
        </main>
      </div>
    );
  }

  const steps = guidance.tutorialSteps;
  const totalSteps = steps.length;
  const currentStep = steps[stepIndex];
  const isLastStep = stepIndex === totalSteps - 1;

  return (
    <div className="w-full min-h-screen bg-[#FBF7EF] text-[#20231F] flex flex-col">
      <DashboardHeader
        currentLang={currentLang}
        unreadCount={0}
        onOpenLanguage={onOpenLanguage}
        onOpenNotifications={() => {}}
        onNavigateHome={onNavigateHome}
      />

      <main className="px-4 sm:px-5 pt-3 pb-8 space-y-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onNavigateBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className={isTamil ? 'font-tamil' : ''}>
              {isTamil ? 'வழிகாட்டலுக்குத் திரும்பு' : 'Back to Guidance'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenLanguage}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E5DFD4] text-xs font-semibold text-[#155B4D] cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{isTamil ? 'தமிழ் / EN' : 'EN / தமிழ்'}</span>
          </button>
        </div>

        {/* Tutorial Header */}
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#155B4D]">
            {isTamil ? 'படிப்படியான விண்ணப்ப வழிகாட்டல்' : 'Step-by-Step Application Tutorial'}
          </p>
          <h1 className={`text-lg font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? guidance.schemeNameTa : guidance.schemeNameEn}
          </h1>
          <p className={`text-xs text-[#555B54] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? guidance.departmentTa : guidance.departmentEn} •{' '}
            {isTamil ? `படி ${stepIndex + 1} / ${totalSteps}` : `Step ${stepIndex + 1} of ${totalSteps}`}
          </p>
        </div>

        {/* Step Indicator Dots */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {steps.map((s, idx) => {
            const done = idx < stepIndex;
            const active = idx === stepIndex;
            return (
              <button
                key={s.stepNumber}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Step ${s.stepNumber}`}
                className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#155B4D] text-white shadow-xs'
                    : done
                    ? 'bg-[#E8F3EB] text-[#155B4D] border border-[#155B4D]/30'
                    : 'bg-white text-[#6B726A] border border-[#E5DFD4]'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5 stroke-[2.8]" /> : s.stepNumber}
              </button>
            );
          })}
        </div>

        {/* Active Step Card */}
        <article className="bg-white rounded-2xl border border-[#E5DFD4] p-5 space-y-3.5 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F3EB] text-[#155B4D] text-[11px] font-bold">
            <span>{isTamil ? `படி ${currentStep.stepNumber}` : `Step ${currentStep.stepNumber}`}</span>
          </div>

          <h2 className={`text-lg font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? currentStep.titleTa : currentStep.titleEn}
          </h2>

          <p className={`text-sm text-[#4A524A] leading-relaxed break-words [overflow-wrap:anywhere] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? currentStep.descriptionTa : currentStep.descriptionEn}
          </p>

          {(currentStep.documentReminderEn || currentStep.documentReminderTa) && (
            <div className="p-3 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] flex items-start gap-2.5">
              <FileText className="w-4 h-4 text-[#155B4D] shrink-0 mt-0.5" />
              <div className="text-xs text-[#20231F]">
                <p className={`font-bold mb-0.5 ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? 'தேவையான ஆவணங்கள்' : 'Document Reminder'}
                </p>
                <p className={`text-[#555B54] ${isTamil ? 'font-tamil' : ''}`}>
                  {isTamil ? currentStep.documentReminderTa : currentStep.documentReminderEn}
                </p>
              </div>
            </div>
          )}

          {(currentStep.warningEn || currentStep.warningTa) && (
            <div className="p-3 rounded-xl bg-[#FFF5D9] border border-[#E5A824]/40 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <p className={`text-xs text-[#3B3224] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? currentStep.warningTa : currentStep.warningEn}
              </p>
            </div>
          )}
        </article>

        {/* Step Navigation Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="h-12 rounded-xl bg-white border-[1.5px] border-[#155B4D] text-[#155B4D] font-bold text-sm flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className={isTamil ? 'font-tamil' : ''}>{isTamil ? 'முந்தையது' : 'Previous'}</span>
          </button>

          <button
            type="button"
            disabled={isLastStep}
            onClick={() => setStepIndex((i) => Math.min(totalSteps - 1, i + 1))}
            className="h-12 rounded-xl bg-[#155B4D] text-white font-bold text-sm flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <span className={isTamil ? 'font-tamil' : ''}>{isTamil ? 'அடுத்தது' : 'Next'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Final CTA on Last Step */}
        {isLastStep && (
          <section className="bg-[#E8F3EB] rounded-2xl border border-[#155B4D]/30 p-4 space-y-3 mt-1">
            <h3 className={`text-base font-bold text-[#155B4D] ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'விண்ணப்பிக்கத் தயாரா?' : 'Ready to Apply?'}
            </h3>
            <p className={`text-xs text-[#20231F] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'உரிமையறம் வழிகாட்டலை நிறைவு செய்துவிட்டீர்கள். அதிகாரப்பூர்வ அரசு விண்ணப்பத் தளத்தில் தொடர்ந்து விண்ணப்பிக்கலாம்.'
                : 'You have completed the URIMAI ARAM application guidance. Continue to the official government application channel to follow the scheme’s actual application process.'}
            </p>
            {guidance.officialUrl ? (
              <a
                href={guidance.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full px-4 py-3.5 rounded-xl bg-[#155B4D] hover:bg-[#10483D] text-white font-bold flex items-center justify-center gap-2 text-center leading-snug shadow-sm ${
                  isTamil ? 'font-tamil text-[13px]' : 'text-sm'
                }`}
              >
                <span className="min-w-0">
                  {isTamil ? 'அதிகாரப்பூர்வ இணையதளத்திற்குச் செல்லவும்' : 'Go to Official Application Website'}
                </span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            ) : (
              <p className="text-xs font-semibold text-[#B45309]">
                {isTamil
                  ? 'அதிகாரப்பூர்வ இணையதள முகவரி சரிபார்க்கப்பட வேண்டும்.'
                  : 'Official application URL needs verification.'}
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
