import { apiRequest } from './client';
import { ApiError } from './errors';

const TOKEN_STORAGE_KEY = 'urimai_aram_access_token';
const TOKEN_PHONE_KEY = 'urimai_aram_token_phone';
let memoryToken: string | null = null;
let memoryTokenPhone: string | null = null;

function _normE164(phone?: string): string | null {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? `+91${digits.slice(-10)}` : null;
}

export function getAuthToken(): string | null {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      return localStorage.getItem(TOKEN_STORAGE_KEY) ?? memoryToken;
    }
  } catch {
    // ignore
  }
  return memoryToken;
}

export function setAuthToken(token: string, phone?: string): void {
  memoryToken = token;
  const norm = _normE164(phone);
  if (norm) memoryTokenPhone = norm;
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      if (norm) localStorage.setItem(TOKEN_PHONE_KEY, norm);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function clearAuthToken(): void {
  memoryToken = null;
  memoryTokenPhone = null;
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(TOKEN_PHONE_KEY);
      localStorage.removeItem('urimai_aram_cached_households');
      localStorage.removeItem('urimai_aram_active_household_id');
    }
  } catch {
    // ignore
  }
}

export async function authorizedRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  try {
    return await apiRequest<T>(path, { ...init, headers });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.code === 'UNAUTHORIZED')) {
      clearAuthToken();
    }
    throw err;
  }
}

// --- Auth ---
export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface UserResponse {
  id: string;
  phone: string;
  full_name: string;
  role: string;
}

export async function registerUser(payload: { phone: string; password: string; full_name: string }): Promise<UserResponse & { access_token?: string }> {
  const res = await apiRequest<UserResponse & { access_token?: string }>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res && typeof res.access_token === 'string' && res.access_token) {
    setAuthToken(res.access_token, payload.phone);
  }
  return res;
}

export async function loginUser(payload: { phone: string; password: string }): Promise<TokenResponse> {
  const res = await apiRequest<TokenResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.access_token, payload.phone);
  return res;
}

export async function logoutUser(): Promise<void> {
  try {
    await authorizedRequest('/api/v1/auth/logout', { method: 'POST' });
  } finally {
    clearAuthToken();
  }
}

export async function getCurrentUser(): Promise<UserResponse> {
  return authorizedRequest<UserResponse>('/api/v1/auth/me');
}

export async function ensureNewCitizenAuth(phone: string, fullName?: string): Promise<string | null> {
  const e164 = _normE164(phone);
  if (!e164) return null;
  const cleanPhone = e164.slice(-10);
  const pwd = `Urimai#${cleanPhone}!`;
  await registerUser({ phone: e164, password: pwd, full_name: fullName || 'Citizen' });
  const res = await loginUser({ phone: e164, password: pwd });
  return res.access_token;
}

export async function ensureBackendAuth(phone?: string, fullName?: string): Promise<string | null> {
  const e164 = _normE164(phone);
  const existing = getAuthToken();
  let tokenPhone = memoryTokenPhone;
  try {
    if (!tokenPhone && typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      tokenPhone = localStorage.getItem(TOKEN_PHONE_KEY);
    }
  } catch {
    // ignore
  }

  // If a token exists without a matching phone binding (including legacy tokens), clear it
  if (existing && e164 && tokenPhone !== e164) {
    clearAuthToken();
  } else if (existing && !e164) {
    return existing;
  } else if (existing && tokenPhone === e164) {
    return existing;
  }

  if (!e164) {
    return null;
  }
  const cleanPhone = e164.slice(-10);
  const pwd = `Urimai#${cleanPhone}!`;
  try {
    await registerUser({ phone: e164, password: pwd, full_name: fullName || 'Citizen' });
  } catch {
    // already registered
  }
  try {
    const res = await loginUser({ phone: e164, password: pwd });
    return res.access_token;
  } catch {
    return null;
  }
}

// --- Profile ---
export async function getMyProfile(): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>('/api/v1/profiles/me');
}

