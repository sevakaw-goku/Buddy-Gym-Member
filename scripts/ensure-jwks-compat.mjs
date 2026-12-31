import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

// Scoped upstream compatibility patch, not a change to key/signature validation.
// See patches/jwks-rsa-4.1.0.patch and docs/NODE_MODULE_COMPATIBILITY.md.
const projectRequire = createRequire(
  new URL('../package.json', import.meta.url),
);
const sdkRequire = createRequire(projectRequire.resolve('firebase-admin/auth'));
const manifest = sdkRequire.resolve('jwks-rsa/package.json');
const pkg = JSON.parse(await readFile(manifest, 'utf8'));
assert.equal(
  pkg.version,
  '4.1.0',
  'Review/remove the scoped JWKS loader patch for this new upstream version.',
);
const hash = (value) => createHash('sha256').update(value).digest('hex');
const patches = [
  {
    file: 'src/utils.js',
    original:
      'c535773fd798202296e846e7c057f96f631148686194ff2990f0729fa4c1b7af',
    patched: 'f1ffe481947f3de681f1b37418208dab0968bbbd20eb12a544b5276642f6c9e2',
    transform: (source) =>
      source
        .replace("const jose = require('jose');\n", '')
        .replace(
          'async function retrieveSigningKeys(jwks) {\n',
          "async function retrieveSigningKeys(jwks) {\n  const jose = await import('jose');\n",
        ),
  },
  {
    file: 'src/integrations/passport.js',
    original:
      '03557fac70296dda6d19872b1702d2b8f1d4c50d22d3fbcf1fb65f9afa7ddcbb',
    patched: 'c976ad60a358c13813f1abecab822a7d4e81cb5d68eef9e55a5dccd2a709822d',
    transform: (source) =>
      source
        .replace("const jose = require('jose');\n", '')
        .replace(
          '  return function secretProvider(req, rawJwtToken, cb) {\n',
          "  return async function secretProvider(req, rawJwtToken, cb) {\n    let jose;\n    try {\n      jose = await import('jose');\n    } catch (err) {\n      return cb(err, null);\n    }\n",
        ),
  },
];
const writes = [];
// Validate every source and output before writing any package file.
for (const patch of patches) {
  const file = join(dirname(manifest), patch.file);
  const source = await readFile(file, 'utf8');
  if (hash(source) === patch.patched) continue;
  assert.equal(
    hash(source),
    patch.original,
    'Unexpected JWKS source; refusing to alter ' + patch.file,
  );
  assert.ok(
    !process.argv.includes('--check'),
    'JWKS loader patch missing. Run npm ci with lifecycle scripts enabled.',
  );
  const result = patch.transform(source);
  assert.equal(
    hash(result),
    patch.patched,
    'Unexpected patch output; refusing to write ' + patch.file,
  );
  writes.push({ file, result });
}
for (const { file, result } of writes) await writeFile(file, result);
console.log(
  'jwks-rsa 4.1.0: async ESM loader patch ' +
    (writes.length ? 'applied.' : 'verified.'),
);
