import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ALL_ROUTES = [
  '/',
  '/dashboard',
  '/weather',
  '/fleet',
  '/inventory',
  '/routes',
  '/orders',
  '/agents',
  '/audit',
  '/about',
  '/login',
];

test.describe('WCAG 2.2 AA Accessibility Audit', () => {
  for (const route of ALL_ROUTES) {
    test(`zero axe violations on ${route}`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      expect(results.violations).toEqual([]);
    });
  }

  test('supports keyboard navigation from skip-to-content link', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: /Skip to main content/i });
    await expect(skipLink).toBeFocused();
  });
});
