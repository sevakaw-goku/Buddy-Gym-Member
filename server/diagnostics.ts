// Only fixed phases and allowlisted codes may reach the runtime log.
// Never serialize an SDK error, its message/stack, a request, or configuration.
export type DiagnosticPhase =
  | 'origin-config'
  | 'firebase-config'
  | 'credential-parse'
  | 'admin-app-init'
  | 'admin-app-reuse'
  | 'firestore-client-init'
  | 'auth-client-init'
  | 'service-init'
  | 'auth-verification'
  | 'auth-id-token-check'
  | 'auth-user-read'
  | 'firestore-preview-read'
  | 'http-request';

const allowedCodes = new Set([
  'not-configured',
  'method-not-allowed',
  'origin-denied',
  'invalid-request',
  'invalid-action',
  'invalid-input',
  'unauthenticated',
  'forbidden',
  'invalid-invitation',
  'email-unverified',
  'mail-not-configured',
  'conflict',
  'identity-locked',
  'self-change',
  'pending-invitation',
  'invite-required',
  'inviter-inactive',
  'rate-limited',
  'already-invited',
  'app/invalid-credential',
  'app/invalid-app-options',
  'app/duplicate-app',
  'auth/invalid-credential',
  'auth/invalid-id-token',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/user-disabled',
  'auth/user-not-found',
  'auth/insufficient-permission',
  'auth/certificate-fetch-failed',
  'ERR_OSSL_UNSUPPORTED',
  'ERR_INVALID_ARG_TYPE',
  'ERR_REQUIRE_ESM',
  'ERR_MODULE_NOT_FOUND',
  'MODULE_NOT_FOUND',
  'ERR_PACKAGE_PATH_NOT_EXPORTED',
  'ERR_UNSUPPORTED_DIR_IMPORT',
  'CERT_HAS_EXPIRED',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
]);
const grpcCodes: Record<number, string> = {
  3: 'grpc/invalid-argument',
  4: 'grpc/deadline-exceeded',
  5: 'grpc/not-found',
  7: 'grpc/permission-denied',
  8: 'grpc/resource-exhausted',
  9: 'grpc/failed-precondition',
  13: 'grpc/internal',
  14: 'grpc/unavailable',
  16: 'grpc/unauthenticated',
};

function safeErrorCode(error: unknown): string {
  // Inspect only code/cause, with a strict depth bound. Unknown values, accessors
  // that throw, and error messages containing credentials are never emitted.
  for (let depth = 0; depth < 3; depth++) {
    if (!error || typeof error !== 'object') break;
    try {
      const { code, cause } = error as { code?: unknown; cause?: unknown };
      if (typeof code === 'string' && allowedCodes.has(code)) return code;
      if (typeof code === 'number' && Object.hasOwn(grpcCodes, code))
        return grpcCodes[code];
      error = cause;
    } catch {
      break;
    }
  }
  return 'redacted';
}

function report(
  phase: DiagnosticPhase,
  result: 'start' | 'ok' | 'error',
  code?: string,
) {
  try {
    console.info(
      '[BUDDY API diagnostic]',
      JSON.stringify({ phase, result, ...(code ? { code } : {}) }),
    );
  } catch {
    // Diagnostics must neither fail a request nor replace the original error.
  }
}

export function reportFailure(phase: DiagnosticPhase, error: unknown) {
  report(phase, 'error', safeErrorCode(error));
}

export function diagnose<T>(phase: DiagnosticPhase, operation: () => T): T {
  report(phase, 'start');
  try {
    const result = operation();
    report(phase, 'ok');
    return result;
  } catch (error) {
    reportFailure(phase, error);
    throw error;
  }
}

export async function diagnoseAsync<T>(
  phase: DiagnosticPhase,
  operation: () => Promise<T>,
): Promise<T> {
  report(phase, 'start');
  try {
    const result = await operation();
    report(phase, 'ok');
    return result;
  } catch (error) {
    reportFailure(phase, error);
    throw error;
  }
}
