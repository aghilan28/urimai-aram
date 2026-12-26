# 09. Final Route and Navigation Architecture

## 1. Role-Based Navigation Boundaries

| Role | Entry Destination | Main Navigation | Available Screens | Restricted Screens & Redirects | Logout Behavior |
|---|---|---|---|---|---|
| **Public Visitor** | `/` (`LandingPage`) | Header: Brand, Language, Sign In / Register | `/`, `/schemes`, `/schemes/:id`, `/login`, `/register`, `/recover` | Any `/dashboard`, `/profile`, `/household`, `/results`, `/eligibility/*`, `/evidence/*`, `/account` -> Redirect to `/login?redirect=<target>`. Any `/operator/*` or `/admin/*` -> Redirect to `/login`. | N/A |
| **Authenticated Citizen** | `/dashboard` (`CitizenDashboard`) | `BottomNav` (Home, Schemes, Results, Account) | `/dashboard`, `/schemes`, `/schemes/:id`, `/household`, `/profile`, `/review`, `/discovery`, `/results`, `/eligibility/:id`, `/evidence/:id`, `/account` | `/operator/*`, `/admin/*` -> Redirect to `/dashboard`. | Clears session, redirects to `/`. |
| **Operator** | `/operator` (`OperatorDashboardPage`) | `OperatorBottomNav` | `/operator`, `/operator/applications`, `/schemes`, `/schemes/:id`, plus authorized citizen assistance views | `/admin/*` -> Redirect to `/operator`. | Clears session, redirects to `/staff/login` (or `/`). |
| **Scheme Data Manager / Reviewer / Admin** | `/admin` (`AdminDashboardPage`) | `AdminBottomNav` | `/admin`, `/admin/review`, `/admin/audit/:id`, `/schemes`, `/schemes/:id` | Citizen-only personal routes -> Redirect to `/admin`. | Clears session, redirects to `/staff/login` (or `/`). |

---

## 2. Navigation Structure & Edge Cases
- **Mobile & Desktop**: Preserve the mobile-first `max-w-[430px]` centered frame for citizen/public views (without the developer width-switcher toolbar), and responsive layout for staff views.
- **Back Navigation**: Consistent header back button using history stack or explicit parent route (e.g., `SchemeDetailPage` returns to `explorer` or `dashboard` based on origin; `EvidenceAssistancePage` returns to `SchemeEligibilityPage`).
- **Unknown Routes**: Fallback to `/` (if unauthenticated) or `/dashboard` (if authenticated citizen) with a brief toast/notice, rather than silently rendering `LandingPage` on a broken URL.
- **No Developer Toolbar**: The `01 Landing` .. `17 Admin Audit` bar in `src/App.tsx` is completely removed from normal rendering.
