import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CitizenProfileData, HouseholdMember, HouseholdProfile, Language } from '../../types';
import {
  ensureBackendAuth,
  fetchRecommendations,
} from '../../services/api/backendApi';
import { apiConfig } from '../../services/api/config';
import {
  classifyAllSchemes,
  reconcileWithBackendOutcomes,
} from '../../utils/schemeClassifier';
import { BenefitsDiscoveryCard } from './BenefitsDiscoveryCard';
import { DashboardHeader } from './DashboardHeader';
import { DashboardHero } from './DashboardHero';
import { CitizenNotification, NotificationDrawer } from './modals/NotificationDrawer';
import { QuickActionsGrid } from './QuickActionsGrid';
import {
  RecommendedDashboardScheme,
  RecommendedSchemesSection,
} from './RecommendedSchemesSection';
import { UrimaiAssistantCard } from './UrimaiAssistantCard';
import { WelfareSnapshotCard } from './WelfareSnapshotCard';

interface CitizenDashboardProps {
  currentLang: Language;
  citizenName?: string;
  citizenProfile?: CitizenProfileData;
  householdProfile?: HouseholdProfile;
  completionPercentage?: number;
  onOpenLanguage: () => void;
  onNavigateToExplorer: () => void;
  onNavigateToScheme: (schemeId: string) => void;
  onNavigateToLanding: () => void;
  onNavigateToHousehold: () => void;
  onNavigateToProfile: () => void;
  onNavigateToResults: () => void;
  onNavigateToAccount: () => void;
  householdMembers?: HouseholdMember[];
  onUpdateMembers?: (members: HouseholdMember[]) => void;
}

