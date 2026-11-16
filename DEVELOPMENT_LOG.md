# Development Log

## 2026-11-12 — Follow-up 3: reach paths, the held pause, close-up framing

**Reported (editor screenshots):**
- Receiving hands arrived under or over the middle of the paper before sliding to its edge (≈372–376, 762–770).
- During the pause the sheet stood on the table with the hand hidden behind it (600–737).
- A sliver of the Messenger's arm showed at the left edge of the close-ups (≈535, 823).

### Causes

- **Overshooting ready pose:** the `receive` pose's ready hand sat beyond the grip point, and goal blends interpolated joint angles. So the hand overshot and backed across the prop.
- **Hand behind the desk:** the pause used `neutral`, which put the hand at hip height, behind the desk.
- **Framing:** shot C (x 1300) and shot E (x 1335) clipped the Messenger standing at x 840.

### Fixes (system)

- **IK hand-goal blends now run in hand space:** a straight path, with the bend coordinate fixed when the bend direction doesn't change (no IK branch flips), and the swivel only when it does.
- **Body-side approach rule:** a hand that starts beyond its grip is drawn in toward the shoulder first (`APPROACH_MARGIN` 18 px, eased in from zero weight), so it reaches the grip from the body side and never crosses the prop. Added `arm.shoulder`.

### Fixes (poses and scene)

- **`receive` (both characters):** the ready hand is raised and close in, at about 55 % extension.
- **New pose `holdLow`:** one hand holds a sheet in front of the belt, visible above a table. The General uses it, mirrored, for the pause.
- **Camera:** shot C now centres on x 1335 and shot E on x 1375.

### Checks

- **Tests (125 unit, 18 e2e, build OK):** the new test checks that the receiving hand never goes past its grip point. Both hand-offs still validate.
- **Export:** `exports/the-general-and-the-messenger-1080p-2026-11-12T11-44-45.mp4`.
- **Review clips:** `exports/{handoff,reading,pause,handback,ending}{,-halfspeed,-before-after,-before-after-halfspeed}.mp4`, plus same-frame stills in `review/`.

## 2026-11-06 — Follow-up 2: reading pace and the one-handed lowering

**Reported:**
- The General's eyes darted fast from left to right while reading.
- At about 568 the sheet jumped into one hand, and the empty right hand stayed curled at his chest.

### Causes

- **Reading pace:** `read` used `lineFrames` 16 (two lines a second, three fixations each plus a return sweep) at full sweep width. At 2.4× close-up that looks frantic.
- **Lowering:** while reading, his left hand held the sheet's *left* edge. The one-hand attachment then gripped its *right* edge, so the sheet flew 60+ px across his hand while both arms were still in the reading pose.

### Fixes

**`read` preset:** new `scan` param (eye sweep width; default 1, so the 12 s demos are unchanged). `lineFrames` may now go up to 60.

**Messenger demo, reading:**
- Close-up: `lineFrames` 36 and `scan` 0.55. Eye travel drops from 23.9 to 5.8 units over the shot, and the biggest per-frame jump from 0.80 to 0.44.
- Map study: `lineFrames` 44 and `scan` 0.7.

**Messenger demo, lowering:**
- The right hand opens and lets go first (`gp4`); then both arms lower (`gp4b`).
- The left hand keeps the same edge. `da_lower` uses `sheetLeft`, whose height now matches the two-hand reading grip, so there's no jump.

**Messenger demo, hand-back:** as he raises the sheet, he shifts his grip to the edge nearest him (`da_present`, 12-frame regrip), so it faces the Messenger.

### Checks

- **Tests (124 unit, 18 e2e):**
  - close-up eye speed is capped;
  - no sheet jump when it passes from two hands to one;
  - both hand-offs still validate.
- **Export:** `exports/the-general-and-the-messenger-1080p-2026-11-06T12-47-34.mp4`.
- **Review clips:**
  - `exports/reading*.mp4` (frames 421–600);
  - refreshed `handoff*`/`handback*` clips;
  - stills `review/reading-before-after-{470,568}.png`.

## 2026-11-06 — Follow-up: hand/prop alignment at the hand-offs

**Reported from the editor:**
- Hands didn't sit on the paper properly.
- At 772–787 only a thumb outline floated on the sheet.
- At 382 the General's hand showed as a blob inside the envelope's right end.

**Causes:**
1. **Grip points were 8–10 px inside the paper.** A hand's grip anchor is its palm centre, so the holder's palm was hidden behind the sheet and only the thumb (front layer) showed.
2. **The prop was drawn only in its owner's hand slot.** The other character's hand was drawn wholly in front of the paper (Messenger) or wholly behind it (General), and the layering flipped at the transfer.

**Fixes:**
- **Grip points sit on the paper's edges** (`scenes/props/grips.ts`):
  - envelope `left`/`right` at x −48 / +50, mid-height;
  - open sheet `sheetLeft`/`sheetRight` at x ±40.5.
  - The heel of each hand shows outside the edge, the fingers tuck behind and the thumb lies over the front.
- **Shared-hand rendering.** `sharedHands(scene, frame)` (evaluator, pure) lists non-owner hands that grip a prop. That's the receiver from the transfer frame and the giver through the contact and release windows.
  - `SceneRenderer` draws such a hand split around the prop, inside the owner's slot: palm under the paper, thumb over it.
  - The character's own drawing skips that hand (`hideHands`; `AssetDefinition.renderHand`, `FieldOfficerHandLayer`).
  - Result: both hands layer the same way, and nothing pops at the transfer.
  - The legacy v1 rig has no `renderHand` and is unaffected.