export async function updateMyProfile(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>('/api/v1/profiles/me', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function completeMyProfile(): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>('/api/v1/profiles/me/complete', {
    method: 'POST',
  });
}

// --- Households ---
export interface HouseholdInvitationItem {
  member_id: string;
  household_id: string;
  household_name: string;
  head_name: string;
  district: string;
  relation: string;
  member_name: string;
  invitation_status: string;
}

export interface HouseholdHubCommonScheme {
  scheme_id: string;
  title_en: string;
  title_ta: string;
  description_en: string;
  common_type: 'household_scoped' | 'multiple_members';
  eligible_member_names: string[];
  eligible_member_ids?: string[];
  eligible_member_count?: number;
  total_active_members?: number;
  overall_outcome: string;
}

export interface DynamicEligibilityQuestion {
  question_id: string;
  criterion_key: string;
  scheme_id: string;
  scheme_title: string;
  member_id: string;
  beneficiary_name: string;
  beneficiary_relation: string;
  label: string;
  why_needed: string;
  input_type: string;
  mandatory: boolean;
  options: Array<{ value: string; label: string }>;
}

export interface HouseholdHubMemberScheme {
  member_id: string;
  member_name: string;
  relation: string;
  profile_linked: boolean;
  scheme_id: string;
  title_en: string;
  title_ta: string;
  overall_outcome: string;
  matched_conditions: string[];
  failed_conditions: string[];
  unverified_conditions: string[];
  conflicting_conditions: string[];
  missing_questions?: DynamicEligibilityQuestion[];
  required_documents: string[];
  document_status?: {
    ready: boolean;
    verified_documents: string[];
    missing_documents: string[];
  };
  next_action?: string;
  explanation: string;
}

export interface HouseholdEligibilityHubResponse {
  household_id: string;
  household_name: string;
  member_count: number;
  members?: Array<{
    id: string;
    name: string;
    relationship: string;
    age: number;
    gender: string;
    individual_income?: number | null;
  }>;
  total_schemes_evaluated?: number;
  summary?: {
    common_count: number;
    eligible_priority_count: number;
    conditional_count: number;
    insufficient_count: number;
  };
  common_schemes: HouseholdHubCommonScheme[];
  individual_priority_schemes: HouseholdHubMemberScheme[];
}

export async function listMyHouseholds(): Promise<Array<Record<string, unknown>>> {
  return authorizedRequest<Array<Record<string, unknown>>>('/api/v1/households');
}

export async function getHousehold(householdId: string): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}`
  );
}

export async function createHousehold(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>('/api/v1/households', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateHousehold(
  householdId: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteHousehold(
  householdId: string
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function leaveHousehold(
  householdId: string
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}/leave`,
    {
      method: 'POST',
    }
  );
}

