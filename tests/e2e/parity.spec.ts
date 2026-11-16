import { expect, test } from '@playwright/test';

/**
 * Captures the editor Player at fixed frames (selection cleared) so they can
 * be compared with server renders of the same frames (see scripts/parity.sh
 * usage in DEVELOPMENT_LOG.md).
 */
for (const f of [100, 258, 310]) {
  test(`capture editor frame ${f}`, async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('open-projects').click();
    await page.getByTestId('new-demo').click();
    await page.keyboard.press('Escape');
    for (let i = 0; i < f; i++) await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('frame-counter')).toHaveText(`f ${f}`);
    await page.waitForTimeout(300);
    await page.getByTestId('stage').screenshot({ path: `review/parity-editor-${f}.png` });
  });
}
