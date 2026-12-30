import { expect, test } from '@playwright/test';

const origin = 'http://127.0.0.1:3982';
const timestamp = '2026-12-29T12:00:00.000Z';
const session = {
  user: { id: 'synthetic-browser-user', name: 'Synthetic tester', email: 'tester@example.invalid', emailVerified: true, createdAt: timestamp, updatedAt: timestamp },
  session: { id: 'synthetic-session', userId: 'synthetic-browser-user', token: 'synthetic-only', expiresAt: '2035-01-01T00:00:00.000Z', createdAt: timestamp, updatedAt: timestamp },
};

async function localFixture(page, signedIn) {
  const errors = [];
  const unexpected = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) {
      unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);
      await route.abort();
      return;
    }
    if (!url.pathname.startsWith('/api/')) { await route.continue(); return; }
    let body;
    if (url.pathname === '/api/auth/get-session') body = signedIn ? session : null;
    else if (url.pathname === '/api/auth/sign-out') { signedIn = false; body = { success: true }; }
    else if (url.pathname === '/api/auth/sign-in/social') body = { error: { message: 'Synthetic sign-in response; no provider contacted.' }, message: 'Synthetic sign-in response; no provider contacted.' };
    else {
      const data = {
        '/api/resources': { resources: [] },
        '/api/items': { items: [] },
        '/api/jobs': { jobs: [] },
        '/api/context': { context: { profileId: 'synthetic-browser-user', connections: [], records: [], syncedAt: timestamp } },
        '/api/synthesis': { synthesis: {
          generatedAt: timestamp, engineVersion: 'synthetic',
          period: { mode: 'library', label: 'Your library', startAt: timestamp, endAt: timestamp },
          overview: { savedSourceCount: 0, newResourceCount: 0, changedResourceCount: 0, librarySourceCount: 0, headline: 'A fresh library', detail: 'Synthetic empty-library check.' },
          themes: [], interests: [], nextUse: null, remember: null, changed: null, repeated: null, unresolved: null, followThrough: [], recommendations: [], fallbackResourceIds: [],
        } },
      }[url.pathname];
      if (!data || request.method() !== 'GET') {
        unexpected.push(`${request.method()} ${url.pathname}`);
        await route.fulfill({ status: 418, json: { ok: false, error: { message: 'Unexpected synthetic request' } } });
        return;
      }
      body = { ok: true, data };
    }
    await route.fulfill({ json: body });
  });
  return { errors, unexpected };
}

async function assertLayoutAndRequests(page, observed) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  expect(observed.errors).toEqual([]);
  expect(observed.unexpected).toEqual([]);
}

test('static metadata and scripts hydrate the signed-out gate', async ({ page }) => {
  const observed = await localFixture(page, false);
  const response = await page.goto('/');
  const html = await response.text();
  expect(html).toContain('Curio · Keep what sparks you');
  expect(html).toContain('manifest.webmanifest');
  expect(html).toMatch(/<script[^>]+src=/);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page).toHaveTitle('Curio · Keep what sparks you');
  await expect(page.getByRole('tab', { name: 'Library' })).toHaveCount(0);
  await assertLayoutAndRequests(page, observed);
});

test('authenticated navigation survives hydration and modal close', async ({ page }) => {
  const observed = await localFixture(page, true);
  await page.goto('/');
  await expect(page.getByText('Start one living resource', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add your first source', exact: true }).click();
  await expect(page).toHaveURL(/\/capture$/);
  await expect(page.getByLabel('Link to save', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page).toHaveURL(`${origin}/`);
  await page.getByRole('tab', { name: 'For you', exact: true }).click();
  await expect(page).toHaveURL(/\/priorities$/);
  await expect(page.getByRole('tab', { name: 'For you', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Library', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Start one living resource', { exact: true })).toBeVisible();
  await assertLayoutAndRequests(page, observed);
});

test('a direct route reload retains the session and sign-out closes access', async ({ page }) => {
  const observed = await localFixture(page, true);
  await page.goto('/settings');
  await expect(page.getByText('tester@example.invalid', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('tester@example.invalid', { exact: true })).toBeVisible();
  await page.getByText('Sign out', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google', exact: true })).toBeVisible();
  await expect(page.getByText('tester@example.invalid', { exact: true })).toHaveCount(0);
  await assertLayoutAndRequests(page, observed);
});
