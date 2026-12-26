import type { ApiErrorCode } from './types';
export class ApiError extends Error { constructor(public readonly code: ApiErrorCode, message: string, public readonly status?: number, public readonly requestId?: string, public readonly details?: Record<string, unknown>) { super(message); this.name = 'ApiError'; } }
export function toApiError(error: unknown): ApiError { return error instanceof ApiError ? error : new ApiError('NETWORK_ERROR', 'The service is temporarily unavailable.'); }
