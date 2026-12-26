import React, { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { translations } from '../../data/translations';
import { CitizenProfileData, Language } from '../../types';
import { DashboardHeader } from '../Dashboard/DashboardHeader';
import {
  clearAuthToken,
  completeMyProfile,
  ensureBackendAuth,
  ensureNewCitizenAuth,
  getAuthToken,
  updateMyProfile,
} from '../../services/api/backendApi';
import { ApiError } from '../../services/api/errors';
import { apiConfig } from '../../services/api/config';
import { CitizenNotification, NotificationDrawer } from '../Dashboard/modals/NotificationDrawer';
import { EducationWorkForm } from './EducationWorkForm';
import { HousingAssetsForm } from './HousingAssetsForm';
import { IncomeLivelihoodForm } from './IncomeLivelihoodForm';
import { OtherDetailsForm } from './OtherDetailsForm';
import { PersonalInformationForm } from './PersonalInformationForm';
import { ProfileCompletedCard } from './ProfileCompletedCard';
import { ProfileReviewPage } from './ProfileReviewPage';
import { QuestionnaireProgress } from './QuestionnaireProgress';

interface CitizenProfilePageProps {
  currentLang: Language;
  initialStep?: number | 'review';
  initialData?: CitizenProfileData;
  onSaveProfile?: (data: CitizenProfileData) => void;
  onContinueToHousehold?: () => void;
  onNavigateBack: () => void;
  onNavigateHome: () => void;
  onNavigateToExplorer: () => void;
  onNavigateToDashboard: () => void;
  onOpenLanguage: () => void;
}

const defaultCitizenProfile: CitizenProfileData = {
  // Step 1: Personal Information (Matches reference screen exactly)
  fullName: 'ராஜேஷ் குமார்',
  gender: 'Male',
  age: 42,
  dob: '15-06-1982',
  maritalStatus: 'married',
  idDocType: 'aadhaar',
  idDocNumber: '1234 5678 9012',
  isStep1Unknown: false,

  // Step 2: Education & Work
  educationLevel: 'secondary',
  occupationType: 'farmer',
  isStudentEnrolled: false,
  isStep2Unknown: false,

  // Step 3: Income & Livelihood
  annualIncome: 96000,
  incomeCertificateAvailable: true,
  bplStatus: true,
  landHoldingAcres: 1.5,
  isStep3Unknown: false,

  // Step 4: Housing & Assets
  housingType: 'own',
  roofType: 'semi_pucca',
  electricityConnection: true,
  cookingGasLPG: true,
  isStep4Unknown: false,

  // Step 5: Other Details
  socialCategory: 'bc',
  differentlyAbled: false,
  bankAccountLinked: true,
  isStep5Unknown: false,
};

import { EMPTY_CITIZEN_PROFILE } from '../../utils/demoAuth';

export function validateProfileStep(
  step: number,
  data: CitizenProfileData,
  isTamil: boolean
): string | null {
  if (step === 1) {
    if (!data.fullName?.trim()) {
      return isTamil ? 'தயவுசெய்து முழுப் பெயரை உள்ளிடவும்.' : 'Please enter your Full Name to continue.';
    }
    const phoneDigits = (data.phoneNumber || '').replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      return isTamil ? 'தயவுசெய்து சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.' : 'Please enter a valid 10-digit Phone Number.';
    }
    if (data.isStep1Unknown) return null;
    if (!data.gender) {
      return isTamil ? 'தயவுசெய்து பாலினத்தைத் தேர்ந்தெடுக்கவும்.' : 'Please select your Gender.';
    }
    const ageNum = typeof data.age === 'number' ? data.age : Number(data.age);
    if ((!ageNum || ageNum <= 0) && !data.dob?.trim()) {
      return isTamil ? 'தயவுசெய்து வயது அல்லது பிறந்த தேதியை உள்ளிடவும்.' : 'Please enter your Age or Date of Birth.';
    }
    if (!data.maritalStatus) {
      return isTamil ? 'தயவுசெய்து திருமண நிலையைத் தேர்ந்தெடுக்கவும்.' : 'Please select your Marital Status.';
    }
  } else if (step === 2) {
    if (data.isStep2Unknown) return null;
    if (!data.educationLevel) {
      return isTamil ? 'தயவுசெய்து கல்வித் தகுதியைத் தேர்ந்தெடுக்கவும்.' : 'Please select your Education Level.';
    }
    if (!data.occupationType) {
      return isTamil ? 'தயவுசெய்து தொழில் வகையைத் தேர்ந்தெடுக்கவும்.' : 'Please select your Occupation Type.';
    }
  } else if (step === 3) {
    if (data.isStep3Unknown) return null;
    if (data.annualIncome === '' || data.annualIncome === undefined || data.annualIncome === null || Number(data.annualIncome) < 0) {
      return isTamil ? 'தயவுசெய்து ஆண்டு வருமானத்தை உள்ளிடவும்.' : 'Please enter your Annual Income.';
    }
  } else if (step === 4) {
    if (data.isStep4Unknown) return null;
    if (!data.housingType) {
      return isTamil ? 'தயவுசெய்து வீட்டு வகையைத் தேர்ந்தெடுக்கவும்.' : 'Please select your Housing Type.';
    }
    if (!data.roofType) {
      return isTamil ? 'தயவுசெய்து கூரை வகையைத் தேர்ந்தெடுக்கவும்.' : 'Please select your Roof Type.';
    }
  } else if (step === 5) {
    if (data.isStep5Unknown) return null;
    if (!data.socialCategory) {
      return isTamil ? 'தயவுசெய்து சமூகப் பிரிவைத் தேர்ந்தெடுக்கவும்.' : 'Please select your Social Category.';
    }
  }
  return null;
}

