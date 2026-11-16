import { expect, test, type Page } from '@playwright/test';

const frame = async (page: Page) => Number((await page.getByTestId('frame-counter').innerText()).replace(/\D+/g, ''));

async function goTo(page: Page, f: number) {
  await page.keyboard.press('Home');
  for (let i = 0; i < Math.floor(f / 10); i++) await page.keyboard.press('Shift+ArrowRight');
  for (let i = 0; i < f % 10; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('frame-counter')).toHaveText(`f ${f}`);
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  (page as Page & { __errors: string[] }).__errors = errors;
  await page.goto('/');
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-acting-demo').click();
  await expect(page.getByTestId('project-name')).toHaveValue(/Acting pass/);
  await page.keyboard.press('Escape');
});

test.afterEach(async ({ page }) => {
  expect((page as Page & { __errors: string[] }).__errors).toEqual([]);
});

test('scrubs forward and backward across all four camera cuts', async ({ page }) => {
  for (const f of [0, 185, 186, 252, 253, 291, 292, 359, 292, 253, 186, 100]) {
    await goTo(page, f);
    expect(await frame(page)).toBe(f);
  }
  await expect(page.locator('[data-element-id="el_officer"] [data-rig="field-sketch"]')).toHaveCount(1);
});

test('moving the Colonel carries the held letter with his hands', async ({ page }) => {
  await goTo(page, 220);
  const report = page.locator('[data-element-id="el_report"]');
  const before = (await report.boundingBox())!;
  // Select the Colonel via the timeline and move him 120 px right in the inspector.
  await page.getByRole('button', { name: 'The Colonel', exact: true }).first().click();
  await page.getByTestId('field-x').fill('860');
  await page.getByTestId('field-x').press('Enter');
  const after = (await report.boundingBox())!;
  expect(after.x - before.x).toBeGreaterThan(20); // stage is scaled; 120 px scene ≈ 50+ px on screen
  expect(Math.abs(after.y - before.y)).toBeLessThan(2);
});

test('hand pose override on a pose key persists after reload', async ({ page }) => {
  await page.locator('[data-testid="key-pose-0"]').click();
  await expect(page.getByTestId('hand-overrides')).toBeVisible();
  await page.getByTestId('hand-handR').selectOption('point');
  await page.getByTestId('save').click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-dirty', 'false');
  await page.reload();
  await expect(page.getByTestId('editor')).toBeVisible();
  await page.locator('[data-testid="key-pose-0"]').click();
  await expect(page.getByTestId('hand-handR')).toHaveValue('point');
});
