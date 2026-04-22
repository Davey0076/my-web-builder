/**
 * Rigid API response envelope.
 *
 * Every single API response — success or failure — MUST conform to this shape.
 * This contract makes automated Playwright regression testing deterministic:
 *   - Assert `response.success` to branch on pass/fail
 *   - Assert `response.error.code` for machine-readable error identity (never parse message strings)
 *   - Assert `response.data` for payload content
 *
 * Rule: `success: true` → `data` is populated, `error` is null.
 *       `success: false` → `data` is null, `error` is populated.
 */
export interface ApiResponse<T = null> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
}

export interface ApiError {
  /** Machine-readable, SCREAMING_SNAKE_CASE error code. Never parse `message` in tests. */
  code: string;
  /** Human-readable description. For display only — never assert on this in tests. */
  message: string;
}

/** Utility: build a success response */
export function ok<T>(data: T): ApiResponse<T> {
  return { success: true, data, error: null };
}

/** Utility: build an error response */
export function fail(code: string, message: string): ApiResponse<null> {
  return { success: false, data: null, error: { code, message } };
}
