# 11. Frontend UX and Usability Issues

| Area | Issue Observed | Impact on Ordinary Citizens | Recommended UX Correction |
|---|---|---|---|
| **Navigation** | Developer toolbar (`01 Landing` .. `17 Admin Audit`) visible at top of screen. | Confuses users with internal terms ("Op Dash", "Admin Audit") and breaks mobile layout. | Remove developer toolbar completely. |
| **Onboarding & Auth** | No Login/Register; clicking "Dashboard" logs user in as "Rajesh Kumar". | Users think someone else's data is theirs; cannot save their own household. | Add clean Phone + Password Login/Register screens and empty-state onboarding. |
| **Duplicate Modals** | `CitizenDashboard` opens `AccountModal`, `HouseholdModal`, `MyResultsModal`, `ProfileCompletionModal` instead of full pages. | Users get trapped in shallow modals and miss full-page features. | Route `BottomNav` and dashboard cards directly to dedicated pages. |
| **Data Loss** | `ProfileReviewPage` ignores `CitizenProfilePage` input and shows hardcoded data. | Users lose trust when their entered details disappear on the review screen. | Pass live `CitizenProfileData` state to `ProfileReviewPage`. |
| **Tamil Readability** | Good `Noto Sans Tamil` font, but `index.html` has `user-scalable=no` which blocks accessibility zoom. | Visually impaired users cannot pinch-to-zoom. | Allow user scaling (`user-scalable=yes`) while keeping responsive `320px+` layouts. |
| **Empty States** | No empty states for new citizens (defaults to 4 mock family members & 3 saved schemes). | New users cannot tell what they have completed vs. what is mock data. | Provide clear empty states with primary action buttons ("Add Household Member"). |
