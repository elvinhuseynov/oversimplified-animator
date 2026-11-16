# Art & Animation Style Guide — "Campaign Table" / Field Sketch

The look is restrained, editorial cut-out animation for humorous history.
The comedy comes from posture, timing and holds, not from oversized
features. Everything is original: do not copy other channels' characters,
proportions, assets or sequences.

The Field Sketch direction was chosen on 2026-11-05 from three concepts
(A Field Sketch, B Block Print, C Broadsheet). The concept rigs are kept in
`src/characters/concepts/`. `npm run concepts` (see README) regenerates the
comparison sheets.

## Line hierarchy (depth separation)

| Plane | Line | Colour |
|---|---|---|
| Characters | 3.5 px | ink `#2B2622` |
| Midground props (table, dispatch) | 3 px | ink `#2B2622` |
| Background (tent, map, poles) | 2 px | warm low-contrast `#6E5D48` |
| Foreground framing (tent flap, lantern) | none | dark silhouette `#4E3F2E` |

Interior detail lines are 2–2.5 px. Never use a heavier line in the
background than in the foreground.

Light comes from the upper left: shade sides on the right of the coat and
the table apron, and drop shadows toward the lower right. Wall maps get a
22% paper wash so their colours sit behind the characters.

## Palette

- **Colonel:**
  - Slate greatcoat `#4A5868` (shade `#3C4856`).
  - Trousers `#3E3B38`, boots `#26211E`.
  - Skin `#E6BE98` (shade `#D3A57F`), leather gloves `#7A5C44`.
  - Grey hair `#A7A29A`, brows `#3E3832`.
  - Brass `#B8954A`, facings red `#8E3B2E`.
- **Tent:** canvas `#D3C29E` (seams `#C4B18A`, roof `#BBA67E`), poles
  `#7C5D42`, floor `#8E7556`, muted rug `#7A5444`.
- **Map:** sheet `#EAE0C6`, land `#C9C29B`, sea `#A8B8B8`, river `#7E99A3`,
  own forces blue `#4D6585`, enemy red `#9A4334`.
- Reserve saturated red for focus: seals, enemy arrows, collar tabs.
  Use at most two saturated accents per shot.

## Character construction (Field Sketch)

- **Proportions:** about 5 heads tall (about 710 units including the cap).
  The head is about 150 units. Legs are visible below a mid-thigh greatcoat.
- **Face:**
  - Small almond eyes (10.5 × 8) with dot pupils.
  - Tapered brows (the main acting tool).
  - A single hooked nose stroke.
  - A clipped mustache.
  - A neutral mouth about 22 units wide.
- **Silhouette:** a narrow upright column broken by a low peaked cap,
  shoulder boards, a diagonal strap and the elbows. Always check it in the
  silhouette column of the concept sheet.
- **Rig** (`src/characters/fieldOfficer/`):
  - FK arms: upper arm 118, forearm 104.
  - The coat is split at the waist. The upper coat leans with the torso;
    the skirt shears between the leaned waist and the hem, so it never
    swings like a board.
  - The head is attached at the squashed neck and is **never scaled**, so
    squash and stretch only affects the body.
  - Hand anchors (`fieldOfficerAnchors`) are computed from the same
    geometry as the drawing.
- **Drawing swaps:** hand shapes and arm front/back swap at 50% of linear
  transition time. An arm changing sides swings outward around the torso.

## Facial expressions

- Expressions are parameter sets shared by all characters
  (`src/characters/expressions.ts`). Each design decides how far a
  parameter may push it: Field Sketch caps eye widening (`wideGain` 0.45)
  so shock never balloons the eyes.
- **Brows carry the emotion:**
  - Inner corners up means worry or sadness.
  - Inner corners down means anger.
  - Asymmetric brows read as smug or confused.
- **Lids carry the attitude:** heavy lids read as smug or suspicious, and a
  lower lid pushing up reads as happy.
- **Transitions overlap:** brows lead (first 60%), eyes follow (15–75%),
  the mouth lands last (35–100%). Changes of 6 frames or more with a big
  eye change get a soft blink.
- Use one prop per emotion: a sweat drop for anxiety, a blush for
  embarrassment.

## Hands

Six interchangeable gloves: **relaxed** (default at rest), **fist** (determination, crossed arms), **open** (surprise, presenting), **point**, **grip** (holding a handle or a dispatch), **holdPaper** (thumb in front, fingers behind the sheet). Hands are slightly oversized (radius 15) so they read on a phone. Hold a sheet by its edges, never from behind its centre.

## Acting conventions

- **Coordinate the body.** A gesture involves the chest (`chestLean`) and the shoulders (`shoulderL/R`), and the head follows the torso 1–2 frames later. The coat hem trails automatically.
- **Elbows** never fold past 150°. For "hands up", point the forearm about vertical, not folded back.
- **Glance:** the eyes lead by about 2 frames, then the head turns into 3/4 (`look` preset).

