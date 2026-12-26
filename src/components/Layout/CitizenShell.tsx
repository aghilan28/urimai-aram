import React from 'react';
import { Language } from '../../types';
import { BottomNav } from '../Dashboard/BottomNav';

export type CitizenTab = 'home' | 'schemes' | 'results' | 'account';

interface CitizenShellProps {
  currentLang: Language;
  activeTab: CitizenTab;
  onNavigateHome: () => void;
  onNavigateSchemes: () => void;
  onNavigateResults: () => void;
  onNavigateAccount: () => void;
  children: React.ReactNode;
}

export const CitizenShell: React.FC<CitizenShellProps> = ({
  currentLang,
  activeTab,
  onNavigateHome,
  onNavigateSchemes,
  onNavigateResults,
  onNavigateAccount,
  children,
}) => {
  const isTamil = currentLang === 'ta';
  const navItems: Array<{ id: CitizenTab; label: string; onClick: () => void }> = [
    { id: 'home', label: isTamil ? 'முகப்பு' : 'Home', onClick: onNavigateHome },
    { id: 'schemes', label: isTamil ? 'திட்டங்கள்' : 'Schemes', onClick: onNavigateSchemes },
    { id: 'results', label: isTamil ? 'என் முடிவுகள்' : 'My Results', onClick: onNavigateResults },
    { id: 'account', label: isTamil ? 'கணக்கு' : 'Account', onClick: onNavigateAccount },
  ];

  return (
    <div className="w-full max-w-[430px] md:max-w-[960px] lg:max-w-[1100px] mx-auto min-h-screen bg-[#FBF7E9] flex flex-col relative">
      {/* Desktop Top Bar (hidden on mobile where BottomNav is shown) */}
      <nav
        aria-label="Desktop Navigation"
        className="hidden md:flex items-center justify-end gap-2 px-5 pt-2.5 pb-1 border-b border-[#E6DFCE]/70 bg-[#FFFDF6]/80"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              activeTab === item.id
                ? 'bg-[#EAF1DF] text-[#145B45]'
                : 'text-[#183D32] hover:bg-[#EAF1DF]/50'
            } ${isTamil ? 'font-tamil' : ''}`}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <div className="flex-1 w-full pb-[calc(76px+env(safe-area-inset-bottom,0px))] md:pb-8">
        {children}
      </div>
      <BottomNav
        currentLang={currentLang}
        activeItem={activeTab}
        onNavigateHome={onNavigateHome}
        onNavigateSchemes={onNavigateSchemes}
        onNavigateResults={onNavigateResults}
        onNavigateAccount={onNavigateAccount}
      />
    </div>
  );
};
