# 01. Repository and Frontend Structure Audit

## 1. Repository Overview

- **Repository Path**: `d:\urimai aram\remix-remix-remix-3-urimai-aram-—-citizen-welfare-discovery`
- **Project Name**: `react-example` (in `package.json`), branded as **URIMAI ARAM (உரிமையறம்)** — Citizen Welfare Discovery.
- **Purpose**: Mobile-first, Tamil-first bilingual government welfare scheme discovery and eligibility assistance platform.

---

## 2. Verified Technology Stack

From `package.json`, `vite.config.ts`, `tsconfig.json`, and `index.html`:

| Layer | Technology | Version / Configuration |
|---|---|---|
| **UI Framework** | React | `^19.0.1` (`react`, `react-dom`) |
| **Language** | TypeScript | `^7.0.2` (`tsc --noEmit` via `npm run lint`) |
| **Build Tool** | Vite | `^8.3.0` (`@vitejs/plugin-react` `^6.1.1`) |
| **Styling** | Tailwind CSS v4 | `^4.3.3` (`@tailwindcss/vite`, `autoprefixer` `^10.4.21`) |
| **Icons** | Lucide React | `^0.546.0` |
| **Animation** | Motion | `^12.23.24` |
| **Backend/Server Deps** | Express, dotenv, `@google/genai` | Listed in `package.json`, not wired as a live backend for the frontend |
| **Typography** | Google Fonts (`index.html`) | `Noto Sans Tamil` (400–900) & `Plus Jakarta Sans` (400–800) |

---

## 3. Root & Configuration Files

- `index.html`: Sets mobile viewport (`width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover`), theme color `#FBF7EF`, and loads Tamil + Latin fonts.
- `vite.config.ts`: Configures React and Tailwind CSS v4 Vite plugins, `@` alias to root, and HMR/watch controls.
- `tsconfig.json`: Targets `ES2022`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `noEmit: true`.
- `src/main.tsx`: Standard React 19 `createRoot` entry point rendering `<App />`.
- `src/index.css`: Global styles and Tailwind v4 import.

---

## 4. `src/` Directory Structure

### Core Application Files
- `src/App.tsx` (964 lines): Monolithic root component holding all 17 page routes, state, `localStorage` persistence, URL hash/pathname parsing, **and a persistent developer-only navigation + viewport-width toolbar**.
- `src/types.ts` (230 lines): TypeScript interfaces for `Language`, `SchemeRecord`, `HouseholdMember`, `HouseholdProfile`, `CitizenProfileData`, `EvaluatedSchemeResult`, etc.

### Data & Mock Datasets (`src/data/`)
- `src/data/translations.ts`: Bilingual (`ta` / `en`) UI strings.
- `src/data/schemes.ts`: Static mock dataset of government welfare schemes.
- `src/data/eligibilityData.ts`: Mock eligibility questions and evaluation data.
- `src/data/evidenceData.ts`: Mock document/evidence checklist data.
- `src/data/operatorData.ts`: Mock operator profile, stats, and service records.
- `src/data/adminData.ts`: Mock admin profile and stats.

### Components (`src/components/`)
Organized by feature/screen:
- **Landing & Shared**: `LandingPage.tsx`, `BrandHeader.tsx`, `HeroSection.tsx`, `PrimaryCTA.tsx`, `FeatureGrid.tsx`, `FeatureCard.tsx`, `FeatureDetailModal.tsx`, `TamilLandscape.tsx`, `TrustFooter.tsx`, `TrustModal.tsx`, `LanguageModal.tsx`, `OnboardingModal.tsx`
- **Scheme Explorer & Detail**: `SchemeExplorer/` (8 files), `SchemeDetail/SchemeDetailPage.tsx`
- **Citizen Dashboard**: `Dashboard/` (9 main components + 5 modals in `Dashboard/modals/`: `AccountModal.tsx`, `HouseholdModal.tsx`, `MyResultsModal.tsx`, `NotificationDrawer.tsx`, `ProfileCompletionModal.tsx`)
- **Household Management**: `Household/` (`HouseholdManagementPage.tsx`, `AddMemberModal.tsx`, `EditMemberModal.tsx`, `UpdateHouseholdModal.tsx`, `MemberAvatar.tsx`)
- **Citizen Profile & Review**: `CitizenProfile/` (`CitizenProfilePage.tsx`, `ProfileReviewPage.tsx`, `PersonalInformationForm.tsx`, `EducationWorkForm.tsx`, `IncomeLivelihoodForm.tsx`, `HousingAssetsForm.tsx`, `OtherDetailsForm.tsx`, `ProfileCompletedCard.tsx`, `QuestionnaireProgress.tsx`)
- **Discovery, Results, Eligibility, Evidence**: `SchemeDiscovery/SchemeDiscoveryPage.tsx`, `SchemeResults/SchemeResultsPage.tsx`, `SchemeEligibility/SchemeEligibilityPage.tsx`, `EvidenceAssistance/EvidenceAssistancePage.tsx`
- **Account**: `Account/AccountSettingsPage.tsx`
- **Operator**: `Operator/` (`OperatorDashboardPage.tsx`, `OperatorApplicationsPage.tsx`, `OperatorBottomNav.tsx`, `OperatorHeroIllustration.tsx`)
- **Admin**: `Admin/` (`AdminDashboardPage.tsx`, `AdminReviewPage.tsx`, `AdminAuditPage.tsx`, `AdminBottomNav.tsx`, `GovernmentBuildingIllustration.tsx`)

---

## 5. State Management & Persistence Audit

- **No Router Library**: Routing is manual via `currentPage` state in `src/App.tsx` synced with `window.location.hash` and `window.location.pathname`.
- **No Global Store / Context**: All shared state (`currentLang`, `savedSchemeIds`, `householdMembers`, `householdProfile`, `explorerFilters`, `selectedSchemeId`, `selectedAdminAppId`) lives in `src/App.tsx` and is passed down via props.
- **`localStorage` Usage**:
  - `urimai_aram_lang`: Persists `'ta' | 'en'` (defaults to `'ta'`).
  - `urimai_aram_saved_schemes`: Persists `string[]` (defaults to `['cmchis', 'pudhumai-penn', 'uzhavar-nanban']`).
  - `urimai_aram_household_members`: Persists `HouseholdMember[]` (defaults to 4 hardcoded mock members for "Rajesh Kumar").
  - `urimai_aram_household_profile`: Persists `HouseholdProfile` (defaults to hardcoded "Rajesh Kumar" in Madurai).
- **Critical Gap**: There is **no authentication state**, **no user session**, **no login/registration**, and **no `CitizenProfileData` persistence** (the 5-step profile form data in `ProfileReviewPage` is hardcoded inline in `src/App.tsx` lines 797–823).
