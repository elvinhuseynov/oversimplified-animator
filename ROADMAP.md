# Roadmap

Complexity: S (≤ 1 day) · M (2–4 days) · L (1–2 weeks) · XL (more than 2 weeks)

## MVP — first vertical slice ✅ (2026-11-05)

| Requirement | Status |
|---|---|
| Open the visual editor | ✅ |
| Create, duplicate, rename, delete, reorder scenes; set duration | ✅ |
| Add the original officer character | ✅ |
| Drag, resize, rotate on canvas (one undo step per gesture) | ✅ |
| 11 facial expressions with transitions | ✅ |
| Idle and shock presets (plus talk, read, hat pop, pop in/out, nod) | ✅ |
| Position, scale, rotation and opacity keyframes; auto-key | ✅ |
| Expression, pose and camera keys; camera shake | ✅ |
| Preview, play, scrub forward and backward | ✅ |
| Save and reopen (IndexedDB, autosave, JSON import/export) | ✅ |
| Real MP4 export (1080p and 540p, H.264, progress) | ✅ |
| Demo: "The General Receives Bad News" | ✅ |

## Visual quality pass ✅ (2026-11-05)

| Item | Status |
|---|---|
| Three original design directions with comparable previews | ✅ (`npm run concepts`) |
| Field Sketch Colonel integrated (v1 kept) | ✅ |
| Hand-anchored props: grab / hold / release, prop variants | ✅ |
| Shock: anticipation → take → settle → hold; still reading; staggered expressions | ✅ |
| Command tent environment with plausible map and depth planes | ✅ |
| Timeline grouping, key glyphs, interaction lane | ✅ |
| Before/after comparison render | ✅ |

## Next priorities

| # | Feature | Complexity | Notes |
|---|---|---|---|
| 1 | **Narration audio**: import WAV/MP3, waveform lane, trim, volume, Player and export audio | M | Uses the media design in ADR 0001 (blob store plus server upload). |
| 2 | **Sound effects** library plus SFX clips on the timeline | S | Licensed or self-recorded only; licence metadata on each asset. |
| 3 | **Battlefield map v1**: sample map, unit markers, movement arrows with draw-on animation | L | Arrow path editor, stroke-dashoffset reveal, marker presets. |
| 4 | **More presets**: walk cycle, point-at-target, angry, confused, celebrate, facepalm, salute | M | Build on bodyTarget presets; point-at needs a target picker on canvas. |
| 4b | Per-pose grip offsets and prop hand-off between characters | S | Extends ADR 0002. |
| 5 | **Text elements**: titles, date stamps, location labels (deterministic fonts) | S | `@remotion/google-fonts`. |
| 6 | Timeline polish: multi-select keys, box select, snapping to markers and keys, ripple edit | M | |
| 7 | Clip blend-in/out controls in the UI; preset layering rules | S | |
| 8 | Second character (politician or diplomat) in the Field Sketch style | M | Add a `CharacterDefinition`; reuse the concept kit. |
| 9 | Export options: custom resolution and fps, per-scene batch, 9:16 vertical, ProRes 4444 with alpha | M | Remotion supports these. Mostly UI. |
| 10 | Custom easing curves (bezier editor) | M | |

## Later

| Feature | Complexity |
|---|---|
| Historical borders from licensed datasets, tied to dates (for example CShapes 2.0, Natural Earth for modern reference, academic historical GIS); d3-geo projections | XL |
| Territory morphing and front-line interpolation | L |
| Encirclement and pincer animation templates | M |
| Historical timeline playback (date scrubber driving map state) | L |
| Automatic word-level narration sync (local Whisper, optional) | M |
| Scene templates (map briefing, leaders' meeting, battle) | M |
| SVG-to-rig import for artist-drawn characters | L |
| Code-split the editor bundle (currently 830 kB) | S |
