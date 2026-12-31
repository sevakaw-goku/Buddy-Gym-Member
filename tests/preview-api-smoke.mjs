import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const origin =
  'https://buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app';
assert.equal(process.env.GITHUB_REPOSITORY, 'sevakaw-goku/Buddy-Gym-Member');
assert.match(process.env.GITHUB_SHA ?? '', /^[a-f0-9]{40}$/);

// Wait for this exact commit, so an older successful deployment cannot mask a failure.
let ready = false;
for (let attempt = 0; attempt < 18; attempt++) {
  const status = await fetch(
    `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/commits/${process.env.GITHUB_SHA}/status`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      },
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    },
  );
  assert.equal(
    status.status,
    200,
    'Deployment-Status konnte nicht gelesen werden.',
  );
  const data = await status.json();
  const vercel = data.statuses.find((s) => s.context === 'Vercel');
  if (vercel?.state === 'success') {
    ready = true;
    break;
  }
  assert.ok(
    !['failure', 'error'].includes(vercel?.state),
    'Vercel-Deployment fehlgeschlagen; Identitätsprüfung/Buildlog prüfen.',
  );
  await new Promise((resolve) => setTimeout(resolve, 20000));
}
assert.ok(
  ready,
  'Preview für diesen Commit noch nicht bereit; keine alte Version testen.',
);

const results = [];
for (const method of ['GET', 'POST']) {
  // Read-only absent-invitation probe: valid shape, deliberately fictitious token.
  // No authorization headers/cookies, no issued invitation token or mail action.
  const response = await fetch(`${origin}/api/invitations`, {
    method,
    redirect: 'manual',
    signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', Origin: origin },
    ...(method === 'POST'
      ? {
          body: JSON.stringify({
            action: 'preview',
            token: '00000000-0000-0000-0000-000000000000.' + 'A'.repeat(43),
          }),
        }
      : {}),
  });
  const body = await response.json().catch(() => ({}));
  results.push({
    method,
    status: response.status,
    code: body.code ?? null,
    ...(method === 'POST'
      ? {
          configuration:
            response.status === 410
              ? 'sdk-initializes-and-firestore-readable'
              : response.status === 403
                ? 'origin-mismatch'
                : body.error ===
                    'Die serverseitige Firebase-Verbindung ist noch nicht eingerichtet.'
                  ? 'admin-sdk-not-configured-origin-matches'
                  : body.code === 'not-configured'
                    ? 'origin-not-configured'
                    : 'unknown',
        }
      : {}),
  });
}
await mkdir('work', { recursive: true });
await writeFile(
  'work/preview-api-smoke.json',
  JSON.stringify(
    {
      commit: process.env.GITHUB_SHA,
      origin,
      results,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({ commit: process.env.GITHUB_SHA, results }, null, 2),
);
assert.deepEqual(
  results[0],
  { method: 'GET', status: 405, code: 'method-not-allowed' },
  'Echte Preview-API startet nicht korrekt oder ist geschützt. Schutz nicht umgehen.',
);
assert.ok(
  [
    [503, 'not-configured'],
    [403, 'origin-denied'],
    [410, 'invalid-invitation'],
  ].some(
    ([status, code]) =>
      results[1].status === status && results[1].code === code,
  ),
  'POST muss kontrolliert auf fehlende Konfiguration oder ungültigen Token reagieren, nicht mit HTTP 500.',
);
