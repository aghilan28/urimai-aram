import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
  fetchSchemes,
  assessScheme,
} from './backendApi';

vi.mock('./config', () => ({
  apiConfig: { baseUrl: 'http://127.0.0.1:8000' },
}));

describe('backendApi', () => {
  beforeEach(() => {
    clearAuthToken();
    vi.restoreAllMocks();
  });

  it('stores and clears auth token', () => {
    expect(getAuthToken()).toBeNull();
    setAuthToken('jwt-test-token');
    expect(getAuthToken()).toBe('jwt-test-token');
    clearAuthToken();
    expect(getAuthToken()).toBeNull();
  });

  it('builds scheme query parameters and calls fetchSchemes', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ total: 1, limit: 10, offset: 0, items: [{ id: 'cmchis' }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchSchemes({ q: 'health', limit: 10 });
    expect(res.total).toBe(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/v1/schemes?q=health&limit=10',
      expect.any(Object)
    );
  });

  it('attaches Bearer token on authorized eligibility requests', async () => {
    setAuthToken('my-secret-jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ id: 'a1', overall_outcome: 'POTENTIALLY_ELIGIBLE' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await assessScheme('cmchis', { answers: { district: 'chennai' } });
    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer my-secret-jwt');
  });
});

  it('calls uploadDocument with FormData and Bearer token', async () => {
    setAuthToken('doc-jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: 'doc-1', processing_status: 'verified' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { uploadDocument } = await import('./backendApi');
    const file = new File(['%PDF-1.4'], 'test.pdf', { type: 'application/pdf' });
    const res = await uploadDocument(file, 'income_certificate', 'cmchis');
    expect(res.processing_status).toBe('verified');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/v1/documents/upload',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('calls getDocumentReadiness and reassignDocumentType', async () => {
    setAuthToken('doc-jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ready: false, document_readiness_status: 'MISSING_DOCUMENTS' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { getDocumentReadiness, reassignDocumentType } = await import('./backendApi');
    const readiness = await getDocumentReadiness('cmchis');
    expect(readiness.document_readiness_status).toBe('MISSING_DOCUMENTS');

    await reassignDocumentType('doc-1', 'aadhaar');
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/documents/doc-1/reassign',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('calls household invitations, respond, eligibility-hub, and fixed requestJoinHousehold', async () => {
    setAuthToken('hh-jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify([]),
    });
    vi.stubGlobal('fetch', fetchMock);

    const {
      listHouseholdInvitations,
      respondHouseholdInvitation,
      fetchHouseholdEligibilityHub,
      requestJoinHousehold,
    } = await import('./backendApi');

    await listHouseholdInvitations();
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/invitations',
      expect.any(Object)
    );

    await respondHouseholdInvitation('mem-1', 'accept');
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/invitations/mem-1/respond',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ decision: 'accept' }) })
    );

    await fetchHouseholdEligibilityHub('hh-uuid-1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/hh-uuid-1/eligibility-hub',
      expect.any(Object)
    );

    await requestJoinHousehold({ invite_code: 'UA-123456', relation: 'Daughter' });
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/join',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ invite_code: 'UA-123456', relation: 'Daughter' }),
      })
    );
  });

  it('calls submitMemberSchemeAnswer with expected endpoint and payload', async () => {
    setAuthToken('hh-jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ status: 'saved', validation_status: 'user_declared' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { submitMemberSchemeAnswer } = await import('./backendApi');
    await submitMemberSchemeAnswer('hh-uuid-1', 'mem-1', {
      scheme_id: 's1',
      criterion_key: 'institution_type',
      answer_value: 'government',
    });

    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/hh-uuid-1/members/mem-1/answers',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          scheme_id: 's1',
          criterion_key: 'institution_type',
          answer_value: 'government',
        }),
      })
    );
  });

  it('calls household lookup, pending admin join requests, my join requests, and decideJoinRequest', async () => {
    setAuthToken('hh-jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify([]),
    });
    vi.stubGlobal('fetch', fetchMock);

    const {
      lookupHouseholdByCode,
      listPendingAdminJoinRequests,
      listMyJoinRequests,
      decideJoinRequest,
    } = await import('./backendApi');

    await lookupHouseholdByCode('ua-abc123');
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/lookup?invite_code=UA-ABC123',
      expect.any(Object)
    );

    await listPendingAdminJoinRequests();
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/join-requests/pending',
      expect.any(Object)
    );

    await listMyJoinRequests();
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/join-requests/mine',
      expect.any(Object)
    );

    await decideJoinRequest('hh-uuid-1', 'req-1', 'approved');
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/hh-uuid-1/join-requests/req-1/decide',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ decision: 'approved' }),
      })
    );
  });

  it('calls updateHousehold, updateHouseholdMember, and deleteHouseholdMember', async () => {
    setAuthToken('hh-jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ id: 'hh-uuid-1' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { updateHousehold, updateHouseholdMember, deleteHouseholdMember } = await import('./backendApi');

    await updateHousehold('hh-uuid-1', { district: 'Coimbatore' });
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/hh-uuid-1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ district: 'Coimbatore' }),
      })
    );

    await updateHouseholdMember('hh-uuid-1', 'mem-2', { age: 25 });
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/hh-uuid-1/members/mem-2',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ age: 25 }),
      })
    );

    await deleteHouseholdMember('hh-uuid-1', 'mem-2');
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/v1/households/hh-uuid-1/members/mem-2',
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('isolates tokens per phone number and never falls back to a default phone', async () => {
    const { ensureBackendAuth, setAuthToken, getAuthToken, clearAuthToken } = await import('./backendApi');
    clearAuthToken();

    // Missing phone returns null without falling back to a hardcoded user
    expect(await ensureBackendAuth(undefined, 'No Phone')).toBeNull();

    // Token bound to phone A is cleared when switching to phone B
    setAuthToken('token-for-a', '9000000001');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ access_token: 'token-for-b', token_type: 'bearer' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const tokenB = await ensureBackendAuth('9000000002', 'User B');
    expect(tokenB).toBe('token-for-b');
    expect(getAuthToken()).toBe('token-for-b');
  });
