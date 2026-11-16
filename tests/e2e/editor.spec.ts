import { expect, test, type Page } from '@playwright/test';

/**
 * Covers the MVP vertical slice in a real browser:
 * create scene → add officer → drag/scale/rotate → expression → presets →
 * two position keyframes → scrub both ways → undo/redo → save & reload.
 */

const num = async (page: Page, testId: string) => Number(await page.getByTestId(testId).inputValue());
const frame = async (page: Page) => Number((await page.getByTestId('frame-counter').innerText()).replace(/\D+/g, ''));

async function setFrame(page: Page, f: number) {
  // Click the ruler at the x position for frame f.
  const ruler = page.getByTestId('ruler');
  const box = (await ruler.boundingBox())!;
  const dur = 300; // new scenes are 10 s @ 30 fps
  await page.mouse.click(box.x + (f / dur) * box.width + 0.5, box.y + box.height / 2);
}

/** Centre of the selected element's outline in page coordinates. */
async function selectionCenter(page: Page) {
  const box = (await page.getByTestId('selection').locator('polygon').first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  (page as Page & { __errors: string[] }).__errors = errors;
  await page.goto('/');
  await expect(page.getByTestId('editor')).toBeVisible();
  // Start every test from a fresh empty project.
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-project').click();
  await expect(page.getByTestId('project-name')).toHaveValue('Untitled project');
});

test.afterEach(async ({ page }) => {
  expect((page as Page & { __errors: string[] }).__errors).toEqual([]);
});

test('add officer, transform, expression, keyframes, scrub, undo, persist', async ({ page }) => {
  // Create a second scene, then work in it.
  await page.getByTestId('tab-scenes').click();
  await page.getByTestId('add-scene').click();
  await expect(page.getByTestId('scene-item')).toHaveCount(2);
  await page.getByTestId('tab-assets').click();

  // Add the officer.
  await page.getByTestId('asset-char.colonel').click();
  await expect(page.getByTestId('selection')).toBeVisible();
  expect(await num(page, 'field-x')).toBe(960);

  // Drag on the canvas → position changes.
  const c = await selectionCenter(page);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x - 80, c.y + 10, { steps: 8 });
  await page.mouse.up();
  const x1 = await num(page, 'field-x');
  expect(x1).toBeLessThan(900);

  // Undo the drag as a single step, then redo.
  await page.getByTestId('undo').click();
  expect(await num(page, 'field-x')).toBe(960);
  await page.getByTestId('redo').click();
  expect(await num(page, 'field-x')).toBe(x1);

  // Rotate via the rotation handle, then scale via a corner handle.
  const r = (await page.getByTestId('handle-rotate').boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + 120, r.y + 30, { steps: 6 });
  await page.mouse.up();
  expect(Math.abs(await num(page, 'field-rotation'))).toBeGreaterThan(3);

  const h = (await page.getByTestId('handle-scale-2').boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + 25, h.y + 20, { steps: 6 });
  await page.mouse.up();
  expect(await num(page, 'field-scale')).toBeGreaterThan(100);
  // Expression + presets.
  await page.getByTestId('expr-smug').click();
  await expect(page.getByTestId('expr-smug')).toHaveClass(/ring-amber/);
  await setFrame(page, 90);
  await page.getByTestId('preset-shock').click();
  await expect(page.getByTestId('clip-inspector')).toBeVisible();

  // Two position keyframes: frame 0 at x=600, frame 60 at x=1200.
  await setFrame(page, 0);
  expect(await frame(page)).toBe(0);
  await page.getByTestId('field-x').fill('600');
  await page.getByTestId('field-x').press('Enter');
  await page.getByTestId('key-position').click();
  await expect(page.getByTestId('key-position')).toHaveAttribute('data-state', 'key');
  await setFrame(page, 60);
  const f60 = await frame(page);
  await page.getByTestId('field-x').fill('1200');
  await page.getByTestId('field-x').press('Enter'); // auto-key: track already animated
  await expect(page.getByTestId('key-position')).toHaveAttribute('data-state', 'key');

  // Scrub forward and backward: interpolated values are deterministic.
  await setFrame(page, Math.round(f60 / 2));
  const mid = await num(page, 'field-x');
  expect(mid).toBeGreaterThan(600);
  expect(mid).toBeLessThan(1200);
  await setFrame(page, f60);
  expect(await num(page, 'field-x')).toBe(1200);
  await setFrame(page, 0);
  expect(await num(page, 'field-x')).toBe(600);
  await setFrame(page, Math.round(f60 / 2));
  expect(await num(page, 'field-x')).toBe(mid);

  // Keyboard stepping.
  await page.getByTestId('stage').click({ position: { x: 5, y: 5 } }); // deselect, focus canvas
  await page.keyboard.press('ArrowRight');
  expect(await frame(page)).toBe(Math.round(f60 / 2) + 1);

  // Save, reload, and verify everything persisted.
  await page.getByTestId('save').click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-dirty', 'false');
  await page.reload();
  await expect(page.getByTestId('editor')).toBeVisible();
  await expect(page.getByTestId('project-name')).toHaveValue('Untitled project');
  await page.getByTestId('tab-scenes').click();
  await expect(page.getByTestId('scene-item')).toHaveCount(2);
  // The officer lives in Scene 2.
  await page.getByTestId('scene-item').nth(1).click();
  await expect(page.locator('[data-testid^="lane-"][data-testid$="-position"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="key-position-0"]')).toBeVisible();
  await expect(page.locator(`[data-testid="key-position-${f60}"]`)).toBeVisible();
  await expect(page.locator('[data-testid="key-expression-0"]')).toBeVisible();
  await page.screenshot({ path: 'review/editor-after-e2e.png' });
});

test('play advances the playhead and pause stops it', async ({ page }) => {
  await page.getByTestId('asset-char.colonel').click();
  await page.getByTestId('play').click();
  await page.waitForTimeout(700);
  await page.getByTestId('play').click();
  const f = await frame(page);
  expect(f).toBeGreaterThan(5);
  await page.waitForTimeout(300);
  expect(await frame(page)).toBe(f);
});

test('demo project loads and plays through the shock beat', async ({ page }) => {
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-demo').click();
  await expect(page.getByTestId('project-name')).toHaveValue(/General Receives Bad News/);
  await setFrame(page, 0);
  // Seek near the shock via the clip bar of the demo and confirm canvas renders.
  await page.keyboard.press('End');
  expect(await frame(page)).toBe(359);
  await page.screenshot({ path: 'review/editor-demo-end.png' });
});
