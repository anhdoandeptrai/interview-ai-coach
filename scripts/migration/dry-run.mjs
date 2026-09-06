import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(new URL('../..', import.meta.url).pathname);
const apiRoot = join(root, 'apps/api');
const migrationsRoot = join(apiRoot, 'prisma/migrations');
const entries = (await readdir(migrationsRoot, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory() && entry.name !== 'migration_lock.toml')
  .sort((left, right) => left.name.localeCompare(right.name));

const checksums = [];
for (const entry of entries) {
  const sqlPath = join(migrationsRoot, entry.name, 'migration.sql');
  const sql = await readFile(sqlPath);
  checksums.push({ migration: entry.name, sha256: createHash('sha256').update(sql).digest('hex') });
}

const status = spawnSync('pnpm', ['exec', 'prisma', 'migrate', 'status', '--schema', 'prisma/schema.prisma'], {
  cwd: apiRoot,
  encoding: 'utf8',
  env: process.env,
});
const output = `${status.stdout ?? ''}${status.stderr ?? ''}`.trim();
const report = {
  mode: 'dry-run',
  database: output.includes('Datasource') ? 'configured' : 'missing',
  migrationCount: entries.length,
  checksums,
  databaseStatus: status.status === 0 ? 'READY' : 'CHECK_REQUIRED',
  prismaOutput: output,
};
console.log(JSON.stringify(report, null, 2));
if (status.status !== 0) process.exit(status.status ?? 1);
