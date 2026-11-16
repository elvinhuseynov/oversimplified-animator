# Animated History Studio

A desktop-first 2D animation editor for animated history videos: rigged
cartoon characters, expressions, keyframes, camera moves, and real MP4
export. Preview and export share one engine (SVG plus Remotion). See
[docs/adr/0001](docs/adr/0001-canvas-and-rendering.md).

## Run

```bash
npm install
npm run dev          # editor on http://localhost:5173 + render server on :3123
```

On first run the editor opens the demo scene, "The General Receives Bad
News". Projects autosave to the browser (IndexedDB). Use **Projects** to make
a new project, re-open the demo, or import/export JSON.

**Export MP4** renders through the local server and writes files to
`exports/`. The first render downloads Chrome Headless Shell (about 100 MB).
If it can't launch, the server falls back to your installed Chrome. Set
`REMOTION_BROWSER=system` to always use it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite + render server |
| `npm run dev:web` / `npm run dev:render` | Run either one alone |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright, uses installed Chrome; export test needs the render server) |
| `npm run test:export [-- full] [acting\|messenger]` | Render a demo through the server and verify the MP4 with ffprobe |
| `npm run stills [-- 0 120 250]` | Render review PNGs of the demo to `review/` (`DEMO=acting` or `DEMO=messenger`) |
| `npm run proof` | Character identity proofs: demo stills labelled with the rendered rig + v1 vs Field Sketch sheet |
| `npm run proof:mp4 -- <file.mp4>` | Frames from an export, labelled with the asset ids stored in the MP4 |
| `npm run concepts` | Render character design comparison sheets to `review/` |
| `npm run before-after -- <a.mp4> <b.mp4>` | Side-by-side comparison video → `exports/before-after.mp4` |
| `npm run typecheck` / `npm run build` | Type-check / production build |

If `npm run dev` is already running, tests and renders can use separate ports: `RENDER_PORT=3124 npx tsx server/render-server.ts`, `RENDER_PORT=3124 npx vite --port 5174`, then `PW_BASE_URL=http://localhost:5174 npm run test:e2e`.

## Using the editor

- **Add:** click or drag assets from the Library onto the canvas.
- **Transform:**
  - Drag to move.
  - Corner handles scale (Shift for non-uniform).
  - The top handle rotates (Shift snaps to 15°).
- **Animate:**
  - Press the ◇ next to a property to key it at the playhead.
  - Once a property has keys, edits auto-key.
  - Expressions and poses add keys at the playhead.
  - Presets add clips at the playhead.
- **Props in hands:**
  - Select a prop, then choose **Interaction → Attach to hand at
    playhead**.
  - Set the hand, the grab, start and end frames, and the release mode
    (toss/drop/stay) in the inspector.
  - Drag the bar on the prop's *Interaction* lane.
  - Use **Drawing** to switch prop variants (for example sealed → open).
  - **Handoff between characters:** add an attachment on the receiving character with `reach` (frames). Their hand meets the prop where the other character holds it, and ownership switches on the attachment's start frame.
- **Timeline:**
  - Drag diamonds and clip bars; drag a clip's right edge to resize.
  - Double-click a lane to insert a key.
  - `M` adds a narration marker.
- **Shortcuts:**
  - Space: play/pause.
  - ←/→: step a frame.
  - ⌘Z / ⇧⌘Z: undo/redo.
  - ⌘S: save.
  - ⌘C / ⌘V: copy/paste keys.
  - Delete: delete the selection.
  - The full list is under ⚙.

ADRs: [0001 engine](docs/adr/0001-canvas-and-rendering.md) · [0002 props in hands](docs/adr/0002-props-in-hands-and-character-definitions.md)

Docs: [ROADMAP](ROADMAP.md) · [DEVELOPMENT_LOG](DEVELOPMENT_LOG.md) · [ART_STYLE_GUIDE](ART_STYLE_GUIDE.md)
