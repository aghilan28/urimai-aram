# 06. Final Citizen Application Flow

## 1. Design Principles
- **Public browsing is open**: Anyone can discover, search, filter, and read scheme details without an account.
- **Personalized services require authentication**: Household profiles, saved assessments, and eligibility checks require a citizen account (Phone Number + Password; no OTP for ordinary login).
- **Progressive disclosure**: Never force citizens through all 5 profile steps if they only want to check one scheme, and never lose their progress.
- **Single source of truth**: Eliminate duplicate modals on `CitizenDashboard` that compete with dedicated pages.

---

## 2. Proposed End-to-End Citizen Journey

### Phase A: Public Experience (Unauthenticated)
1. **Landing Page (`/`)**:
   - Clear bilingual value proposition + language toggle (`தமிழ்` / `English`).
   - Primary CTA: **Explore Schemes** (`/schemes`).
   - Secondary CTA in header: **Sign In / Register** (`/login`).
2. **Scheme Explorer (`/schemes`)**:
   - Search, filter by category/level, sort, and bookmark (prompting login if saving to account, or storing temporarily).
3. **Scheme Detail (`/schemes/:id`)**:
   - Plain-language summary, benefits, eligibility criteria, required documents, official portal link.
   - Primary CTA: **Check My Eligibility** -> If unauthenticated, redirects to `/login?redirect=/eligibility/:id`.

### Phase B: Authentication
1. **Registration (`/register`)**:
   - Phone number (unique identifier) + Password + Name + Preferred Language.
   - Redirects to `/dashboard` (with empty-state onboarding) or back to `?redirect=...`.
2. **Login (`/login`)**:
   - Phone number + Password (no OTP required for ordinary login).
   - Link to **Forgot Password / Account Recovery** (`/recover`) — *Note: Recovery & phone-number change mechanism requires a separate security design in Backend Phase.*
   - Redirects to `/dashboard` or `?redirect=...`.

### Phase C: Authenticated Citizen Application
1. **Citizen Dashboard (`/dashboard`)**:
   - Shows real profile completion %, household summary, saved schemes, and recent assessments.
   - Clear next-step guidance (e.g., "Complete your household profile to unlock personalized scheme matches").
   - Persistent `BottomNav`: **Home** (`/dashboard`), **Schemes** (`/schemes`), **Results** (`/results`), **Account** (`/account`).
2. **Household & Profile Setup**:
   - **Household Management (`/household`)**: Add/edit household members & ration card/district info.
   - **Citizen Profile (`/profile`)**: 5-step progressive questionnaire with **Save & Continue** per step (persisted, never overwritten by mock data).
   - **Profile Review (`/review`)**: Displays actual entered data for confirmation before running discovery.
3. **Discovery, Eligibility & Evidence**:
   - **Scheme Discovery (`/discovery`)**: Uses confirmed household + profile data + selected categories to filter relevant schemes.
   - **Scheme Results (`/results`)**: Displays evaluated outcomes (`Potentially Eligible`, `Conditional`, `Insufficient Info`, `Not Eligible`, `Conflict`, `Requires Official Verification`) with clear explanations.
   - **Scheme Eligibility (`/eligibility/:id`)**: Scheme-specific gap-filling questions (only asking what's missing).
   - **Evidence Assistance (`/evidence/:id`)**: Document checklist tailored to the scheme + **How to Apply** official channel guidance.
4. **Account & History (`/account`)**:
   - Language preference, profile/household shortcuts, **Assessment History** (revisit past results), and **Logout** (clears session and redirects to `/`).
