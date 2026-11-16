import { expect, test, type Page } from '@playwright/test';

async function goTo(page: Page, f: number) {
  await page.keyboard.press('Home');
  for (let i = 0; i < Math.floor(f / 10); i++) await page.keyboard.press('Shift+ArrowRight');
  for (let i = 0; i < f % 10; i++) await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('frame-counter')).toHaveText(`f ${f}`);
}

test('two-character demo: handoff ownership in the rendered preview, scrubbing both ways', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-messenger-demo').click();
  await expect(page.getByTestId('project-name')).toHaveValue(/General and the Messenger/);
  await page.keyboard.press('Escape');
  const inside = (owner: string) => page.locator(`[data-element-id="${owner}"] [data-element-id="el_dispatch"]`);
  for (const [f, owner] of [
    [381, 'el_messenger'],
    [382, 'el_general'],
    [500, 'el_general'],
    [771, 'el_general'],
    [772, 'el_messenger'],
    [382, 'el_general'],
    [200, 'el_messenger'],
  ] as const) {
    await goTo(page, f);
    await expect(inside(owner)).toHaveCount(1);
    await expect(page.locator('[data-element-id="el_dispatch"]')).toHaveCount(1); // never duplicated
  }
  await expect(page.getByTestId('stage').locator('[data-rig="field-sketch:messenger"]')).toHaveCount(1);
  await goTo(page, 382);
  await page.getByTestId('stage').screenshot({ path: 'review/parity-msg-editor-382.png' });
  await goTo(page, 640);
  await page.getByTestId('stage').screenshot({ path: 'review/parity-msg-editor-640.png' });
  expect(errors).toEqual([]);
});
