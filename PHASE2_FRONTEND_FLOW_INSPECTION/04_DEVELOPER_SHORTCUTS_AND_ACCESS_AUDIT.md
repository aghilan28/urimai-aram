# 04. Developer Shortcuts and Access Audit

## Classification Legend
- **A**: Normal citizen navigation
- **B**: Normal staff navigation
- **C**: Developer-only navigation (MUST BE REMOVED from production UI)
- **D**: Direct route access that should be restricted or redirected

---

## Inventory of Navigation Mechanisms

| Source File | Component / Function | Current Behavior | Classification | Should Remain? | Recommended Correction |
|---|---|---|---|---|---|
| `src/App.tsx` (lines 515–695) | Top Developer Page-Jump Toolbar (`01 Landing` .. `17 Admin Audit`) | Renders 17 numbered buttons allowing instant jump to any screen, bypassing all prerequisites and auth. | **C** | **No** | Remove completely from normal app render (or gate behind `import.meta.env.DEV` debug flag if needed during dev, never visible to users). |
| `src/App.tsx` (lines 698–711) | Viewport Width Switcher (`Width: 320px .. Fluid`) | Renders device-width simulator buttons at top of screen. | **C** | **No** | Remove from production UI; use browser DevTools for responsive testing. |
| `src/components/BrandHeader.tsx` (lines 48–60) | "Dashboard" / "முகப்பு" pill button | Jumps directly from `LandingPage` to `CitizenDashboard` without login. | **D** | **Modify** | Replace with "Sign In / Register" when unauthenticated, and "My Dashboard" when authenticated. |
| `src/components/Account/AccountSettingsPage.tsx` (line 41, `onNavigateToOperator`) | Operator Portal entry in Citizen Account Settings | Allows any citizen to jump into `OperatorDashboardPage`. | **C / D** | **No** | Remove from citizen `AccountSettingsPage`. Staff should enter via `/staff/login` or role-gated entry. |
| `src/App.tsx` (`parseRouteFromLocation`, lines 130–269) | Direct URL / Hash access to `/dashboard`, `/profile`, `/operator`, `/admin`, etc. | Renders protected citizen and staff screens immediately without auth or role checks. | **D** | **Modify** | Add route guards: unauthenticated users hitting citizen routes redirect to `/login`; non-staff hitting `/operator/*` or `/admin/*` redirect to `/login` or `/dashboard`. |
| `src/App.tsx` (lines 46–128, 797–823) | Hardcoded "Rajesh Kumar" default household & profile data | Pre-populates `localStorage` and `ProfileReviewPage` with mock citizen data. | **C** | **No** | Remove hardcoded personal data for new users; start with empty/onboarding state after registration. |
