# ADR 0001 — One animation engine: SVG + Remotion for both editing and export

Status: accepted (2026-11-05)

## Context

The editor preview and the exported MP4 must match frame-for-frame. The
product needs cartoon cut-out characters, maps, camera moves and keyframes,
saved as structured JSON, with no backend beyond what export requires.

## Decision

1. **Scenes are drawn as React SVG components.** `SceneRenderer(scene, frame)`
   (`src/scenes/SceneRenderer.tsx`) is a pure function of the project data and
   an integer frame. It calls `evaluateScene` (`src/animation/evaluate.ts`).
2. **Remotion owns time.** `SceneComposition` / `ProjectComposition`
   (`src/rendering/remotion/compositions.tsx`) wrap the renderer and read
   `useCurrentFrame()`.
   - The editor canvas is a Remotion `<Player>` (`src/canvas/EditorCanvas.tsx`)
     driven through its ref (`src/editor/playback.ts`).
   - Export uses `@remotion/renderer` on the *same* composition
     (`server/remotion.ts`).
3. **The editing overlay is a separate SVG** with the same viewBox, sitting on
   top of the Player (`src/canvas/SelectionOverlay.tsx`). Hit tests, outlines
   and handles are computed from `evaluateScene` plus asset bounds, never from
   DOM measurement.
4. **Deterministic evaluation.** Time is an integer frame at 30 fps. Every
   value comes from `f(data, frame)`. Randomness is seeded
   (`src/animation/random.ts`) and nothing is carried between frames, so
   scrubbing backward is exact. This is covered by unit tests.
5. **Bundler-agnostic render code.** Everything reachable from
   `src/rendering/remotion/index.ts` uses only React, inline SVG attributes and
   the `@/` alias. No Tailwind, `import.meta.env` or Vite-only imports, because
   Remotion bundles it with webpack. `@/` is aliased in both `vite.config.ts`
   and the `webpackOverride` in `server/remotion.ts`.
6. **Export runs through a local companion server** (`server/render-server.ts`,
   plain Node `http`, run with `tsx`). The browser POSTs the project JSON, and
   progress streams back over SSE. Output goes to `exports/`, and Vite proxies
   `/api`. The bundle is cached and rebuilt only when `src/` changes.

### Libraries considered

| Option | Verdict |
|---|---|
| React Konva / Fabric.js / PixiJS | Rejected. They draw to canvas, which would mean a second renderer to keep in sync with the Remotion output. |
| Motion Canvas | Rejected. It is its own engine and timeline, overlapping Remotion. |
| Rive | Rejected for now. It needs an external proprietary authoring tool, and we want rigs as code and data. |
| d3-geo | Deferred to the maps phase (projections and GeoJSON with licensed historical datasets). |
| FFmpeg | Remotion bundles it; no separate integration. |
| zundo (undo) | Rejected. Its pause/resume loses the pre-drag snapshot. A 60-line snapshot history with gestures is simpler (`src/editor/store/history.ts`). |

## Persistence and media

- Projects are stored in IndexedDB (`idb-keyval`), store `ahs-projects`, with a
  debounced autosave (800 ms) and ⌘S. JSON import and export go through zod
  validation and versioned migrations (`src/projects/schema.ts`,
  `src/projects/migrations.ts`).
- **Media (designed now, used once audio lands).** Blobs live in a separate
  IndexedDB store `ahs-media`, keyed by `mediaId`. The project JSON only
  carries `{ mediaId, fileName, … }`, so project documents stay small and
  diffable.
  - In the browser, blobs resolve to object URLs.
  - On export, the client uploads any blobs the server doesn't have yet to
    `POST /api/media/:id` (to be added). The server caches them under
    `.render-cache/media/` and passes `http://localhost:3123/api/media/:id`
    URLs to the composition through inputProps.
  - JSON export will offer a `.zip` bundle containing the media.

## Consequences

- Preview/export parity holds by construction. It was verified by comparing
  Player screenshots with server renders: the geometry is identical, and the
  only differences are resampling and the procedural grain resolution.
- Character art is code, so it diffs and composes well. An artist-friendly
  import path (SVG to rig) will be needed later.
- Remotion licence: free for individuals and companies with up to 3 employees.
  That fits this personal project; re-check if the team grows.
- Some sandboxed environments block Chrome Headless Shell's GPU helper. The
  renderer then falls back to the installed Google Chrome
  (`REMOTION_BROWSER=system` forces this).
