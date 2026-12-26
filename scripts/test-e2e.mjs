import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workerState = `.cache/interview-worker-e2e-${randomUUID()}`;
const persistPath = `../../node_modules/${workerState}`;
const env = { ...process.env, INTERVIEW_E2E_STATE: workerState };

const migration = spawnSync('pnpm', [
  '--filter', '@interview/mobile-edge-api', 'exec', 'wrangler', 'd1', 'migrations', 'apply',
  'interview-mobile-demo', '--local', '--persist-to', persistPath,
], { cwd: root, stdio: 'inherit', env, shell: process.platform === 'win32' });
if (migration.error || migration.status !== 0) {
  process.stderr.write(`${migration.error?.message ?? 'Could not apply the isolated local D1 migrations.'}\n`);
  process.exit(1);
}

const result = spawnSync('pnpm', ['exec', 'playwright', 'test', ...process.argv.slice(2).filter((arg) => arg !== '--')], {
  cwd: root,
  stdio: 'inherit',
  env,
  shell: process.platform === 'win32',
});

if (result.error) {
  process.stderr.write(`${result.error.message}\n`);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
