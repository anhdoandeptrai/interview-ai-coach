#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { webcrypto } from 'node:crypto';

const apiUrl = (process.env.WORKER_API_URL ?? 'https://interview-mobile-edge-api.doanda22.workers.dev/api/v1').replace(/\/$/u, '');
const bootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
if (!bootstrapToken || bootstrapToken.length < 32) {
  console.error('Set ADMIN_BOOTSTRAP_TOKEN to the temporary Cloudflare Worker secret before running this script.');
  process.exit(1);
}
if (!stdin.isTTY || !stdout.isTTY) {
  console.error('Run this script in an interactive terminal so the password can be entered without echoing it.');
  process.exit(1);
}

const prompt = createInterface({ input: stdin, output: stdout });

function askHidden(label) {
  return new Promise((resolve, reject) => {
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const finish = (error) => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === '\u0003') return finish(new Error('Cancelled'));
        if (character === '\r' || character === '\n') return finish();
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1);
          stdout.write('\b \b');
        } else if (character >= ' ') {
          value += character;
          stdout.write('*');
        }
      }
    };
    stdin.on('data', onData);
  });
}

function toArrayBuffer(bytes) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function encodeBase64Url(bytes) {
  return Buffer.from(bytes).toString('base64url');
}

async function main() {
  try {
    const email = (await prompt.question('Admin email: ')).trim().toLowerCase();
    const displayName = (await prompt.question('Admin display name: ')).trim();
    prompt.close();
    const password = await askHidden('New password (8+ characters, hidden): ');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) throw new Error('Email is invalid.');
    if (displayName.length < 2 || displayName.length > 100) throw new Error('Display name must contain 2 to 100 characters.');
    if (password.length < 8 || password.length > 128) throw new Error('Password must contain 8 to 128 characters.');

    const saltBytes = webcrypto.getRandomValues(new Uint8Array(16));
    const salt = encodeBase64Url(saltBytes);
    const passwordKey = await webcrypto.subtle.importKey('raw', toArrayBuffer(new TextEncoder().encode(password)), 'PBKDF2', false, ['deriveBits']);
    const verifierBits = await webcrypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: toArrayBuffer(saltBytes), iterations: 600_000 },
      passwordKey,
      256,
    );
    const response = await fetch(`${apiUrl}/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Bootstrap-Token': bootstrapToken },
      body: JSON.stringify({ email, displayName, salt, verifier: encodeBase64Url(new Uint8Array(verifierBits)) }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message ?? `Admin bootstrap failed (${response.status}).`);
    console.log(`Admin account provisioned for ${result.email}. Remove the temporary Cloudflare secret now.`);
  } finally {
    prompt.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Admin bootstrap failed.');
  process.exitCode = 1;
});
