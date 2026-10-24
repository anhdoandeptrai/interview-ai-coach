import { randomBytes, webcrypto } from 'node:crypto';
import { expect, test } from '@playwright/test';

const workerApi = 'http://127.0.0.1:8787/api/v1';
const adminBootstrapToken = 'test-e2e-bootstrap';
const password = 'Local-E2E-Password-42';
const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const adminEmail = `admin-${runId}@example.test`;
test.describe.configure({ mode: 'serial' });

test('admin signs in against the local Worker', async ({ page, request }) => {
  const email = adminEmail;
  const credentials = await createCredentials(password);
  const created = await request.post(`${workerApi}/auth/bootstrap-admin`, {
    headers: { 'X-Admin-Bootstrap-Token': adminBootstrapToken },
    data: { email, displayName: 'Local E2E Admin', ...credentials },
  });
  expect(created.status()).toBe(201);

  await page.addInitScript(() => localStorage.setItem('interview.locale', 'en'));
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.locator('form button[type="submit"]').click();

  await expect(page.getByRole('heading', { name: 'System overview' })).toBeVisible();
});

test('recruiter signup waits for Admin activation before entering the workspace', async ({ page }) => {
  const email = `recruiter-${runId}@example.test`;
  await page.addInitScript(() => localStorage.setItem('interview.locale', 'en'));
  await page.goto('http://127.0.0.1:5174/');

  await page.getByRole('button', { name: 'Create a recruiter account' }).click();
  await page.getByLabel('Display name').fill('Local E2E Recruiter');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByText(/waiting for university admin activation/i)).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByText(/still waiting for university admin activation/i)).toBeVisible();

  const adminPage = await page.context().newPage();
  await adminPage.addInitScript(() => localStorage.setItem('interview.locale', 'en'));
  await adminPage.goto('http://127.0.0.1:5173/');
  await adminPage.getByLabel('Email').fill(adminEmail);
  await adminPage.getByLabel('Password').fill(password);
  await adminPage.locator('form button[type="submit"]').click();
  await expect(adminPage.getByRole('heading', { name: 'System overview' })).toBeVisible();
  await adminPage.getByRole('button', { name: 'Recruiter accounts' }).click();
  await expect(adminPage.getByRole('heading', { name: 'Recruiter accounts' })).toBeVisible();
  await expect(adminPage.getByText(email)).toBeVisible();
  await adminPage.getByRole('button', { name: 'Activate' }).click();
  await expect(adminPage.getByText(/can now sign in as a recruiter/i)).toBeVisible();

  await page.getByLabel('Password').fill(password);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByRole('button', { name: 'Job postings' })).toBeVisible();
  await page.getByRole('button', { name: 'Job postings' }).click();
  await expect(page.getByRole('heading', { name: 'Job postings' })).toBeVisible();
  await expect(page.getByText('No jobs posted yet. Create your first opportunity.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create job' })).toBeDisabled();
  await adminPage.close();
});

async function createCredentials(plainPassword: string): Promise<{ salt: string; verifier: string }> {
  const saltBytes = randomBytes(16);
  const key = await webcrypto.subtle.importKey('raw', Buffer.from(plainPassword, 'utf8'), 'PBKDF2', false, ['deriveBits']);
  const verifier = await webcrypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: 600_000,
  }, key, 256);
  return { salt: base64Url(saltBytes), verifier: base64Url(Buffer.from(verifier)) };
}

function base64Url(value: Uint8Array): string {
  return Buffer.from(value).toString('base64').replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
}