export async function updateHouseholdMember(
  householdId: string,
  memberId: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteHouseholdMember(
  householdId: string,
  memberId: string
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}/members/${encodeURIComponent(memberId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function addHouseholdMember(
  householdId: string,
  payload: {
    name: string;
    name_ta?: string;
    relation: string;
    age: number;
    gender: 'Male' | 'Female' | 'Other';
    phone?: string;
    aadhaar_last4?: string;
    social_category?: string;
    individual_income?: number;
  }
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}/members`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function listHouseholdInvitations(): Promise<HouseholdInvitationItem[]> {
  return authorizedRequest<HouseholdInvitationItem[]>('/api/v1/households/invitations');
}

export async function respondHouseholdInvitation(
  memberId: string,
  decision: 'accept' | 'decline'
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/invitations/${encodeURIComponent(memberId)}/respond`,
    {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }
  );
}

export async function fetchHouseholdEligibilityHub(
  householdId: string
): Promise<HouseholdEligibilityHubResponse> {
  return authorizedRequest<HouseholdEligibilityHubResponse>(
    `/api/v1/households/${encodeURIComponent(householdId)}/eligibility-hub`
  );
}

export async function submitMemberSchemeAnswer(
  householdId: string,
  memberId: string,
  payload: { scheme_id: string; criterion_key: string; answer_value: string }
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(
    `/api/v1/households/${encodeURIComponent(householdId)}/members/${encodeURIComponent(memberId)}/answers`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export interface HouseholdLookupResult {
  household_id: string;
  household_name: string;
  head_name: string;
  district: string;
  state: string;
  member_count: number;
  invite_code: string;
}

export interface HouseholdJoinRequestItem {
  id: string;
  household_id: string;
  household_name?: string | null;
  district?: string | null;
  requester_user_id: string;
  requester_name?: string | null;
  requester_age?: number | null;
  requester_gender?: string | null;
  requester_occupation?: string | null;
  relation: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  created_at?: string | null;
  decided_at?: string | null;
}

export async function lookupHouseholdByCode(inviteCode: string): Promise<HouseholdLookupResult> {
  return authorizedRequest<HouseholdLookupResult>(
    `/api/v1/households/lookup?invite_code=${encodeURIComponent(inviteCode.trim().toUpperCase())}`
  );
}

export async function listPendingAdminJoinRequests(): Promise<HouseholdJoinRequestItem[]> {
  return authorizedRequest<HouseholdJoinRequestItem[]>('/api/v1/households/join-requests/pending');
}

export async function listMyJoinRequests(): Promise<HouseholdJoinRequestItem[]> {
  return authorizedRequest<HouseholdJoinRequestItem[]>('/api/v1/households/join-requests/mine');
}

export async function decideJoinRequest(
  householdId: string,
  requestId: string,
  decision: 'approved' | 'rejected'
): Promise<HouseholdJoinRequestItem> {
  return authorizedRequest<HouseholdJoinRequestItem>(
    `/api/v1/households/${encodeURIComponent(householdId)}/join-requests/${encodeURIComponent(requestId)}/decide`,
    {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }
  );
}

export async function requestJoinHousehold(payload: {
  invite_code: string;
  relation: string;
}): Promise<HouseholdJoinRequestItem> {
  return authorizedRequest<HouseholdJoinRequestItem>('/api/v1/households/join', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// --- Schemes ---
export interface SchemeListApiResponse {
  total: number;
  limit: number;
  offset: number;
  items: Array<Record<string, unknown>>;
}

export async function fetchSchemes(params?: {
  q?: string;
  category?: string;
  jurisdiction?: string;
  limit?: number;
  offset?: number;
}): Promise<SchemeListApiResponse> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.category) qs.set('category', params.category);
  if (params?.jurisdiction) qs.set('jurisdiction', params.jurisdiction);
  if (params?.limit !== undefined) qs.set('limit', String(params.limit));
  if (params?.offset !== undefined) qs.set('offset', String(params.offset));
  const query = qs.toString();
  return apiRequest<SchemeListApiResponse>(`/api/v1/schemes${query ? `?${query}` : ''}`);
}

export async function fetchSchemeDetail(schemeId: string): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>(`/api/v1/schemes/${encodeURIComponent(schemeId)}`);
}

export async function fetchSavedSchemes(): Promise<Array<Record<string, unknown>>> {
  return authorizedRequest<Array<Record<string, unknown>>>('/api/v1/schemes/saved');
}

export async function saveScheme(schemeId: string): Promise<{ scheme_id: string; saved: boolean }> {
  return authorizedRequest<{ scheme_id: string; saved: boolean }>(`/api/v1/schemes/${encodeURIComponent(schemeId)}/save`, {
    method: 'POST',
  });
}

export async function unsaveScheme(schemeId: string): Promise<{ scheme_id: string; saved: boolean }> {
  return authorizedRequest<{ scheme_id: string; saved: boolean }>(`/api/v1/schemes/${encodeURIComponent(schemeId)}/save`, {
    method: 'DELETE',
  });
}

// --- Eligibility ---
export async function assessScheme(
  schemeId: string,
  payload: { answers?: Record<string, unknown>; household_id?: string | null }
): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(`/api/v1/eligibility/assess/${encodeURIComponent(schemeId)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function assessMultipleSchemes(payload: {
  scheme_ids: string[];
  answers_by_scheme?: Record<string, Record<string, unknown>>;
  household_id?: string | null;
}): Promise<Array<Record<string, unknown>>> {
  return authorizedRequest<Array<Record<string, unknown>>>('/api/v1/eligibility/assess-multi', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchMyAssessments(): Promise<Array<Record<string, unknown>>> {
  return authorizedRequest<Array<Record<string, unknown>>>('/api/v1/eligibility/assessments');
}

export async function fetchRecommendations(householdId?: string): Promise<{ total: number; items: Array<Record<string, unknown>> }> {
  const qs = householdId ? `?household_id=${encodeURIComponent(householdId)}` : '';
  return authorizedRequest<{ total: number; items: Array<Record<string, unknown>> }>(`/api/v1/eligibility/recommendations${qs}`);
}

export async function reassessScheme(assessmentId: string): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(`/api/v1/eligibility/assessments/${encodeURIComponent(assessmentId)}/reassess`, {
    method: 'POST',
  });
}

// --- Documents & Readiness ---
export async function uploadDocument(
  file: File,
  docType: string,
  schemeId?: string
): Promise<Record<string, unknown>> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('doc_type', docType);
  if (schemeId) formData.append('scheme_id', schemeId);

  const token = getAuthToken();
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const { apiConfig } = await import('./config');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${apiConfig.baseUrl}/api/v1/documents/upload`, {
      method: 'POST',
      headers,
      body: formData,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Document upload failed (${res.status})`);
    }
    return (await res.json()) as Record<string, unknown>;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Upload timed out (15s). Ensure FastAPI backend is running on http://127.0.0.1:8000.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function getDocumentReadiness(schemeId: string): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(`/api/v1/documents/readiness/${encodeURIComponent(schemeId)}`);
}

export async function listMyDocuments(): Promise<Array<Record<string, unknown>>> {
  return authorizedRequest<Array<Record<string, unknown>>>('/api/v1/documents');
}

export async function reassignDocumentType(docId: string, targetDocType: string): Promise<Record<string, unknown>> {
  return authorizedRequest<Record<string, unknown>>(`/api/v1/documents/${encodeURIComponent(docId)}/reassign`, {
    method: 'POST',
    body: JSON.stringify({ target_doc_type: targetDocType }),
  });
}
