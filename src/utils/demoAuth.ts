import { CitizenProfileData, HouseholdMember, HouseholdProfile, Language } from '../types';

export type UserRole = 'public' | 'citizen' | 'operator' | 'admin' | 'reviewer';

export interface DemoSession {
  isAuthenticated: boolean;
  role: UserRole;
  name: string;
  phone: string;
  preferredLang: Language;
}

const SESSION_KEY = 'urimai_aram_demo_session';
const ONBOARDING_KEY = 'urimai_aram_onboarding_complete';
const PREVIOUS_ACCOUNT_KEY = 'urimai_aram_previous_account';

export interface SavedPreviousAccount {
  citizenProfile: CitizenProfileData;
  householdProfile: HouseholdProfile;
  householdMembers: HouseholdMember[];
  savedAt: string;
}

export function getSavedPreviousAccount(): SavedPreviousAccount | null {
  try {
    const raw = localStorage.getItem(PREVIOUS_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedPreviousAccount;
    if (
      parsed &&
      parsed.citizenProfile &&
      (parsed.citizenProfile.fullName?.trim() || parsed.citizenProfile.phoneNumber?.trim())
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function savePreviousAccount(account: SavedPreviousAccount): void {
  try {
    if (!account.citizenProfile.fullName?.trim() && !account.citizenProfile.phoneNumber?.trim()) {
      return;
    }
    const sanitizedProfile: CitizenProfileData = {
      ...account.citizenProfile,
      idDocNumber: '',
    };
    localStorage.setItem(
      PREVIOUS_ACCOUNT_KEY,
      JSON.stringify({
        citizenProfile: sanitizedProfile,
        householdProfile: account.householdProfile,
        householdMembers: account.householdMembers,
        savedAt: account.savedAt || new Date().toISOString(),
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function isOnboardingComplete(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingComplete(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, 'true');
  } catch {
    // ignore
  }
}

export function clearOnboardingComplete(): void {
  try {
    localStorage.removeItem(ONBOARDING_KEY);
  } catch {
    // ignore
  }
}

export const EMPTY_CITIZEN_PROFILE: CitizenProfileData = {
  fullName: '',
  phoneNumber: '',
  gender: 'Male',
  age: '',
  dob: '',
  maritalStatus: 'unmarried',
  idDocType: 'aadhaar',
  idDocNumber: '',
  isStep1Unknown: false,
  educationLevel: 'none',
  occupationType: 'unemployed',
  isStudentEnrolled: false,
  isStep2Unknown: false,
  annualIncome: '',
  incomeCertificateAvailable: false,
  bplStatus: false,
  landHoldingAcres: '',
  isStep3Unknown: false,
  housingType: 'rented',
  roofType: 'pucca',
  electricityConnection: false,
  cookingGasLPG: false,
  isStep4Unknown: false,
  socialCategory: 'oc',
  differentlyAbled: false,
  bankAccountLinked: false,
  isStep5Unknown: false,
};

export function getSavedSession(): DemoSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoSession;
    if (parsed && parsed.isAuthenticated && parsed.role) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveDemoSession(session: DemoSession): void {
  try {
    // Never store passwords or Aadhaar in localStorage
    const safeSession: DemoSession = {
      isAuthenticated: session.isAuthenticated,
      role: session.role,
      name: session.name,
      phone: session.phone,
      preferredLang: session.preferredLang,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(safeSession));
  } catch {
    // ignore storage errors
  }
}

export function clearDemoSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function isProfileComplete(profile: CitizenProfileData): boolean {
  const step1Done = Boolean(profile.fullName?.trim() && (profile.age !== '' || profile.dob?.trim()));
  const step2Done = Boolean(profile.educationLevel && profile.occupationType);
  const step3Done = Boolean(profile.annualIncome !== '' || profile.isStep3Unknown);
  const step4Done = Boolean(profile.housingType && profile.roofType);
  const step5Done = Boolean(profile.socialCategory);
  return step1Done && step2Done && step3Done && step4Done && step5Done;
}

export function isHouseholdComplete(
  householdProfile: { householdName?: string; headName?: string; membershipStatus?: string },
  memberCount: number
): boolean {
  return Boolean(
    (householdProfile.householdName || householdProfile.headName) &&
      householdProfile.membershipStatus !== 'none' &&
      householdProfile.membershipStatus !== 'pending' &&
      householdProfile.membershipStatus !== 'rejected' &&
      memberCount > 0
  );
}

const DIRECTORY_KEY = 'urimai_aram_household_directory';

export interface HouseholdDirectoryEntry {
  householdId: string;
  householdName: string;
  district: string;
  inviteCode: string;
  memberCount: number;
  memberPhones: string[];
}

export function registerHouseholdInDirectory(entry: HouseholdDirectoryEntry): void {
  try {
    const raw = localStorage.getItem(DIRECTORY_KEY);
    const list: HouseholdDirectoryEntry[] = raw ? JSON.parse(raw) : [];
    const filtered = list.filter((h) => h.householdId !== entry.householdId);
    filtered.push(entry);
    localStorage.setItem(DIRECTORY_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
}

export function findMatchingHouseholdsByPhone(phone?: string): HouseholdDirectoryEntry[] {
  if (!phone) return [];
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length < 10) return [];
  try {
    const raw = localStorage.getItem(DIRECTORY_KEY);
    const list: HouseholdDirectoryEntry[] = raw ? JSON.parse(raw) : [];
    return list.filter((h) => h.memberPhones.some((p) => p.replace(/\D/g, '') === cleaned));
  } catch {
    return [];
  }
}

export function getFirstIncompleteProfileStep(profile: CitizenProfileData): number {
  if (!(profile.fullName.trim() && (profile.age !== '' || profile.dob.trim()))) return 1;
  if (!(profile.occupationType || profile.isStep2Unknown)) return 2;
  if (!(profile.annualIncome !== '' || profile.isStep3Unknown)) return 3;
  if (!(profile.housingType || profile.isStep4Unknown)) return 4;
  if (!(profile.socialCategory || profile.isStep5Unknown)) return 5;
  return 1;
}

export function calculateProfileCompletion(profile: CitizenProfileData, memberCount: number): number {
  let completed = 0;
  const total = 5;
  if (profile.fullName.trim() && (profile.age !== '' || profile.dob.trim())) completed += 1;
  if (profile.occupationType || profile.isStep2Unknown) completed += 1;
  if (profile.annualIncome !== '' || profile.isStep3Unknown) completed += 1;
  if (profile.housingType || profile.isStep4Unknown) completed += 1;
  if (profile.socialCategory || profile.isStep5Unknown) completed += 1;
  return Math.round((completed / total) * 100);
}
