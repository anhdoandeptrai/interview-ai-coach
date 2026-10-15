import { spawnSync } from 'node:child_process';

const composeFile = 'infra/docker-compose.dev.yml';
const compose = ['compose', '-f', composeFile];
const apiHealthUrl = 'http://127.0.0.1:3000/api/v1/health/ready';
const workerHealthUrl = 'http://127.0.0.1:3000/api/v1/health/worker';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    stdio: options.stdio ?? 'inherit',
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  if (options.allowFailure !== true && result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${result.status ?? 'unknown status'}`);
  }
  return result;
}

function checkDocker() {
  const result = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], {
    encoding: 'utf8',
    timeout: 8_000,
  });
  if (result.status !== 0 || result.error) {
    const detail = result.error?.code === 'ETIMEDOUT' ? 'Docker CLI timed out while contacting the daemon.' : result.stderr?.trim();
    console.error(`Docker daemon is unavailable. ${detail ?? 'Start Docker Desktop and check its health.'}`);
    console.error('After Docker Desktop is healthy, run `pnpm infra:up` again. No local volumes were removed.');
    process.exit(1);
  }
}

function composeRun(args, options) {
  return run('docker', [...compose, ...args], options);
}

async function getJson(url) {
  try {
    const response = await fetch(url);
    const body = await response.json().catch(() => ({}));
    return { ok: response.ok, body };
  } catch {
    return { ok: false, body: {} };
  }
}

async function waitForOnline() {
  const deadline = Date.now() + 180_000;
  let last = '';
  while (Date.now() < deadline) {
    const readiness = await getJson(apiHealthUrl);
    const worker = await getJson(workerHealthUrl);
    if (readiness.ok && worker.ok && readiness.body?.checks?.database && readiness.body?.checks?.redis && readiness.body?.checks?.storage && worker.body?.checks?.worker) {
      console.log('Local stack is online: database, redis, storage, API and worker are ready.');
      return;
    }
    const state = JSON.stringify({ api: readiness.body?.checks ?? readiness.body, worker: worker.body?.checks ?? worker.body });
    if (state !== last) {
      console.log(`Waiting for local stack: ${state}`);
      last = state;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  console.error('Local stack did not become ready within 180 seconds. Recent service state:');
  composeRun(['ps'], { allowFailure: true });
  composeRun(['logs', '--tail=120', 'migrate', 'api', 'worker'], { allowFailure: true });
  process.exit(1);
}

async function up() {
  checkDocker();
  composeRun(['config'], { stdio: 'ignore' });
  composeRun(['up', '-d', '--build']);
  await waitForOnline();
}

async function status() {
  checkDocker();
  composeRun(['ps'], { allowFailure: true });
  const readiness = await getJson(apiHealthUrl);
  const worker = await getJson(workerHealthUrl);
  console.log(JSON.stringify({ api: readiness.body, worker: worker.body }, null, 2));
  if (!readiness.ok || !worker.ok) process.exitCode = 1;
}

async function e2e() {
  await up();
  try {
    run('pnpm', ['--filter', '@interview/api', 'test:e2e']);
  } catch (error) {
    composeRun(['logs', '--tail=160', 'migrate', 'api', 'worker'], { allowFailure: true });
    throw error;
  }
}

function down() {
  checkDocker();
  composeRun(['down']);
}

function reset() {
  if (!process.argv.includes('--yes')) {
    console.error('This removes local PostgreSQL, Redis and MinIO volumes. Re-run with `pnpm infra:reset -- --yes` to confirm.');
    process.exit(1);
  }
  checkDocker();
  composeRun(['down', '-v']);
}

function logs() {
  checkDocker();
  composeRun(['logs', '-f', 'migrate', 'api', 'worker']);
}

const command = process.argv[2] ?? 'status';
if (command === 'up') await up();
else if (command === 'status') await status();
else if (command === 'e2e') await e2e();
else if (command === 'down') down();
else if (command === 'reset') reset();
else if (command === 'logs') logs();
else {
  console.error(`Unknown local stack command: ${command}`);
  process.exit(1);
}
