export type ApiErrorCode = 'duplicate' | 'forbidden' | 'invalid_code' | 'not_signed_in' | 'unknown';

/** Errors the screens know how to explain. Anything else is shown as a generic failure. */
export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'ApiError';
  }
}
