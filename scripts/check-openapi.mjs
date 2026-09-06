import { readFile } from 'node:fs/promises';

const file = new URL('../packages/contracts/openapi/openapi.yaml', import.meta.url);
const source = await readFile(file, 'utf8');
const required = ['openapi:', 'paths:', '/health:', '/auth/register:', 'bearerAuth:'];
const missing = required.filter((token) => !source.includes(token));
if (missing.length) {
  console.error(`OpenAPI contract is missing: ${missing.join(', ')}`);
  process.exit(1);
}
console.log('OpenAPI contract smoke check passed.');
