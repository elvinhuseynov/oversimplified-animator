/**
 * Pure scene renderer: (scene, frame) → SVG.
 * Used by the Remotion composition, which is used by both the editor Player
 * and the MP4 renderer. Must not depend on editor state, Tailwind, or Vite.
 */
import { memo } from 'react';
import { ASSETS_BY_ID } from '@/assets/registry';
import { evaluateScene, type EvaluatedCamera } from '@/animation/evaluate';
import type { Scene } from '@/types/project';
import { invert, multiply, toSvg } from '@/utils/matrix';
import { ForegroundLayer, PaperOverlay, WorldBackground } from './Backgrounds';

export interface SceneRendererProps {
  scene: Scene;
  frame: number;
  width: number;
  height: number;
  /** Editor-only: replace the scene camera (e.g. "free view" to see off-camera space). */
  cameraOverride?: EvaluatedCamera | null;
}

export const SceneRenderer = memo(function SceneRenderer({ scene, frame, width, height, cameraOverride }: SceneRendererProps) {
  const ev = evaluateScene(scene, frame, width, height, cameraOverride ?? undefined);
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: scene.background.color }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
        <g transform={toSvg(ev.cameraMatrix)}>
          <WorldBackground bg={scene.background} width={width} height={height} />
          {ev.elements.map((e) => {
            const asset = ASSETS_BY_ID[e.element.assetId];
            if (!asset || e.heldBy || e.transform.opacity <= 0.001) return null;
            // Props held by this character render inside its hand slot. A hand of
            // another character sharing the prop (hand-off) is drawn split around
            // it here — palm behind the paper, thumb in front — like the owner's.
            const shared = ev.sharedHands.filter((s) => s.ownerId === e.element.id);
            const held = ev.elements
              .filter((h) => h.heldBy?.targetId === e.element.id && h.transform.opacity > 0.001)
              .map((h) => {
                const hands = shared
                  .filter((s) => s.propId === h.element.id)
                  .map((s) => ({ s, other: ev.elements.find((o) => o.element.id === s.characterId) }))
                  .filter((x) => x.other?.rig && ASSETS_BY_ID[x.other.element.assetId]?.renderHand);
                const handLayer = (layer: 'back' | 'front') =>
                  hands.map(({ s, other }) => (
                    <g key={`${s.characterId}-${s.side}-${layer}`} transform={toSvg(multiply(invert(e.matrix), other!.matrix))} opacity={other!.transform.opacity}>
                      {ASSETS_BY_ID[other!.element.assetId]!.renderHand!({ rig: other!.rig!, side: s.side, layer })}
                    </g>
                  ));
                return (
                  <g key={h.element.id}>
                    {handLayer('back')}
                    <g transform={toSvg(h.heldBy!.local)} opacity={h.transform.opacity} data-element-id={h.element.id} data-asset-id={h.element.assetId}>
                      {ASSETS_BY_ID[h.element.assetId]?.render({ rig: null, uid: `el-${h.element.id}`, variant: h.variant })}
                    </g>
                    {handLayer('front')}
                  </g>
                );
              });
            // Hands drawn in another character's slot this frame.
            const hideHands = ev.sharedHands
              .filter((s) => s.characterId === e.element.id && ev.elements.some((o) => o.element.id === s.ownerId && o.transform.opacity > 0.001) && asset.renderHand)
              .map((s) => s.side);
            return (
              <g key={e.element.id} transform={toSvg(e.matrix)} opacity={e.transform.opacity} data-element-id={e.element.id} data-asset-id={e.element.assetId}>
                {asset.render({ rig: e.rig, uid: `el-${e.element.id}`, held, variant: e.variant, hideHands: hideHands.length ? hideHands : undefined })}
              </g>
            );
          })}
          <ForegroundLayer bg={scene.background} width={width} height={height} />
        </g>
      </svg>
      <PaperOverlay bg={scene.background} width={width} height={height} uid={`scene-${scene.id}`} />
    </div>
  );
});
