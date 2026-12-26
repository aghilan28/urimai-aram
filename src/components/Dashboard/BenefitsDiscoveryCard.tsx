import React from 'react';
import { ChevronRight, Lightbulb } from 'lucide-react';
import { Language } from '../../types';

interface BenefitsDiscoveryCardProps {
  currentLang: Language;
  onClick: () => void;
}

export const BenefitsDiscoveryCard: React.FC<BenefitsDiscoveryCardProps> = ({
  currentLang,
  onClick,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <section className="mx-4 sm:mx-5">
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left bg-[#FDF3D1] hover:bg-[#FBECC0] active:scale-[0.99] border border-[#EFE0AC] rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-all cursor-pointer shadow-[0_2px_8px_rgba(232,184,63,0.1)]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#F8E299] flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5 text-[#B45309] fill-[#E8B83F]" />
          </div>
          <div className="min-w-0">
            <h3 className={`text-sm font-bold text-[#183D32] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'நீங்கள் தவறவிடக்கூடிய நன்மைகள்' : 'Benefits You Might Be Missing'}
            </h3>
            <p className={`text-xs text-[#6F766D] mt-0.5 ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'நீங்கள் இன்னும் ஆராயாத நலத்திட்டங்களைக் கண்டறியுங்கள்!'
                : "Discover support you haven't explored!"}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-[#145B45] shrink-0" />
      </button>
    </section>
  );
};
