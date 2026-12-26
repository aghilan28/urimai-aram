import React from 'react';
import { ArrowRight, Headphones } from 'lucide-react';
import { Language } from '../../types';

interface UrimaiAssistantCardProps {
  currentLang: Language;
  onChatNow: () => void;
}

export const UrimaiAssistantCard: React.FC<UrimaiAssistantCardProps> = ({
  currentLang,
  onChatNow,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <section className="mx-4 sm:mx-5">
      <div className="relative bg-[#EAF1DF] border border-[#D4E2C6] rounded-2xl px-3.5 py-3 sm:p-4 flex items-center justify-between gap-2 shadow-[0_2px_8px_rgba(20,91,69,0.04)] overflow-hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FFFDF6] border border-[#D4E2C6] flex items-center justify-center shrink-0">
            <Headphones className="w-4.5 h-4.5 text-[#145B45]" />
          </div>
          <div className="min-w-0">
            <h3 className={`text-[13.5px] sm:text-sm font-bold text-[#145B45] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'உரிமை AI உதவியாளர்' : 'Urimai AI Assistant'}
            </h3>
            <p className={`text-[11.5px] sm:text-xs text-[#6F766D] mt-0.5 ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'கேளுங்கள். அறியுங்கள். விண்ணப்பிக்கவும்.' : 'Ask. Know. Apply.'}
            </p>
          </div>
        </div>

        {/* Friendly AI Assistant Character */}
        <svg
          aria-hidden="true"
          className="w-12 h-12 shrink-0 hidden xs:block sm:block"
          viewBox="0 0 64 64"
          fill="none"
        >
          <circle cx="34" cy="30" r="15" fill="#FFFFFF" stroke="#145B45" strokeWidth="2.5" />
          <rect x="23" y="23" width="22" height="13" rx="6.5" fill="#145B45" />
          <circle cx="29.5" cy="29.5" r="2" fill="#FFFDF6" />
          <circle cx="38.5" cy="29.5" r="2" fill="#FFFDF6" />
          <path d="M31 33.5C32.5 35 35.5 35 37 33.5" stroke="#FFFDF6" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18 30C18 21.1634 25.1634 14 34 14C42.8366 14 50 21.1634 50 30" stroke="#145B45" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="15" y="26" width="5" height="9" rx="2.5" fill="#145B45" />
          <rect x="48" y="26" width="5" height="9" rx="2.5" fill="#145B45" />
          <path d="M24 46C24 42.6863 26.6863 40 30 40H38C41.3137 40 44 42.6863 44 46V52H24V46Z" fill="#FFFFFF" stroke="#145B45" strokeWidth="2.5" />
          <path d="M14 21L10 18M13 26L8 26M16 17L13 13" stroke="#E8B83F" strokeWidth="2" strokeLinecap="round" />
        </svg>

        <button
          type="button"
          onClick={onChatNow}
          className={`shrink-0 px-3.5 sm:px-4 py-2 rounded-full bg-[#145B45] hover:bg-[#0D4737] active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
            isTamil ? 'font-tamil' : ''
          }`}
        >
          <span>{isTamil ? 'உரையாடு' : 'Chat Now'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
