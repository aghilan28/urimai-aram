import React, { useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { CitizenProfilePage } from './components/CitizenProfile/CitizenProfilePage';
import { ProfileReviewPage } from './components/CitizenProfile/ProfileReviewPage';
import { CitizenDashboard } from './components/Dashboard/CitizenDashboard';
import { HouseholdManagementPage } from './components/Household/HouseholdManagementPage';
import { LandingPage } from './components/LandingPage';
import { LanguageModal } from './components/LanguageModal';
import { SchemeDiscoveryPage } from './components/SchemeDiscovery/SchemeDiscoveryPage';
import { SchemeResultsPage } from './components/SchemeResults/SchemeResultsPage';
import { SchemeEligibilityPage } from './components/SchemeEligibility/SchemeEligibilityPage';
import { EvidenceAssistancePage } from './components/EvidenceAssistance/EvidenceAssistancePage';
import { ApplicationGuidancePage } from './components/ApplicationGuidance/ApplicationGuidancePage';
import { ApplicationTutorialPage } from './components/ApplicationGuidance/ApplicationTutorialPage';
import { AccountSettingsPage } from './components/Account/AccountSettingsPage';
import { CheckedApplicationItem, MyApplicationsPage } from './components/Account/MyApplicationsPage';
import { OperatorDashboardPage } from './components/Operator/OperatorDashboardPage';
import { OperatorApplicationsPage } from './components/Operator/OperatorApplicationsPage';
import { AdminPortalPage } from './components/Admin/AdminPortalPage';
import { ReviewerPortalPage } from './components/Reviewer/ReviewerPortalPage';
import { AdminDashboardPage } from './components/Admin/AdminDashboardPage';
import { AdminReviewPage } from './components/Admin/AdminReviewPage';
import { AdminAuditPage } from './components/Admin/AdminAuditPage';
import { SchemeDetailPage } from './components/SchemeDetail/SchemeDetailPage';
import { ExplorerFilters, SchemeExplorerPage } from './components/SchemeExplorer/SchemeExplorerPage';
import { LoginPage } from './components/Auth/LoginPage';
import { RegisterPage } from './components/Auth/RegisterPage';
import { RecoverPage } from './components/Auth/RecoverPage';
import { StaffLoginPage } from './components/Auth/StaffLoginPage';
import { CitizenShell, CitizenTab } from './components/Layout/CitizenShell';
import { IntroSplash } from './components/common/IntroSplash';
import { resolveSchemeId, schemesData } from './data/schemes';
import { CitizenProfileData, HouseholdMember, HouseholdProfile, Language } from './types';
import { filterValidSavedSchemeIds, parseSchemeRouteId } from './utils/schemeCatalog';
import {
  clearAuthToken,
  ensureBackendAuth,
  getCurrentUser,
  getMyProfile,
  loginUser,
  registerUser,
} from './services/api/backendApi';
import { apiConfig } from './services/api/config';
import {
  calculateProfileCompletion,
  clearDemoSession,
  clearOnboardingComplete,
  DemoSession,
  EMPTY_CITIZEN_PROFILE,
  getFirstIncompleteProfileStep,
  getSavedPreviousAccount,
  getSavedSession,
  isHouseholdComplete,
  isOnboardingComplete,
  isProfileComplete,
  markOnboardingComplete,
  saveDemoSession,
  savePreviousAccount,
  SavedPreviousAccount,
} from './utils/demoAuth';

type PageRoute = 'landing' | 'explorer' | 'detail' | 'login' | 'register' | 'recover' | 'staff-login' | 'dashboard' | 'household' | 'profile' | 'review' | 'discovery' | 'results' | 'eligibility' | 'evidence' | 'guidance' | 'tutorial' | 'account' | 'applications' | 'operator-dashboard' | 'operator-applications' | 'admin-dashboard' | 'admin-review' | 'admin-audit';

const getSavedLanguage = (): Language => {
  try {
    const saved = localStorage.getItem('urimai_aram_lang');
    if (saved === 'ta' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'ta';
};

const getSavedSchemeIds = (): string[] => {
  try {
    const saved = localStorage.getItem('urimai_aram_saved_schemes');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const validIds = new Set(schemesData.map((scheme) => scheme.schemeId));
        return parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id));
      }
    }
  } catch {
    // ignore
  }
  // Default to empty saved schemes for new citizens
  return [];
};

const defaultHouseholdMembers: HouseholdMember[] = [];

const getSavedHouseholdMembers = (): HouseholdMember[] => {
  try {
    const saved = localStorage.getItem('urimai_aram_household_members');
    if (saved) return JSON.parse(saved);
  } catch {
    // ignore
  }
  return defaultHouseholdMembers;
};

const defaultHouseholdProfile: HouseholdProfile = {
  headName: '',
  headNameTa: '',
  rationCardNumber: '',
  annualIncome: 0,
  district: '',
  districtTa: '',
  taluk: '',
  talukTa: '',
  housingType: 'rented',
  areaType: 'rural',
};

const getSavedHouseholdProfile = (): HouseholdProfile => {
  try {
    const saved = localStorage.getItem('urimai_aram_household_profile');
    if (saved) return JSON.parse(saved);
  } catch {
    // ignore
  }
  return defaultHouseholdProfile;
};

