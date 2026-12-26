import { schemesData } from './schemes';
import { SchemeCategory } from '../types';

export type SchemeLifecycleStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'suspended';

export interface StaffSchemeRecord {
  schemeId: string;
  schemeName: string;
  schemeNameTa: string;
  department: string;
  category: SchemeCategory;
  summary: string;
  officialUrl: string;
  version: number;
  status: SchemeLifecycleStatus;
  author: string;
  updatedAt: string;
  reviewFeedback?: string;
}

export interface StaffAuditEntry {
  id: string;
  action: string;
  actor: string;
  role: 'admin' | 'reviewer';
  schemeId: string;
  schemeName: string;
  previousStatus?: SchemeLifecycleStatus;
  newStatus: SchemeLifecycleStatus;
  timestamp: string;
  reason?: string;
}

interface StaffStoreState {
  schemes: StaffSchemeRecord[];
  auditLog: StaffAuditEntry[];
}

const STORE_KEY = 'urimai_aram_staff_catalog';

function createInitialState(): StaffStoreState {
  const seededSchemes: StaffSchemeRecord[] = schemesData.slice(0, 8).map((s) => ({
    schemeId: s.schemeId,
    schemeName: s.schemeName,
    schemeNameTa: s.schemeNameTa,
    department: s.administeringAuthority,
    category: s.category,
    summary: s.summary,
    officialUrl: s.sourceUrl || '',
    version: 1,
    status: s.activeStatus ? 'published' : 'suspended',
    author: 'TN-ADMIN-001',
    updatedAt: s.sourceLastVerified || '2026-10-16',
  }));

  return {
    schemes: seededSchemes,
    auditLog: [
      {
        id: 'aud-seed-1',
        action: 'DEMO_SEED',
        actor: 'System',
        role: 'admin',
        schemeId: seededSchemes[0]?.schemeId || 'cmchis',
        schemeName: seededSchemes[0]?.schemeName || 'CMCHIS',
        newStatus: 'published',
        timestamp: new Date().toISOString(),
        reason: 'Demonstration catalog initialized from existing schemesData (demo data).',
      },
    ],
  };
}

export function loadStaffStore(): StaffStoreState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StaffStoreState;
      if (parsed && Array.isArray(parsed.schemes) && Array.isArray(parsed.auditLog)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  const init = createInitialState();
  saveStaffStore(init);
  return init;
}

export function saveStaffStore(state: StaffStoreState): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function createDraftScheme(
  store: StaffStoreState,
  input: {
    schemeName: string;
    schemeNameTa: string;
    department: string;
    category: SchemeCategory;
    summary: string;
    officialUrl: string;
    author: string;
  }
): StaffStoreState {
  const id = input.schemeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || `scheme-${Date.now()}`;

  const newRecord: StaffSchemeRecord = {
    schemeId: `${id}-${Math.floor(100 + Math.random() * 899)}`,
    schemeName: input.schemeName.trim(),
    schemeNameTa: input.schemeNameTa.trim() || input.schemeName.trim(),
    department: input.department.trim(),
    category: input.category,
    summary: input.summary.trim(),
    officialUrl: input.officialUrl.trim(),
    version: 1,
    status: 'draft',
    author: input.author,
    updatedAt: new Date().toISOString().slice(0, 10),
  };

  const entry: StaffAuditEntry = {
    id: `aud-${Date.now()}`,
    action: 'SCHEME_DRAFT_CREATED',
    actor: input.author,
    role: 'admin',
    schemeId: newRecord.schemeId,
    schemeName: newRecord.schemeName,
    newStatus: 'draft',
    timestamp: new Date().toISOString(),
    reason: 'New draft scheme authored in Admin Portal.',
  };

  const next = {
    schemes: [newRecord, ...store.schemes],
    auditLog: [entry, ...store.auditLog],
  };
  saveStaffStore(next);
  return next;
}

export function transitionSchemeStatus(
  store: StaffStoreState,
  schemeId: string,
  newStatus: SchemeLifecycleStatus,
  actor: string,
  role: 'admin' | 'reviewer',
  action: string,
  reason?: string
): StaffStoreState {
  const target = store.schemes.find((s) => s.schemeId === schemeId);
  if (!target) return store;

  const updatedSchemes = store.schemes.map((s) =>
    s.schemeId === schemeId
      ? {
          ...s,
          status: newStatus,
          reviewFeedback: reason || s.reviewFeedback,
          version: newStatus === 'submitted' ? s.version + 1 : s.version,
          updatedAt: new Date().toISOString().slice(0, 10),
        }
      : s
  );

  const entry: StaffAuditEntry = {
    id: `aud-${Date.now()}`,
    action,
    actor,
    role,
    schemeId: target.schemeId,
    schemeName: target.schemeName,
    previousStatus: target.status,
    newStatus,
    timestamp: new Date().toISOString(),
    reason,
  };

  const next = {
    schemes: updatedSchemes,
    auditLog: [entry, ...store.auditLog],
  };
  saveStaffStore(next);
  return next;
}
