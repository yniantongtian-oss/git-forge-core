import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'launcher-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(new URL('../main.ts', import.meta.url), join(dir, 'main.ts'));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  const temp = join(dir, 'temp');
  mkdirSync(temp);
  const run = (url) => spawnSync(process.execPath, ['main.ts'], {
    cwd: dir, encoding: 'utf8', timeout: 10000,
    env: { ...process.env, MAKEFUN_ENV_URL: url, TMPDIR: temp },
  });
  return { dir, temp, run };
}

test('missing environment exits with an actionable message', (t) => {
  const { run } = fixture(t);
  const result = run('');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /MAKEFUN_ENV_URL is not set/);
});

test('fallback keeps the child exit code and removes the temporary copy', {
  skip: process.platform === 'win32',
}, (t) => {
  const { dir, temp, run } = fixture(t);
  writeFileSync(join(dir, 'forge-linux'), '#!/bin/sh\nexit 23\n', { mode: 0o600 });
  const result = run('http://localhost');
  assert.equal(result.status, 23, result.stderr);
  assert.deepEqual(readdirSync(temp).filter(name => name.startsWith('forge-')), []);
});
