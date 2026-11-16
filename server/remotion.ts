/**
 * Shared Node-side Remotion helpers: bundling (cached) and rendering.
 * Used by the render server and by scripts (stills, export test).
 */
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Project } from '../src/types/project';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const ENTRY = path.join(SRC, 'rendering/remotion/index.ts');

let cached: { url: string; builtAt: number } | null = null;

const SYSTEM_CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => fs.existsSync(p));

/**
 * Browser used for rendering. Default: Remotion's bundled Chrome Headless
 * Shell. Set REMOTION_BROWSER=system to force the installed Chrome, or an
 * absolute path. If the headless shell crashes on launch we retry once with
 * the system Chrome (some sandboxed environments block its GPU helper).
 */
let browserExecutable: string | null =
  process.env.REMOTION_BROWSER === 'system' ? (SYSTEM_CHROME ?? null) : (process.env.REMOTION_BROWSER ?? null);

async function withBrowserFallback<T>(fn: (browser: string | null) => Promise<T>): Promise<T> {
  try {
    return await fn(browserExecutable);
  } catch (err) {
    const msg = String((err as Error)?.message ?? err);
    if (browserExecutable === null && SYSTEM_CHROME && /Target closed|Failed to launch|browser/i.test(msg)) {
      console.warn('[render] Headless shell failed; retrying with system Chrome:', SYSTEM_CHROME);
      browserExecutable = SYSTEM_CHROME;
      return fn(browserExecutable);
    }
    throw err;
  }
}
let building: Promise<string> | null = null;

function newestMtime(dir: string): number {
  let max = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) max = Math.max(max, newestMtime(p));
    else if (/\.(tsx?|css)$/.test(entry.name)) max = Math.max(max, fs.statSync(p).mtimeMs);
  }
  return max;
}

/** Bundle the composition, re-bundling only when source files changed. */
export async function getBundle(onProgress?: (p: number) => void): Promise<string> {
  const mtime = newestMtime(SRC);
  if (cached && cached.builtAt >= mtime) return cached.url;
  if (building) return building;
  building = (async () => {
    const startedAt = Date.now();
    const url = await bundle({
      entryPoint: ENTRY,
      onProgress: (p) => onProgress?.(p / 100),
      webpackOverride: (config) => ({
        ...config,
        resolve: {
          ...config.resolve,
          alias: { ...(config.resolve?.alias as Record<string, string> | undefined), '@': SRC },
        },
      }),
    });
    cached = { url, builtAt: startedAt };
    return url;
  })();
  try {
    return await building;
  } finally {
    building = null;
  }
}

export interface RenderOptions {
  project: Project;
  sceneId?: string | null;
  scale?: number;
  outputLocation: string;
  onProgress?: (stage: 'bundling' | 'rendering' | 'encoding', progress: number) => void;
}

/** Asset ids actually used by the rendered range (recorded in the MP4 for verification). */
export function renderedAssetIds(project: Project, sceneId?: string | null): string[] {
  const scenes = sceneId ? project.scenes.filter((s) => s.id === sceneId) : project.scenes;
  return [...new Set(scenes.flatMap((s) => s.elements.filter((e) => !e.hidden).map((e) => e.assetId)))].sort();
}

export async function renderProjectVideo(opts: RenderOptions): Promise<void> {
  const serveUrl = await getBundle((p) => opts.onProgress?.('bundling', p));
  const inputProps = { project: opts.project, sceneId: opts.sceneId ?? null };
  await withBrowserFallback(async (browser) => {
  const composition = await selectComposition({ serveUrl, id: 'Project', inputProps, browserExecutable: browser });
  await renderMedia({
    browserExecutable: browser,
    composition,
    serveUrl,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    crf: 18,
    colorSpace: 'bt709',
    metadata: {
      comment: `ahs project=${opts.project.id} scene=${opts.sceneId ?? 'all'} assets=${renderedAssetIds(opts.project, opts.sceneId).join(',')}`,
    },
    jpegQuality: 95,
    outputLocation: opts.outputLocation,
    inputProps,
    scale: opts.scale ?? 1,
    onProgress: ({ progress, stitchStage }) =>
      opts.onProgress?.(stitchStage === 'muxing' ? 'encoding' : 'rendering', progress),
  });
  });
}

export async function renderProjectStill(project: Project, frame: number, output: string, scale = 0.5): Promise<void> {
  const serveUrl = await getBundle();
  const inputProps = { project, sceneId: null };
  await withBrowserFallback(async (browser) => {
    const composition = await selectComposition({ serveUrl, id: 'Project', inputProps, browserExecutable: browser });
    await renderStill({ composition, serveUrl, frame, output, inputProps, scale, imageFormat: 'png', browserExecutable: browser });
  });
}
