# 02. Existing Screen and Route Inventory

All 17 screens are defined in `src/App.tsx` via `type PageRoute` (line 22) and parsed in `parseRouteFromLocation()` (lines 130–269).

| # | `PageRoute` | Screen Name | Source File | Hash / Path Routes | Intended User |
|---|---|---|---|---|---|
| 1 | `landing` | Landing Page | `src/components/LandingPage.tsx` | `#landing`, `#/`, `#home`, `/` | Public Visitor |
| 2 | `explorer` | Scheme Explorer | `src/components/SchemeExplorer/SchemeExplorerPage.tsx` | `#explore`, `#schemes`, `/schemes` | Public Visitor / Citizen |
| 3 | `detail` | Scheme Detail | `src/components/SchemeDetail/SchemeDetailPage.tsx` | `#scheme/:id`, `#/schemes/:id`, `/schemes/:id` | Public Visitor / Citizen |
| 4 | `dashboard` | Citizen Dashboard | `src/components/Dashboard/CitizenDashboard.tsx` | `#dashboard`, `/dashboard` | Authenticated Citizen |
| 5 | `household` | Household Management | `src/components/Household/HouseholdManagementPage.tsx` | `#household`, `/household` | Authenticated Citizen |
| 6 | `profile` | Citizen Profile (5-Step) | `src/components/CitizenProfile/CitizenProfilePage.tsx` | `#profile`, `/profile` | Authenticated Citizen |
| 7 | `review` | Profile Review | `src/components/CitizenProfile/ProfileReviewPage.tsx` | `#review`, `/review` | Authenticated Citizen |
| 8 | `discovery` | Scheme Discovery | `src/components/SchemeDiscovery/SchemeDiscoveryPage.tsx` | `#discovery`, `/discovery` | Authenticated Citizen |
| 9 | `results` | Scheme Results | `src/components/SchemeResults/SchemeResultsPage.tsx` | `#results`, `/results` | Authenticated Citizen |
| 10 | `eligibility` | Scheme Eligibility | `src/components/SchemeEligibility/SchemeEligibilityPage.tsx` | `#eligibility/:id`, `/eligibility/:id` | Authenticated Citizen |
| 11 | `evidence` | Evidence Assistance | `src/components/EvidenceAssistance/EvidenceAssistancePage.tsx` | `#evidence/:id`, `#documents/:id`, `/evidence/:id` | Authenticated Citizen |
| 12 | `account` | Account Settings | `src/components/Account/AccountSettingsPage.tsx` | `#account`, `#settings`, `/account` | Authenticated Citizen |
| 13 | `operator-dashboard` | Operator Dashboard | `src/components/Operator/OperatorDashboardPage.tsx` | `#operator`, `#op-dash`, `/operator` | Operator |
| 14 | `operator-applications` | Operator Applications | `src/components/Operator/OperatorApplicationsPage.tsx` | `#operator/applications`, `#op-apps`, `/operator/applications` | Operator |
| 15 | `admin-dashboard` | Admin Dashboard | `src/components/Admin/AdminDashboardPage.tsx` | `#admin`, `/admin` | Administrator |
| 16 | `admin-review` | Admin Review | `src/components/Admin/AdminReviewPage.tsx` | `#admin/review`, `#admin/rules`, `/admin/review` | Reviewer / Admin |
| 17 | `admin-audit` | Admin Audit | `src/components/Admin/AdminAuditPage.tsx` | `#admin/audit/:id`, `/admin/audit/:id` | Administrator / Auditor |

## Missing Screens (Required by Product Scope)
- **Login Page** (`/login`): Does not exist.
- **Registration Page** (`/register`): Does not exist.
- **Account Recovery Entry** (`/forgot-password` or `/recover`): Does not exist.
- **How to Apply / Official Channel Guidance**: Partially embedded in `SchemeDetailPage` and `EvidenceAssistancePage`, not a dedicated guided step.
- **Assessment History**: Does not exist (only a static `MyResultsModal` on `CitizenDashboard`).
- **Scheme Data Manager (Create/Edit Scheme & Rules)**: Does not exist; `AdminReviewPage` only reviews mock applications/rules.
