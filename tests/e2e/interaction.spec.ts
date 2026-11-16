import { expect, test, type Page } from '@playwright/test';

/** Character selection, expressions on the new Colonel, and prop ↔ hand interaction. */

const frame = async (page: Page) => Number((await page.getByTestId('frame-counter').innerText()).replace(/\D+/g, ''));

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  (page as Page & { __errors: string[] }).__errors = errors;
  await page.goto('/');
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-demo').click();
  await expect(page.getByTestId('project-name')).toHaveValue(/General Receives Bad News/);
});

test.afterEach(async ({ page }) => {
  expect((page as Page & { __errors: string[] }).__errors).toEqual([]);
});

test('select the Colonel on the canvas and change his expression', async ({ page }) => {
  await page.keyboard.press('Escape');
  // Click roughly at his chest in the stage.
  const stage = (await page.getByTestId('stage').boundingBox())!;
  await page.mouse.click(stage.x + stage.width * 0.37, stage.y + stage.height * 0.55);
  await expect(page.getByTestId('expressions')).toBeVisible();
  await page.getByTestId('expr-angry').click();
  await expect(page.getByTestId('expr-angry')).toHaveClass(/ring-amber/);
  await expect(page.locator('[data-testid="key-expression-0"]')).toBeVisible();
});

test('the demo dispatch is held, released and stays one object across scrubbing', async ({ page }) => {
  // The interaction lane shows the attachment bar on the prop.
  const bars = page.locator('[data-testid^="clip-att_"]');
  await expect(bars.first()).toBeVisible();
  // Scrub into the held phase and back out: the inspector-visible frame updates, no errors.
  for (const f of [100, 200, 320, 180, 40]) {
    await page.keyboard.press('Home');
    for (let i = 0; i < f; i += 10) await page.keyboard.press('Shift+ArrowRight');
    expect(await frame(page)).toBe(Math.min(359, Math.ceil(f / 10) * 10));
  }
  await page.getByTestId('stage').screenshot({ path: 'review/e2e-scrub.png' });
});

test('attach a new prop to the hand, change its drawing, and persist it', async ({ page }) => {
  await page.getByTestId('asset-prop.report').click();
  await expect(page.getByTestId('add-attachment')).toBeVisible();
  await page.getByTestId('variant-open').click();
  await page.getByTestId('add-attachment').click();
  await expect(page.getByTestId('attachment-inspector')).toBeVisible();
  await page.getByTestId('attach-release').selectOption('drop');
  await page.getByTestId('attach-end').fill('120');
  await page.getByTestId('attach-end').press('Enter');
  await expect(page.locator('[data-testid^="clip-att_"]')).toHaveCount(2);
  await page.getByTestId('save').click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-dirty', 'false');
  await page.reload();
  await expect(page.getByTestId('editor')).toBeVisible();
  await expect(page.locator('[data-testid^="clip-att_"]')).toHaveCount(2);
  await expect(page.locator('[data-testid^="key-variant-"]').first()).toBeVisible();
});
