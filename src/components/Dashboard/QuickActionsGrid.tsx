import React from 'react';
import { ArrowRight, BarChart3, ClipboardCheck, Home, LayoutGrid, Search } from 'lucide-react';
import { Language } from '../../types';

interface QuickActionsGridProps {
  currentLang: Language;
  onManageHousehold: () => void;
  onUpdateProfile: () => void;
  onExploreSchemes: () => void;
  onMyResults: () => void;
}

export const QuickActionsGrid: React.FC<QuickActionsGridProps> = ({
  currentLang,
  onManageHousehold,
  onUpdateProfile,
  onExploreSchemes,
  onMyResults,
}) => {
  const isTamil = currentLang === 'ta';

  const actions = [
    {
      id: 'household',
      title: isTamil ? 'குடும்ப நிர்வாகம்' : 'Manage Household',
      icon: Home,
      onClick: onManageHousehold,
    },
    {
      id: 'profile',
      title: isTamil ? 'சுயவிவரம் புதுப்பி' : 'Update Profile',
      icon: ClipboardCheck,
      onClick: onUpdateProfile,
    },
    {
      id: 'explore',
      title: isTamil ? 'திட்டங்கள் அறிக' : 'Explore Schemes',
      icon: Search,
      onClick: onExploreSchemes,
    },
    {
      id: 'results',
      title: isTamil ? 'என் முடிவுகள்' : 'My Results',
      icon: BarChart3,
      onClick: onMyResults,
    },
  ];

  return (
    <section className="mx-4 sm:mx-5 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-[#145B45]" />
          <h2 className={`text-[15px] sm:text-base font-bold text-[#145B45] ${isTamil ? 'font-tamil' : ''}`}>
            {isTamil ? 'விரைவு செயல்கள்' : 'Quick Actions'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onExploreSchemes}
          className={`inline-flex items-center gap-1 text-xs font-semibold text-[#145B45] hover:underline cursor-pointer ${
            isTamil ? 'font-tamil' : ''
          }`}
        >
          <span>{isTamil ? 'அனைத்தும்' : 'View All'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="bg-[#FFFDF6] hover:bg-[#F5F9EE] active:scale-[0.98] border border-[#E6E0CE] rounded-2xl py-2.5 px-1 sm:p-3.5 flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer shadow-[0_1px_3px_rgba(20,91,69,0.05)] min-h-[78px] min-w-0 overflow-hidden"
            >
              <Icon className="w-5 h-5 text-[#145B45] stroke-[2.2] shrink-0" />
              <span
                className={`w-full font-semibold text-[#173B31] leading-snug break-words ${
                  isTamil ? 'font-tamil text-[9.5px] sm:text-[11px]' : 'text-[10.5px] sm:text-xs'
                }`}
              >
                {item.title}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
