import { spawn } from 'node:child_process';

const children = [];
let shuttingDown = false;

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

if (process.env.RUN_EMBEDDED_WORKER !== 'false') start('node', ['apps/worker/dist/main.js']);
start('node', ['apps/api/dist/src/main.js']);

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill(signal);
  await new Promise((resolve) => setTimeout(resolve, 500));
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
