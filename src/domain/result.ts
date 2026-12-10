/**
 * Discriminated union Result type for consistent, exception-free error handling
 * across domain logic, agents, and services.
 */
export type Result<T, E = Error> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

/**
 * Constructs a successful Result wrapping the provided value.
 */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/**
 * Constructs a failed Result wrapping the provided error.
 */
export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
