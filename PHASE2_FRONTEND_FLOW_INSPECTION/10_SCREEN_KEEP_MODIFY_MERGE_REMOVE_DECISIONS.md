# 10. Screen Keep / Modify / Merge / Remove Decisions

## Classification Summary of All 17 Existing Screens + New Screens

| Screen | Source File | Classification | Priority | Rationale & Action |
|---|---|---|---|---|
| `LandingPage` | `src/components/LandingPage.tsx` | **MODIFY** | P0 | Update `BrandHeader` to show "Sign In / Register" instead of direct "Dashboard" bypass when unauthenticated. |
| `SchemeExplorerPage` | `src/components/SchemeExplorer/SchemeExplorerPage.tsx` | **KEEP_AND_CONNECT** | P0 | Works well. Connect `BottomNav` when user is authenticated so they can return to Dashboard. |
| `SchemeDetailPage` | `src/components/SchemeDetail/SchemeDetailPage.tsx` | **MODIFY** | P0 | Add "Check My Eligibility" CTA (redirects to `/login` if guest, or `/eligibility/:id` if authenticated). |
| `CitizenDashboard` | `src/components/Dashboard/CitizenDashboard.tsx` | **RESTRUCTURE** | P0 | Remove duplicate modals (`AccountModal`, `HouseholdModal`, `MyResultsModal`, `ProfileCompletionModal`); route directly to the dedicated pages. |
| `HouseholdManagementPage` | `src/components/Household/HouseholdManagementPage.tsx` | **KEEP_AND_CONNECT** | P0 | Remove hardcoded "Rajesh Kumar" default for new users; connect to real/persisted household state. |
| `CitizenProfilePage` | `src/components/CitizenProfile/CitizenProfilePage.tsx` | **MODIFY** | P0 | Persist 5-step form state (`CitizenProfileData`) to state/`localStorage` so progress is not lost. |
| `ProfileReviewPage` | `src/components/CitizenProfile/ProfileReviewPage.tsx` | **MODIFY** | P0 | Remove hardcoded mock data in `App.tsx` (lines 797–823); render actual `CitizenProfileData`. |
| `SchemeDiscoveryPage` | `src/components/SchemeDiscovery/SchemeDiscoveryPage.tsx` | **KEEP_AND_CONNECT** | P1 | Pass `selectedDiscoveryCategories` to `SchemeResultsPage`. |
| `SchemeResultsPage` | `src/components/SchemeResults/SchemeResultsPage.tsx` | **MODIFY** | P0 | Accept `selectedDiscoveryCategories` and profile data; wire `BottomNav` "Results" tab here. |
| `SchemeEligibilityPage` | `src/components/SchemeEligibility/SchemeEligibilityPage.tsx` | **MODIFY** | P1 | Pre-fill/skip questions already answered in `HouseholdProfile` / `CitizenProfileData`. |
| `EvidenceAssistancePage` | `src/components/EvidenceAssistance/EvidenceAssistancePage.tsx` | **KEEP_AND_CONNECT** | P1 | Ensure it receives the exact `schemeId` and links to official application channels. |
| `AccountSettingsPage` | `src/components/Account/AccountSettingsPage.tsx` | **MODIFY** | P0 | Remove `onNavigateToOperator` link; fix "Saved Schemes" & "Applications" links; implement real logout clearing session. |
| `OperatorDashboardPage` | `src/components/Operator/OperatorDashboardPage.tsx` | **KEEP_AND_CONNECT** | P1 | Gate behind Operator role; align copy to "Citizen Assistance". |
| `OperatorApplicationsPage` | `src/components/Operator/OperatorApplicationsPage.tsx` | **MODIFY** | P1 | Reframe from "benefit applications" to "assisted citizen records". |
| `AdminDashboardPage` | `src/components/Admin/AdminDashboardPage.tsx` | **KEEP_AND_CONNECT** | P2 | Gate behind Admin role. |
| `AdminReviewPage` | `src/components/Admin/AdminReviewPage.tsx` | **KEEP_AND_CONNECT** | P2 | Gate behind Reviewer/Admin role. |
| `AdminAuditPage` | `src/components/Admin/AdminAuditPage.tsx` | **KEEP_AND_CONNECT** | P2 | Gate behind Admin role. |
| **Developer Toolbar** | `src/App.tsx` (lines 515–712) | **REMOVE_FROM_NORMAL_NAVIGATION** | P0 | Remove 17-button dev jump bar & width switcher from production UI. |
| **Login / Register / Recovery** | *(New)* | **NEW_SCREEN_REQUIRED** | P0 | Phone + Password login, registration, and recovery entry point. |
