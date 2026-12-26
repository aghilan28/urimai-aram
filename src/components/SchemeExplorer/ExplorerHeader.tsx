import React from 'react';
import { Language } from '../../types';
import { BrandLockup } from '../common/BrandLogo';

interface ExplorerHeaderProps {
  currentLang: Language;
  onBack: () => void;
  onOpenLanguage: () => void;
}

export const ExplorerHeader: React.FC<ExplorerHeaderProps> = ({
  currentLang,
  onBack,
  onOpenLanguage,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <header className="w-full px-3 sm:px-5 pt-3 sm:pt-3.5 pb-1.5 flex items-center justify-between gap-2 select-none">
      {/* Left side: Back Arrow + Brand Lockup */}
      <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink">
        {/* Back Arrow button */}
        <button
          onClick={onBack}
          type="button"
          aria-label="Back to Landing Page"
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[#20231F] hover:bg-black/5 active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <svg
            className="w-5 h-5 stroke-[2.5]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        {/* Brand Lockup */}
        <button
          type="button"
          onClick={onBack}
          className="cursor-pointer hover:opacity-90 active:scale-98 transition-all text-left min-w-0"
        >
          <BrandLockup showSubtitle={false} />
        </button>
      </div>

      {/* Right side: Language Selector Pill */}
      <div className="flex items-center justify-end shrink-0">
        <button
          onClick={onOpenLanguage}
          type="button"
          aria-label="Change language / மொழி தேர்வு"
          className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-[#FAF7EF] active:scale-95 border border-[#E5DFD4] rounded-full shadow-2xs transition-all duration-150 cursor-pointer h-[30px] shrink-0"
        >
          {/* Translate / Multi-language glyph 文A */}
          <span className="text-[11px] text-[#20231F] font-medium leading-none select-none">文A</span>

          {/* Language Label */}
          <span
            className={`text-[11.5px] font-semibold text-[#20231F] ${
              isTamil ? 'font-tamil' : ''
            }`}
          >
            {isTamil ? 'தமிழ்' : 'English'}
          </span>

          {/* Down Chevron */}
          <svg
            className="w-3 h-3 text-[#20231F] stroke-[2.2] shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      </div>
    </header>
  );
};
