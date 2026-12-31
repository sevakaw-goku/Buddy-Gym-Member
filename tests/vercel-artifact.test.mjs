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
  try {
    assert.equal(output.handler, 'api/invitations.js');
    assert.ok(output.files['server/http.js']);
    assert.ok(!output.files['server/http.ts']);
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
      const { default: handler } = await import('./api/invitations.js');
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
      writeFileSync('probe-result.json', JSON.stringify({get: get.status,
        missingOrigin: missingOrigin.status, missingSdk: missingSdk.status,
        wrongOrigin: wrongOrigin.status}));
    `,
    );
    const child = spawnSync(process.execPath, ['probe.mjs'], {
      cwd: isolated,
      encoding: 'utf8',
      timeout: 30000,
      // No inherited tokens, SDK keys, emulator settings, or custom module loaders.
      env: { PATH: process.env.PATH, TZ: 'UTC' },
    });
    assert.equal(child.status, 0, child.stderr || String(child.error));
    // A successful exit alone must never be counted as proof that the probe ran.
    assert.deepEqual(
      JSON.parse(await readFile(join(isolated, 'probe-result.json'), 'utf8')),
      {
        get: 405,
        missingOrigin: 503,
        missingSdk: 503,
        wrongOrigin: 403,
      },
    );
  } finally {
    await rm(isolated, { recursive: true, force: true });
  }
});
