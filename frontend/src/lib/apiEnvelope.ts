export type ApiSuccess<T> = { success: true; data: T };

/**
 * Unwraps `{ success: true, data }` from the backend, or returns the value as-is (legacy array/object).
 */
export function unwrapData<T>(raw: unknown): T {
  if (raw && typeof raw === "object" && "success" in raw && (raw as ApiSuccess<T>).success === true && "data" in raw) {
    return (raw as ApiSuccess<T>).data;
  }
  return raw as T;
}
