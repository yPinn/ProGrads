import type { ErrorCode, ErrorResponse } from "@prograds/shared";

type ErrorEnvelope = Partial<ErrorResponse>;
type H3ErrorBody = { data?: ErrorEnvelope };

// Normalized API failure. Carries the backend's stable error.code (docs/05-api-conventions.md)
// so callers can branch on it; falls back to NETWORK/UNKNOWN for non-envelope failures.
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | "NETWORK" | "UNKNOWN",
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// HTTP error response → ApiError, preserving the backend error envelope's stable code.
export function envelopeToApiError(body: unknown, statusText?: string, status?: number): ApiError {
  const envelope =
    body && typeof body === "object" ? (body as ErrorEnvelope & H3ErrorBody) : undefined;
  const err = envelope?.error ?? envelope?.data?.error;
  return new ApiError(err?.code ?? "UNKNOWN", err?.message ?? (statusText || "請求失敗"), status);
}

// Transport-level failure (no HTTP response: refused/DNS/timeout/offline) → ApiError.
export function networkToApiError(error: { message?: string } | undefined): ApiError {
  return new ApiError("NETWORK", error?.message || "無法連線到伺服器");
}

// What the visitor reads. ApiError.message is the API's own English text, kept for debugging.
const MESSAGES: Partial<Record<ApiError["code"], string>> = {
  BAD_REQUEST: "查詢條件有誤，請調整後再試。",
  NOT_FOUND: "找不到資料。",
  RATE_LIMITED: "請求次數過多，請稍後再試。",
  NETWORK: "無法連線到伺服器，請檢查網路後再試。",
};

export function errorText(error: unknown): string {
  return (error instanceof ApiError && MESSAGES[error.code]) || "系統暫時無法回應，請稍後再試。";
}

// Whether the same request may work later. False only when the API rejected the request itself.
export function isTemporary(error: unknown): boolean {
  const status = error instanceof ApiError ? error.status : undefined;
  return !status || status >= 500 || status === 429;
}