**Tests (122 unit, 18 e2e):**
- grip points lie on the edges;
- the shared-hand windows;
- the prop is drawn once, between the shared hand's palm and thumb.

**Validation:** both hand-offs still pass (extension 79 % / 39 % and 80 % / 48 %, grip error ≤ 1.7 px).

**Exports, regenerated:**
- `exports/the-general-and-the-messenger-1080p-2026-11-06T12-38-13.mp4`
- the `exports/handoff*` and `exports/handback*` clips
- stills `review/handoff-before-after-{382,390}.png` and `review/handback-before-after-{772,786}.png`.

## 2026-11-06 — Fix: hand-off regression at 00:13 in "The General and the Messenger"

**Symptom (frame 382–390):**
- The Messenger's arm was locked straight across the gap at shoulder height.
- The General hinged 16° forward from the hip to meet it.
- Both hands sat on the middle of the envelope's top edge.
- The two characters looked too far apart for a believable hand-off.

### Root cause

Measured on the rendered rig (`scripts/dev/probe-arms2.ts`):
- **Messenger's arm:** at **99–100 %** extension.
- **General's arm:** only 28–50 % extended. He reached the prop by leaning instead.
- **Spine lean:** −9° for the Messenger (leaning away while reaching) and 16° for the General.

The bones themselves weren't stretching at that frame. The systems underneath allowed all of the above:

1. **The IK had no comfort limit.** It solved to a dead-straight arm (up to 99.8 %). The `offer` pose was itself a straight arm (elbow 14°).
2. **Nothing limited spine lean.** The mirrored `reach` pose (11° hip + 5° chest) hinged the whole upper body at the hip, with no counter-movement.
3. **The forearm "reach" factor could lengthen a bone.** `crossedArms` used 1.1, so the forearm drew 5.5 % longer than rest.
4. **Grips were authored as ad-hoc offsets** near the middle of the envelope's top edge.
5. **Ownership switched with no overlap.** The giver let go on the same frame the receiver touched.
6. **No validation existed,** so nothing flagged a strained or over-leaning hand-off.
7. **Joint-angle interpolation passed through a straight arm** whenever a transition reversed the elbow bend (found while fixing the scene). The hand swung out and dropped during the draw-in.

### Rig and system changes (reusable)

**Arm IK** (`fieldOfficer/geometry.ts`):
- **Fixed bone lengths.** Workspace clamping is smooth above 88 % of full length and hard at 97 % (`clampReachDistance`), and never tighter than the elbow fold limit.
- **Unreachable targets** are clamped along the shoulder→target line. The result reports `requested`, `extension` and `reachable`.
- **Elbow-down rule:** hands held out to the side hang the elbow on the low side of the shoulder→hand line (a continuous normal, no raised "chicken wing"). Hands under or in front of the body keep the authored pose's bend.

**No stretching** (`rig.ts` `forearmScale`, `kit.forearmLength`):
- `reach` can only foreshorten (≤ 1). Values above 1 render at rest length.
- The legacy v1 rig is untouched.

**Bend reversals** (`placeFieldOfficerArm`, `smoothArmTransitions`). Arms are blended as (hand position, bend coordinate q).
- **Path:** the hand travels between the two poses' hand positions.
- **Elbow:** swivels across at fixed upper-arm length, and the forearm only foreshortens (it turns toward the camera).
- **Hand orientation:** interpolated, so the grip doesn't whip around.
- **Goal blends:** IK hand-goal weights use the same rule. Same-bend blends stay in joint space, so the IK branch can't flip mid-blend.

**Balance pass** (`characters/balance.ts`). It runs after poses, presets and IK, and before secondary motion. Fixed-point check: with no lean it changes nothing.
- **Total spine lean** saturates above 9° (maximum 13°), and the hip share caps at 7.5°. Big leans bend through the chest instead of hinging at the hip.
- **Counter-movements:**
  - pelvis shift over planted feet (new `hipShift`; the legs skew, the feet stay);
  - head counter-tilt;
  - the reaching shoulder protracts;
  - the free arm opens.
- **Dead zones** keep small authored leans exact.
- Applies to Field Sketch characters only; v1 has no balance config.

**Grip points** (`scenes/props/grips.ts`):
- Named contact points per prop, with `gripOffset()`.
- The envelope has `left`/`right` ends at mid-height, plus `sheetLeft`/`sheetRight` for the open sheet.

**Two-hand hand-off** (`attachment.contact`, optional and schema-compatible). Ownership transfers once at `startFrame`.
- **During the window:** both hands hold their own ends for `contact` frames. The receiver holds still, and the giver's hand stays IK-locked on its grip point.
- **After it:** the giver lets go, and the receiver draws the prop in.
- **Timing:** `handoffWindows()` documents the phases. Releases use a gentle ease, so a bend reversal spreads over the whole draw-in.

