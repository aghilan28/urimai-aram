import React from 'react';
import { ClipboardCheck, Home, LayoutGrid, User } from 'lucide-react';
import { translations } from '../../data/translations';
import { Language } from '../../types';

interface BottomNavProps {
  currentLang: Language;
  activeItem?: 'home' | 'schemes' | 'results' | 'account';
  onNavigateHome: () => void;
  onNavigateSchemes: () => void;
  onNavigateResults: () => void;
  onNavigateAccount: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentLang,
  activeItem = 'home',
  onNavigateHome,
  onNavigateSchemes,
  onNavigateResults,
  onNavigateAccount,
}) => {
  const t = translations[currentLang];
  const isTamil = currentLang === 'ta';

  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] md:hidden bg-[#FFFDF6] pt-1.5 pb-[max(env(safe-area-inset-bottom),10px)] z-40 select-none border-t border-[#E6DFCE] shadow-[0_-4px_16px_rgba(20,91,69,0.06)]"
      role="navigation"
      aria-label="Citizen Dashboard Navigation"
    >
      <div className="grid grid-cols-4 items-center max-w-[400px] mx-auto px-2 gap-1">
        {/* 1. Home (முகப்பு) - Selected with Pale Green Pill */}
        <div className="flex items-center justify-center min-w-0">
          <button
            type="button"
            onClick={onNavigateHome}
            className={`w-full max-w-[82px] py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
              activeItem === 'home'
                ? 'bg-[#EAF1DF] text-[#145B45]'
                : 'text-[#183D32] hover:text-[#145B45]'
            }`}
            aria-current={activeItem === 'home' ? 'page' : undefined}
          >
            <Home className={`w-5 h-5 mb-0.5 ${activeItem === 'home' ? 'fill-[#145B45] text-[#145B45]' : 'text-[#183D32]'}`} />
            <span
              className={`font-bold leading-tight ${
                isTamil ? 'font-tamil text-[10.5px]' : 'text-[10.5px]'
              }`}
            >
              {t.navHome}
            </span>
          </button>
        </div>

        {/* 2. Schemes (திட்டங்கள்) */}
        <div className="flex items-center justify-center min-w-0">
          <button
            type="button"
            onClick={onNavigateSchemes}
            className={`w-full max-w-[82px] py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
              activeItem === 'schemes'
                ? 'bg-[#EAF1DF] text-[#145B45]'
                : 'text-[#183D32] hover:text-[#145B45]'
            }`}
            aria-current={activeItem === 'schemes' ? 'page' : undefined}
          >
            <LayoutGrid className={`w-5 h-5 mb-0.5 ${activeItem === 'schemes' ? 'fill-[#145B45] text-[#145B45]' : 'stroke-[2]'}`} />
            <span
              className={`font-bold leading-tight ${
                isTamil ? 'font-tamil text-[10.5px]' : 'text-[10.5px]'
              }`}
            >
              {t.navSchemes}
            </span>
          </button>
        </div>

        {/* 3. My Results (என் முடிவுகள்) */}
        <div className="flex items-center justify-center min-w-0">
          <button
            type="button"
            onClick={onNavigateResults}
            className={`w-full max-w-[82px] py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
              activeItem === 'results'
                ? 'bg-[#EAF1DF] text-[#145B45]'
                : 'text-[#183D32] hover:text-[#145B45]'
            }`}
            aria-current={activeItem === 'results' ? 'page' : undefined}
          >
            {activeItem === 'results' ? (
              <svg className="w-5 h-5 mb-0.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="8" y="2" width="8" height="4" rx="1" fill="#145B45" stroke="#145B45" strokeWidth="1.5" />
                <path
                  d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"
                  fill="#145B45"
                  stroke="#145B45"
                  strokeWidth="1.5"
                />
                <path
                  d="m9 14 2 2 4-4"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <ClipboardCheck className="w-5 h-5 mb-0.5 stroke-[2]" />
            )}
            <span
              className={`font-bold leading-tight ${
                isTamil ? 'font-tamil text-[10.5px]' : 'text-[10.5px]'
              }`}
            >
              {t.navMyResults}
            </span>
          </button>
        </div>

        {/* 4. Account (கணக்கு) */}
        <div className="flex items-center justify-center min-w-0">
          <button
            type="button"
            onClick={onNavigateAccount}
            className={`w-full max-w-[82px] py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
              activeItem === 'account'
                ? 'bg-[#EAF1DF] text-[#145B45]'
                : 'text-[#183D32] hover:text-[#145B45]'
            }`}
            aria-current={activeItem === 'account' ? 'page' : undefined}
          >
            <User className={`w-5 h-5 mb-0.5 ${activeItem === 'account' ? 'fill-[#145B45] text-[#145B45]' : 'stroke-[2]'}`} />
            <span
              className={`font-bold leading-tight ${
                isTamil ? 'font-tamil text-[10.5px]' : 'text-[10.5px]'
              }`}
            >
              {t.navAccount}
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
};
