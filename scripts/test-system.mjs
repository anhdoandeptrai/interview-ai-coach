import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checks = [
  ['Worker integration tests', ['pnpm', '--filter', '@interview/mobile-edge-api', 'test'], root],
  ['Admin component tests', ['pnpm', '--filter', '@interview/admin-web', 'test'], root],
  ['Recruiter component tests', ['pnpm', '--filter', '@interview/recruiter-web', 'test'], root],
  ['Worker typecheck', ['pnpm', '--filter', '@interview/mobile-edge-api', 'typecheck'], root],
  ['Admin typecheck', ['pnpm', '--filter', '@interview/admin-web', 'typecheck'], root],
  ['Recruiter typecheck', ['pnpm', '--filter', '@interview/recruiter-web', 'typecheck'], root],
  ['Flutter unit and widget tests', ['flutter', 'test'], path.join(root, 'apps/learner')],
];

let failed = false;
for (const [name, [command, ...args], cwd] of checks) {
  process.stdout.write(`\n=== ${name} ===\n$ ${command} ${args.join(' ')}\n`);
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', env: process.env, shell: process.platform === 'win32' });
  if (result.error) {
    process.stderr.write(`${name}: ${result.error.message}\n`);
    failed = true;
  } else if (result.status !== 0) {
    process.stderr.write(`${name}: exited with status ${result.status ?? 'unknown'}\n`);
    failed = true;
  }
}

process.exitCode = failed ? 1 : 0;