**Hand-off validation** (`animation/handoff.ts`, `validateHandoffs(scene)`). It is read-only and never moves characters in saved projects. Per hand-off it reports:
- giver and receiver arm extension (comfort ≤ 90 %);
- spine lean (≤ 10°);
- receiver grip error at the transfer;
- giver grip error while both hold;
- grip spacing (≥ 45 % of the prop's width);
- prop jump at the transfer.

Dev reports: `scripts/dev/validate-handoffs.ts`, `scripts/dev/sweep-handoff.ts` (staging sweep).

**New pose `receive`:** a one-handed take with weight over the feet.

**`offer` pose (General and Messenger):** re-authored with the elbow low and the forearm forward, at about 80 % extension.

### Scene-specific adjustments (`demoMessenger.ts`, data only)

**Positions:**
- The Messenger's last step now ends at **x 840** (was 812), using the existing keys `mx5`/`mx6`, with a longer step clip.
- That puts the two about 250 px apart body to body. The validator gives giver 79 % / receiver 43 % arm extension and leans ≤ 5°.

**First hand-off** (`HANDOFF_STAGE`):
- The General uses `receive` (mirrored) instead of the 16° `reach`.
- The Messenger offers with a bent elbow.
- Grips: the Messenger holds the envelope's **left** end, the General takes the **right** end.
- `contact: 8`. The Messenger's hand opens at 390 and drops to attention. The General draws it in with `holdReport` (ease-out).

**Hand-back:**
- `sheetRight` (General) and `sheetLeft` (Messenger) grips, with `contact: 6`.
- The General's hand opens and drops; the Messenger clutches the sheet with an ease-out.

**Validation result:**
- First hand-off: 79 % / 43 % arm extension, grip error ≤ 1.4 px, grips 62 px apart.
- Hand-back: 80 % / 52 % arm extension, grip error ≤ 0.9 px, grips 51 px apart.
- Prop jump ≤ 1.3 px; no issues on either.

### Existing projects

- **Data:** no saved project data is changed or migrated; the new fields are optional.
- **The 12-second demos:**
  - They pick up the shared rig fixes. Their poses never reverse a bend (tested), so no swivels are introduced.
  - **Visible effect:** the General's table reach (frames ~150–175) leans about 13° instead of 16°, with a slight pelvis counter-shift. His hand still lands on the dispatch.
  - The shock and aftermath are visually unchanged. Checked against the approved acting-pass MP4 (`review/regress/acting-compare.png`).
- **Legacy v1 (`char.officer`):** untouched (no balance pass; its own stretch rig).

### Tests

**Totals:**
- 119 unit tests (was 99).
- 18/18 e2e on :5174/:3124.
- typecheck and build clean.

**New `src/animation/rig-constraints.test.ts`:**
- **Arm limits:**
  - bone lengths under extreme targets for both characters (up to 1e5 px away; 360° sweep);
  - `reach` > 1 never lengthens;
  - unreachable targets clamp along the line, and reachable ones are hit exactly;
  - the elbow stays low and continuous through an outward sweep (no flips);
  - the swivel keeps the upper arm, only shortens the forearm, and keeps the hand on its path;
  - the bend-reversal draw-in never dips or jumps;
  - every pose is reproduced exactly by the IK.
- **Balance:**
  - limits, hip cap and counter-movement signs;
  - small leans untouched;
  - reach bracing;
  - v1 has no balance pass.
- **Validation:**
  - the demo passes;
  - staging too far apart is flagged, the validator stays read-only, and an unreachable hand stops short;
  - stacked grips are flagged.
- **Continuity:**
  - exactly one ownership switch per hand-off;
  - both hands on their contact points through the window, and the giver gone afterwards;
  - no teleport within ±30 frames;
  - backward scrubbing through both hand-offs is exact.
- **Regression:** old demos have no bend reversals, fixed arm lengths, and leans within limits.

**Updated messenger tests:**
- grips are checked against their contact points;
- the teleport bound tightened from 50 to 36 px/frame.

### Exports and review

- `exports/the-general-and-the-messenger-1080p-2026-11-06T12-02-22.mp4`: h264, 1920×1080, 840 frames, 28.0 s.
- `exports/handoff.mp4` and `handoff-halfspeed.mp4` (frames 296–430).
- `exports/handoff-before-after.mp4` and `handoff-before-after-halfspeed.mp4` (before = `…T10-58-11.mp4`).
- `exports/handback*.mp4` (frames 740–800).
- Stills from the MP4s: `review/handoff-before-after-{352,376,382,390,400}.png`, `review/handback-before-after-772.png`.
- New script: `scripts/segment-review.ts`, which cuts a segment from two exports at normal and half speed, side by side, plus same-frame stills.

### Remaining defects / limits

- **Fast authored arm moves:**
  - The General's arm swings from behind his back into the reach (frames 356–364) at about 36 px/frame at peak.
  - His capDown move (frame 788) peaks at about 47 px/frame. It was already like this before the fix.
  - Both are within the continuity bound, but they read as quick moves.
- **Swivel cheat:** mid-swivel the forearm is briefly very short; at 30 fps that's 1–2 frames. A dedicated foreshortened-forearm drawing would sell it better.
- ~~Draw order in the contact window~~: fixed in the follow-up (shared-hand rendering).
- **Validator scope:** it checks hand-offs only (attachments with `reach`). It doesn't yet check single-character reaches to static props, and it isn't surfaced in the editor UI.

## 2026-11-06 — Production-readiness test: "The General and the Messenger" (28 s, two characters)

Separate project `prj_demo_messenger` (`src/projects/demoMessenger.ts`, Projects → New from two-character demo). The 12-second demos, their data and assets are unchanged.

### Reused as-is
- Field Sketch rig, poses, expressions, IK, hand set, face-arc tools.
- Presets: `idle`, `read` (incl. `fixLast`, `twitchAt`), `look`, `talk`, `nod`, `blink`.
- Prop attachments and variants (sealed → open), staggered expressions, secondary motion.
- Camera hold-key cuts, narration markers, export pipeline (with asset metadata), stills, proofs.

### New, reusable (smallest additions the scene needed)
- **Spec-driven Field Sketch characters** (`fieldOfficer/spec.ts`). Proportions, coat cut, legs, headwear, face construction and palette are data.
  - The General is `GENERAL_SPEC`; his renders are visually identical after the refactor (PSNR 57–66 dB against pre-refactor renders).
  - The Messenger is `MESSENGER_SPEC`:
    - Lanky, with narrow shoulders and a long neck and legs.
    - Short tunic with pockets, satchel and strap.
    - Puttees and a side cap.
    - Dark fringe, button nose, no mustache, bigger ears, thin arched brows, bare hands.
  - He has his own pose library (hunched, head forward) and his own nervous-but-restrained expressions.
- **Walking:** per-leg swing (`legLSwing`/`legRSwing`) and a `walk` preset. Movement is ordinary position keys.
- **Hand-offs:** attachment `reach` (optional field). Before an attachment starts, the receiving hand is IK-driven to the prop's current position, held by another character.
  - The grip, not the wrist, lands on the goal: one correction pass.
  - Ownership transfers on the attachment's start frame, then the hand eases back to its pose carrying the prop.
  - Scene-aware evaluation; pure in (scene, frame).
- **Pose-key `mirror` flag** (optional) plus `mirrorBody()`: any pose plays toward either side.
- **Poses:** `offer`, `attention`, `clutch`, `capDown`.
- **Robustness fix:** two-hand anchor angle is kept within ±90° and fades when the hands are close. A sheet held in both hands no longer flips or jitters as the hands pass each other.
- **Tooling:** `DEMO=messenger npm run stills`, `npm run test:export -- full messenger`, `scripts/dev/cast-sheet.tsx`, `scripts/dev/probe-handoff.ts`, `scripts/dev/probe-range.ts`.

### Found and fixed during production
- **Handoff design:**
  - Hands that meet at the same point hide each other. They now hold opposite ends of the dispatch, using the existing attachment offsets.
  - With `reach`, handoffs use `grabFrames: 0`, so ownership is instant and never "nobody's" for a frame.
- **Smoothing:** the offer snapped (100 px/frame) and the hand-back swung too fast, so the step and the arm were staggered and softened. The largest dispatch move is now 40 px/frame.
- **Framing:** close-ups were re-framed so no sliver of the other character shows at the edge. The paper no longer dips behind the table after the handoff.

### QA (actually run)
- Typecheck clean. Build passes.
- **Unit tests: 99/99.** New tests check:
  - 25–30 s length; distinct construction of the two characters; labelled markers.
  - Exactly four cuts at 211/421/601/796, with only slow drift between them.
  - At both handoffs each hand is on its own end of the dispatch.
  - Ownership switches on the exact frames.
  - The dispatch is never teleported and is drawn exactly once.
  - Bodies never overlap; determinism holds across handoffs.
  - `mirrorBody`, two-hand angle and `walk`; the original demos are preserved.
- **Browser tests: 18/18**, on an isolated instance (:5174 → :3124). New: ownership inside the correct character's group in the live preview, scrubbing forward and back across both handoffs.
- **Exports:**
  - `exports/the-general-and-the-messenger-1080p-2026-11-06T10-58-11.mp4`: 840 frames, 28.000 s, metadata `char.colonel,char.messenger,prop.desk,prop.report`.
  - Original 12-second demo re-exported unchanged (360 frames).
- **Preview vs export parity:** geometry identical at the handoff frame; SSIM 0.91 (grain resolution and the editor zoom widget account for the rest).

---

## 2026-11-06 — Polish pass on the 12-second acting sequence

Three objectives for the existing `prj_demo_acting` sequence. No new presets, no editor work, no new characters.

### 1. Asymmetric, successive shock
- The `shock` preset gains a `side` param (recoil direction). Parts move in succession:

  | Part | Starts (local frame) | What it does |
  |---|---|---|
  | Hips | 9 | Counter-shift |
  | Chest | 9 | Recoils toward `side`; peaks first |
  | Shoulders | 10–11 | Recoil side ~20 px, other ~8–10 px; tension held unevenly |
  | Head | 11 | Counter-tilts against the chest, turns back toward the letter, pitches back; peaks last |

- **Gesture change, decided from frame review:**
  - My first version had the lead hand flinging up beside the head. It read as *waving* or "I have a question".
  - The final version reads as "Good heavens!":
    - The lead hand lets go first and clutches the chest.
    - The trailing hand still holds the sheet for a beat, then rises out to the side, palm first, and flings it away.
- **Arm IK** (`solveFieldOfficerArm`, via `CharacterDefinition.arm`):
  - Presets can animate hand *positions* (`PresetResult.handTarget`). Goals blend from the current hand, so moves start exactly where the hand is.
  - Angle interpolation had produced a straight "pointing" frame mid-move. IK removes it.
  - The solution branch is chosen from the arm's underlying pose, so it never flips between frames.
  - All folds are now ≤ 142°.
- `PresetResult.bodyTargetWeightBy` gives each body key its own weight, so parts of a reaction can start at different times.

### 2. Paper release and fall
- **Release** is authored with existing attachments:
  1. Both hands hold the paper.
  2. On the take the right hand lets go. A short `handL` attachment takes over and the sheet swings 0→30° about the grip.
  3. The sheet is tossed from the rising left hand.
- Held props now honour their own keyed rotation as a swing about the grip point.
- **`fallPose` is now a closed-form falling-leaf model:**
  - Inherited momentum bleeds off under drag.
  - The sheet glides like a pendulum and tilts toward its direction of travel.
  - Descent slows at the ends of each swing.
  - It foreshortens slightly as it turns.
  - On landing it slides a little, comes to a complete stop, settles 2–3 px and rests at a small angle. The old nearest-180° flip is gone.

### 3. Restrained, character-specific emotion
- `CharacterDefinition.expressions` overrides the shared faces per character; `characterFaces(assetId)` returns the merged set.
- The Colonel's own set:

  | Expression | Colonel version |
  |---|---|
  | happy | Contained closed smile |
  | smug | One brow up |
  | suspicious | One brow raised, the other lid lowered, lips pressed |
  | worried | Uneven inner brows, mouth thin, mustache droops, **no sweat** |
  | shocked | Brows high and uneven, small "o" mouth instead of a gaping jaw |

- The v1 Officer keeps the shared faces.
- New arc:

  | Frame | Beat |
  |---|---|
  | 0 | Contained |
  | 52 | Smug |
  | 131 | Suspicious glance |
  | 186 | Neutral concentration |
  | 204 | First doubt (18 f) |
  | 216 / 225 | Double blink |
  | 222 | Strain (20 f) |
  | 230 | Eyes lock on the bad line (`read.fixLast`) |
  | 236 | Mustache twitch (`read.twitchAt`) |
  | 244 | Shock |

### Validation (actually run)
- Typecheck clean. Build passes.
- **Unit tests: 84/84.** New tests:
  - Shoulder asymmetry, head counter-tilt and head turn.
  - Lead hand releases first.
  - Succession order: chest ≤ shoulders < head.
  - IK hand continuity.
  - The paper tilts with its travel and lands without flipping, then stays still.
  - Fall speed varies but averages terminal speed.
  - The Colonel's faces vs the shared ones; no sweat anywhere in the demo; small "o" in the take.
- **Browser tests: 17/17** (isolated instance :5174 → :3124).
- **Export:** `exports/the-general-receives-bad-news-acting-pass-1080p-2026-11-06T06-02-50.mp4`. h264, 1920×1080, 360 frames, 12.000 s, metadata `char.colonel`.
- **Review videos:**
  - `exports/before-after-acting-polish.mp4` (left: the 2026-11-05 acting pass).
  - `exports/reaction-halfspeed.mp4` (frames 236–320 at 50%, for easing and continuity).

---

## 2026-11-06 — Acting quality pass

### Problems found
- The coat and torso were a single rigid plank, so gestures didn't move the body.
- Shock "hands up" used elbow ≈ 200°, a near-180° fold drawn as a hard polyline joint. That made the sharp V's.
- Hands were 12 px blobs. The paper sat on top of the fists.
- Shock was arms plus face. Torso, shoulders and head barely took part, and there was no freeze or follow-through.
- Brows moved at 0.5 gain, so faces read weakly at small sizes.
- Every shot was the same frontal medium-wide.

### Changes
- **Rig** (`rig.ts`, `fieldOfficer/*`, `concepts/kit.tsx`):
  - New body params: `shoulderL/R` (tension/shrug), `chestLean` (second spine bend at the chest), `headPitch`, `headTurn`, `bodyTurn` (3/4 cheat).
  - The coat is now built from points that follow the chest bend and the shoulder raise.
  - Secondary motion, computed deterministically from lagged samples at f-2 and f-4: `hemSway` (the coat hem trails the spine) and `capLag` (rotation and vertical lag).
  - Elbow fold is clamped to ≤150°, and sleeves are drawn as one smooth curve through the elbow.
- **Hands:** `relaxed`, `fist`, `open`, `point`, `grip`, `holdPaper`. `hold` remains as a legacy alias.
  - Radius goes from 12 to 15 so the shapes read.
  - `grip` and `holdPaper` draw in two layers: fingers behind the held prop, thumb in front.
  - Pose keys accept optional `handL`/`handR` overrides. They're optional schema fields, so old projects stay valid. They're editable in the keyframe inspector.
- **Shock**, rebuilt as phases:
  - Anticipation: knit brows, sink.
  - Freeze: 4 frames. Pupils shrink, brows lead upward.
  - Take: the chest recoils, the shoulders snap up, the head trails the torso by 1–2 frames, and the hands are thrown up beside the head at a natural elbow angle.
  - Follow-through, then settle, then a held tension pose.
- **Read:** the head stays still.
  - The eyes make three fixations per line and sweep back, drifting down the page.
  - On the third line he re-checks the line above, and there is one blink.
  - At the end he leans in and raises the paper.
- **Glance** (new `look` preset): the eyes lead, then the head turns into 3/4.
- **Face:**
  - Brow gain is 0.8.
  - Furrow and worry creases, and smile creases.
  - Jaw drop on the open mouth; stronger mustache.
- **Attachments:** a later attachment's grab now starts from the earlier attachment's current pose. This fixes hand-offs, e.g. right hand → both hands.
- **New project, `prj_demo_acting`** (`src/projects/demoActing.ts`, Projects → New from acting demo), with four shots:
  - Wide establishing.
  - Medium reading.
  - Close-up: the cut lands on the freeze, so the take plays on camera.
  - Wider final reaction: the letter lands, the cap pops, the hold stays frozen.
  - The original Field Sketch demo data is unchanged; it uses the improved shared rig.
- **Tooling:**
  - `npm run test:export -- full acting`
  - `DEMO=acting npm run stills`
  - `scripts/dev/acting-sheet.tsx` (rig review sheet)
  - Configurable `RENDER_PORT` (Vite proxy) and `PW_BASE_URL` (Playwright), so tests can run beside an already-running dev server.

### Validation (actually run)
- Typecheck clean. Build passes.
- **Unit tests: 77/77.** New tests:
  - Elbow fold ≤150° in every pose and every frame.
  - New params default to neutral.
  - Secondary motion is identical forward, backward and shuffled.
  - The hem swings in the take and is calm while reading.
  - The freeze holds still.
  - Take tension, recoil and open hands.
  - Release on the take, and the letter lands on the floor.
  - The dispatch never moves more than 45 px between frames, including the hand-off.
  - Reading grip ≥60 px wide.
  - Hand override precedence and round-trip.
  - The old demo still evaluates finitely.
- **Browser tests: 17/17**, run on an isolated instance (Vite :5174 → render :3124), because the user's own `npm run dev` held :5173/:3123. New tests:
  - Scrubbing forward and back across all four cuts.
  - Moving the Colonel carries the held letter.
  - A hand override persists across reload.
- **Export:** `exports/the-general-receives-bad-news-acting-pass-1080p-2026-11-05T17-48-12.mp4`. h264, 1920×1080, 360 frames, 12.000 s, metadata `char.colonel`.
- **Comparison:** `exports/before-after-acting.mp4` (left: the 17:12 Field Sketch export; right: the acting pass).

---

## 2026-11-05 (evening) — Fix: demo showed The Colonel v1 instead of Field Sketch

### Root cause

- The demo source (`createDemoProject`) already referenced `char.colonel`.
- `bootSession()` reopens the **last saved project**, and creates the demo
  only on first run.
- The user's browser (Opera GX IndexedDB for localhost:5173) held the
  first-session demo:
  - id `prj_demo_bad_news`
  - `el_officer → char.officer` (v1)
  - several Colonels added later
- The v1→v2 migration correctly kept `char.officer`. The table, dispatch and
  tent are shared code that had been redrawn, so the scene showed a new
  environment with the old character.
- Both Colonel assets named their elements "The Colonel", which hid the
  difference.
- Every Playwright test starts with empty storage, so no test ever exercised
  this path.

### Fix (no silent migration)

- The built-in demo now uses its own id, `prj_demo_field_sketch`, and its
  name ends in "(Field Sketch)".
- Saved copies under `prj_demo_bad_news` are treated as user projects and
  left as saved.
- The legacy v1 asset is flagged `legacy: true`. `legacyCharacterUse()`
  detects it read-only.
- A notice bar names the legacy asset ID and offers **Open Field Sketch
  demo**. That opens a separate project and never edits the current one.
- Asset identity is now visible:
  - Library names "The Colonel — Field Sketch" and "The Colonel — v1
    (legacy)".
  - An inspector "Asset: … `id`" line.
  - `data-asset-id` on rendered elements, and `data-rig` (`field-sketch` /
    `v1`) on rigs.
- Exports embed `ahs project=… scene=… assets=…` in the MP4 comment tag.
  `test:export` asserts the declared assets and that `char.officer` is
  absent.
- SVG clip IDs are sanitised (`safeId`). Labels containing spaces had broken
  the v1 eye and coat clips in off-scene renders.

### Art consistency (values only)

- Line hierarchy confirmed at 1:1: character 3.5 px and table 3 px share
  ink `#2B2622`; the background uses 2 px `#6E5D48`. Light comes from the
  upper left throughout.
- The map interior has a 22% paper wash, so its unit colours sit behind the
  characters.
- The table apron has a shade side that matches the characters' lighting.

### Validation (actually run)

- Typecheck clean. Build passes.
- **64/64 unit tests.** New: the demo declares only current characters; the
  rendered markup has the `field-sketch` rig at 0/3/6/8.5/10 s; a migrated
  legacy demo still renders `v1`; detection doesn't mutate the project.
- **14/14 browser tests.** New: a seeded legacy v1 project reopens unchanged
  and shows the notice. "Open Field Sketch demo" shows `char.colonel` /
  `field-sketch`, and the stored legacy project still references
  `char.officer`. The inspector shows the asset ID.
- **Export:** `exports/the-general-receives-bad-news-1080p-2026-11-05T17-12-02.mp4`.
  Metadata `assets=char.colonel,prop.desk,prop.report`; h264, 1920×1080,
  360 frames, 12.000 s.
- **Proofs** (in `review/`):
  - `proof-demo.png`: Remotion stills, each labelled with the rig found in
    the render.
  - `proof-v1-vs-field-sketch.png`: same scale, same poses.
  - `proof-mp4.png`: frames from the MP4, labelled from its own metadata.
  - `legacy-vs-demo-editor.png`: the user's case next to the fix.
  - `exports/before-after.mp4`: labels taken from file metadata.

---

## 2026-11-05 (later) — Visual quality pass: Field Sketch Colonel, props in hands, environment

### Review findings (confirmed in code and renders)

1. The report was two objects (a rig-internal paper and a prop) synchronised
   by hand. At the shock it swapped identity, jumped about 35 px, and fell
   out of a cropped frame near the legs.
2. Root squash scaled the head, so the face distorted on every take.
3. The shock preset's arm pose read as hands-on-hips (anger), not shock.
4. Reading looked like holding a placard at the belly. The head swayed with
   the eye scan on top of idle.
5. Expression changes moved every feature at once, and the mouth snapped
   at 50%.
6. Arm front/back swaps popped through the torso.
7. The background used the same 6 px line as the character, so there was
   no depth. The map was an abstract blob.
8. Timeline: every key looked identical, actions were buried at the bottom,
   and interactions between elements were invisible.

### Completed

- **Design exploration:** three original directions, each rendered through
  the real rig in identical poses and expressions, with a silhouette test,
  a phone-size check and face close-ups (`npm run concepts`). **A · Field
  Sketch** was chosen.
- **The Colonel (Field Sketch)**, `char.colonel`, is now the default
  character; v1 is kept as `char.officer`.
  - About 5 heads tall, 3.5 px line, small eyes; acting comes from brows and
    posture.
  - The head is never squashed.
  - The coat is split at the waist so leaning shears the skirt.
- **Per-character definitions:** each character has its own pose library
  and pure hand-anchor geometry.
- **Props in hands** (ADR 0002): attachments with grab, hold and release
  (toss/drop/stay/none), plus a hand slot so fingers overlap the prop.
  Prop drawing variants (sealed/open). Schema v2 with a v1 → v2 migration.
- **Acting:**
  - Shock rebuilt as squeeze → take (hands thrown up beside the face, head
    back) → shiver → slow sink → frozen hold. It uses absolute body targets,
    so it works from any pose.
  - Reading keeps the head still and moves the eyes only.
  - Staggered expression transitions (brows, then eyes, then mouth) with a
    soft blink.
  - Arms swing around the torso when changing sides.
  - New `blink` preset; calmer idle.
- **Environment:**
  - Command tent with roof slopes, perspective floorboards, a muted rug, a
    furled colour and a lantern glow.
  - A plausible fictional campaign map: coast, river, roads, towns,
    hachures, woods, unit blocks, front line and enemy arrow.
  - Redrawn campaign table.
  - Foreground tent flap and lantern.
  - Line hierarchy: 3.5 / 3 / 2 px.
- **Demo re-acted** to a new timing sheet, with a single dispatch object:
  pop in → grab → unfold → read → toss → flutter → land. Camera: wide → cut
  on action to medium → snap.
- **Timeline and inspector:**
  - High-level lanes first: Actions / Expression / Pose / Interaction /
    Drawing.
  - Transform keys sit in a collapsible "Transform keys" sub-group.
  - Distinct key glyphs: ◆ transform, ● expression, ■ pose, ▲ drawing,
    orange ◆ camera.
  - Labelled summary spans on element rows ("Holds Dispatch", "In hand ·
    The Colonel", clip names).
  - Interaction bars are draggable, with a hatched grab segment.
  - Attachment inspector and drawing-variant picker.
  - Expression and pose thumbnails render the selected character's design.
- **Tooling:** `npm run concepts` (design sheets), `npm run before-after`
  (side-by-side video), `scripts/dev/probe-anchors.ts` (anchor and prop
  path probe).

### Test results (actually run)

- `npm run typecheck`: clean. `npm run build`: passes.
- `npm test`: **59/59**. New tests cover:
  - Attachment phases.
  - No jumps at grab, held or release boundaries.
  - Release starting at the hand.
  - Landing and staying on the floor.
  - The prop following the hand when the character moves.
  - Terminal-velocity fall.
  - Arms swinging around the torso.
  - Staggered expressions.
  - Shock overriding the arms from any pose.
  - The v1 → v2 migration.
- `npm run test:e2e`: **12/12**. New tests cover:
  - Selecting the Colonel on the canvas and changing his expression.
  - Showing the dispatch interaction and scrubbing both ways.
  - Attaching a new prop, changing its drawing, and persisting it across a
    reload.
  - The existing editor, playback, export, parity and smoke tests still
    pass.
- `npm run test:export -- full`: h264, 1920×1080, 30 fps, 360 frames,
  12.000 s, yuv420p, about 39 s render.
- Before/after video: `exports/before-after.mp4` (1920×604, 12 s).

### Known issues

- Attachments use a fixed per-attachment offset. A different grip per pose
  needs either a second attachment or manual offset keys.
- Handing a prop to a second character starts that grab from the prop's own
  keyed transform, not from where it landed.
- The Field Sketch face is small in wide shots by design. Important beats
  should cut closer (the demo does this).
- Concept B and C rigs are kept for reference only; they are not in the
  asset library.

---

## 2026-11-05 — Phases 0–5: first vertical slice

### Completed

- **Phase 0, setup:**
  - Vite 8, React 19, TypeScript 7 (strict, `noUncheckedIndexedAccess`),
    Tailwind 4, Zustand 5 with immer, zod 4, Vitest 5, Playwright 1.64,
    Remotion 4.0.541.
  - Spiked Player and server rendering early to de-risk the webpack/Vite split.
  - ADR in `docs/adr/0001-canvas-and-rendering.md`.
- **Phase 1, editor:**
  - Dark desktop layout: toolbar, scenes and library sidebar, canvas,
    inspector, resizable timeline.
  - The canvas is a Remotion Player with an SVG overlay for select, move
    (Shift locks an axis), scale (Shift allows non-uniform), rotate (Shift
    snaps to 15°), hover outlines, and drag-and-drop from the library.
  - Free camera view shows the camera frame with move and zoom handles.
  - Scene management.
  - IndexedDB persistence, autosave, JSON import/export, versioned schema
    with migrations.
- **Phase 2, character:**
  - "The Colonel": an original officer with an FK arm rig (including a reach
    stretch), legs, head and hat.
  - 11 parametric expressions and 6 poses.
  - Drawing swaps for hands, arm layering and the held report.
- **Phase 3, timeline:**
  - Lanes for position, scale, rotation, opacity, expression, pose, actions,
    camera position/zoom/shake, and narration markers.
  - Keys: diamonds can be inserted, deleted, dragged, copied and pasted, with
    per-key easing and a curve preview.
  - Preset clips: move, resize, repeat, params.
  - Playback, scrub, frame stepping, keyboard shortcuts, undo/redo.
- **Phase 4, rendering:**
  - Local render server with SSE progress and an export dialog with download.
  - Output is H.264 yuv420p BT.709, CRF 18.
- **Phase 5, demo:**
  - "The General Receives Bad News" (12 s), built from the same data the
    editor produces. It opens from Projects → New from demo, and is also the
    first-run project.
  - Acting was iterated from rendered stills:
    - Confident pose arms were invisible, so the elbows now show.
    - Crossed arms read as clasped hands; fixed with the forearm reach stretch.
    - The reading pose hid the hands; the paper is now gripped at the sides.
    - The report teleported into his hands; it now flies in as a snatch.
    - Drawing swaps fired early under overshoot easing; they're now timed on
      linear progress.

### Architectural decisions

See the ADR. In short:
- One engine: pure `evaluateScene`, the SVG `SceneRenderer`, and Remotion for
  both preview and export.
- Integer-frame deterministic evaluation.
- Snapshot undo with gestures.
- Auto-key: editing an animated lane writes a key at the playhead; editing a
  static lane changes the base value.

### Test results (actually run)

- `npm run typecheck`: clean.
- `npm test`: **48/48 passing**. Covers:
  - Easing endpoints and monotonicity.
  - Track sampling edge cases.
  - Full-demo determinism: forward, backward and shuffled evaluation are
    identical for all 360 frames.
  - Finite outputs; pose/expression chains; swap timing.
  - Purity of all presets; seeded blinks; fill modes; repeat; camera shake.
  - Serialization round-trip; v0 migration; error cases; undo history and
    gestures.
- `npm run test:e2e`: **all browser tests passing** (installed Chrome). They
  cover:
  - Boot with no console errors.
  - New project, add scene, add officer, drag, undo/redo of the drag, rotate,
    scale, expression, shock preset.
  - Two position keys with interpolation checked while scrubbing forward and
    back; frame stepping.
  - Save, reload, and restore of scenes, keys and expressions.
  - Play and pause.
  - Export through the UI to a downloadable MP4 (container signature checked).
- `npm run test:export -- full`: MP4 is h264, 1920×1080, 30/1 fps,
  **360 frames, 12.000 s**, yuv420p, rendered in about 38 s on an M1 Pro.
  Preview at 540p takes about 39 s, because frame capture dominates over
  encoding.
- **Parity:**
  - Editor Player screenshots at frames 100, 258 and 310 were compared with
    `renderStill` output. Geometry and poses are identical, including the
    shake offset.
  - SSIM is about 0.915. The difference comes from resampling, the grain
    texture rasterised at a different resolution, and the zoom widget inside
    the editor capture.
- **Visual review:** stills are in `review/` (git-ignored), regenerate with
  `npm run stills`. A contact sheet was also extracted from the exported MP4.
- `npm run build`: passes. Warning: the 830 kB chunk (fine for a local app).

### Known issues and limitations

- In this development sandbox, Chrome Headless Shell's GPU process crashes
  (`icudtl.dat not found`). The renderer falls back to installed Chrome
  automatically; `REMOTION_BROWSER=system` forces it. It is not reproduced
  outside the sandbox yet.
- Selection handles outside the stage (for example a very large element) need
  the canvas zoomed out to reach them.
- No audio yet. Markers exist, but there's no waveform.
- Clip blend-in/out is fixed per preset, and there's no UI for it.
- Only one character; maps are not started (Phase 6).
- Paper grain is procedural noise rasterised at the output resolution, so
  preview and export grain differ slightly in scale. That's cosmetic only.
- No ESLint configured; strict `tsc` is the gate.

### Next milestones

See `ROADMAP.md`. Next up: narration audio (import, waveform, sync, export
mix), then the battlefield map v1 (markers and animated arrows).
