import { expect, test } from '@playwright/test';

test.describe('Setu Swarm E2E & Security Flow', () => {
  test('verifies security headers, login, order creation, swarm dispatch, audit log, and 404', async ({
    page,
  }) => {
    const homeRes = await page.goto('/');
    expect(homeRes?.status()).toBe(200);
    const headers = homeRes?.headers() ?? {};
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).not.toContain('unsafe-inline');
    expect(headers['content-security-policy']).not.toContain('unsafe-eval');

    await page.goto('/login');
    await page.getByRole('button', { name: /Coordinator/i }).click();
    await page.getByRole('button', { name: /^Sign in$/i }).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByRole('heading', { name: /Command Center/i })).toBeVisible();

    await page.goto('/orders');
    await page.getByRole('button', { name: /Submit Relief Order/i }).click();
    await expect(page.getByText(/Created relief order/i)).toBeVisible();

    await page.goto('/dashboard');
    await page.getByRole('button', { name: /Run Swarm Tick/i }).click();
    await expect(page.getByText(/Swarm tick #\d+ completed/i)).toBeVisible();

    await page.goto('/audit');
    await expect(page.getByText(/Hash Chain Verified/i)).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();

    const notFoundRes = await page.goto('/this-route-does-not-exist');
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: /404/i })).toBeVisible();
  });
});
