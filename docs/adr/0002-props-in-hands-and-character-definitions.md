# ADR 0002 — Props in hands, prop variants, per-character definitions

Status: accepted (2026-11-05)

## Context

In v1 the "report" was two unrelated objects: a paper drawn inside the
character rig, and a separate prop. They were synchronised by hand with
opacity keys on one element and a pose key on another. Moving either key
broke continuity.

At the shock beat the open letter turned into the sealed envelope about
35 px lower. It then fell out of a cropped frame, and looked as if it
vanished near the character's legs.

## Decision

1. **Attachments live on the prop** (`SceneElement.attachments`, schema v2,
   migrated from v1). Each attachment has a target character, an anchor
   (`handR`, `handL` or `hands`), a frame range, `grabFrames`, an offset, an
   orientation (`upright` or `hand`) and a release mode (`toss`, `drop`,
   `stay` or `none`).
2. **Evaluation is pure** (`src/animation/attachments.ts`):
   - **Grab:** an arc from the prop's own transform into the hand.
   - **Held:** prop local → anchor → character matrix.
   - **Release:** starts exactly at the held transform on the release
     frame. `toss` inherits damped, clamped hand velocity. The fall is
     paper-like (terminal velocity plus flutter), lands on the target's
     floor line and settles flat.
   - Everything is a function of (scene, frame), so scrubbing in either
     direction is exact.
3. **The hand slot.** While a prop is held, `SceneRenderer` passes it to the
   character as `held`. The rig draws it between the front sleeves and the
   front hands, so the fingers overlap the prop.
4. **Prop variants** (`variantKeys`): discrete drawing states such as
   sealed and open, keyed on the timeline. The report is one object for the
   whole scene.
5. **Character definitions** (`src/characters/definitions.ts`): each
   character supplies its own pose library and an `anchors(rig)` function.
   These are pure geometry, shared with its drawing, because arm lengths
   differ between designs. The evaluator picks the library by `assetId`.
6. **Presets can set absolute body targets** (`bodyTarget` with a weight)
   as well as additive deltas. A take, for example, throws the hands up
   whatever the underlying pose.

## Consequences

- Grabbing, holding and releasing are visible and editable on the timeline:
  an interaction lane on the prop, and a mirrored "Holds …" bar on the
  character.
- Tests assert there are no jumps at phase boundaries, that the prop
  follows the hand when the character moves, and that it lands and stays
  put.
- Multiple sequential attachments are supported (the latest one that has
  begun wins). Handing a prop from one character to another is a matter of
  adding a second attachment. Its grab starts from the prop's own keyed
  transform, not from the previous landing point (known limitation).

## Addendum (2026-11-06): anatomical limits and two-hand hand-offs

- **Bones keep their length.** IK clamps targets to the arm's workspace: smooth above 88 % of full length, hard at 97 %. `reach` only foreshortens.
- **Bend reversals** are blended as (hand position, bend coordinate) with an elbow swivel, not as joint angles.
- **Balance pass:** a per-character post-pass limits spine lean and adds counter-movements (pelvis shift, head counter-tilt, bracing).
- **`attachment.contact`** (optional) keeps both hands on the prop after the single ownership switch. The giver's hand stays on its own grip point, then lets go.
- **Grip points** are prop data (`scenes/props/grips.ts`).
- **`validateHandoffs(scene)`** measures hand-offs and never edits scene data. Fixing a strained hand-off is an authoring change: step the characters closer.
