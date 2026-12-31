import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import {
  diagnose,
  diagnoseAsync,
  reportFailure,
} from '../server/diagnostics.ts';
import {
  ApiError,
  InvitationService,
  type Mailer,
} from '../server/invitations.ts';
import { invitationHandler, type Response } from '../server/http.ts';
import { applicationOrigin, service } from '../server/runtime.ts';

type Event = { phase: string; result: string; code?: string };
let events: Event[];
const canary = 'PRIVATE-TEST-CANARY-never-log';
const origin = 'https://preview.example.invalid';
const token = '00000000-0000-0000-0000-000000000000.' + 'A'.repeat(43);
const envNames = [
  'APP_ORIGIN',
  'FIREBASE_ADMIN_PROJECT_ID',
  'FIREBASE_ADMIN_CLIENT_EMAIL',
  'FIREBASE_ADMIN_PRIVATE_KEY',
  'VITE_FIREBASE_PROJECT_ID',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_AUTH_EMULATOR_HOST',
];
let savedEnv: Record<string, string | undefined>;
let originalInfo: typeof console.info;
beforeEach(() => {
  events = [];
  originalInfo = console.info;
  console.info = (prefix, payload) => {
    assert.equal(prefix, '[BUDDY API diagnostic]');
    events.push(JSON.parse(payload));
  };
  savedEnv = Object.fromEntries(envNames.map((key) => [key, process.env[key]]));
  for (const key of envNames) delete process.env[key];
  process.env.APP_ORIGIN = origin;
});
afterEach(() => {
  console.info = originalInfo;
  for (const key of envNames) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  assert.equal(JSON.stringify(events).includes(canary), false);
  for (const event of events)
    assert.ok(
      Object.keys(event).every((key) =>
        ['phase', 'result', 'code'].includes(key),
      ),
    );
});
const failed = () => events.filter((event) => event.result === 'error');

test('diagnostics allow only known codes, never SDK messages, metadata or arbitrary code strings', () => {
  for (const code of [
    'app/invalid-credential',
    'auth/certificate-fetch-failed',
    'ERR_MODULE_NOT_FOUND',
    7,
    16,
    canary,
  ]) {
    reportFailure('firestore-preview-read', {
      code,
      message: canary,
      stack: canary,
      details: { key: canary },
      request: { headers: { authorization: canary } },
      toJSON() {
        throw new Error('SDK errors must never be serialized');
      },
    });
  }
  assert.deepEqual(
    failed().map((event) => event.code),
    [
      'app/invalid-credential',
      'auth/certificate-fetch-failed',
      'ERR_MODULE_NOT_FOUND',
      'grpc/permission-denied',
      'grpc/unauthenticated',
      'redacted',
    ],
  );
});

test('nested TLS codes, cyclic causes and throwing accessors remain bounded and redacted', () => {
  reportFailure('firestore-preview-read', {
    cause: { code: 'CERT_HAS_EXPIRED', message: canary },
  });
  const cyclic: { cause?: unknown } = {};
  cyclic.cause = cyclic;
  reportFailure('firestore-preview-read', cyclic);
  reportFailure('credential-parse', {
    get code() {
      throw new Error(canary);
    },
  });
  assert.deepEqual(
    failed().map((event) => event.code),
    ['CERT_HAS_EXPIRED', 'redacted', 'redacted'],
  );
});

test('sync and async phases preserve results and original errors without logging returned data', async () => {
  const value = { credential: canary };
  assert.equal(
    diagnose('admin-app-init', () => value),
    value,
  );
  assert.equal(
    await diagnoseAsync('firestore-preview-read', async () => value),
    value,
  );
  const error = Object.assign(new Error(canary), {
    code: 'ERR_OSSL_UNSUPPORTED',
  });
  assert.throws(
    () =>
      diagnose('credential-parse', () => {
        throw error;
      }),
    (actual) => actual === error,
  );
  await assert.rejects(
    diagnoseAsync('firestore-preview-read', async () => {
      throw error;
    }),
    (actual) => actual === error,
  );
  assert.deepEqual(
    events.slice(0, 4).map((event) => event.result),
    ['start', 'ok', 'start', 'ok'],
  );
});

test('a failed log sink cannot fail a request or replace an SDK error', async () => {
  console.info = () => {
    throw new Error(canary);
  };
  assert.equal(
    diagnose('admin-app-init', () => 42),
    42,
  );
  const error = new Error(canary);
  await assert.rejects(
    diagnoseAsync('firestore-preview-read', async () => {
      throw error;
    }),
    (actual) => actual === error,
  );
});

