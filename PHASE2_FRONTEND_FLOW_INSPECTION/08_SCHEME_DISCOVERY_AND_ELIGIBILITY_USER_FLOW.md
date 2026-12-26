# 08. Scheme Discovery and Eligibility User Flow

## 1. Current State vs. Required State
Currently, `SchemeExplorerPage`, `SchemeDetailPage`, `SchemeDiscoveryPage`, `SchemeResultsPage`, `SchemeEligibilityPage`, and `EvidenceAssistancePage` operate largely on independent mock data (`src/data/schemes.ts`, `src/data/eligibilityData.ts`, `src/data/evidenceData.ts`):
- `SchemeResultsPage` does not receive `selectedDiscoveryCategories` from `SchemeDiscoveryPage`.
- `SchemeEligibilityPage` and `EvidenceAssistancePage` default to `'cmchis'` if no ID is passed.
- `CitizenProfileData` is not passed from `CitizenProfilePage` to `ProfileReviewPage` or `SchemeResultsPage`.

---

## 2. Proposed Connected Data Handoff (Frontend Contract)

```
[SchemeExplorer / SchemeDetail]
   │  (User clicks "Check Eligibility" on schemeId)
   ▼
[Auth Check] ──(Not logged in)──▶ [/login?redirect=/eligibility/:schemeId]
   │ (Logged in)
   ▼
[Profile Completeness Check]
   ├─(Profile incomplete)──▶ [CitizenProfile / Household] (Save & Continue)
   │                              ▼
   │                         [ProfileReview] (Confirm actual data)
   ▼
[SchemeDiscovery] (Select categories / goals)
   │  Passes: householdProfile + householdMembers + citizenProfile + selectedCategories
   ▼
[SchemeResults] (Displays evaluated outcomes per scheme)
   │  Statuses: Potentially Eligible | Conditional | Insufficient Info |
   │            Conflict | Not Eligible | Requires Official Verification
   │  (User selects a scheme)
   ▼
[SchemeEligibility (:schemeId)] (Asks ONLY missing/scheme-specific questions)
   │  Updates assessment state for :schemeId
   ▼
[EvidenceAssistance (:schemeId)] (Document checklist + How to Apply official steps)
```

## 3. Key UX Rules
- **No Duplicate Entry**: Information already in `HouseholdProfile` or `CitizenProfileData` (e.g., income, district, age) must pre-populate or skip redundant questions in `SchemeEligibilityPage`.
- **Clear Disclaimers**: Always state that results are *indicative guidance* based on known rules, and official eligibility is determined by the administering government department.
- **Revisit & Re-run**: Users can return to `SchemeResultsPage` from `BottomNav` ("Results") or start a new assessment anytime.
