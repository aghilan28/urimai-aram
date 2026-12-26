import React from 'react';
import { ArrowLeft, Info, ShieldAlert } from 'lucide-react';
import { Language } from '../../types';
import { BrandHeader } from '../BrandHeader';

interface RecoverPageProps {
  currentLang: Language;
  onOpenLanguage: () => void;
  onBackToLogin: () => void;
}

export const RecoverPage: React.FC<RecoverPageProps> = ({
  currentLang,
  onOpenLanguage,
  onBackToLogin,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <div className="w-full max-w-[430px] mx-auto min-h-screen bg-[#FBF7EF] flex flex-col pb-8">
      <BrandHeader currentLang={currentLang} onOpenLanguage={onOpenLanguage} />

      <div className="px-5 pt-4">
        <button
          type="button"
          onClick={onBackToLogin}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil ? 'உள்நுழைவுக்குத் திரும்பு' : 'Back to Sign In'}
          </span>
        </button>

        <div className="bg-white rounded-2xl border border-[#E5DFD4] p-5 shadow-xs space-y-4">
          <div className="w-11 h-11 rounded-full bg-[#FCE8A2]/60 flex items-center justify-center text-[#155B4D]">
            <ShieldAlert className="w-5 h-5" />
          </div>

          <h1 className={`text-xl font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'கணக்கு மீட்பு' : 'Account Recovery'}
          </h1>

          <p className={`text-sm text-[#555B54] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil
              ? 'கடவுச்சொல் மீட்பு மற்றும் கைபேசி எண் மாற்றம் ஆகியவை பாதுகாப்பான கணக்கு மீட்பு சேவை மூலம் விரைவில் வழங்கப்படும்.'
              : 'Password recovery and phone number changes will be available through the secure account recovery service.'}
          </p>

          <div className="p-3.5 rounded-xl bg-[#FBF7EF] border border-[#E5DFD4] flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#155B4D] shrink-0 mt-0.5" />
            <p className={`text-xs text-[#555B54] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'முன்னோட்டப் பதிப்பில் சுய-சேவை கடவுச்சொல் மீட்பு இயக்கப்படவில்லை.'
                : 'Self-service password recovery is not active in this frontend demonstration.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onBackToLogin}
            className={`w-full py-3 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-sm cursor-pointer ${isTamil ? 'font-tamil' : ''}`}
          >
            {isTamil ? 'உள்நுழைவுக்குத் திரும்பு' : 'Return to Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
};
