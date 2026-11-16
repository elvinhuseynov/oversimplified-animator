import { expect, test } from '@playwright/test';

test('editor boots with the demo and renders without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.getByTestId('editor')).toBeVisible();
  await expect(page.getByTestId('stage')).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'review/editor.png' });
  expect(errors).toEqual([]);
});