async function invoke(
  getService: () => InvitationService,
  body: unknown = { action: 'preview', token },
  options: { origin?: string; authorization?: string } = {},
) {
  let status = 0,
    data: unknown;
  const response: Response = {
    setHeader() {},
    status(code) {
      status = code;
      return this;
    },
    json(value) {
      data = value;
    },
  };
  await invitationHandler(getService, applicationOrigin)(
    {
      method: 'POST',
      headers: {
        origin: options.origin ?? origin,
        'content-type': 'application/json',
        authorization: options.authorization,
      },
      body,
    },
    response,
  );
  return { status, data };
}
function fakeService(
  read: () => Promise<{ data(): undefined }>,
  auth = {} as Auth,
) {
  const db = { doc: () => ({ get: read }) } as unknown as Firestore;
  const mail: Mailer = {
    ready() {
      throw new Error('mail must not run');
    },
    async send() {
      throw new Error('mail must not run');
    },
  };
  return new InvitationService(db, auth, mail, origin);
}

test('missing and mismatched runtime configuration fails before credential parsing', async () => {
  let result = await invoke(service);
  assert.equal(result.status, 503);
  assert.ok(
    failed().some(
      (event) =>
        event.phase === 'firebase-config' && event.code === 'not-configured',
    ),
  );
  process.env.FIREBASE_ADMIN_PROJECT_ID = 'demo-buddy-gym';
  process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'diagnostic@example.invalid';
  process.env.FIREBASE_ADMIN_PRIVATE_KEY = canary;
  process.env.VITE_FIREBASE_PROJECT_ID = 'different-demo-project';
  result = await invoke(service);
  assert.equal(result.status, 503);
  assert.equal(
    events.some((event) => event.phase === 'credential-parse'),
    false,
  );
});

test('real Admin cert rejects a fictitious invalid key locally and returns only the existing generic HTTP 500', async () => {
  process.env.FIREBASE_ADMIN_PROJECT_ID = 'demo-buddy-gym';
  process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'diagnostic@example.invalid';
  process.env.FIREBASE_ADMIN_PRIVATE_KEY = canary;
  const result = await invoke(service);
  assert.deepEqual(result, {
    status: 500,
    data: {
      code: 'server-error',
      error:
        'Die Aktion konnte nicht abgeschlossen werden. Bitte erneut versuchen.',
    },
  });
  assert.ok(
    failed().some(
      (event) =>
        event.phase === 'credential-parse' &&
        event.code === 'app/invalid-credential',
    ),
  );
  assert.equal(
    events.some((event) =>
      [
        'admin-app-init',
        'firestore-client-init',
        'firestore-preview-read',
      ].includes(event.phase),
    ),
    false,
  );
  assert.equal(JSON.stringify(result).includes(canary), false);
});

test('origin failures never initialize the SDK', async () => {
  delete process.env.APP_ORIGIN;
  assert.equal((await invoke(service)).status, 503);
  assert.ok(failed().some((event) => event.phase === 'origin-config'));
  process.env.APP_ORIGIN = origin;
  assert.equal(
    (await invoke(service, {}, { origin: 'https://wrong.example.invalid' }))
      .status,
    403,
  );
  assert.equal(
    events.some((event) => event.phase === 'service-init'),
    false,
  );
});

test('a format-valid absent invitation reaches both reads and returns 410, while malformed tokens never read', async () => {
  let reads = 0;
  const instance = fakeService(async () => {
    reads++;
    return { data: () => undefined };
  });
  const absent = await invoke(() => instance);
  assert.equal(absent.status, 410);
  assert.equal((absent.data as { code: string }).code, 'invalid-invitation');
  assert.equal(reads, 2);
  assert.deepEqual(
    events
      .filter((event) => event.phase === 'firestore-preview-read')
      .map((event) => event.result),
    ['start', 'ok'],
  );
  events = [];
  assert.equal(
    (await invoke(() => instance, { action: 'preview', token: canary })).status,
    410,
  );
  assert.equal(reads, 2);
  assert.equal(
    events.some((event) => event.phase === 'firestore-preview-read'),
    false,
  );
});

test('Firestore permission errors are attributed to the read phase without leaking SDK context', async () => {
  const error = Object.assign(new Error(canary), { code: 7, details: canary });
  const result = await invoke(() =>
    fakeService(async () => {
      throw error;
    }),
  );
  assert.equal(result.status, 500);
  assert.ok(
    failed().some(
      (event) =>
        event.phase === 'firestore-preview-read' &&
        event.code === 'grpc/permission-denied',
    ),
  );
  assert.equal(JSON.stringify(result).includes(canary), false);
});

test('token certificate errors are attributed to authentication and do not expose the bearer token', async () => {
  const auth = {
    verifyIdToken: async () => {
      throw Object.assign(new Error(canary), {
        code: 'auth/certificate-fetch-failed',
      });
    },
  } as unknown as Auth;
  const instance = fakeService(async () => {
    throw new Error('read must not run');
  }, auth);
  const result = await invoke(
    () => instance,
    { action: 'updateTrainer' },
    { authorization: 'Bearer ' + canary },
  );
  assert.equal(result.status, 401);
  assert.ok(
    failed().some(
      (event) =>
        event.phase === 'auth-id-token-check' &&
        event.code === 'auth/certificate-fetch-failed',
    ),
  );
});