export const CitizenDashboard: React.FC<CitizenDashboardProps> = ({
  currentLang,
  citizenName,
  citizenProfile,
  householdProfile,
  completionPercentage: propCompletionPercentage,
  onOpenLanguage,
  onNavigateToExplorer,
  onNavigateToScheme,
  onNavigateToLanding,
  onNavigateToHousehold,
  onNavigateToProfile,
  onNavigateToResults,
  onNavigateToAccount,
  householdMembers: propHouseholdMembers,
}) => {
  const isTamil = currentLang === 'ta';
  const householdMembers = propHouseholdMembers || [];
  const completionPercentage = propCompletionPercentage ?? 0;

  const [notifications, setNotifications] = useState<CitizenNotification[]>([]);
  const [isNotificationDrawerOpen, setIsNotificationDrawerOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [backendOutcomes, setBackendOutcomes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!apiConfig.baseUrl) return;
    let cancelled = false;
    (async () => {
      try {
        await ensureBackendAuth(citizenProfile?.phoneNumber, citizenName);
        const res = await fetchRecommendations();
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const item of res.items || []) {
          const sid = typeof item.scheme_id === 'string' ? item.scheme_id : '';
          const out = typeof item.overall_outcome === 'string' ? item.overall_outcome : '';
          if (sid && out) {
            map[sid] = out;
          }
        }
        setBackendOutcomes(map);
      } catch {
        // Gracefully use local classifier over real profile & catalogue
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [citizenProfile?.phoneNumber, citizenName]);

  const summary = useMemo(() => {
    const base = classifyAllSchemes(citizenProfile, householdProfile, householdMembers);
    return reconcileWithBackendOutcomes(base, backendOutcomes);
  }, [citizenProfile, householdProfile, householdMembers, backendOutcomes]);

  const identifiedCount = summary.counts.suggested;
  const availableToExploreCount = summary.counts.suggested;
  const needsInfoCount = summary.counts.insufficient_info;

  const recommendedSchemes: RecommendedDashboardScheme[] = useMemo(() => {
    const suggested = summary.results.filter((r) => r.classification === 'suggested');
    const source =
      suggested.length > 0
        ? suggested.slice(0, 3)
        : summary.results.filter((r) => r.classification === 'insufficient_info').slice(0, 2);

    return source.map((item) => ({
      schemeId: item.scheme.schemeId,
      titleEn: item.scheme.schemeName,
      titleTa: item.scheme.schemeNameTa,
      descriptionEn: item.scheme.summary || '',
      descriptionTa: item.scheme.summaryTa || '',
      category: item.scheme.category,
      status: item.classification === 'suggested' ? 'relevant' : 'needs_info',
    }));
  }, [summary]);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <div className="relative w-full min-h-screen bg-[#FBF7E9] text-[#183D32] flex flex-col overflow-x-hidden antialiased">
      <main className="w-full flex-1 flex flex-col gap-4 pb-6">
        <DashboardHeader
          currentLang={currentLang}
          unreadCount={unreadNotificationsCount}
          onOpenLanguage={onOpenLanguage}
          onOpenNotifications={() => setIsNotificationDrawerOpen(true)}
          onNavigateHome={onNavigateToLanding}
        />

        <DashboardHero
          currentLang={currentLang}
          citizenName={citizenName || citizenProfile?.fullName}
        />

        <WelfareSnapshotCard
          currentLang={currentLang}
          completionPercentage={completionPercentage}
          identifiedCount={identifiedCount}
          availableToExploreCount={availableToExploreCount}
          needsInfoCount={needsInfoCount}
          isLoading={false}
          onExploreSchemes={onNavigateToResults}
          onUpdateProfile={onNavigateToProfile}
        />

        <QuickActionsGrid
          currentLang={currentLang}
          onManageHousehold={onNavigateToHousehold}
          onUpdateProfile={onNavigateToProfile}
          onExploreSchemes={onNavigateToExplorer}
          onMyResults={onNavigateToResults}
        />

        <BenefitsDiscoveryCard
          currentLang={currentLang}
          onClick={onNavigateToExplorer}
        />

        <RecommendedSchemesSection
          currentLang={currentLang}
          schemes={recommendedSchemes}
          completionPercentage={completionPercentage}
          isLoading={false}
          onSelectScheme={onNavigateToScheme}
          onViewAll={onNavigateToResults}
          onCompleteProfile={onNavigateToProfile}
        />
      </main>

      <NotificationDrawer
        isOpen={isNotificationDrawerOpen}
        currentLang={currentLang}
        notifications={notifications}
        onSelectNotification={() => setIsNotificationDrawerOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onClose={() => setIsNotificationDrawerOpen(false)}
      />

      {isAssistantOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-[380px] bg-[#FFFDF6] border border-[#D4E2C6] rounded-3xl p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={`text-base font-bold text-[#145B45] ${isTamil ? 'font-tamil' : ''}`}>
                {isTamil ? 'உரிமை AI உதவியாளர்' : 'Urimai AI Assistant'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAssistantOpen(false)}
                className="p-1.5 rounded-full hover:bg-black/5 text-[#6F766D] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className={`text-xs text-[#6F766D] leading-relaxed ${isTamil ? 'font-tamil' : ''}`}>
              {isTamil
                ? 'நேரடி AI உரையாடல் சேவை தற்போது இணைக்கப்படவில்லை. உங்கள் சுயவிவரத்தின் அடிப்படையில் தகுதியான திட்டங்களைக் காண கீழே உள்ள விருப்பங்களைப் பயன்படுத்தவும்.'
                : 'The live AI chat service is not currently connected. Use Explore Schemes or My Results below to discover schemes matched to your verified profile.'}
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsAssistantOpen(false);
                  onNavigateToExplorer();
                }}
                className="flex-1 py-2.5 rounded-full bg-[#145B45] text-white text-xs font-bold cursor-pointer"
              >
                {isTamil ? 'திட்டங்களைப் பார்' : 'Explore Schemes'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAssistantOpen(false);
                  onNavigateToResults();
                }}
                className="flex-1 py-2.5 rounded-full bg-[#EAF1DF] text-[#145B45] text-xs font-bold cursor-pointer"
              >
                {isTamil ? 'என் முடிவுகள்' : 'My Results'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
