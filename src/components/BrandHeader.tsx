import React from 'react';
import { User } from 'lucide-react';
import { Language } from '../types';
import { BrandLockup } from './common/BrandLogo';

interface BrandHeaderProps {
  currentLang: Language;
  isAuthenticated?: boolean;
  onOpenLanguage: () => void;
  onNavigateToDashboard?: () => void;
  onNavigateToLogin?: () => void;
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({
  currentLang,
  isAuthenticated = false,
  onOpenLanguage,
  onNavigateToDashboard,
  onNavigateToLogin,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <header className="w-full px-3.5 sm:px-5 pt-3 sm:pt-3.5 pb-1.5 flex items-center justify-between gap-2 select-none">
      {/* Brand Lockup: Uncompressed horizontal lockup matching reference */}
      <BrandLockup showSubtitle />

      {/* Right controls: stacked cleanly on mobile, inline on sm+ */}
      <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-1.5 sm:gap-2 shrink-0">
        {/* Language Selector Pill */}
        <button
          onClick={onOpenLanguage}
          type="button"
          aria-label="Change language / மொழி தேர்வு"
          className="flex items-center gap-1 px-2.5 py-1 bg-[#FFFDF6] hover:bg-[#FAF7EF] active:scale-95 border border-[#E5DFD4] rounded-full shadow-2xs transition-all duration-150 cursor-pointer h-[29px] sm:h-[31px] shrink-0 sm:order-2"
        >
          {/* Translate / Multi-language glyph 文A */}
          <span className="text-[11px] text-[#202820] font-medium leading-none select-none">文A</span>

          {/* Language Label */}
          <span
            className={`text-[11.5px] font-semibold text-[#202820] ${
              isTamil ? 'font-tamil' : ''
            }`}
          >
            {isTamil ? 'தமிழ்' : 'English'}
          </span>

          {/* Down Chevron */}
          <svg
            className="w-3 h-3 text-[#202820] stroke-[2.2] shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {isAuthenticated && onNavigateToDashboard && (
          <button
            onClick={onNavigateToDashboard}
            type="button"
            aria-label="Citizen Dashboard"
            className="flex items-center gap-1 px-2.5 py-1 bg-[#E8F3EB] hover:bg-[#DDF0E1] text-[#155B4D] active:scale-95 border border-[#CFE4D4] rounded-full shadow-2xs text-[11px] sm:text-[11.5px] font-semibold transition-all cursor-pointer h-[27px] sm:h-[31px] shrink-0 sm:order-1"
          >
            <User className="w-3.5 h-3.5 stroke-[2.2] shrink-0" />
            <span className={isTamil ? 'font-tamil' : ''}>
              {isTamil ? 'முகப்பு' : 'Dashboard'}
            </span>
          </button>
        )}
        {!isAuthenticated && onNavigateToLogin && (
          <button
            onClick={onNavigateToLogin}
            type="button"
            aria-label="Sign In"
            className="flex items-center gap-1 px-2.5 py-1 bg-[#E8F3EB] hover:bg-[#DDF0E1] text-[#155B4D] active:scale-95 border border-[#CFE4D4] rounded-full shadow-2xs text-[11px] sm:text-[11.5px] font-semibold transition-all cursor-pointer h-[27px] sm:h-[31px] shrink-0 sm:order-1"
          >
            <User className="w-3.5 h-3.5 stroke-[2.2] shrink-0" />
            <span className={isTamil ? 'font-tamil' : ''}>
              {isTamil ? 'உள்நுழை' : 'Sign In'}
            </span>
          </button>
        )}
      </div>
    </header>
  );
};
