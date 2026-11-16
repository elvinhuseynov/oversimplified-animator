import { expect, test } from '@playwright/test';

/** Requires the render server (npm run dev). Skips if it isn't running. */
test('export dialog renders a real MP4 with progress', async ({ page, request }) => {
  test.setTimeout(240_000);
  const health = await request.get('/api/health').catch(() => null);
  test.skip(!health?.ok(), 'render server not running');

  await page.goto('/');
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-demo').click();
  await page.getByTestId('open-export').click();
  await page.getByTestId('export-quality').selectOption('preview');
  await page.getByTestId('start-export').click();
  const status = page.getByTestId('export-status');
  await expect(status).toHaveAttribute('data-stage', /bundling|rendering|encoding|done/);
  await expect(status).toHaveAttribute('data-stage', 'done', { timeout: 200_000 });

  const href = await page.getByTestId('download-mp4').getAttribute('href');
  const res = await request.get(href!);
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toBe('video/mp4');
  const body = await res.body();
  expect(body.length).toBeGreaterThan(100_000);
  expect(body.subarray(4, 8).toString('ascii')).toBe('ftyp'); // MP4 container signature
});
