import { randomUUID } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

const workerState = process.env.INTERVIEW_E2E_STATE ?? `.cache/interview-worker-e2e-${randomUUID()}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  projects: [
    { name: 'admin-web', grep: /admin signs in and opens/, use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:5173' } },
    { name: 'recruiter-web', grep: /recruiter signs in and opens/, use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:5174' } },
    { name: 'worker-local', grep: /against the local Worker|recruiter signup waits for Admin activation/, use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:5173' } },
  ],
  webServer: [
    {
      command: `pnpm exec wrangler dev --local --ip 127.0.0.1 --port 8787 --var ADMIN_BOOTSTRAP_TOKEN:test-e2e-bootstrap --persist-to ../../node_modules/${workerState}`,
      url: 'http://127.0.0.1:8787/health',
      reuseExistingServer: false,
      timeout: 120_000,
      cwd: './apps/mobile-edge-api',
    },
    {
      command: 'pnpm --filter @interview/admin-web dev -- --host 127.0.0.1 --port 5173',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { VITE_ADMIN_API_URL: 'http://127.0.0.1:8787/api/v1' },
    },
    {
      command: 'pnpm --filter @interview/recruiter-web dev -- --host 127.0.0.1 --port 5174',
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { VITE_RECRUITER_API_URL: 'http://127.0.0.1:8787/api/v1' },
    },
  ],
});