const getSavedProfileData = (): CitizenProfileData => {
  try {
    const saved = localStorage.getItem('urimai_aram_citizen_profile');
    if (saved) {
      return { ...EMPTY_CITIZEN_PROFILE, ...JSON.parse(saved) };
    }
  } catch {
    // ignore
  }
  return EMPTY_CITIZEN_PROFILE;
};

export const CitizenProfilePage: React.FC<CitizenProfilePageProps> = ({
  currentLang,
  initialStep = 1,
  initialData,
  onSaveProfile,
  onContinueToHousehold,
  onNavigateBack,
  onNavigateHome,
  onNavigateToExplorer,
  onNavigateToDashboard,
  onOpenLanguage,
}) => {
  const t = translations[currentLang];
  const isTamil = currentLang === 'ta';

  const [currentStep, setCurrentStep] = useState<number>(
    typeof initialStep === 'number' && initialStep >= 1 && initialStep <= 5 ? initialStep : 1
  );
  const [isReviewing, setIsReviewing] = useState<boolean>(initialStep === 'review');
  const [formData, setFormData] = useState<CitizenProfileData>(() => initialData || getSavedProfileData());
  const [isCompleted, setIsCompleted] = useState<boolean>(initialStep === 6);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);

  const [notifications, setNotifications] = useState<CitizenNotification[]>([
    {
      id: 'notif-1',
      titleEn: 'CMCHIS Health Card Active',
      titleTa: 'CMCHIS மருத்துவ காப்பீடு புதுப்பிக்கப்பட்டது',
      descEn: 'Your family cashless limit of ₹5 Lakhs is active across empanelled hospitals.',
      descTa: 'உங்கள் குடும்பத்திற்கான ₹5 லட்சம் மருத்துவ சிகிச்சை அட்டை பயன்பாட்டில் உள்ளது.',
      timeEn: '2 hours ago',
      timeTa: '2 மணி நேரத்திற்கு முன்',
      read: false,
      type: 'scheme',
    },
    {
      id: 'notif-2',
      titleEn: 'Pudhumai Penn Verification Window Open',
      titleTa: 'புதுமைப் பெண் கல்வி உதவித்தொகை சரிபார்ப்பு',
      descEn: 'Priya’s 2nd year undergraduate attendance verification submitted by college.',
      descTa: 'மகள் பிரியாவின் கல்லூரி வருகைப் பதிவு வெற்றிகரமாக சரிபார்க்கப்பட்டது.',
      timeEn: 'Yesterday',
      timeTa: 'நேற்று',
      read: false,
      type: 'document',
    },
  ]);

  const [stepError, setStepError] = useState<string | null>(null);

  const handleUpdateFormData = (updated: Partial<CitizenProfileData>) => {
    setStepError(null);
    setFormData((prev) => {
      const next = { ...prev, ...updated };
      try {
        localStorage.setItem('urimai_aram_citizen_profile', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const registeredPhoneRef = React.useRef<string>(
    (initialData?.phoneNumber || '').replace(/\D/g, '').slice(-10)
  );

  const handleNext = async () => {
    const err = validateProfileStep(currentStep, formData, isTamil);
    if (err) {
      setStepError(err);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (currentStep === 1 && apiConfig.baseUrl && formData.phoneNumber) {
      const enteredDigits = formData.phoneNumber.replace(/\D/g, '').slice(-10);
      const isSameAsOwnRegistered =
        enteredDigits.length === 10 &&
        enteredDigits === registeredPhoneRef.current &&
        Boolean(getAuthToken());
      if (!isSameAsOwnRegistered) {
        try {
          await ensureNewCitizenAuth(formData.phoneNumber, formData.fullName);
          registeredPhoneRef.current = enteredDigits;
        } catch (authErr) {
          if (authErr instanceof ApiError && authErr.status === 409) {
            setStepError(
              isTamil
                ? 'இந்த மொபைல் எண் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது. உள்நுழையவும் அல்லது வேறு எண்ணைப் பயன்படுத்தவும்.'
                : 'This mobile number is already registered. Please log in or use a different number.'
            );
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
        }
      }
    }
    setStepError(null);
    if (currentStep < 5) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (apiConfig.baseUrl) {
        const idDigits = (formData.idDocNumber || '').replace(/\D/g, '');
        const aadhaarLast4 =
          formData.idDocType === 'aadhaar' && idDigits.length >= 4 ? idDigits.slice(-4) : null;
        const profilePayload = {
          full_name: formData.fullName,
          phone_number: formData.phoneNumber,
          gender: formData.gender,
          age: formData.age === '' ? null : Number(formData.age),
          dob: formData.dob,
          marital_status: formData.maritalStatus,
          id_doc_type: formData.idDocType,
          aadhaar_last4: aadhaarLast4,
          is_step1_unknown: formData.isStep1Unknown,
          education_level: formData.educationLevel,
          occupation_type: formData.occupationType,
          is_student_enrolled: formData.isStudentEnrolled,
          is_step2_unknown: formData.isStep2Unknown,
          annual_income: formData.annualIncome === '' ? null : Number(formData.annualIncome),
          income_certificate_available: formData.incomeCertificateAvailable,
          bpl_status: formData.bplStatus,
          land_holding_acres: formData.landHoldingAcres === '' ? null : Number(formData.landHoldingAcres),
          is_step3_unknown: formData.isStep3Unknown,
          housing_type: formData.housingType,
          roof_type: formData.roofType,
          electricity_connection: formData.electricityConnection,
          cooking_gas_lpg: formData.cookingGasLPG,
          is_step4_unknown: formData.isStep4Unknown,
          social_category: formData.socialCategory,
          differently_abled: formData.differentlyAbled,
          bank_account_linked: formData.bankAccountLinked,
          is_step5_unknown: formData.isStep5Unknown,
        };
        (async () => {
          try {
            await ensureBackendAuth(formData.phoneNumber, formData.fullName);
            await updateMyProfile(profilePayload);
            await completeMyProfile();
          } catch (err) {
            if (err instanceof ApiError && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
              clearAuthToken();
              const refreshed = await ensureBackendAuth(formData.phoneNumber, formData.fullName);
              if (refreshed) {
                await updateMyProfile(profilePayload);
                await completeMyProfile();
              }
            }
          }
        })().catch(() => {});
      }
      // Step 5 leads to Profile Review screen
      setIsReviewing(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onNavigateBack();
    }
  };

  const handleRestart = () => {
    setIsCompleted(false);
    setIsReviewing(false);
    setCurrentStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isReviewing) {
    return (
      <ProfileReviewPage
        currentLang={currentLang}
        formData={formData}
        onNavigateBack={() => {
          setIsReviewing(false);
          setCurrentStep(5);
        }}
        onNavigateHome={onNavigateHome}
        onOpenLanguage={onOpenLanguage}
        onSelectSection={(step) => {
          setIsReviewing(false);
          setCurrentStep(step);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onMakeCorrections={() => {
          setIsReviewing(false);
          setCurrentStep(4);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onConfirm={() => {
          setIsReviewing(false);
          setIsCompleted(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div className="relative w-full mx-auto min-h-screen bg-[#FAF7EF] text-[#202820] flex flex-col justify-between overflow-x-hidden pt-1 pb-6 antialiased select-none">
      {/* Main Content Area */}
      <main className="w-full flex-1 flex flex-col justify-start px-4 sm:px-5 pb-4">
        {/* =========================================================================
            2. BRAND HEADER with Logo, Language Selector & Notification Bell
           ========================================================================= */}
        <div className="-mx-4 sm:-mx-5">
          <DashboardHeader
            currentLang={currentLang}
            unreadCount={notifications.filter((n) => !n.read).length}
            onOpenLanguage={onOpenLanguage}
            onOpenNotifications={() => setIsNotificationDrawerOpen(true)}
            onNavigateHome={onNavigateHome}
          />
        </div>

        {/* =========================================================================
            3. PAGE INTRODUCTION: Back Arrow, Title & Explanatory Description
           ========================================================================= */}
        <section className="w-full mt-3 sm:mt-4 mb-4">
          {/* Back Arrow & Heading Row */}
          <div className="flex items-start gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => { if (isCompleted) { setIsCompleted(false); setCurrentStep(5); } else if (isReviewing) { setIsReviewing(false); } else if (currentStep > 1) { setCurrentStep(currentStep - 1); } else { onNavigateBack(); } }}
              className="mt-0.5 p-1 -ml-1 text-[#155B4D] hover:bg-[#E5F1E7]/60 active:scale-95 rounded-full transition-all cursor-pointer shrink-0"
              aria-label={t.back}
            >
              <ArrowLeft className="w-5.5 h-5.5 sm:w-6 sm:h-6 stroke-[2.4]" />
            </button>

            <div className="flex-1 flex flex-col">
              <h1
                className={`text-[#155B4D] font-bold text-[22px] sm:text-[25px] leading-[1.25] tracking-tight text-left ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {t.citizenProfileTitle}
              </h1>

              <p
                className={`text-[#59635F] text-[13px] sm:text-[14px] font-normal leading-snug mt-1.5 text-left ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {t.citizenProfileDesc}
              </p>
            </div>
          </div>
        </section>

        {/* =========================================================================
            4. FIVE-STEP QUESTIONNAIRE PROGRESS PANEL
           ========================================================================= */}
        {!isCompleted && (
          <div className="w-full mb-4">
            <QuestionnaireProgress
              currentLang={currentLang}
              currentStep={currentStep}
              totalSteps={5}
              onSelectStep={(step) => {
                if (step <= currentStep) {
                  setStepError(null);
                  setCurrentStep(step);
                } else {
                  const err = validateProfileStep(currentStep, formData, isTamil);
                  if (err) {
                    setStepError(err);
                  } else {
                    setStepError(null);
                    setCurrentStep(step);
                  }
                }
              }}
            />
            {stepError && (
              <div
                role="alert"
                className={`mt-3 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 ${
                  isTamil ? 'font-tamil' : ''
                }`}
              >
                {stepError}
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            5. ACTIVE FORM PANEL OR COMPLETION CARD
           ========================================================================= */}
        <div className="w-full">
          {isCompleted ? (
            <ProfileCompletedCard
              currentLang={currentLang}
              formData={formData}
              onContinueToHousehold={() => {
                onSaveProfile?.(formData);
                onContinueToHousehold?.();
              }}
              onNavigateToExplorer={onNavigateToExplorer}
              onNavigateToDashboard={onNavigateToDashboard}
              onRestart={handleRestart}
            />
          ) : (
            <>
              {currentStep === 1 && (
                <PersonalInformationForm
                  currentLang={currentLang}
                  formData={formData}
                  onChange={handleUpdateFormData}
                />
              )}

              {currentStep === 2 && (
                <EducationWorkForm
                  currentLang={currentLang}
                  formData={formData}
                  onChange={handleUpdateFormData}
                />
              )}

              {currentStep === 3 && (
                <IncomeLivelihoodForm
                  currentLang={currentLang}
                  formData={formData}
                  onChange={handleUpdateFormData}
                />
              )}

              {currentStep === 4 && (
                <HousingAssetsForm
                  currentLang={currentLang}
                  formData={formData}
                  onChange={handleUpdateFormData}
                />
              )}

              {currentStep === 5 && (
                <OtherDetailsForm
                  currentLang={currentLang}
                  formData={formData}
                  onChange={handleUpdateFormData}
                />
              )}

              {/* =========================================================================
                  6. BOTTOM NAVIGATION ACTIONS (Previous / Next)
                 ========================================================================= */}
              <div className="w-full grid grid-cols-2 gap-3 sm:gap-4 mt-4.5 mb-2">
                {/* Previous Button (Outlined) */}
                <button
                  type="button"
                  onClick={handlePrevious}
                  className="w-full min-h-[48px] sm:min-h-[52px] px-2.5 bg-white hover:bg-[#FAF7EF] active:scale-[0.98] border-[1.5px] border-[#155B4D] rounded-[14px] text-[#155B4D] font-bold text-[13.5px] sm:text-[15.5px] flex items-center justify-center gap-1 transition-all cursor-pointer shadow-2xs"
                >
                  <ChevronLeft className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.4] shrink-0" />
                  <span className={`leading-tight ${isTamil ? 'font-tamil' : ''}`}>
                    {t.navPrevious}
                  </span>
                </button>

                {/* Next Button (Deep Teal Solid) */}
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-full min-h-[48px] sm:min-h-[52px] px-2.5 bg-[#155B4D] hover:bg-[#10483D] active:scale-[0.98] rounded-[14px] text-white font-bold text-[13.5px] sm:text-[15.5px] flex items-center justify-center gap-1 transition-all cursor-pointer shadow-sm"
                >
                  <span className={`leading-tight ${isTamil ? 'font-tamil' : ''}`}>
                    {currentStep === 5 ? t.navFinish : t.navNext}
                  </span>
                  <ChevronRight className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.4] shrink-0" />
                </button>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Shared Notifications Drawer */}
      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        currentLang={currentLang}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onSelectNotification={(id) =>
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          )
        }
        onClose={() => setIsNotificationDrawerOpen(false)}
      />
    </div>
  );
};
