import { expect, test, type Page } from '@playwright/test';
import { createDemoProject, LEGACY_DEMO_ID } from '../../src/projects/demoProject';

/**
 * Reproduces the real-world case: a browser that saved the first-session demo
 * (v1 schema, v1 Colonel `char.officer`) before the Field Sketch redesign.
 * Playwright normally starts with empty storage, which is why earlier tests
 * never saw this.
 */
function legacyDemo() {
  const p = createDemoProject();
  return {
    ...p,
    schemaVersion: 1,
    id: LEGACY_DEMO_ID,
    name: 'Demo — The General Receives Bad News',
    scenes: p.scenes.map((s) => ({
      ...s,
      elements: s.elements.map(({ attachments: _a, variantKeys: _v, ...e }) => (e.id === 'el_officer' ? { ...e, assetId: 'char.officer' } : e)),
    })),
  };
}

async function idb<T>(page: Page, fn: string, arg?: unknown): Promise<T> {
  return page.evaluate(
    ([fnSrc, a]) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('ahs-projects');
        req.onupgradeneeded = () => req.result.createObjectStore('projects');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('projects', 'readwrite');
          const store = tx.objectStore('projects');
          // eslint-disable-next-line @typescript-eslint/no-implied-eval
          const run = new Function('store', 'arg', fnSrc) as (s: IDBObjectStore, a: unknown) => IDBRequest | void;
          const r = run(store, a);
          tx.oncomplete = () => resolve(r ? (r as IDBRequest).result : undefined);
          tx.onerror = () => reject(tx.error);
        };
      }),
    [fn, arg] as const,
  ) as Promise<T>;
}

test('a saved v1 demo is preserved, flagged, and the Field Sketch demo opens on request', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await expect(page.getByTestId('editor')).toBeVisible();
  await idb(page, "store.put(arg, 'project:" + LEGACY_DEMO_ID + "'); store.put('" + LEGACY_DEMO_ID + "', 'meta:lastProjectId');", legacyDemo());
  await page.reload();

  // The saved copy reopens as-is: v1 rig, with a clear notice.
  await expect(page.getByTestId('project-name')).toHaveValue('Demo — The General Receives Bad News');
  await expect(page.getByTestId('legacy-notice')).toBeVisible();
  await expect(page.getByTestId('legacy-notice')).toContainText('char.officer');
  await expect(page.locator('[data-element-id="el_officer"][data-asset-id="char.officer"] [data-rig="v1"]')).toHaveCount(1);
  await page.getByTestId('stage').screenshot({ path: 'review/legacy-copy-as-saved.png' });

  // The stored project still references the v1 character (no silent migration of the asset).
  const stored = await idb<{ scenes: { elements: { id: string; assetId: string }[] }[] }>(page, "return store.get('project:" + LEGACY_DEMO_ID + "');");
  expect(stored.scenes[0]!.elements.find((e) => e.id === 'el_officer')!.assetId).toBe('char.officer');

  // Explicit user action opens the Field Sketch demo as a separate project.
  await page.getByTestId('open-field-sketch-demo').click();
  await expect(page.getByTestId('project-name')).toHaveValue(/\(Field Sketch\)/);
  await expect(page.getByTestId('legacy-notice')).toHaveCount(0);
  await expect(page.locator('[data-element-id="el_officer"][data-asset-id="char.colonel"] [data-rig="field-sketch"]')).toHaveCount(1);
  await page.getByTestId('stage').screenshot({ path: 'review/field-sketch-demo-in-editor.png' });

  // Both projects now exist; the legacy one is untouched.
  const again = await idb<{ scenes: { elements: { id: string; assetId: string }[] }[] }>(page, "return store.get('project:" + LEGACY_DEMO_ID + "');");
  expect(again.scenes[0]!.elements.find((e) => e.id === 'el_officer')!.assetId).toBe('char.officer');
  expect(errors).toEqual([]);
});

test('the inspector names the asset id of the selected character', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-projects').click();
  await page.getByTestId('new-demo').click();
  await page.keyboard.press('Escape');
  const stage = (await page.getByTestId('stage').boundingBox())!;
  await page.mouse.click(stage.x + stage.width * 0.37, stage.y + stage.height * 0.55);
  await expect(page.getByTestId('asset-identity')).toContainText('char.colonel');
  await expect(page.getByTestId('asset-identity')).toContainText('Field Sketch');
});
