import { expect, test, type Page } from '@playwright/test';

const catalog = {
  'web-ui-013': 'Email',
  'web-ui-014': 'Password',
  'web-extra-ui-047': 'Sign in',
  'web-ui-005': 'Moderation',
  'web-ui-068': 'Job moderation',
  'web-ui-094': 'Job postings',
  'web-ui-072': 'Draft',
  'web-ui-082': 'No job postings to review',
  'web-ui-009': 'Interview Coach',
  'web-ui-010': 'Admin portal',
  'web-ui-012': 'Sign in to continue',
  'web-ui-015': 'or',
  'web-ui-016': 'Continue with SSO',
  'web-extra-ui-028': 'Recruiter sign in',
  'web-ui-129': 'Recruiter portal',
  'web-ui-130': 'Continue with SSO',
};

test('admin signs in and opens local job moderation', async ({ page }) => {
  await mockWorkerApi(page, 'UNIVERSITY_ADMIN');
  await page.goto('/');

  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password').fill('test-password');
  await page.locator('form button[type="submit"]').click();

  await page.getByRole('button', { name: 'Moderation' }).click();
  await expect(page.getByRole('heading', { name: 'Job moderation' })).toBeVisible();
});

test('recruiter signs in and opens job postings', async ({ page }) => {
  await mockWorkerApi(page, 'RECRUITER');
  await page.goto('http://127.0.0.1:5174/');

  await page.getByLabel('Email').fill('recruiter@example.test');
  await page.getByLabel('Password').fill('test-password');
  await page.locator('form button[type="submit"]').click();

  await page.getByRole('button', { name: 'Job postings' }).click();
  await expect(page.getByRole('heading', { name: 'Job postings' })).toBeVisible();
});

async function mockWorkerApi(page: Page, role: 'UNIVERSITY_ADMIN' | 'RECRUITER') {
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const json = (body: unknown, status = 200) => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });

    if (path.endsWith('/i18n/catalog')) return json({ locale: 'en', entries: catalog });
    if (path.endsWith('/auth/challenge')) return json({ challengeId: 'e2e-challenge', nonce: 'e2e-nonce', salt: 'BwcHBwcHBwcHBwcHBwcHBw', iterations: 1 });
    if (path.endsWith('/auth/login')) return json({
      accessToken: 'e2e-access-token', refreshToken: 'e2e-refresh-token',
      user: { id: `e2e-${role.toLowerCase()}`, email: role === 'RECRUITER' ? 'recruiter@example.test' : 'admin@example.test', displayName: 'E2E User', roles: [role] },
    });
    if (path.endsWith('/me')) return json({ id: `e2e-${role.toLowerCase()}`, email: 'test@example.test', displayName: 'E2E User', roles: [role] });
    if (path.endsWith('/notifications')) return json({ items: [], unreadCount: 0 });
    if (path.endsWith('/realtime/poll')) return json({ events: [], cursor: 0 });
    if (path.endsWith('/analytics/overview')) return json({
      activeLearners: 0, completedSessions: 0, evaluationsSucceeded: 0,
      coachingReady: 0, coachingSessions: 0,
    });
    if (path.endsWith('/analytics/activity')) return json([]);
    if (path.endsWith('/analytics/learners')) return json([]);
    if (path.endsWith('/recruiter/opportunities') || path.endsWith('/recruiter/organizations') || path.endsWith('/recruiter/conversations')) return json([]);
    return json([]);
  });
}
