# 03. Current Navigation and Transition Audit

## 1. How Navigation Currently Works
- `src/App.tsx` maintains `currentPage` state and updates `window.location.hash` on navigation.
- A persistent **Developer Toolbar** at the top of `src/App.tsx` (lines 515–712) renders 17 direct buttons (`01 Landing` through `17 Admin Audit`) plus viewport width buttons (`320px`–`Fluid`).
- **Zero Route Protection**: Any user can click any of the 17 buttons or type any hash/path URL to jump directly to any citizen, operator, or admin screen without authentication.

## 2. Transition-by-Transition Audit

| From Screen | Trigger / Action | Target Screen | Issues Identified |
|---|---|---|---|
| `landing` | `PrimaryCTA` ("Get Started") | `explorer` | Works for public browsing. |
| `landing` | `BrandHeader` "Dashboard" button | `dashboard` | Bypasses authentication; lands on pre-filled mock "Rajesh Kumar" dashboard. |
| `explorer` | Select a scheme card | `detail` | Preserves `explorerFilters` in `App.tsx`. |
| `detail` | Back button | `explorer` or `dashboard` | Uses `originPage` state; works if entered from those two, otherwise defaults to `explorer`. |
| `dashboard` | `BottomNav` -> Schemes | `explorer` | Works, but `explorer` has no `BottomNav` to return to `dashboard` (only `BackToLanding`). |
| `dashboard` | `BottomNav` -> Results | `MyResultsModal` | Opens a **modal** instead of `SchemeResultsPage` (`results`). |
| `dashboard` | `BottomNav` -> Account | `AccountModal` or `account` | Inconsistent: `CitizenDashboard` has `AccountModal` AND `onNavigateToAccount` prop. |
| `dashboard` | Household / Profile cards | `household` / `profile` | Works via props, but also has `HouseholdModal` and `ProfileCompletionModal` duplicating full pages. |
| `profile` | Complete 5 steps | `review` | **Data Loss**: `ProfileReviewPage` receives hardcoded inline mock data in `App.tsx` (lines 797–823), ignoring what the user entered in `profile`. |
| `review` | Confirm | `discovery` | Proceeds to `SchemeDiscoveryPage`. |
| `discovery` | Start Evaluation | `results` | Passes `selectedDiscoveryCategories` to `App.tsx`, but `SchemeResultsPage` does not even receive `selectedDiscoveryCategories` as a prop (lines 849–861)! |
| `results` | Select a scheme | `eligibility` | Navigates to `SchemeEligibilityPage` with `schemeId`. |
| `eligibility` | Continue to Documents | `evidence` | Navigates to `EvidenceAssistancePage` with `schemeId`. |
| `evidence` | Back | `eligibility` | Returns to `SchemeEligibilityPage`. |
| `account` | Applications / Saved Schemes | `explorer` | Wrong target: sends user to public `SchemeExplorerPage` instead of saved schemes or assessment history. |
| `account` | Operator link | `operator-dashboard` | Exposes staff portal directly from citizen account settings. |
| `account` | Logout | `landing` | No session is cleared; user can immediately click Dashboard again. |
| `operator-dashboard` | Applications | `operator-applications` | Works, but `OperatorApplicationsPage` and `AdminReviewPage` are disconnected from citizen data. |
| `admin-dashboard` | Review | `admin-review` | Navigates to `AdminReviewPage`. |
| `admin-review` | Select Application | `admin-audit` | Navigates to `AdminAuditPage`. |
