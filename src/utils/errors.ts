/**
 * The message of something that was thrown, or undefined when it carries none.
 * A catch block receives `unknown`, so read the message through here:
 *   setError(errorMessage(error) || 'Pesan cadangan');
 */
export function errorMessage(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('message' in error)) return undefined;
  const { message } = error;
  return typeof message === 'string' && message !== '' ? message : undefined;
}

/** The `code` Firebase puts on its errors, such as "auth/popup-closed-by-user". */
export function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}
