export type ApiErrorCode = 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'RATE_LIMITED' | 'CONFLICT' | 'NETWORK_ERROR' | 'SERVER_ERROR';
export interface ApiErrorBody { code: ApiErrorCode; message: string; details?: Record<string, unknown>; requestId?: string; }
export interface ApiResponse<T> { data: T; }
export interface Pagination { page: number; pageSize: number; total: number; totalPages: number; }
export interface PaginatedResponse<T> extends ApiResponse<T[]> { pagination: Pagination; }
export interface SourceReference { id: string; title: string; publisher?: string; url: string; retrievedAt?: string; }
export interface SchemeSummary { id: string; code?: string; name: string; nameTa?: string; category?: string; state?: string; status: 'PUBLISHED'; versionId: string; }
export interface SchemeDetail extends SchemeSummary { description?: string; descriptionTa?: string; sources: SourceReference[]; documents: DocumentRequirement[]; routes: ApplicationRoute[]; }
export interface DocumentRequirement { id: string; label: string; labelTa?: string; required: boolean | 'CONDITIONAL'; notes?: string; }
export interface ApplicationRoute { id: string; channel: string; label: string; url?: string; }
export type AnswerValue = string | number | boolean | null;
export type AnswerState = 'ANSWERED' | 'MISSING' | 'UNKNOWN' | 'NOT_APPLICABLE' | 'CONFLICTING';
export interface AssessmentAnswer { value?: AnswerValue; state: AnswerState; }
export interface AssessmentRequest { schemeId: string; schemeVersionId?: string; answers: Record<string, AssessmentAnswer>; evaluationScope: string; locale?: 'ta' | 'en'; }
export type AssessmentOutcome = 'POTENTIALLY_ELIGIBLE' | 'NOT_ELIGIBLE_KNOWN_RULES' | 'CONDITIONAL' | 'INSUFFICIENT_INFORMATION' | 'CONFLICTING_INFORMATION' | 'REQUIRES_OFFICIAL_VERIFICATION';
export interface CriterionResult { criterionId: string; ruleVersionId: string; state: AnswerState | 'MATCHED' | 'UNMATCHED'; explanation?: string; }
export interface Assessment { id: string; schemeId: string; schemeVersionId: string; evaluationScope: string; outcome: AssessmentOutcome; results: CriterionResult[]; missingInformation: string[]; createdAt: string; }
