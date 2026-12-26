# 07. Operator and Administrator Application Flows

## 1. Platform Role Boundary
URIMAI ARAM is a **citizen welfare discovery and assistance platform**, NOT a government benefit-approval authority. Staff screens must reflect **assisted discovery, scheme data management, rule review, and platform administration** — not approving/rejecting government welfare applications.

---

## 2. Operator Workflow (CSC / e-Sevai / Field Operator)
- **Entry**: `/staff/login` -> redirects to `/operator` (`OperatorDashboardPage.tsx`).
- **Existing Screens**:
  - `OperatorDashboardPage.tsx` (`/operator`)
  - `OperatorApplicationsPage.tsx` (`/operator/applications`)
- **Proposed Flow**:
  1. **Operator Dashboard**: View today's assisted citizens, pending profile completions, and quick actions.
  2. **Citizen Lookup / Assisted Registration**: Search citizen by phone number or register a new citizen with consent.
  3. **Citizen-Authorized Assistance**: Open citizen's household/profile to help complete missing fields, run Scheme Discovery, and print/share Evidence Checklists.
  4. **Assistance History**: Track assisted sessions in `OperatorApplicationsPage` (renamed/scoped as **Assisted Citizens & Records**, not "Government Benefit Applications").

---

## 3. Scheme Data Manager & Reviewer Workflows
- **Current State**: `AdminReviewPage.tsx` exists, but there is no dedicated Scheme Data Manager creation/editing screen.
- **Proposed Flow**:
  - **Scheme Data Manager**:
    1. Scheme Catalogue (`/admin/schemes` — *New/Deferred or integrated into Admin*).
    2. Create/Edit Scheme records, eligibility rules, official source URLs, and rule versions.
    3. Submit changes for review.
  - **Reviewer** (`AdminReviewPage.tsx` at `/admin/review`):
    1. View pending scheme & rule changes.
    2. Verify official source URLs and rule logic.
    3. Approve, reject, or request correction with review notes.

---

## 4. Administrator Workflow
- **Existing Screens**:
  - `AdminDashboardPage.tsx` (`/admin`)
  - `AdminReviewPage.tsx` (`/admin/review`)
  - `AdminAuditPage.tsx` (`/admin/audit/:id`)
- **Proposed Flow**:
  1. **Admin Dashboard (`/admin`)**: Platform metrics, active operators, pending reviews, system health.
  2. **Staff & Role Management**: Manage Operator, Scheme Data Manager, Reviewer, and Admin accounts.
  3. **Audit History (`/admin/audit`)**: Inspect rule changes, review decisions, and platform audit logs.
