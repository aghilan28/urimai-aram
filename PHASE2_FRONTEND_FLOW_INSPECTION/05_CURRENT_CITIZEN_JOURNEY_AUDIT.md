# 05. Current Citizen Journey Audit

## 1. Entry Point Reality
When a user opens the application:
1. They land on `LandingPage.tsx` (`/`), **below** the persistent developer toolbar (`01 Landing` .. `17 Admin Audit`).
2. There is no first-time language onboarding prompt (defaults to Tamil `'ta'`, changeable via header pill).
3. There is **no Login or Registration** screen. Clicking "Dashboard" in `BrandHeader.tsx` immediately logs them in as a hardcoded mock citizen ("Rajesh Kumar", Madurai, 4 family members, 75% profile complete).

## 2. Journey Checklist & Gaps

| Citizen Journey Question | Current Reality | Status |
|---|---|---|
| 1. How a new citizen enters | Lands on `LandingPage`; no registration flow exists. | **GAP (Missing Auth)** |
| 2. How a returning citizen enters | No login flow; `localStorage` only stores language, saved schemes, and mock household. | **GAP (Missing Auth)** |
| 3. How a citizen browses schemes | `PrimaryCTA` -> `SchemeExplorerPage` -> `SchemeDetailPage`. Works cleanly. | **Working** |
| 4. How a citizen starts profile creation | Can click Profile card on `CitizenDashboard`, or jump via dev toolbar `06 Profile`. | **Partial** |
| 5. How a citizen resumes incomplete work | `CitizenProfilePage` state is not persisted to `localStorage` or backend; `ProfileReviewPage` uses hardcoded mock data. | **Broken** |
| 6. How a citizen reaches eligibility assessment | Must go `Profile` -> `Review` -> `Discovery` -> `Results` -> `Eligibility`, OR click dev toolbar `10 Eligibility`. | **Disconnected** |
| 7. How a citizen returns to previous steps | `SchemeExplorerPage` has no `BottomNav` back to `Dashboard` (only `BackToLanding`). `SchemeDetailPage` uses `originPage` (`explorer` or `dashboard`). | **Inconsistent** |
| 8. How a citizen accesses previous results | `BottomNav` -> "My Results" opens `MyResultsModal` (static mock) instead of `SchemeResultsPage` or Assessment History. | **Disconnected** |
| 9. How a citizen reaches account settings | `BottomNav` -> "Account" opens `AccountModal` on Dashboard, OR dev toolbar `12 Account` opens `AccountSettingsPage`. | **Duplicated / Confusing** |
| 10. How a user exits or logs out | `AccountSettingsPage` `onLogout` only navigates to `landing`; no session is cleared. | **Simulated / Broken** |

## 3. Major Structural Problems
1. **Duplicate Modal vs. Page Architecture**: `CitizenDashboard.tsx` has 4 modals (`AccountModal`, `HouseholdModal`, `MyResultsModal`, `ProfileCompletionModal`) that duplicate full pages (`AccountSettingsPage`, `HouseholdManagementPage`, `SchemeResultsPage`, `CitizenProfilePage`).
2. **Broken Data Handoff**: `CitizenProfilePage` -> `ProfileReviewPage` drops user input and renders hardcoded data from `App.tsx` lines 797–823. `SchemeDiscoveryPage` -> `SchemeResultsPage` drops `selectedDiscoveryCategories`.
3. **Dead-End / Orphaned Flows**: Public visitors browsing `SchemeExplorerPage` have no clear prompt to sign in when they want personalized eligibility checks.
