import { apiConfig } from './config';
import { ApiError } from './errors';
import type { ApiResponse } from './types';
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!apiConfig.baseUrl) throw new ApiError('NETWORK_ERROR', 'API mode is not configured.');
  const headers = new Headers(init.headers); headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let response: Response;
  try { response = await fetch(`${apiConfig.baseUrl}${path}`, { ...init, headers }); } catch { throw new ApiError('NETWORK_ERROR', `Cannot reach backend at ${apiConfig.baseUrl}. Ensure uvicorn is running on that port.`); }
  const text = await response.text(); let payload: unknown; try { payload = text ? JSON.parse(text) : undefined; } catch { payload = undefined; }
  if (!response.ok) { const body = payload as { error?: { code?: string; message?: string; request_id?: string; details?: Record<string, unknown> } } | undefined; const knownCodes = ['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'RATE_LIMITED', 'CONFLICT', 'SERVER_ERROR'] as const; const candidate = body?.error?.code; const code = knownCodes.includes(candidate as typeof knownCodes[number]) ? candidate as typeof knownCodes[number] : response.status === 404 ? 'NOT_FOUND' : response.status === 429 ? 'RATE_LIMITED' : response.status === 401 ? 'UNAUTHORIZED' : response.status >= 500 ? 'SERVER_ERROR' : 'VALIDATION_ERROR'; throw new ApiError(code, body?.error?.message || 'The request could not be completed.', response.status, body?.error?.request_id, body?.error?.details); }
  const envelope = typeof payload === 'object' && payload !== null && 'data' in payload ? (payload as ApiResponse<T>) : undefined;
  return (envelope?.data ?? payload) as T;
}
