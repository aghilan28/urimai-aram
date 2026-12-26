import React from 'react';
import { Language } from '../../types';
import { BrandLockup } from '../common/BrandLogo';

interface DashboardHeaderProps {
  currentLang: Language;
  unreadCount?: number;
  onOpenLanguage: () => void;
  onOpenNotifications: () => void;
  onNavigateHome: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  currentLang,
  unreadCount = 2,
  onOpenLanguage,
  onOpenNotifications,
  onNavigateHome,
}) => {
  const isTamil = currentLang === 'ta';

  return (
    <header className="w-full px-3.5 sm:px-5 pt-3 sm:pt-3.5 pb-1.5 flex items-center justify-between gap-2 select-none">
      {/* Left side: Shared Official Brand Lockup */}
      <button
        type="button"
        onClick={onNavigateHome}
        className="cursor-pointer hover:opacity-90 active:scale-98 transition-all text-left"
        aria-label="Urimai Aram Home"
      >
        <BrandLockup showSubtitle />
      </button>

      {/* Right side: Language Selector Pill */}
      <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
        {/* Language Selector Pill */}
        <button
          onClick={onOpenLanguage}
          type="button"
          aria-label="Change language / மொழி தேர்வு"
          className="flex items-center gap-1 px-2.5 py-1 bg-[#FFFDF6] hover:bg-[#FAF7EF] active:scale-95 border border-[#E5DFD4] rounded-full shadow-2xs transition-all duration-150 cursor-pointer h-[29px] sm:h-[31px] shrink-0"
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
      </div>
    </header>
  );
};