- **Anticipation → action → settle → hold.** The shock preset:
  - 4 f squeeze (crouch, eyes shut).
  - 4 f take (stretch, head jerks back, hands thrown up beside the face).
  - About 10 f overshoot with one short shiver.
  - A slow 25 f sink into a frozen pose.
  - Then nothing moves.
- **Stillness:**
  - Idle breathing runs only during neutral beats.
  - Reading keeps the head still and moves only the eyes, line by line.
  - After a take, hold for at least 1 s. Use one slow blink at most.
- **Body first.** Every emotional beat needs a posture or arm change, not
  only a face change.
- **Props live in hands.** Use attachments (grab, hold, release) rather than
  hiding and showing duplicate objects. A released prop continues from the
  hand along a visible path and comes to rest on screen.

## Environment

- Use front-on theatrical staging with three planes:
  - **Back:** tent wall, roof slopes, wall map, furled colour.
  - **Mid:** campaign table.
  - **Fore:** tent flap and lantern.
- Floorboards converge on one vanishing point at eye level (y ≈ 380). The
  table's visible top leans the same way.
- Maps are fictional but plausible: coast, river, dashed roads, town
  squares, hachured hills, woods, unit rectangles (infantry ✕, cavalry ╱),
  a dotted front line and a single bold enemy arrow.
- Lighting is a warm lantern glow on the wall behind the character, plus
  procedural paper grain and a vignette.

## Reactions: asymmetry, succession, restraint

- **Asymmetry:** never mirror a reaction. One shoulder rises more, the head counter-tilts against the chest, and each hand does something different.
- **Succession:** hips/chest → shoulders (+1 f) → head (+2 f); the lead hand moves before the trailing one. Settle in reverse: the head first, the arms last.
- **Gesture readability:** check the held pose as a still. A single hand raised beside the head reads as a wave. Prefer gestures with a clear meaning, such as a hand to the heart or a palm out to fend something off.
- **Arms by hand position:** animate where the hand goes (IK), not joint angles, whenever the hand travels far. Angle interpolation can straighten or fold the arm mid-move.
- **Restraint (the Colonel):** composure leaks before it breaks. Use small asymmetric changes, slow transitions (18–20 f), a double blink, eyes locking on a line, and a mustache twitch. No sweat drops. In the take the body carries the size; the face stays controlled (small "o").
- **Paper:** let go one hand at a time; the sheet swings about the remaining grip, then glides down like a leaf, tilting toward its travel, and rests flat without flipping.

## Two-character staging

- **Distinct characters come from construction, not colour.** Use the spec: silhouette (lanky vs stout), uniform cut (tunic vs greatcoat), headwear, face (mustache, nose) and posture library.
- **Handoffs:**
  - The giver holds the near end and the receiver takes the far end. Use the prop's named grip points (`gripOffset`), never the middle.
  - Ownership changes on one frame, with no grab flight.
  - Both hands hold for a few frames (`contact`, 6–8 f), then the giver's fingers open and the arm drops.
  - Never let one hand hide the other.
  - **Stage the distance by stepping, not leaning.** Move the giver with position keys until `validateHandoffs` passes: both arms ≤ 90 % extended, spine lean ≤ 10°.
- **Arms:**
  - Bones never stretch. An elbow held out to the side hangs low (forearm forward), never a raised "wing".
  - Offering arms keep a visible bend (about 80 % extension); a locked-straight arm reads as strain.
  - Bend reversals (forearm out → across the chest) swivel through a foreshortened forearm automatically. Don't author a straight in-between.
- **Balance:**
  - Reaching bends through the chest, with a small hip hinge.
  - The pelvis counter-shifts and the head stays near upright. The balance pass enforces this; author leans of 4–8°, not 15°.
- **Keep bodies apart.** Only arms cross the gap. A table between the characters gives depth and hides the General's legs.
- **The other character reacts too.** When one character speaks or stares, give the other a small, readable response: a blink, a weak smile, a nod.

## Shot grammar (acting demo)

Wide establishing → cut on action to a medium shot for an important beat → cut to a close-up *one frame before* a take, so the take plays on camera → back to a wider shot for the aftermath, where the consequence and the hold land.

## Camera conventions (30 fps)

- **Wide establishing shot:** 1.3× with a slow drift.
- **Cut on action** to a medium shot (about 1.6×) for an important beat
  such as reading. Use a hold key followed by a key one frame later.
- **Take:** hold, then a 6 f ease-out snap to about 1.9×, plus a short shake
  (14 f, intensity 0.8). Keep the cap's pop and the hands inside the frame.

## Timing reference (30 fps)

| Beat | Frames |
|---|---|
| Anticipation | 3–5 |
| Take | 3–5 |
| Settle | 8–12, then a slow sink of 20–30 |
| Expression blend | 4–10 (shock: 0) |
| Pose blend | 8–12; `backInOut` for gestures with anticipation |
| Grab (prop flies into hand) | 4–6 |
| Comedic hold | ≥ 30 |
| Deliberate blink | 9 |