const parseRouteFromLocation = (): { page: PageRoute; schemeId?: string } => {
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase();

  // 1. Check Hash first (supports direct link, bookmark, or in-app hash routing)
  if (hash.startsWith('#scheme/')) {
    const id = hash.replace('#scheme/', '').trim();
    return id ? { page: 'detail', schemeId: resolveSchemeId(id) } : { page: 'explorer' };
  }
  if (hash.startsWith('#/schemes/') || hash.startsWith('#schemes/')) {
    const id = hash.replace(/^#\/?schemes\//, '').trim();
    return id ? { page: 'detail', schemeId: resolveSchemeId(id) } : { page: 'explorer' };
  }
  if (hash === '#explore' || hash === '#schemes' || hash === '#/schemes') {
    return { page: 'explorer' };
  }
  if (hash === '#dashboard' || hash === '#/dashboard') {
    return { page: 'dashboard' };
  }
  if (hash === '#household' || hash === '#/household') {
    return { page: 'household' };
  }
  if (hash === '#profile' || hash === '#/profile') {
    return { page: 'profile' };
  }
  if (hash === '#review' || hash === '#/review') {
    return { page: 'review' };
  }
  if (hash === '#discovery' || hash === '#/discovery') {
    return { page: 'discovery' };
  }
  if (hash === '#results' || hash === '#/results') {
    return { page: 'results' };
  }
  if (hash.startsWith('#eligibility/') || hash.startsWith('#scheme-eligibility/')) {
    const id = hash.replace(/^#(eligibility|scheme-eligibility)\//, '').trim();
    return id ? { page: 'eligibility', schemeId: resolveSchemeId(id) } : { page: 'explorer' };
  }
  if (hash === '#eligibility' || hash === '#/eligibility' || hash === '#scheme-eligibility') {
    return { page: 'explorer' };
  }
  if (hash.startsWith('#evidence/') || hash.startsWith('#documents/')) {
    const id = parseSchemeRouteId(hash.replace(/^#(evidence|documents)\//, ''));
    return id ? { page: 'evidence', schemeId: resolveSchemeId(id) } : { page: 'explorer' };
  }
  if (hash === '#evidence' || hash === '#/evidence' || hash === '#documents' || hash === '#/documents') {
    return { page: 'explorer' };
  }
  if (hash.startsWith('#guidance/') || hash.startsWith('#/guidance/')) {
    const id = parseSchemeRouteId(hash.replace(/^#\/?guidance\//, ''));
    return id ? { page: 'guidance', schemeId: id } : { page: 'explorer' };
  }
  if (hash.startsWith('#tutorial/') || hash.startsWith('#/tutorial/')) {
    const id = parseSchemeRouteId(hash.replace(/^#\/?tutorial\//, ''));
    return id ? { page: 'tutorial', schemeId: id } : { page: 'explorer' };
  }
  if (hash === '#account' || hash === '#/account' || hash === '#settings' || hash === '#/settings') {
    return { page: 'account' };
  }
  if (hash === '#operator/applications' || hash === '#/operator/applications' || hash === '#op-apps') {
    return { page: 'operator-applications' };
  }
  if (hash === '#operator' || hash === '#/operator' || hash === '#operator/dashboard' || hash === '#/operator/dashboard' || hash === '#op-dash') {
    return { page: 'operator-dashboard' };
  }
  if (hash.startsWith('#admin/audit/')) {
    const id = hash.replace('#admin/audit/', '').trim();
    return { page: 'admin-audit', schemeId: id || 'APP-2026-084721' };
  }
  if (hash === '#admin/audit' || hash === '#/admin/audit') {
    return { page: 'admin-audit', schemeId: 'APP-2026-084721' };
  }
  if (hash === '#admin/review' || hash === '#/admin/review' || hash === '#admin/rules' || hash === '#/admin/rules') {
    return { page: 'admin-review' };
  }
  if (hash === '#admin' || hash === '#/admin' || hash === '#admin/dashboard' || hash === '#/admin/dashboard') {
    return { page: 'admin-dashboard' };
  }
  if (hash === '#login' || hash === '#/login') {
    return { page: 'login' };
  }
  if (hash === '#register' || hash === '#/register') {
    return { page: 'register' };
  }
  if (hash === '#recover' || hash === '#/recover') {
    return { page: 'recover' };
  }
  if (hash === '#staff/login' || hash === '#/staff/login') {
    return { page: 'staff-login' };
  }
  if (hash === '#landing' || hash === '#/' || hash === '#home') {
    return { page: 'landing' };
  }

  // 2. Check Pathname (for direct URL navigation)
  if (path.startsWith('/schemes/') && path.length > '/schemes/'.length) {
    const id = path.replace('/schemes/', '').replace(/\/$/, '').trim();
    return id ? { page: 'detail', schemeId: resolveSchemeId(id) } : { page: 'explorer' };
  }
  if (path.startsWith('/eligibility/') && path.length > '/eligibility/'.length) {
    const id = path.replace('/eligibility/', '').replace(/\/$/, '').trim();
    return id ? { page: 'eligibility', schemeId: resolveSchemeId(id) } : { page: 'explorer' };
  }
  if (path.startsWith('/evidence/') && path.length > '/evidence/'.length) {
    const id = parseSchemeRouteId(path.replace('/evidence/', ''));
    return id ? { page: 'evidence', schemeId: id } : { page: 'explorer' };
  }
  if (path.startsWith('/guidance/') && path.length > '/guidance/'.length) {
    const id = parseSchemeRouteId(path.replace('/guidance/', ''));
    return id ? { page: 'guidance', schemeId: id } : { page: 'explorer' };
  }
  if (path.startsWith('/tutorial/') && path.length > '/tutorial/'.length) {
    const id = parseSchemeRouteId(path.replace('/tutorial/', ''));
    return id ? { page: 'tutorial', schemeId: id } : { page: 'explorer' };
  }
  if (path === '/schemes' || path === '/schemes/') {
    return { page: 'explorer' };
  }
  if (path === '/dashboard' || path === '/dashboard/') {
    return { page: 'dashboard' };
  }
  if (path === '/household' || path === '/household/') {
    return { page: 'household' };
  }
  if (path === '/profile' || path === '/profile/') {
    return { page: 'profile' };
  }
  if (path === '/review' || path === '/review/') {
    return { page: 'review' };
  }
  if (path === '/discovery' || path === '/discovery/') {
    return { page: 'discovery' };
  }
  if (path === '/results' || path === '/results/') {
    return { page: 'results' };
  }
  if (path === '/eligibility' || path === '/eligibility/') {
    return { page: 'explorer' };
  }
  if (path === '/evidence' || path === '/evidence/' || path === '/documents' || path === '/documents/') {
    return { page: 'explorer' };
  }
  if (path === '/account' || path === '/account/' || path === '/settings' || path === '/settings/') {
    return { page: 'account' };
  }
  if (path === '/operator/applications' || path === '/operator/applications/') {
    return { page: 'operator-applications' };
  }
  if (path === '/operator' || path === '/operator/' || path === '/operator/dashboard' || path === '/operator/dashboard/') {
    return { page: 'operator-dashboard' };
  }
  if (path.startsWith('/admin/audit/')) {
    const id = path.replace('/admin/audit/', '').replace(/\/$/, '').trim();
    return { page: 'admin-audit', schemeId: id || 'APP-2026-084721' };
  }
  if (path === '/admin/audit' || path === '/admin/audit/') {
    return { page: 'admin-audit', schemeId: 'APP-2026-084721' };
  }
  if (path === '/admin/review' || path === '/admin/review/' || path === '/admin/rules' || path === '/admin/rules/') {
    return { page: 'admin-review' };
  }
  if (path === '/admin' || path === '/admin/' || path === '/admin/dashboard' || path === '/admin/dashboard/') {
    return { page: 'admin-dashboard' };
  }

  if (path === '/login' || path === '/login/') {
    return { page: 'login' };
  }
  if (path === '/register' || path === '/register/') {
    return { page: 'register' };
  }
  if (path === '/recover' || path === '/recover/') {
    return { page: 'recover' };
  }
  if (path === '/staff/login' || path === '/staff/login/') {
    return { page: 'staff-login' };
  }

  // Default initial landing route
  return { page: 'landing' };
};

export default function App() {
  const initialRoute = parseRouteFromLocation();
  const [currentPage, setCurrentPage] = useState<PageRoute>(initialRoute.page);
  const [selectedSchemeId, setSelectedSchemeId] = useState<string>(initialRoute.schemeId || '');
  const [guidanceDocSummary, setGuidanceDocSummary] = useState<{ mandatory: number; completed: number } | null>(null);
  const [selectedAdminAppId, setSelectedAdminAppId] = useState<string>(initialRoute.schemeId || 'APP-2026-084721');
  const [originPage, setOriginPage] = useState<'explorer' | 'dashboard'>('explorer');
  const [currentLang, setCurrentLang] = useState<Language>(getSavedLanguage);
  const [savedSchemeIds, setSavedSchemeIds] = useState<string[]>(getSavedSchemeIds);
  const [householdMembers, setHouseholdMembers] = useState<HouseholdMember[]>(getSavedHouseholdMembers);
  const [householdProfile, setHouseholdProfile] = useState<HouseholdProfile>(getSavedHouseholdProfile);
  const [showIntro, setShowIntro] = useState(true);
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const [selectedDiscoveryCategories, setSelectedDiscoveryCategories] = useState<string[]>(['income', 'health', 'agriculture']);
  const [demoSession, setDemoSession] = useState<DemoSession | null>(getSavedSession);
  const [onboardingDone, setOnboardingDone] = useState<boolean>(isOnboardingComplete);
  const [previousAccount, setPreviousAccount] = useState<SavedPreviousAccount | null>(getSavedPreviousAccount);
  const [checkedApplications, setCheckedApplications] = useState<CheckedApplicationItem[]>(() => {
    try {
      const raw = localStorage.getItem('urimai_aram_checked_applications');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [redirectAfterLogin, setRedirectAfterLogin] = useState<{ page: PageRoute; schemeId?: string } | null>(null);
  const [accountChooserSchemeId, setAccountChooserSchemeId] = useState<string | null>(null);
  const [chooserPhone, setChooserPhone] = useState('');
  const [chooserUsePhone, setChooserUsePhone] = useState(false);
  const [chooserLoading, setChooserLoading] = useState(false);
  const [chooserError, setChooserError] = useState('');
  const [pendingEligibilitySchemeId, setPendingEligibilitySchemeId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('urimai_aram_pending_scheme');
    } catch {
      return null;
    }
  });
  const updatePendingScheme = (id: string | null) => {
    setPendingEligibilitySchemeId(id);
    try {
      if (id) localStorage.setItem('urimai_aram_pending_scheme', id);
      else localStorage.removeItem('urimai_aram_pending_scheme');
    } catch {
      // ignore
    }
  };
  const [citizenProfile, setCitizenProfile] = useState<CitizenProfileData>(() => {
    try {
      const saved = localStorage.getItem('urimai_aram_citizen_profile');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return EMPTY_CITIZEN_PROFILE;
  });

  // Hoisted explorer search & filter state to ensure filters persist when returning from Scheme Detail
  const [explorerFilters, setExplorerFilters] = useState<ExplorerFilters>({
    searchQuery: '',
    selectedCategory: 'all',
    selectedLevel: 'all',
    selectedSort: 'relevance',
    showSavedOnly: false,
  });

  // Handle Android hardware back button cleanly inside Capacitor
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    void CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && currentPage !== 'landing' && currentPage !== 'dashboard') {
        window.history.back();
        return;
      }
      if (currentPage !== 'landing' && currentPage !== 'dashboard') {
        setCurrentPage(demoSession?.isAuthenticated ? 'dashboard' : 'landing');
        return;
      }
      void CapApp.exitApp();
    }).then((handle) => {
      listenerHandle = handle;
    });
    return () => {
      if (listenerHandle) {
        void listenerHandle.remove();
      }
    };
  }, [currentPage, demoSession?.isAuthenticated]);

  // Apply saved global text size preference on startup
  useEffect(() => {
    try {
      const savedSize = localStorage.getItem('urimai_aram_text_size');
      const sizeMap: Record<string, string> = {
        small: '14px',
        normal: '16px',
        large: '18px',
        xlarge: '20px',
      };
      if (savedSize && sizeMap[savedSize]) {
        document.documentElement.style.fontSize = sizeMap[savedSize];
      }
    } catch {
      // ignore
    }
  }, []);

  // Handle URL hash changes and browser popstate for back/forward buttons
  useEffect(() => {
    const syncRouteFromUrl = () => {
      const route = parseRouteFromLocation();
      setCurrentPage(route.page);
      if (route.schemeId) {
        setSelectedSchemeId(route.schemeId);
      }
    };

    window.addEventListener('hashchange', syncRouteFromUrl);
    window.addEventListener('popstate', syncRouteFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncRouteFromUrl);
      window.removeEventListener('popstate', syncRouteFromUrl);
    };
  }, []);

  const navigateToLanding = () => {
    if (window.location.hash !== '#landing') {
      window.location.hash = '#landing';
    }
    setCurrentPage('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToExplorer = (showSavedOnly = false) => {
    if (window.location.hash !== '#explore') window.history.pushState(null, '', '#explore');
    setExplorerFilters((prev) => ({ ...prev, showSavedOnly }));
    setCurrentPage('explorer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToScheme = (id: string, origin: 'explorer' | 'dashboard' = 'explorer') => {
    setOriginPage(origin);
    setSelectedSchemeId(id);
    const targetHash = `#scheme/${id}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setCurrentPage('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToDashboard = () => {
    if (window.location.hash !== '#dashboard') window.history.pushState(null, '', '#dashboard');
    setCurrentPage('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHousehold = () => {
    if (window.location.hash !== '#household') {
      window.location.hash = '#household';
    }
    setCurrentPage('household');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [profileOrigin, setProfileOrigin] = useState<'household' | 'dashboard' | 'explorer'>('explorer');
  const [profileInitialStep, setProfileInitialStep] = useState<number | 'review'>(1);

  const navigateToProfile = (origin: 'household' | 'dashboard' | 'explorer' = 'explorer', step: number | 'review' = 1) => {
    setProfileOrigin(origin);
    setProfileInitialStep(step);
    if (window.location.hash !== '#profile') {
      window.location.hash = '#profile';
    }
    setCurrentPage('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToReview = () => {
    if (window.location.hash !== '#review') {
      window.location.hash = '#review';
    }
    setCurrentPage('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToDiscovery = () => {
    if (window.location.hash !== '#discovery') {
      window.location.hash = '#discovery';
    }
    setCurrentPage('discovery');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToResults = () => {
    if (window.location.hash !== '#results') window.history.pushState(null, '', '#results');
    setCurrentPage('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToEligibility = (schemeId: string) => {
    if (!schemeId) {
      navigateToExplorer();
      return;
    }
    setCheckedApplications((prev) => {
      const next: CheckedApplicationItem[] = [
        { schemeId, checkedAt: new Date().toISOString() },
        ...prev.filter((item) => item.schemeId !== schemeId),
      ];
      try {
        localStorage.setItem('urimai_aram_checked_applications', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setSelectedSchemeId(schemeId);
    if (window.location.hash !== `#eligibility/${schemeId}`) {
      window.location.hash = `#eligibility/${schemeId}`;
    }
    setCurrentPage('eligibility');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToEvidence = (schemeId: string) => {
    if (!schemeId) {
      navigateToExplorer();
      return;
    }
    setSelectedSchemeId(schemeId);
    if (window.location.hash !== `#evidence/${schemeId}`) {
      window.location.hash = `#evidence/${schemeId}`;
    }
    setCurrentPage('evidence');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToGuidance = (schemeId: string) => {
    setSelectedSchemeId(schemeId);
    setCurrentPage('guidance');
    window.location.hash = `#guidance/${schemeId}`;
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const navigateToTutorial = (schemeId: string) => {
    setSelectedSchemeId(schemeId);
    setCurrentPage('tutorial');
    window.location.hash = `#tutorial/${schemeId}`;
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const navigateToAccount = () => {
    if (window.location.hash !== '#account') window.history.pushState(null, '', '#account');
    setCurrentPage('account');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToOperatorDashboard = () => {
    if (window.location.hash !== '#operator/dashboard') {
      window.location.hash = '#operator/dashboard';
    }
    setCurrentPage('operator-dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToOperatorApplications = () => {
    if (window.location.hash !== '#operator/applications') {
      window.location.hash = '#operator/applications';
    }
    setCurrentPage('operator-applications');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdminDashboard = () => {
    if (window.location.hash !== '#admin/dashboard') {
      window.location.hash = '#admin/dashboard';
    }
    setCurrentPage('admin-dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdminReview = () => {
    if (window.location.hash !== '#admin/review') {
      window.location.hash = '#admin/review';
    }
    setCurrentPage('admin-review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdminAudit = (appId: string = 'APP-2026-084721') => {
    setSelectedAdminAppId(appId);
    if (window.location.hash !== `#admin/audit/${appId}`) {
      window.location.hash = `#admin/audit/${appId}`;
    }
    setCurrentPage('admin-audit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateBackFromProfile = () => {
    if (profileOrigin === 'explorer' || !onboardingDone) {
      navigateToExplorer();
    } else if (profileOrigin === 'dashboard') {
      navigateToDashboard();
    } else {
      navigateToHousehold();
    }
  };

  // Predictable back navigation from Scheme Detail according to origin
  const navigateBackFromDetail = () => {
    if (originPage === 'dashboard') {
      navigateToDashboard();
    } else {
      navigateToExplorer();
    }
  };

  const handleSelectLang = (lang: Language) => {
    setCurrentLang(lang);
    try {
      localStorage.setItem('urimai_aram_lang', lang);
    } catch {
      // ignore
    }
  };

  const handleToggleSaveScheme = (schemeId: string) => {
    setSavedSchemeIds((prev) => {
      const exists = prev.includes(schemeId);
      const validIds = new Set(schemesData.map((scheme) => scheme.schemeId));
      const next = (exists ? prev.filter((id) => id !== schemeId) : [...prev, schemeId]).filter((id) => validIds.has(id));
      try {
        localStorage.setItem('urimai_aram_saved_schemes', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleUpdateHouseholdMembers = (members: HouseholdMember[]) => {
    setHouseholdMembers(members);
    try {
      localStorage.setItem('urimai_aram_household_members', JSON.stringify(members));
    } catch {
      // ignore
    }
  };

  const handleUpdateHouseholdProfile = (profile: HouseholdProfile) => {
    setHouseholdProfile(profile);
    try {
      localStorage.setItem('urimai_aram_household_profile', JSON.stringify(profile));
    } catch {
      // ignore
    }
  };

  const handleUpdateCitizenProfile = (profile: CitizenProfileData) => {
    setCitizenProfile(profile);
    try {
      localStorage.setItem('urimai_aram_citizen_profile', JSON.stringify(profile));
    } catch {
      // ignore
    }
  };

  const handleCitizenLogin = async (phone: string, password?: string) => {
    clearAuthToken();
    handleUpdateHouseholdMembers([]);
    handleUpdateHouseholdProfile(defaultHouseholdProfile);
    try {
      localStorage.removeItem('urimai_aram_user_households');
    } catch {
      // ignore
    }
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (apiConfig.baseUrl && cleanPhone.length === 10) {
      const e164 = `+91${cleanPhone}`;
      if (password) {
        try {
          await loginUser({ phone: e164, password });
        } catch {
          await ensureBackendAuth(cleanPhone, citizenProfile.fullName);
        }
      } else {
        await ensureBackendAuth(cleanPhone, citizenProfile.fullName);
      }
    }
    const session: DemoSession = {
      isAuthenticated: true,
      role: 'citizen',
      name: citizenProfile.fullName || 'Citizen',
      phone,
      preferredLang: currentLang,
    };
    saveDemoSession(session);
    setDemoSession(session);
    if (redirectAfterLogin) {
      const target = redirectAfterLogin;
      setRedirectAfterLogin(null);
      if (target.schemeId) setSelectedSchemeId(target.schemeId);
      setCurrentPage(target.page);
    } else {
      setCurrentPage('dashboard');
      window.location.hash = '#dashboard';
    }
  };

  const handleCitizenRegister = async (data: { name: string; phone: string; password: string; preferredLang: Language }) => {
    clearAuthToken();
    const freshProfile: CitizenProfileData = { ...EMPTY_CITIZEN_PROFILE, fullName: data.name, phoneNumber: data.phone };
    handleUpdateCitizenProfile(freshProfile);
    handleUpdateHouseholdMembers([]);
    handleUpdateHouseholdProfile(defaultHouseholdProfile);
    try {
      localStorage.removeItem('urimai_aram_user_households');
    } catch {
      // ignore
    }
    const cleanPhone = data.phone.replace(/\D/g, '').slice(-10);
    if (apiConfig.baseUrl && cleanPhone.length === 10) {
      const e164 = `+91${cleanPhone}`;
      try {
        await registerUser({ phone: e164, password: data.password, full_name: data.name });
      } catch {
        // already registered
      }
      try {
        await loginUser({ phone: e164, password: data.password });
      } catch {
        await ensureBackendAuth(cleanPhone, data.name);
      }
    }
    setCurrentLang(data.preferredLang);
    const session: DemoSession = {
      isAuthenticated: true,
      role: 'citizen',
      name: data.name,
      phone: data.phone,
      preferredLang: data.preferredLang,
    };
    saveDemoSession(session);
    setDemoSession(session);
    setRedirectAfterLogin(null);
    setCurrentPage('dashboard');
    window.location.hash = '#dashboard';
  };

  const handleStaffLogin = (role: 'operator' | 'admin' | 'reviewer', staffId: string) => {
    const session: DemoSession = {
      isAuthenticated: true,
      role,
      name: staffId,
      phone: '',
      preferredLang: currentLang,
    };
    saveDemoSession(session);
    setDemoSession(session);
    if (role === 'operator') {
      setCurrentPage('operator-dashboard');
      window.location.hash = '#operator';
    } else if (role === 'reviewer') {
      setCurrentPage('admin-review');
      window.location.hash = '#admin/review';
    } else {
      setCurrentPage('admin-dashboard');
      window.location.hash = '#admin';
    }
  };

  const persistPreviousAccountIfValid = (
    prof: CitizenProfileData = citizenProfile,
    hhProf: HouseholdProfile = householdProfile,
    members: HouseholdMember[] = householdMembers
  ) => {
    if (prof.fullName?.trim() || prof.phoneNumber?.trim()) {
      const snapshot: SavedPreviousAccount = {
        citizenProfile: prof,
        householdProfile: hhProf,
        householdMembers: members,
        savedAt: new Date().toISOString(),
      };
      savePreviousAccount(snapshot);
      setPreviousAccount(snapshot);
    }
  };

  const handleLogout = () => {
    persistPreviousAccountIfValid();
    clearAuthToken();
    clearDemoSession();
    clearOnboardingComplete();
    setOnboardingDone(false);
    setDemoSession(null);
    handleUpdateHouseholdMembers([]);
    handleUpdateHouseholdProfile(defaultHouseholdProfile);
    handleUpdateCitizenProfile(EMPTY_CITIZEN_PROFILE);
    try {
      localStorage.removeItem('urimai_aram_user_households');
    } catch {
      // ignore
    }
    setRedirectAfterLogin(null);
    setCurrentPage('landing');
    window.location.hash = '#landing';
  };

  const citizenRoutes: PageRoute[] = ['dashboard', 'discovery', 'results', 'account', 'applications'];
  const operatorRoutes: PageRoute[] = ['operator-dashboard', 'operator-applications'];
  const adminOnlyRoutes: PageRoute[] = ['admin-dashboard'];
  const reviewerOnlyRoutes: PageRoute[] = ['admin-review', 'admin-audit'];

  useEffect(() => {
    if (currentPage === 'login' || currentPage === 'register' || currentPage === 'recover') {
      setCurrentPage(onboardingDone ? 'dashboard' : 'explorer');
    } else if (operatorRoutes.includes(currentPage) && demoSession?.role !== 'operator') {
      setCurrentPage(demoSession?.role === 'citizen' ? 'dashboard' : 'staff-login');
    } else if (adminOnlyRoutes.includes(currentPage) && demoSession?.role !== 'admin') {
      setCurrentPage(demoSession?.role === 'reviewer' ? 'admin-review' : demoSession?.role === 'citizen' ? 'dashboard' : 'staff-login');
    } else if (reviewerOnlyRoutes.includes(currentPage) && demoSession?.role !== 'reviewer') {
      setCurrentPage(demoSession?.role === 'admin' ? 'admin-dashboard' : demoSession?.role === 'citizen' ? 'dashboard' : 'staff-login');
    }
  }, [currentPage, demoSession, onboardingDone]);


  const validSavedSchemeIds = filterValidSavedSchemeIds(savedSchemeIds, schemesData);

  const isCitizenAuthenticated = Boolean(demoSession?.isAuthenticated && demoSession.role === 'citizen');
  const getActiveCitizenTab = (): CitizenTab => {
    if (currentPage === 'explorer' || currentPage === 'detail' || currentPage === 'discovery') return 'schemes';
    if (currentPage === 'results' || currentPage === 'eligibility' || currentPage === 'evidence' || currentPage === 'guidance' || currentPage === 'tutorial') return 'results';
    if (currentPage === 'account' || currentPage === 'household' || currentPage === 'applications') return 'account';
    return 'home';
  };
  const showCitizenShell = isCitizenAuthenticated && (
    citizenRoutes.includes(currentPage) || currentPage === 'explorer' || currentPage === 'detail' || currentPage === 'eligibility' || currentPage === 'evidence' || currentPage === 'guidance' || currentPage === 'tutorial' || (currentPage === 'household' && onboardingDone)
  );

  const pageContent = (
    <>
      {showIntro && <IntroSplash onComplete={() => setShowIntro(false)} />}
      {currentPage === 'landing' && (
        <LandingPage
          currentLang={currentLang}
          isAuthenticated={Boolean(demoSession?.isAuthenticated && demoSession.role === 'citizen')}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onNavigateToExplorer={navigateToExplorer}
          onNavigateToDashboard={() => { setCurrentPage('dashboard'); window.history.replaceState(null, '', '#dashboard'); }}
          onNavigateToLogin={undefined}
          onNavigateToStaffPortal={undefined}
        />
      )}

      {currentPage === 'staff-login' && (
        <StaffLoginPage
          currentLang={currentLang}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onBack={() => { setCurrentPage('landing'); window.history.replaceState(null, '', '#landing'); }}
          onStaffLogin={handleStaffLogin}
        />
      )}

      {currentPage === 'explorer' && (
        <SchemeExplorerPage
          currentLang={currentLang}
          savedSchemeIds={validSavedSchemeIds}
          filters={explorerFilters}
          onUpdateFilters={setExplorerFilters}
          onToggleSaveScheme={handleToggleSaveScheme}
          onBackToLanding={navigateToLanding}
          onSelectScheme={(id) => navigateToScheme(id, 'explorer')}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
        />
      )}

      {currentPage === 'detail' && (
        <SchemeDetailPage
          schemeId={selectedSchemeId}
          currentLang={currentLang}
          isSaved={validSavedSchemeIds.includes(selectedSchemeId)}
          hasBottomNav={showCitizenShell}
          origin={originPage}
          onToggleSave={handleToggleSaveScheme}
          onBack={navigateBackFromDetail}
          onBackToExplorer={navigateToExplorer}
          onHome={navigateToLanding}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onCheckEligibility={(id) => {
            const profDone = isProfileComplete(citizenProfile);
            const hhDone = isHouseholdComplete(householdProfile, householdMembers.length);
            if (!isCitizenAuthenticated) {
              updatePendingScheme(id);
              setChooserPhone('');
              setChooserUsePhone(false);
              setChooserError('');
              setAccountChooserSchemeId(id);
              return;
            }
            if (onboardingDone || (profDone && hhDone)) {
              if (!onboardingDone) {
                markOnboardingComplete();
                setOnboardingDone(true);
              }
              updatePendingScheme(null);
              navigateToEligibility(id);
            } else {
              updatePendingScheme(id);
              navigateToProfile('dashboard', 1);
            }
          }}
        />
      )}

      {currentPage === 'dashboard' && (
        <CitizenDashboard
          currentLang={currentLang}
          citizenName={demoSession?.name || citizenProfile.fullName}
          citizenProfile={citizenProfile}
          householdProfile={householdProfile}
          completionPercentage={calculateProfileCompletion(citizenProfile, householdMembers.length)}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onNavigateToExplorer={navigateToExplorer}
          onNavigateToScheme={(id) => navigateToScheme(id, 'dashboard')}
          onNavigateToLanding={navigateToLanding}
          onNavigateToHousehold={navigateToHousehold}
          onNavigateToProfile={() => navigateToProfile('dashboard', getFirstIncompleteProfileStep(citizenProfile))}
          onNavigateToResults={navigateToResults}
          onNavigateToAccount={navigateToAccount}
          householdMembers={householdMembers}
          onUpdateMembers={handleUpdateHouseholdMembers}
        />
      )}

      {currentPage === 'household' && (
        <HouseholdManagementPage
          currentLang={currentLang}
          citizenPhone={citizenProfile.phoneNumber || demoSession?.phone}
          isOnboarding={!onboardingDone}
          householdMembers={householdMembers}
          householdProfile={householdProfile}
          onUpdateMembers={handleUpdateHouseholdMembers}
          onUpdateProfile={handleUpdateHouseholdProfile}
          onNavigateBack={
            !onboardingDone
              ? () => navigateToProfile('dashboard', 5)
              : () => {
                  if (window.history.length > 1) {
                    window.history.back();
                  } else {
                    navigateToDashboard();
                  }
                }
          }
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onNavigateHome={navigateToLanding}
          onNavigateToProfile={() => navigateToProfile('household')}
          onContinueWithoutHousehold={() => {
            const session: DemoSession = {
              isAuthenticated: true,
              role: 'citizen',
              name: citizenProfile.fullName || 'Citizen',
              phone: citizenProfile.phoneNumber || '',
              preferredLang: currentLang,
            };
            saveDemoSession(session);
            setDemoSession(session);
            persistPreviousAccountIfValid();
            markOnboardingComplete();
            setOnboardingDone(true);
            const targetId = pendingEligibilitySchemeId;
            updatePendingScheme(null);
            if (targetId) {
              navigateToEligibility(targetId);
            } else {
              navigateToDashboard();
            }
          }}
          onContinueToReview={() => {
            if (isProfileComplete(citizenProfile)) {
              const session: DemoSession = {
                isAuthenticated: true,
                role: 'citizen',
                name: citizenProfile.fullName || householdProfile.headName || 'Citizen',
                phone: citizenProfile.phoneNumber || '',
                preferredLang: currentLang,
              };
              saveDemoSession(session);
              setDemoSession(session);
              persistPreviousAccountIfValid();
              markOnboardingComplete();
              setOnboardingDone(true);
              const targetId = pendingEligibilitySchemeId;
              updatePendingScheme(null);
              if (targetId) {
                window.history.replaceState(null, '', `#eligibility/${targetId}`);
                setSelectedSchemeId(targetId);
                setCurrentPage('eligibility');
              } else {
                navigateToResults();
              }
            } else {
              navigateToReview();
            }
          }}
        />
      )}

      {currentPage === 'profile' && (
        <CitizenProfilePage
          currentLang={currentLang}
          initialStep={profileInitialStep}
          initialData={citizenProfile}
          onSaveProfile={handleUpdateCitizenProfile}
          onContinueToHousehold={navigateToHousehold}
          onNavigateBack={navigateBackFromProfile}
          onNavigateHome={navigateToLanding}
          onNavigateToExplorer={navigateToExplorer}
          onNavigateToDashboard={navigateToDashboard}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
        />
      )}

      {currentPage === 'review' && (
        <ProfileReviewPage
          currentLang={currentLang}
          formData={citizenProfile}
          onNavigateBack={() => navigateToProfile('household', 5)}
          onNavigateHome={navigateToLanding}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onSelectSection={(step) => navigateToProfile('household', step)}
          onMakeCorrections={() => navigateToProfile('household', 4)}
          onConfirm={() => {
            const session: DemoSession = {
              isAuthenticated: true,
              role: 'citizen',
              name: citizenProfile.fullName || householdProfile.headName || 'Citizen',
              phone: citizenProfile.phoneNumber || '',
              preferredLang: currentLang,
            };
            saveDemoSession(session);
            setDemoSession(session);
            persistPreviousAccountIfValid();
            markOnboardingComplete();
            setOnboardingDone(true);
            if (pendingEligibilitySchemeId) {
              const targetId = pendingEligibilitySchemeId;
              updatePendingScheme(null);
              window.history.replaceState(null, '', `#eligibility/${targetId}`);
              setSelectedSchemeId(targetId);
              setCurrentPage('eligibility');
            } else {
              navigateToResults();
            }
          }}
        />
      )}

      {currentPage === 'discovery' && (
        <SchemeDiscoveryPage
          currentLang={currentLang}
          householdProfile={householdProfile}
          householdMembers={householdMembers}
          onNavigateBack={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              navigateToDashboard();
            }
          }}
          onNavigateHome={navigateToLanding}
          onNavigateToHousehold={navigateToHousehold}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onStartEvaluation={(selectedCategories) => {
            setSelectedDiscoveryCategories(selectedCategories);
            navigateToResults();
          }}
        />
      )}

      {currentPage === 'results' && (
        <SchemeResultsPage
          currentLang={currentLang}
          householdProfile={householdProfile}
          householdMembers={householdMembers}
          citizenProfile={citizenProfile}
          selectedInterests={selectedDiscoveryCategories}
          onNavigateBack={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              navigateToDashboard();
            }
          }}
          onNavigateHome={navigateToLanding}
          onNavigateToHousehold={navigateToHousehold}
          onNavigateToScheme={(id) => navigateToEligibility(id)}
          onModifySearch={navigateToDiscovery}
          onViewDetailedResults={navigateToExplorer}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
        />
      )}

      {currentPage === 'eligibility' && (
        <SchemeEligibilityPage
          currentLang={currentLang}
          schemeId={selectedSchemeId}
          householdProfile={householdProfile}
          householdMembers={householdMembers}
          citizenProfile={citizenProfile}
          onNavigateBack={navigateToResults}
          onNavigateHome={navigateToLanding}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onContinueToDocuments={(id) => navigateToEvidence(id)}
          onViewAllDocuments={(id) => navigateToEvidence(id)}
        />
      )}

      {currentPage === 'evidence' && (
        <EvidenceAssistancePage
          currentLang={currentLang}
          schemeId={selectedSchemeId}
          householdProfile={householdProfile}
          householdMembers={householdMembers}
          citizenProfile={citizenProfile}
          onNavigateBack={() => navigateToEligibility(selectedSchemeId)}
          onNavigateHome={navigateToLanding}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onContinueToGuidance={(id, summary) => {
            setGuidanceDocSummary(summary);
            navigateToGuidance(id);
          }}
        />
      )}

      {currentPage === 'guidance' && (
        <ApplicationGuidancePage
          currentLang={currentLang}
          schemeId={selectedSchemeId}
          mandatoryDocCount={guidanceDocSummary?.mandatory}
          completedDocCount={guidanceDocSummary?.completed}
          onNavigateBack={() => navigateToEvidence(selectedSchemeId)}
          onNavigateHome={navigateToLanding}
          onExploreSchemes={() => navigateToExplorer(false)}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onOpenTutorial={(id) => navigateToTutorial(id)}
        />
      )}

      {currentPage === 'tutorial' && (
        <ApplicationTutorialPage
          currentLang={currentLang}
          schemeId={selectedSchemeId}
          onNavigateBack={() => navigateToGuidance(selectedSchemeId)}
          onNavigateHome={navigateToLanding}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
        />
      )}

      {currentPage === 'account' && (
        <AccountSettingsPage
          currentLang={currentLang}
          citizenProfile={citizenProfile}
          sessionName={demoSession?.name}
          sessionPhone={demoSession?.phone}
          householdProfile={householdProfile}
          householdMembers={householdMembers}
          savedSchemeCount={validSavedSchemeIds.length}
          checkedApplicationsCount={checkedApplications.length}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onNavigateHome={navigateToLanding}
          onNavigateToHousehold={navigateToHousehold}
          onNavigateToApplications={() => {
            if (window.location.hash !== '#applications') window.history.pushState(null, '', '#applications');
            setCurrentPage('applications');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onNavigateToSavedSchemes={() => navigateToExplorer(true)}
          onNavigateToScheme={(id) => navigateToEligibility(id)}
          onNavigateToProfile={() => navigateToProfile('dashboard', 1)}
          onLogout={handleLogout}
        />
      )}

      {currentPage === 'applications' && (
        <MyApplicationsPage
          currentLang={currentLang}
          applications={checkedApplications}
          savedSchemeIds={validSavedSchemeIds}
          onToggleSaveScheme={handleToggleSaveScheme}
          onBack={navigateToAccount}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onNavigateHome={navigateToLanding}
          onSelectScheme={(id) => navigateToEligibility(id)}
          onExploreSchemes={() => navigateToExplorer(false)}
        />
      )}

      {currentPage === 'operator-dashboard' && (
        <OperatorDashboardPage
          currentLang={currentLang}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onNavigateHome={navigateToLanding}
          onNavigateApplications={navigateToOperatorApplications}
          onNavigateSearchSchemes={navigateToExplorer}
        />
      )}

      {currentPage === 'admin-dashboard' && (
        <AdminPortalPage
          currentLang={currentLang}
          staffName={demoSession?.name || 'TN-ADMIN-001'}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onLogout={handleLogout}
        />
      )}

      {currentPage === 'admin-review' && (
        <ReviewerPortalPage
          currentLang={currentLang}
          staffName={demoSession?.name || 'TN-REVIEWER-001'}
          onLogout={handleLogout}
        />
      )}

      {currentPage === 'admin-review' && (
        <AdminReviewPage
          currentLang={currentLang}
          onOpenLanguage={() => setIsLanguageModalOpen(true)}
          onNavigateBack={navigateToAdminDashboard}
          onNavigateHome={navigateToLanding}
          onSelectApplication={(id) => navigateToAdminAudit(id)}
        />
      )}

      {currentPage === 'admin-audit' && (
        <AdminAuditPage
          currentLang={currentLang}
          applicationId={selectedAdminAppId}
          onNavigateBack={navigateToAdminReview}
          onNavigateHome={navigateToLanding}
        />
      )}
    </>
  );

  return (
    <div className="min-h-screen w-full bg-[#FBF7EF] flex flex-col items-center">
      <div className="w-full max-w-[430px] flex-1 flex flex-col justify-start">
        {showCitizenShell ? (
          <CitizenShell
            currentLang={currentLang}
            activeTab={getActiveCitizenTab()}
            onNavigateHome={navigateToDashboard}
            onNavigateSchemes={navigateToExplorer}
            onNavigateResults={navigateToResults}
            onNavigateAccount={navigateToAccount}
          >
            {pageContent}
          </CitizenShell>
        ) : (
          pageContent
        )}
      </div>


      {/* Existing Profile vs Create New Profile Chooser */}
      {accountChooserSchemeId && (() => {
        const hasActiveProfile = Boolean(citizenProfile.fullName?.trim() || citizenProfile.phoneNumber?.trim());
        const hasLocalProfile = Boolean(hasActiveProfile || previousAccount?.citizenProfile?.fullName?.trim() || previousAccount?.citizenProfile?.phoneNumber?.trim());
        const existingProfile = hasActiveProfile ? citizenProfile : (previousAccount?.citizenProfile || citizenProfile);
        const existingHousehold = hasActiveProfile ? householdProfile : (previousAccount?.householdProfile || householdProfile);
        const existingMembers = hasActiveProfile ? householdMembers : (previousAccount?.householdMembers || householdMembers);
        const existingName = existingProfile.fullName || existingHousehold.headName || 'Citizen';
        const existingPhone = existingProfile.phoneNumber || '';

        const handlePhoneOnlyLogin = async () => {
          const cleanPhone = chooserPhone.replace(/\D/g, '').slice(-10);
          if (cleanPhone.length !== 10) {
            setChooserError(
              currentLang === 'ta'
                ? 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.'
                : 'Please enter a valid 10-digit phone number.'
            );
            return;
          }
          setChooserError('');
          setChooserLoading(true);
          try {
            let resolvedName = 'Citizen';
            let hydratedProfile: CitizenProfileData = { ...EMPTY_CITIZEN_PROFILE, phoneNumber: cleanPhone };

            if (apiConfig.baseUrl) {
              const e164 = `+91${cleanPhone}`;
              try {
                await loginUser({ phone: e164, password: `Urimai#${cleanPhone}!` });
              } catch {
                setChooserError(
                  currentLang === 'ta'
                    ? 'இந்த கைபேசி எண்ணில் கணக்கு இல்லை. புதிய சுயவிவரத்தை உருவாக்கவும்.'
                    : 'No account found for this phone number. Please create a new profile.'
                );
                return;
              }
              try {
                const user = await getCurrentUser();
                if (user?.full_name) resolvedName = user.full_name;
              } catch {
                // fallback to profile name
              }
              try {
                const p = await getMyProfile();
                const str = (v: unknown, fb = '') => (typeof v === 'string' ? v : fb);
                const num = (v: unknown, fb = 0) => (typeof v === 'number' ? v : fb);
                const bool = (v: unknown, fb = false) => (typeof v === 'boolean' ? v : fb);
                resolvedName = str(p.full_name, resolvedName) || resolvedName;
                hydratedProfile = {
                  ...EMPTY_CITIZEN_PROFILE,
                  fullName: resolvedName === 'Citizen' ? str(p.full_name, '') : resolvedName,
                  phoneNumber: str(p.phone_number, cleanPhone) || cleanPhone,
                  gender: (str(p.gender, 'Female') as CitizenProfileData['gender']) || 'Female',
                  age: num(p.age, 0),
                  dob: str(p.dob, ''),
                  maritalStatus: (str(p.marital_status, EMPTY_CITIZEN_PROFILE.maritalStatus) as CitizenProfileData['maritalStatus']) || EMPTY_CITIZEN_PROFILE.maritalStatus,
                  idDocType: (str(p.id_doc_type, 'aadhaar') as CitizenProfileData['idDocType']) || 'aadhaar',
                  isStep1Unknown: bool(p.is_step1_unknown, false),
                  educationLevel: (str(p.education_level, EMPTY_CITIZEN_PROFILE.educationLevel) as CitizenProfileData['educationLevel']) || EMPTY_CITIZEN_PROFILE.educationLevel,
                  occupationType: (str(p.occupation_type, EMPTY_CITIZEN_PROFILE.occupationType) as CitizenProfileData['occupationType']) || EMPTY_CITIZEN_PROFILE.occupationType,
                  isStudentEnrolled: bool(p.is_student_enrolled, false),
                  isStep2Unknown: bool(p.is_step2_unknown, false),
                  annualIncome: num(p.annual_income, 0),
                  incomeCertificateAvailable: bool(p.income_certificate_available, false),
                  bplStatus: bool(p.bpl_status, false),
                  landHoldingAcres: num(p.land_holding_acres, 0),
                  isStep3Unknown: bool(p.is_step3_unknown, false),
                  housingType: (str(p.housing_type, EMPTY_CITIZEN_PROFILE.housingType) as CitizenProfileData['housingType']) || EMPTY_CITIZEN_PROFILE.housingType,
                  roofType: (str(p.roof_type, EMPTY_CITIZEN_PROFILE.roofType) as CitizenProfileData['roofType']) || EMPTY_CITIZEN_PROFILE.roofType,
                  electricityConnection: bool(p.electricity_connection, false),
                  cookingGasLPG: bool(p.cooking_gas_lpg, false),
                  isStep4Unknown: bool(p.is_step4_unknown, false),
                  socialCategory: (str(p.social_category, EMPTY_CITIZEN_PROFILE.socialCategory) as CitizenProfileData['socialCategory']) || EMPTY_CITIZEN_PROFILE.socialCategory,
                  differentlyAbled: bool(p.differently_abled, false),
                  disabilityPercentage: num(p.disability_percentage, 0),
                  bankAccountLinked: bool(p.bank_account_linked, false),
                  isStep5Unknown: bool(p.is_step5_unknown, false),
                };
              } catch {
                hydratedProfile.fullName = resolvedName;
              }
            } else {
              const savedClean = existingPhone.replace(/\D/g, '').slice(-10);
              if (hasLocalProfile && savedClean === cleanPhone) {
                hydratedProfile = existingProfile;
                resolvedName = existingName;
              } else {
                setChooserError(
                  currentLang === 'ta'
                    ? 'இந்த கைபேசி எண்ணில் கணக்கு இல்லை. புதிய சுயவிவரத்தை உருவாக்கவும்.'
                    : 'No account found for this phone number. Please create a new profile.'
                );
                return;
              }
            }

            const targetId = accountChooserSchemeId;
            setAccountChooserSchemeId(null);
            handleUpdateCitizenProfile(hydratedProfile);
            markOnboardingComplete();
            setOnboardingDone(true);
            const session: DemoSession = {
              isAuthenticated: true,
              role: 'citizen',
              name: hydratedProfile.fullName || resolvedName,
              phone: cleanPhone,
              preferredLang: currentLang,
            };
            saveDemoSession(session);
            setDemoSession(session);
            updatePendingScheme(null);
            navigateToEligibility(targetId);
          } finally {
            setChooserLoading(false);
          }
        };

        return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-[400px] bg-[#FBF7EF] rounded-2xl border border-[#E5DFD4] p-5 space-y-4 shadow-xl">
            <h2 className={`text-base sm:text-lg font-bold text-[#20231F] leading-snug ${currentLang === 'ta' ? 'font-tamil' : ''}`}>
              {currentLang === 'ta' ? 'எப்படித் தொடர விரும்புகிறீர்கள்?' : 'How would you like to continue?'}
            </h2>
            <div className="bg-white rounded-xl border border-[#CFE4D4] p-4 space-y-3 shadow-2xs">
              <p className={`text-[11px] font-bold text-[#155B4D] uppercase tracking-wide ${currentLang === 'ta' ? 'font-tamil' : ''}`}>
                {currentLang === 'ta' ? 'ஏற்கனவே உள்ள கணக்கு' : 'Existing Account'}
              </p>

              {hasLocalProfile && !chooserUsePhone ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#E8F3EB] border border-[#CFE4D4] text-[#155B4D] font-bold text-sm flex items-center justify-center shrink-0">
                      {existingName.charAt(0).toUpperCase() || 'C'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#20231F] truncate">
                        {existingName}
                      </p>
                      {existingPhone && (
                        <p className="text-xs text-[#555B54] mt-0.5">{existingPhone}</p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const targetId = accountChooserSchemeId;
                      setAccountChooserSchemeId(null);
                      if (!hasActiveProfile && previousAccount) {
                        handleUpdateCitizenProfile(existingProfile);
                        handleUpdateHouseholdProfile(existingHousehold);
                        handleUpdateHouseholdMembers(existingMembers);
                      }
                      const cleanPhone = existingPhone.replace(/\D/g, '').slice(-10);
                      if (apiConfig.baseUrl && cleanPhone.length === 10) {
                        await ensureBackendAuth(cleanPhone, existingName);
                      }
                      markOnboardingComplete();
                      setOnboardingDone(true);
                      const session: DemoSession = {
                        isAuthenticated: true,
                        role: 'citizen',
                        name: existingName,
                        phone: existingPhone,
                        preferredLang: currentLang,
                      };
                      saveDemoSession(session);
                      setDemoSession(session);
                      updatePendingScheme(null);
                      navigateToEligibility(targetId);
                    }}
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] text-white font-bold text-[13px] sm:text-xs leading-snug cursor-pointer transition-colors ${currentLang === 'ta' ? 'font-tamil' : ''}`}
                  >
                    {currentLang === 'ta' ? 'இதனுடன் தொடரவும்' : 'Continue with Existing Profile'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setChooserUsePhone(true); setChooserError(''); }}
                    className={`w-full text-center text-xs font-semibold text-[#155B4D] underline cursor-pointer ${currentLang === 'ta' ? 'font-tamil' : ''}`}
                  >
                    {currentLang === 'ta' ? 'வேறொரு கைபேசி எண்ணில் உள்நுழைய' : 'Sign in with a different phone number'}
                  </button>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className={`block text-xs font-semibold text-[#3C443D] ${currentLang === 'ta' ? 'font-tamil' : ''}`}>
                      {currentLang === 'ta' ? 'உங்கள் 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்' : 'Enter your registered 10-digit phone number'}
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={chooserPhone}
                      onChange={(e) => {
                        setChooserPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                        if (chooserError) setChooserError('');
                      }}
                      placeholder="9876543210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4CFC5] bg-[#FAF7EF] text-sm font-semibold text-[#20231F] focus:outline-none focus:border-[#155B4D]"
                    />
                    {chooserError && (
                      <p className={`text-xs font-medium text-[#B91C1C] ${currentLang === 'ta' ? 'font-tamil' : ''}`}>
                        {chooserError}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={chooserLoading}
                    onClick={() => { void handlePhoneOnlyLogin(); }}
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#155B4D] hover:bg-[#114A3E] disabled:opacity-60 text-white font-bold text-[13px] sm:text-xs leading-snug cursor-pointer transition-colors ${currentLang === 'ta' ? 'font-tamil' : ''}`}
                  >
                    {chooserLoading
                      ? (currentLang === 'ta' ? 'கணக்கு தேடப்படுகிறது...' : 'Checking account...')
                      : (currentLang === 'ta' ? 'உள்நுழைந்து தொடரவும்' : 'Login & Continue')}
                  </button>
                  {hasLocalProfile && (
                    <button
                      type="button"
                      onClick={() => { setChooserUsePhone(false); setChooserError(''); }}
                      className={`w-full text-center text-xs font-semibold text-[#6B726A] hover:text-[#20231F] cursor-pointer ${currentLang === 'ta' ? 'font-tamil' : ''}`}
                    >
                      {currentLang === 'ta' ? 'பின் செல்ல' : 'Back to saved profile'}
                    </button>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                persistPreviousAccountIfValid();
                setAccountChooserSchemeId(null);
                clearAuthToken();
                clearDemoSession();
                setDemoSession(null);
                clearOnboardingComplete();
                setOnboardingDone(false);
                handleUpdateCitizenProfile(EMPTY_CITIZEN_PROFILE);
                handleUpdateHouseholdMembers([]);
                handleUpdateHouseholdProfile(defaultHouseholdProfile);
                try {
                  localStorage.removeItem('urimai_aram_user_households');
                } catch {
                  // ignore
                }
                navigateToProfile('dashboard', 1);
              }}
              className={`w-full min-h-[46px] px-4 py-3 rounded-xl bg-white hover:bg-[#EFECE6] text-[#155B4D] border border-[#155B4D] font-bold text-[13.5px] sm:text-sm leading-snug cursor-pointer transition-colors ${currentLang === 'ta' ? 'font-tamil' : ''}`}
            >
              {currentLang === 'ta' ? 'புதிய சுயவிவரம் உருவாக்கு' : 'Create New Profile'}
            </button>

            <button
              type="button"
              onClick={() => setAccountChooserSchemeId(null)}
              className={`w-full py-2 text-xs font-semibold text-[#6B726A] hover:text-[#20231F] cursor-pointer ${currentLang === 'ta' ? 'font-tamil' : ''}`}
            >
              {currentLang === 'ta' ? 'ரத்து செய்' : 'Cancel'}
            </button>
          </div>
        </div>
        );
      })()}

      {/* Shared Persistent Language Modal */}
      <LanguageModal
        isOpen={isLanguageModalOpen}
        currentLang={currentLang}
        onSelectLang={handleSelectLang}
        onClose={() => setIsLanguageModalOpen(false)}
      />
    </div>
  );
}
