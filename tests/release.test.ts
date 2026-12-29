import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkReleaseEnvironment,
  firebaseTestProject,
} from '../src/release.ts';

const production = {
  VERCEL_ENV: 'production',
  VITE_APP_STAGE: 'production',
  VITE_FIREBASE_API_KEY: 'public-test-placeholder',
  VITE_FIREBASE_AUTH_DOMAIN: 'separate-production.example',
  VITE_FIREBASE_PROJECT_ID: 'separate-production-placeholder',
  VITE_FIREBASE_APP_ID: 'public-app-placeholder',
  FIREBASE_ADMIN_PROJECT_ID: 'separate-production-placeholder',
};
test('local demo and Vercel Preview default to test mode', () => {
  assert.doesNotThrow(() => checkReleaseEnvironment({}));
  assert.doesNotThrow(() =>
    checkReleaseEnvironment({
      VERCEL_ENV: 'preview',
      VITE_FIREBASE_PROJECT_ID: firebaseTestProject,
    }),
  );
});
test('production deployment requires explicit stage and a separate matching Firebase project', () => {
  assert.throws(() => checkReleaseEnvironment({ VERCEL_ENV: 'production' }));
  assert.throws(() =>
    checkReleaseEnvironment({ ...production, VITE_APP_STAGE: 'test' }),
  );
  for (const project of [firebaseTestProject, 'demo-buddy-gym', '']) {
    assert.throws(() =>
      checkReleaseEnvironment({
        ...production,
        VITE_FIREBASE_PROJECT_ID: project,
        FIREBASE_ADMIN_PROJECT_ID: project,
      }),
    );
  }
  assert.throws(() =>
    checkReleaseEnvironment({
      ...production,
      FIREBASE_ADMIN_PROJECT_ID: firebaseTestProject,
    }),
  );
  assert.throws(() =>
    checkReleaseEnvironment({ ...production, VITE_FIREBASE_API_KEY: '' }),
  );
  assert.doesNotThrow(() => checkReleaseEnvironment(production));
});
test('production data mode is rejected in preview or local development', () => {
  for (const deployment of ['preview', 'development', undefined]) {
    assert.throws(() =>
      checkReleaseEnvironment({ ...production, VERCEL_ENV: deployment }),
    );
  }
  assert.throws(() => checkReleaseEnvironment({ VITE_APP_STAGE: 'prod-typo' }));
});
