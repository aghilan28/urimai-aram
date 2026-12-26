# URIMAI ARAM — Phase 2 Frontend Flow Executive Summary

## 1. What Currently Exists
- **Tech Stack**: React 19 (`^19.0.1`), TypeScript (`^7.0.2`), Vite (`^8.3.0`), Tailwind CSS v4 (`^4.3.3`), Lucide React (`^0.546.0`), Motion (`^12.23.24`).
- **Screens**: 17 distinct screens managed in `src/App.tsx` via manual `currentPage` state and hash/pathname parsing (`landing`, `explorer`, `detail`, `dashboard`, `household`, `profile`, `review`, `discovery`, `results`, `eligibility`, `evidence`, `account`, `operator-dashboard`, `operator-applications`, `admin-dashboard`, `admin-review`, `admin-audit`).
- **Strengths**: High-quality bilingual (`ta`/`en`) UI, consistent `#FBF7EF` / `#155B4D` / `#E5A824` design system, and well-structured individual page components.

## 2. How the Application Currently Behaves & Why It Is Not Satisfactory
The frontend currently behaves like a **collection of 17 development-accessible screens** rather than a coherent application:
1. **Developer Toolbar Exposed**: `src/App.tsx` (lines 515–712) renders a persistent 17-button page-jump bar (`01 Landing` .. `17 Admin Audit`) and viewport width switcher (`320px`–`Fluid`) at the top of every screen.
2. **No Authentication**: There is no Login, Registration, or Account Recovery. Clicking "Dashboard" in `BrandHeader.tsx` bypasses auth and loads hardcoded mock data for "Rajesh Kumar".
3. **Broken Data Handoffs**: `ProfileReviewPage` renders hardcoded inline mock data (`src/App.tsx` lines 797–823) instead of `CitizenProfilePage` input; `SchemeResultsPage` does not receive `selectedDiscoveryCategories` from `SchemeDiscoveryPage`.
4. **Duplicate Modals vs. Pages**: `CitizenDashboard.tsx` opens `AccountModal`, `HouseholdModal`, `MyResultsModal`, and `ProfileCompletionModal` instead of routing to the dedicated full pages.
5. **Unprotected Staff Routes**: `AccountSettingsPage.tsx` exposes `onNavigateToOperator`, and any user can jump to `/operator` or `/admin` directly.

## 3. Developer Shortcuts Identified
- `src/App.tsx` lines 515–712: 17-button developer navigation bar + viewport width switcher.
- `src/components/BrandHeader.tsx` lines 48–60: Direct "Dashboard" bypass button for unauthenticated users.
- `src/components/Account/AccountSettingsPage.tsx` line 41: `onNavigateToOperator` link inside citizen settings.
- `src/App.tsx` lines 46–128 & 797–823: Hardcoded "Rajesh Kumar" default household and profile data.

## 4. Screen Retention & Modification Decisions
- **Keep & Connect (7)**: `SchemeExplorerPage`, `HouseholdManagementPage`, `SchemeDiscoveryPage`, `OperatorDashboardPage`, `AdminDashboardPage`, `AdminReviewPage`, `AdminAuditPage`.
- **Modify / Restructure (9)**: `LandingPage`, `SchemeDetailPage`, `CitizenDashboard` (remove duplicate modals), `CitizenProfilePage` (persist state), `ProfileReviewPage` (use live data), `SchemeResultsPage` (wire categories & BottomNav), `SchemeEligibilityPage` (pre-fill known data), `EvidenceAssistancePage`, `AccountSettingsPage` (remove operator link, real logout), `OperatorApplicationsPage` (reframe copy).
- **Remove from Normal Navigation (1)**: Developer Toolbar in `src/App.tsx`.
- **New Screens Required**: Login (`/login`), Registration (`/register`), Account Recovery (`/recover`).

## 5. Final Proposed Flows
- **Citizen Flow**: `Landing (/)` -> `SchemeExplorer (/schemes)` -> `SchemeDetail (/schemes/:id)` -> *(Auth Gate: `/login` or `/register`)* -> `CitizenDashboard (/dashboard)` -> `Household (/household)` / `Profile (/profile)` -> `Review (/review)` -> `Discovery (/discovery)` -> `Results (/results)` -> `Eligibility (/eligibility/:id)` -> `Evidence (/evidence/:id)` -> `Account (/account)`.
- **Operator & Admin Flows**: Isolated behind `/staff/login` and role guards (`/operator/*` for assisted citizen workflows; `/admin/*` for scheme/rule review and audit).

## 6. Prioritized Implementation Backlog & Part 2 Order
1. **P0 (Core App)**: Remove dev toolbar (`P0-1`), add Phone+Password Login/Register (`P0-2`), add route guards (`P0-3`), remove hardcoded mock citizen data & wire `ProfileReviewPage` (`P0-4`), remove duplicate Dashboard modals (`P0-5`), fix `AccountSettingsPage` & logout (`P0-6`).
2. **P1 (Complete UX)**: Wire `SchemeDetail` -> `Eligibility` (`P1-1`), wire `Discovery` -> `Results` (`P1-2`), add `BottomNav` to `SchemeExplorer` when logged in (`P1-3`), reframe Operator copy (`P1-4`).
3. **P2 (Polish)**: Admin/Reviewer role gates (`P2-1`), enable accessibility pinch-to-zoom in `index.html` (`P2-2`).

## 7. Risks & Unresolved Decisions
- **Account Recovery & Phone Number Change**: Phone + Password is confirmed for ordinary login (no OTP), but the secure recovery / phone-number change mechanism must be finalized before backend integration.
- **Backend Eligibility Engine**: Frontend will implement the UX handoffs and status placeholders (`Potentially Eligible`, `Conditional`, `Insufficient Info`, `Conflict`, `Not Eligible`, `Requires Official Verification`) without duplicating backend rule logic.
