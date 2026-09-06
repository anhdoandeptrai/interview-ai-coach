import { spawn } from 'node:child_process';

const children = [];
let shuttingDown = false;

function runOnce(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: process.env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) return resolve();
      reject(new Error(`${command} ${args.join(' ')} exited with ${signal ?? code}`));
    });
  });
}

function start(command, args) {
  const child = spawn(command, args, { env: process.env, stdio: 'inherit' });
  children.push(child);
  child.on('exit', (code, signal) => {
    if (!shuttingDown && code !== 0) {
      console.error(JSON.stringify({ event: 'embedded-process-exited', command, code, signal }));
      process.exit(code ?? 1);
    }
  });
  return child;
}

async function bootstrap() {
  // Render Free has no one-off jobs. Apply committed migrations before the
  // API opens its readiness endpoint so a fresh database is deployable by
  // itself. This command is idempotent through Prisma's migration table.
  // The first production attempt can leave Prisma's initial migration in a
  // failed state after a transient database/network interruption. Resolving
  // that specific migration as rolled back is safe when it is still failed;
  // Prisma exits non-zero when it is already applied, which we intentionally
  // ignore before the normal deploy command.
  await runOnce('pnpm', [
    '--filter',
    '@interview/api',
    'exec',
    'prisma',
    'migrate',
    'resolve',
    '--rolled-back',
    '20260905212712_media_capture',
  ]).catch(() => undefined);
  await runOnce('pnpm', ['--filter', '@interview/api', 'prisma:deploy']);

  if (process.env.RUN_DB_SEED === 'true') {
    await runOnce('pnpm', ['--filter', '@interview/api', 'db:seed']);
  }

  if (process.env.RUN_EMBEDDED_WORKER !== 'false') start('node', ['apps/worker/dist/main.js']);
  start('node', ['apps/api/dist/src/main.js']);
}

bootstrap().catch((error) => {
  console.error(JSON.stringify({ event: 'startup-check-failed', message: error.message }));
  process.exit(1);
});

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill(signal);
  await new Promise((resolve) => setTimeout(resolve, 500));
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
