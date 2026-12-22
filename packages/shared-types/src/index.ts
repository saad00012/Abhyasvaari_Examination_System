export enum RoleName {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

export enum AttemptStatus {
  CREATED = 'CREATED',
  IN_PROGRESS = 'IN_PROGRESS',
  SUBMITTING = 'SUBMITTING',
  SUBMITTED = 'SUBMITTED',
  EVALUATED = 'EVALUATED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
  INVALIDATED = 'INVALIDATED',
}

export enum ExamMode {
  PRACTICE = 'PRACTICE',
  STANDARD = 'STANDARD',
  DAILY_QUIZ = 'DAILY_QUIZ',
  PREVIOUS_YEAR = 'PREVIOUS_YEAR',
  MOCK_TEST = 'MOCK_TEST',
  CUSTOM = 'CUSTOM',
  REVISION = 'REVISION',
}

export enum QuestionType {
  SINGLE_CORRECT = 'SINGLE_CORRECT',
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  correlationId?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  correlationId?: string;
}

export interface UserMeDto {
  id: string;
  email: string | null;
  fullName: string | null;
  preferredLanguage: string;
  roles: string[];
  permissions: string[];
}
