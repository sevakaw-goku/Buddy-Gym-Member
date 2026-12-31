import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { spawnSync } from 'node:child_process';
import builder from '@vercel/node';
import { glob } from '@vercel/build-utils';

test('Vercel production artifact cold-starts without TypeScript sources or Firebase credentials', async () => {
  const root = process.cwd();
  const endpoints = Object.keys(
    await glob('api/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}', root),
  )
    .filter((name) => !/\.d\.(?:ts|mts|cts)$/.test(name))
    .sort();
  assert.deepEqual(
    endpoints,
    ['api/invitations.ts'],
    'Every new server endpoint needs a cold-start contract.',
  );
  const files = await glob(
    '{api/**,server/**,package.json,package-lock.json,tsconfig*.json}',
    root,
  );
  const { output } = await builder.build({
    files,
    entrypoint: 'api/invitations.ts',
    workPath: root,
    repoRootPath: root,
    meta: { skipDownload: true },
    config: {
      zeroConfig: true,
      // npm ci already installed exactly the lockfile; packaging remains production mode.
      functions: { 'api/invitations.ts': { installCommand: '' } },
      projectSettings: { nodeVersion: '24.x' },
    },
  });
  // A sibling directory cannot fall back to this repository's sources/node_modules.
  const isolated = await mkdtemp(join(dirname(root), '.buddy-api-artifact-'));
  const reports = [];
  try {
    assert.equal(output.handler, 'api/invitations.js');
    assert.equal(output.runtime, 'nodejs24.x');
    assert.ok(output.files['server/http.js']);
    assert.ok(!output.files['server/http.ts']);
    assert.ok(output.files['server/diagnostics.js']);
    assert.ok(!output.files['server/diagnostics.ts']);
    for (const [name, file] of Object.entries(output.files)) {
      assert.ok(!isAbsolute(name) && !name.split('/').includes('..'));
      const target = join(isolated, name);
      await mkdir(dirname(target), { recursive: true });
      await pipeline(file.toStream(), createWriteStream(target));
    }
    await writeFile(
      join(isolated, 'probe.mjs'),
      `
      import assert from 'node:assert/strict';
      import { writeFileSync } from 'node:fs';
      import { createRequire } from 'node:module';
      const { default: handler } = await import('./api/invitations.js');
      const require = createRequire(import.meta.url);
      const { retrieveSigningKeys } = require('jwks-rsa/src/utils.js');
      assert.deepEqual(await retrieveSigningKeys([]), []);
      const passportProvider = require('jwks-rsa').passportJwtSecret({jwksUri:'https://example.invalid/not-requested'});
      await new Promise((resolve,reject) => passportProvider({},'not-a-jwt',(error,key) => {
        try { assert.equal(error,null); assert.equal(key,null); resolve(); }
        catch (err) { reject(err); }
      }));
      const invoke = async (method, origin) => {
        let status, data;
        const headers = {};
        await handler({method, headers: {origin, 'content-type':'application/json'},
          body: {action:'preview', token:'ungueltiger-diagnosetoken'}}, {
          setHeader(key,value){headers[key]=value},
          status(code){status=code;return this}, json(value){data=value}
        });
        return {status, data, headers};
      };
      const get = await invoke('GET');
      assert.equal(get.status, 405);
      assert.equal(get.data.code, 'method-not-allowed');
      assert.equal(get.headers['Cache-Control'], 'no-store');
      const missingOrigin = await invoke('POST');
      assert.equal(missingOrigin.status, 503);
      assert.equal(missingOrigin.data.code, 'not-configured');
      process.env.APP_ORIGIN = 'https://preview.example.com';
      const missingSdk = await invoke('POST', process.env.APP_ORIGIN);
      assert.equal(missingSdk.status, 503);
      assert.equal(missingSdk.data.code, 'not-configured');
      const wrongOrigin = await invoke('POST', 'https://wrong.example.com');
      assert.equal(wrongOrigin.status, 403);
      const diagnostics = [];
      const originalInfo = console.info;
      console.info = (prefix, value) => {
        if (prefix === '[BUDDY API diagnostic]') diagnostics.push(JSON.parse(value));
      };
      const canary = 'artifact-invalid-private-key-never-log';
      process.env.FIREBASE_ADMIN_PROJECT_ID = 'demo-buddy-gym';
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'diagnostic@example.invalid';
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = canary;
      const invalidCredential = await invoke('POST', process.env.APP_ORIGIN);
      console.info = originalInfo;
      assert.equal(invalidCredential.status, 500);
      assert.equal(invalidCredential.data.code, 'server-error');
      assert.ok(diagnostics.some(e => e.phase === 'credential-parse' && e.result === 'error' && e.code === 'app/invalid-credential'));
      assert.ok(!diagnostics.some(e => e.phase === 'firestore-preview-read'));
      assert.ok(!JSON.stringify(diagnostics).includes(canary));
      assert.ok(!JSON.stringify(invalidCredential).includes(canary));
      writeFileSync(process.argv[2], JSON.stringify({node: process.version,
        requireModule: process.features.require_module, http: {get: get.status,
        missingOrigin: missingOrigin.status, missingSdk: missingSdk.status,
        wrongOrigin: wrongOrigin.status, invalidCredential: invalidCredential.status},
        credentialDiagnostic: diagnostics.find(e => e.phase === 'credential-parse' && e.result === 'error')}));
    `,
    );
    for (const [mode, flags] of [
      ['default', []],
      [
        'restricted',
        [
          '--no-experimental-require-module',
          '--no-experimental-detect-module',
          '--no-experimental-strip-types',
        ],
      ],
    ]) {
      const resultFile = `probe-result-${mode}.json`;
      const child = spawnSync(
        process.execPath,
        [...flags, 'probe.mjs', resultFile],
        {
          cwd: isolated,
          encoding: 'utf8',
          timeout: 30000,
          // No inherited tokens, SDK keys, emulator settings, or custom module loaders.
          env: { PATH: process.env.PATH, TZ: 'UTC' },
        },
      );
      assert.equal(
        child.status,
        0,
        mode + ': ' + (child.stderr || String(child.error)),
      );
      // A successful exit alone must never be counted as proof that the probe ran.
      const result = JSON.parse(
        await readFile(join(isolated, resultFile), 'utf8'),
      );
      assert.match(result.node, /^v24\./);
      assert.equal(result.requireModule, mode === 'default');
      assert.deepEqual(result.http, {
        get: 405,
        missingOrigin: 503,
        missingSdk: 503,
        wrongOrigin: 403,
        invalidCredential: 500,
      });
      assert.deepEqual(result.credentialDiagnostic, {
        phase: 'credential-parse',
        result: 'error',
        code: 'app/invalid-credential',
      });
      reports.push({ mode, flags, ...result });
    }
    await mkdir(join(root, 'work'), { recursive: true });
    await writeFile(
      join(root, 'work/vercel-artifact-report.json'),
      JSON.stringify(
        {
          runtime: output.runtime,
          endpoints,
          probes: reports,
        },
        null,
        2,
      ),
    );
  } finally {
    await rm(isolated, { recursive: true, force: true });
  }
});
