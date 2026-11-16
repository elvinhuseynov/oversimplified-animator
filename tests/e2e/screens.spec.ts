import { expect, test } from '@playwright/test';

/** Captures editor screenshots for visual review (review/*.png). */
test('capture editor with demo, Colonel selected mid-read', async ({ page }) => {
  await page.setViewportSize({ width: 1720, height: 1080 });
  await page.goto('/');
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-demo').click();
  await page.keyboard.press('Escape');
  for (let i = 0; i < 20; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect(page.getByTestId('frame-counter')).toHaveText('f 200');
  const stage = (await page.getByTestId('stage').boundingBox())!;
  await page.mouse.click(stage.x + stage.width * 0.45, stage.y + stage.height * 0.75);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'review/editor-v2.png' });
});
