import React from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { CitizenProfileData, Language } from '../../types';

interface ProfileCompletedCardProps {
  currentLang: Language;
  formData: CitizenProfileData;
  onContinueToHousehold?: () => void;
  onNavigateToExplorer: () => void;
  onNavigateToDashboard: () => void;
  onRestart: () => void;
}

export const ProfileCompletedCard: React.FC<ProfileCompletedCardProps> = ({
  currentLang,
  formData,
  onContinueToHousehold,
  onNavigateToExplorer,
  onNavigateToDashboard,
  onRestart,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <article className="w-full bg-white rounded-[24px] border border-[#E5ECE5] shadow-[0_4px_20px_rgba(21,91,77,0.06)] p-5 sm:p-6 flex flex-col items-center text-center box-border animate-fade-in">
      {/* Success Badge */}
      <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[#E5F1E7] border border-[#CCE3D1] flex items-center justify-center text-[#155B4D] mb-4 shadow-sm">
        <CheckCircle2 className="w-9 h-9 sm:w-10 sm:h-10 stroke-[2.2]" />
      </div>

      <h3
        className={`text-[#155B4D] font-bold text-[18px] sm:text-[21px] leading-snug mb-2 ${
          isTamil ? 'font-tamil' : ''
        }`}
      >
        {isTamil
          ? 'சுயவிவரம் வெற்றிகரமாகப் பதிவு செய்யப்பட்டது!'
          : 'Citizen Profile Completed Successfully!'}
      </h3>

      <p
        className={`text-[#59635F] text-[13px] sm:text-[14px] leading-relaxed max-w-[340px] mb-5 ${
          isTamil ? 'font-tamil' : ''
        }`}
      >
        {isTamil
          ? 'உங்கள் தனிப்பட்ட, கல்வி, வருமானம் மற்றும் குடும்பத் தகவல்கள் புதுப்பிக்கப்பட்டுள்ளன. இதன்மூலம் உங்களுக்குரிய அரசு நலத்திட்டங்களை துல்லியமாக அறியலாம்.'
          : 'Your personal, educational, income and household details have been updated. You can now discover accurately matched government schemes.'}
      </p>

      {/* Summary Chips */}
      <div className="w-full bg-[#FAF8F2] border border-[#EBE6D9] rounded-[16px] p-4 mb-5 divide-y divide-[#EBE6D9] text-left">
        <div className="pb-2.5 flex items-center justify-between gap-3">
          <span className={`text-[12px] sm:text-[13px] text-[#626A62] shrink-0 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'பெயர்' : 'Citizen Name'}
          </span>
          <span className="font-bold text-[13px] text-[#155B4D] text-right truncate min-w-0">
            {formData.fullName || (isTamil ? 'ராஜேஷ் குமார்' : 'Rajesh Kumar')}
          </span>
        </div>
        <div className="py-2.5 flex items-center justify-between gap-3">
          <span className={`text-[12px] sm:text-[13px] text-[#626A62] shrink-0 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'வயது / பாலினம்' : 'Age / Gender'}
          </span>
          <span className={`font-semibold text-[12.5px] sm:text-[13px] text-[#202820] text-right shrink-0 ${isTamil ? 'font-tamil' : ''}`}>
            {formData.age || '42'} {isTamil ? 'வயது' : 'Yrs'} ·{' '}
            {formData.gender === 'Female'
              ? isTamil
                ? 'பெண்'
                : 'Female'
              : isTamil
              ? 'ஆண்'
              : 'Male'}
          </span>
        </div>
        <div className="pt-2.5 flex items-center justify-between gap-3">
          <span className={`text-[12px] sm:text-[13px] text-[#626A62] shrink-0 ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'சுயவிவர நிலை' : 'Profile Status'}
          </span>
          <span className={`inline-flex items-center gap-1 text-[#155B4D] font-bold bg-[#E5F1E7] px-2.5 py-0.5 rounded-full text-[11px] shrink-0 ${isTamil ? 'font-tamil' : ''}`}>
            <Sparkles className="w-3 h-3 shrink-0" />
            100% {isTamil ? 'நிறைவு' : 'Verified'}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="w-full flex flex-col gap-2.5">
        {onContinueToHousehold ? (
          <button
            type="button"
            onClick={onContinueToHousehold}
            className="w-full min-h-[50px] py-3 px-4 bg-[#155B4D] hover:bg-[#10483D] active:scale-[0.98] rounded-[14px] text-white font-bold text-[14px] sm:text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
          >
            <span className={`text-center leading-snug ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'குடும்பத்தை அமைக்க' : 'Continue to Household Management'}
            </span>
            <ArrowRight className="w-4.5 h-4.5 stroke-[2.5] shrink-0" />
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onNavigateToExplorer}
              className="w-full min-h-[50px] py-3 px-4 bg-[#155B4D] hover:bg-[#10483D] active:scale-[0.98] rounded-[14px] text-white font-bold text-[14px] sm:text-[15px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
            >
              <span className={`text-center leading-snug ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'பொருத்தமான திட்டங்களைக் காண்க' : 'Explore Matching Schemes'}
              </span>
              <ArrowRight className="w-4.5 h-4.5 stroke-[2.5] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onNavigateToDashboard}
              className="w-full min-h-[48px] px-4 bg-white hover:bg-[#FAF7EF] active:scale-[0.98] border-[1.5px] border-[#155B4D] rounded-[14px] text-[#155B4D] font-bold text-[14px] sm:text-[15px] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
            >
              <span className={isTamil ? 'font-tamil' : ''}>
                {isTamil ? 'முகப்புக்குச் செல்க' : 'Back to Citizen Dashboard'}
              </span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onRestart}
          className="flex items-center justify-center gap-1.5 text-[12.5px] text-[#59635F] hover:text-[#155B4D] mt-1 font-medium transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil ? 'சுயவிவரத்தை மீண்டும் திருத்த' : 'Edit profile answers'}
          </span>
        </button>
      </div>
    </article>
  );
};
