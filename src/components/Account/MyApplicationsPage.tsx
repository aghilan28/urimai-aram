import React from 'react';
import { ArrowLeft, ClipboardList } from 'lucide-react';
import { schemesData } from '../../data/schemes';
import { Language } from '../../types';
import { DashboardHeader } from '../Dashboard/DashboardHeader';
import { SchemeCard } from '../SchemeExplorer/SchemeCard';

export interface CheckedApplicationItem {
  schemeId: string;
  checkedAt: string;
}

interface MyApplicationsPageProps {
  currentLang: Language;
  applications: CheckedApplicationItem[];
  savedSchemeIds: string[];
  onToggleSaveScheme: (schemeId: string) => void;
  onBack: () => void;
  onOpenLanguage: () => void;
  onNavigateHome: () => void;
  onSelectScheme: (schemeId: string) => void;
  onExploreSchemes: () => void;
}

export const MyApplicationsPage: React.FC<MyApplicationsPageProps> = ({
  currentLang,
  applications,
  savedSchemeIds,
  onToggleSaveScheme,
  onBack,
  onOpenLanguage,
  onNavigateHome,
  onSelectScheme,
  onExploreSchemes,
}) => {
  const isTamil = currentLang === 'ta';
  const schemeMap = React.useMemo(
    () => new Map(schemesData.map((s) => [s.schemeId, s])),
    []
  );

  const resolvedItems = applications
    .map((item) => ({
      ...item,
      scheme: schemeMap.get(item.schemeId),
    }))
    .filter((item): item is CheckedApplicationItem & { scheme: NonNullable<typeof item.scheme> } =>
      Boolean(item.scheme)
    );

  return (
    <div className="w-full max-w-[430px] mx-auto min-h-screen bg-[#FBF7EF] flex flex-col pb-24">
      <DashboardHeader
        currentLang={currentLang}
        onOpenLanguage={onOpenLanguage}
        onOpenNotifications={() => {}}
        onNavigateHome={onNavigateHome}
      />

      <main className="px-4 pt-3 space-y-4 flex-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#155B4D] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className={isTamil ? 'font-tamil' : ''}>
            {isTamil ? 'கணக்கிற்குத் திரும்பு' : 'Back to Account'}
          </span>
        </button>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className={`text-xl font-bold text-[#20231F] leading-snug ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil ? 'என் விண்ணப்பங்கள்' : 'My Applications'}
            </h1>
            <p className={`text-xs text-[#555B54] mt-0.5 ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'நீங்கள் தகுதி சரிபார்த்த திட்டங்கள் இங்கே சேமிக்கப்படும்'
                : 'Schemes you have checked eligibility for'}
            </p>
          </div>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#E8F3EB] border border-[#CFE4D4] text-[#155B4D] text-xs font-bold">
            {resolvedItems.length}
          </span>
        </div>

        {resolvedItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5DFD4] p-6 text-center space-y-3.5 shadow-2xs">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F3EB] text-[#155B4D] flex items-center justify-center mx-auto">
              <ClipboardList className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className={`text-base font-bold text-[#20231F] ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'இன்னும் எந்தத் திட்டமும் சரிபார்க்கப்படவில்லை' : 'No Applications Checked Yet'}
              </h2>
              <p className={`text-xs text-[#555B54] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil
                  ? 'திட்ட விவரப் பக்கத்தில் "என் தகுதியைச் சரிபார்" என்பதைக் கிளிக் செய்யும்போது அது இங்கே பட்டியலிடப்படும்.'
                  : 'When you click "Check My Eligibility" on any scheme, it will appear here for quick access.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onExploreSchemes}
              className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white text-sm font-bold cursor-pointer transition-colors ${
                isTamil ? 'font-tamil' : ''
              }`}
            >
              {isTamil ? 'திட்டங்களைப் பார்க்க' : 'Explore Schemes'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {resolvedItems.map(({ schemeId, scheme }) => (
              <SchemeCard
                key={schemeId}
                scheme={scheme}
                currentLang={currentLang}
                isSaved={savedSchemeIds.includes(schemeId)}
                onToggleSave={(id, e) => {
                  e.stopPropagation();
                  onToggleSaveScheme(id);
                }}
                onClick={onSelectScheme}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
