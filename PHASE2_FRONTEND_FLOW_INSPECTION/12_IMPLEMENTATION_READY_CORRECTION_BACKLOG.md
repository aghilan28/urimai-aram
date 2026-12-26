# 12. Implementation-Ready Correction Backlog

## P0 — Essential for a Functioning Core Application

| ID | Problem & Source | Expected Behavior & Implementation | Acceptance Criteria |
|---|---|---|---|
| **P0-1** | **Developer Toolbar Exposed** (`src/App.tsx` L515–712) | Remove the 17-button page-jump bar and viewport width switcher from normal UI. | No dev toolbar visible on any route. |
| **P0-2** | **Missing Authentication** (`src/App.tsx`, `BrandHeader.tsx`) | Add `/login` (Phone + Password), `/register`, and `/recover` entry. Replace "Dashboard" bypass in `BrandHeader` with "Sign In / Register" for guests. | Guests cannot access `/dashboard` or `/profile` without logging in; login redirects to intended page. |
| **P0-3** | **Unprotected Routes** (`src/App.tsx` `parseRouteFromLocation`) | Add frontend route guards by role (`public`, `citizen`, `operator`, `admin`). | Direct URL access to `/dashboard`, `/operator`, or `/admin` redirects unauthorized users. |
| **P0-4** | **Hardcoded Mock Citizen Data** (`src/App.tsx` L46–128, L797–823) | Remove hardcoded "Rajesh Kumar" defaults for new users; persist actual `CitizenProfileData` to state/`localStorage` and pass it to `ProfileReviewPage`. | User's entered profile data appears accurately on `ProfileReviewPage`. |
| **P0-5** | **Duplicate Dashboard Modals** (`CitizenDashboard.tsx`) | Remove `AccountModal`, `HouseholdModal`, `MyResultsModal`, `ProfileCompletionModal`; wire `BottomNav` and cards to `/account`, `/household`, `/results`, `/profile`. | `BottomNav` "Results" opens `SchemeResultsPage`; "Account" opens `AccountSettingsPage`. |
| **P0-6** | **Broken Account Links & Logout** (`AccountSettingsPage.tsx`) | Remove `onNavigateToOperator`; fix Saved Schemes/Applications links; clear auth session on logout and redirect to `/`. | Logout clears session; citizen cannot see Operator link. |

## P1 — Important for a Complete User Experience

| ID | Problem & Source | Expected Behavior & Implementation | Acceptance Criteria |
|---|---|---|---|
| **P1-1** | **Scheme Detail -> Eligibility Handoff** (`SchemeDetailPage.tsx`) | Add "Check My Eligibility" CTA; redirect guests to `/login?redirect=/eligibility/:id`. | Clicking CTA from scheme detail starts eligibility for that exact `schemeId`. |
| **P1-2** | **Discovery -> Results Data Handoff** (`SchemeDiscoveryPage.tsx`, `SchemeResultsPage.tsx`) | Pass `selectedDiscoveryCategories` and profile data to `SchemeResultsPage`. | `SchemeResultsPage` filters/displays schemes matching selected categories. |
| **P1-3** | **Explorer <-> Dashboard Navigation** (`SchemeExplorerPage.tsx`) | Show `BottomNav` on `SchemeExplorerPage` when user is authenticated. | Logged-in citizens can switch between Schemes and Dashboard seamlessly. |
| **P1-4** | **Operator Copy & Role Gate** (`OperatorDashboardPage.tsx`, `OperatorApplicationsPage.tsx`) | Gate behind Operator role; reframe "Applications" to "Assisted Citizen Records". | Operator workflow reflects citizen assistance, not benefit approval. |

## P2 — Deferrable Improvements

| ID | Problem & Source | Expected Behavior & Implementation | Acceptance Criteria |
|---|---|---|---|
| **P2-1** | **Admin & Reviewer Role Gates** (`AdminDashboardPage.tsx`, `AdminReviewPage.tsx`, `AdminAuditPage.tsx`) | Gate behind Admin/Reviewer roles; add Scheme Data Manager catalogue/edit view later. | Staff routes are isolated from citizen routes. |
| **P2-2** | **Accessibility Zoom** (`index.html` L5) | Remove `user-scalable=no` from viewport meta tag. | Users can pinch-to-zoom on mobile. |
