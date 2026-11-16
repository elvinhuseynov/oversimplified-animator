import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Lock, Trash2, Unlock, Vibrate } from 'lucide-react';
import { memo } from 'react';
import { ease } from '@/animation/easing';
import { evaluateCamera, evaluateTransform } from '@/animation/evaluate';
import { PRESET_LIST, PRESETS_BY_ID } from '@/animation/presets/library';
import { ASSETS_BY_ID, BACKGROUND_PRESETS } from '@/assets/registry';
import { EXPRESSION_FACES, EXPRESSION_LABELS } from '@/characters/expressions';
import { POSE_LABELS } from '@/characters/poses';
import { characterDef, characterFaces } from '@/characters/definitions';
import { Button, IconButton, KeyToggle, NumberField, Section, Select, TextField } from '@/components/ui';
import * as A from '@/editor/store/actions';
import { useProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';
import { LANE_LABELS, laneFrames, type LaneId } from '@/timeline/lanes';
import { EASINGS, EXPRESSIONS, HAND_SHAPES, POSES } from '@/types/constants';
type HandShapeId = (typeof HAND_SHAPES)[number];
import type { AnchorId, Camera, Easing, ExpressionId, PoseId, ReleaseMode, Scene, SceneElement } from '@/types/project';

const EASING_LABELS: Record<Easing, string> = {
  linear: 'Linear',
  easeIn: 'Ease in',
  easeOut: 'Ease out',
  easeInOut: 'Ease in-out',
  backOut: 'Overshoot',
  backInOut: 'Anticipate + overshoot',
  hold: 'Hold (step)',
};
const easingOptions = EASINGS.map((e) => ({ value: e, label: EASING_LABELS[e] }));

function keyState(owner: SceneElement | Camera, lane: LaneId, frame: number): 'none' | 'animated' | 'key' {
  const frames = laneFrames(owner, lane);
  if (frames.includes(frame)) return 'key';
  return frames.length ? 'animated' : 'none';
}

const gesture = { onScrubStart: A.beginGesture, onScrubEnd: A.endGesture };

export function Inspector() {
  const project = useProject();
  const sceneId = useUi((s) => s.sceneId);
  const selection = useUi((s) => s.selection);
  const selectedKey = useUi((s) => s.selectedKey);
  const selectedClip = useUi((s) => s.selectedClip);
  const selectedAttachment = useUi((s) => s.selectedAttachment);
  const scene = project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0]!;
  const el = selection?.type === 'element' ? scene.elements.find((e) => e.id === selection.id) : undefined;
  const marker = selection?.type === 'marker' ? scene.markers.find((m) => m.id === selection.id) : undefined;

  return (
    <aside className="flex w-[300px] shrink-0 flex-col overflow-y-auto border-l border-white/5 bg-neutral-925 text-neutral-200" data-testid="inspector">
      {selectedKey && <KeyInspector scene={scene} />}
      {selectedClip && <ClipInspector scene={scene} />}
      {selectedAttachment && <AttachmentInspector scene={scene} />}
      {el && <ElementInspector el={el} />}
      {selection?.type === 'camera' && <CameraInspector camera={scene.camera} />}
      {marker && (
        <Section title="Marker">
          <div className="space-y-2">
            <TextField value={marker.label} onCommit={(label) => A.updateMarker(marker.id, { label })} className="w-full" />
            <NumberField label="Frame" value={marker.frame} min={0} onChange={(frame) => A.updateMarker(marker.id, { frame })} />
            <Button variant="danger" onClick={() => A.deleteMarker(marker.id)}>
              <Trash2 size={13} /> Delete marker
            </Button>
          </div>
        </Section>
      )}
      {!selection && !selectedKey && !selectedClip && !selectedAttachment && <SceneInspector scene={scene} fps={project.settings.fps} />}
    </aside>
  );
}

function SceneInspector({ scene, fps }: { scene: Scene; fps: number }) {
  const bgId = BACKGROUND_PRESETS.find((b) => b.kind === scene.background.kind && b.color === scene.background.color)?.id ?? 'custom';
  return (
    <>
      <Section title="Scene">
        <div className="space-y-2">
          <TextField value={scene.name} onCommit={(name) => A.updateScene(scene.id, { name })} className="w-full" testId="scene-name" />
          <NumberField
            label="Duration"
            value={scene.durationInFrames / fps}
            precision={2}
            step={0.05}
            min={0.1}
            suffix="s"
            onChange={(v) => A.updateScene(scene.id, { durationInFrames: Math.round(v * fps) })}
            {...gesture}
            testId="scene-duration"
          />
        </div>
      </Section>
      <Section title="Background">
        <div className="space-y-2">
          <Select
            value={bgId}
            options={[...BACKGROUND_PRESETS.map((b) => ({ value: b.id, label: b.name })), ...(bgId === 'custom' ? [{ value: 'custom', label: 'Custom' }] : [])]}
            onChange={(id) => {
              const b = BACKGROUND_PRESETS.find((x) => x.id === id);
              if (b) A.updateScene(scene.id, { background: { ...scene.background, kind: b.kind, color: b.color } });
            }}
          />
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input type="color" value={scene.background.color} onChange={(e) => A.updateScene(scene.id, { background: { ...scene.background, color: e.target.value } })} />
            Base colour
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input type="checkbox" checked={scene.background.paper} onChange={(e) => A.updateScene(scene.id, { background: { ...scene.background, paper: e.target.checked } })} />
            Paper grain
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input type="checkbox" checked={scene.background.vignette} onChange={(e) => A.updateScene(scene.id, { background: { ...scene.background, vignette: e.target.checked } })} />
            Vignette
          </label>
        </div>
      </Section>
      <p className="px-3 py-3 text-[11px] leading-relaxed text-neutral-500">
        Select an element on the canvas or timeline to edit it. Drag assets from the library onto the canvas.
      </p>
    </>
  );
}

function ElementInspector({ el }: { el: SceneElement }) {
  const frame = useUi((s) => s.frame);
  const t = evaluateTransform(el, frame);
  const set = (values: Parameters<typeof A.setTransform>[1]) => A.setTransform(el.id, values, frame);
  const toggle = (lane: LaneId) => (
    <KeyToggle state={keyState(el, lane, frame)} onClick={() => A.toggleLaneKey(el.id, lane, frame)} title={`Toggle ${LANE_LABELS[lane]} key at playhead`} testId={`key-${lane}`} />
  );
  const char = el.kind === 'character';
  const exprAt = A.expressionKeyAt(el, frame);
  const poseAt = A.poseKeyAt(el, frame);
  const presets = PRESET_LIST.filter((p) => p.appliesTo === 'any' || char);
  return (
    <>
      <Section
        title={char ? 'Character' : 'Prop'}
        right={
          <div className="flex">
            <IconButton title={el.hidden ? 'Show' : 'Hide'} onClick={() => A.updateElement(el.id, { hidden: !el.hidden })}>
              {el.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
            </IconButton>
            <IconButton title={el.locked ? 'Unlock' : 'Lock'} onClick={() => A.updateElement(el.id, { locked: !el.locked })}>
              {el.locked ? <Lock size={13} /> : <Unlock size={13} />}
            </IconButton>
            <IconButton title="Bring forward" onClick={() => A.reorderElement(el.id, 1)}>
              <ArrowUp size={13} />
            </IconButton>
            <IconButton title="Send backward" onClick={() => A.reorderElement(el.id, -1)}>
              <ArrowDown size={13} />
            </IconButton>
            <IconButton title="Duplicate" onClick={() => A.duplicateElement(el.id)}>
              <Copy size={13} />
            </IconButton>
            <IconButton title="Delete" onClick={() => A.deleteElement(el.id)} data-testid="delete-element">
              <Trash2 size={13} />
            </IconButton>
          </div>
        }
      >
        <TextField value={el.name} onCommit={(name) => A.updateElement(el.id, { name })} className="w-full" />
        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-neutral-500" data-testid="asset-identity">
          <span>Asset:</span>
          <span className="text-neutral-300">{ASSETS_BY_ID[el.assetId]?.name ?? 'Unknown asset'}</span>
          <code className="rounded bg-black/40 px-1 text-neutral-400">{el.assetId}</code>
          {ASSETS_BY_ID[el.assetId]?.legacy && <span className="rounded bg-amber-500/20 px-1 text-amber-300">legacy</span>}
        </div>
      </Section>
      <Section title="Transform">
        <div className="space-y-1.5">
          <NumberField label="X" value={t.x} onChange={(x) => set({ x })} {...gesture} testId="field-x" adornment={toggle('position')} />
          <NumberField label="Y" value={t.y} onChange={(y) => set({ y })} {...gesture} testId="field-y" adornment={<span className="w-6" />} />
          <NumberField
            label="Scale"
            value={t.scaleY * 100}
            suffix="%"
            onChange={(v) => set({ scaleX: (Math.sign(t.scaleX) || 1) * (v / 100), scaleY: v / 100 })}
            {...gesture}
            testId="field-scale"
            adornment={toggle('scale')}
          />
          <NumberField label="Rotation" value={t.rotation} precision={1} step={0.5} suffix="°" onChange={(rotation) => set({ rotation })} {...gesture} testId="field-rotation" adornment={toggle('rotation')} />
          <NumberField
            label="Opacity"
            value={t.opacity * 100}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => set({ opacity: v / 100 })}
            {...gesture}
            testId="field-opacity"
            adornment={toggle('opacity')}
          />
          <div className="flex gap-1 pt-1">
            <Button onClick={() => set({ scaleX: -t.scaleX })} title="Mirror horizontally">
              Flip
            </Button>
          </div>
        </div>
      </Section>
      {char && (
        <Section title="Expression" right={<span className="text-[10px] text-neutral-500">sets key at playhead</span>}>
          <div className="grid grid-cols-4 gap-1.5" data-testid="expressions">
            {EXPRESSIONS.map((e) => (
              <button
                key={e}
                title={EXPRESSION_LABELS[e]}
                onClick={() => A.setExpression(el.id, e, frame)}
                data-testid={`expr-${e}`}
                className={`group flex flex-col items-center rounded-md p-1 ring-1 transition-colors ${
                  exprAt === e ? 'bg-amber-500/15 ring-amber-500/60' : 'bg-neutral-900 ring-white/5 hover:ring-white/25'
                }`}
              >
                <FaceThumb expression={e} assetId={el.assetId} />
                <span className="mt-0.5 w-full truncate text-center text-[9px] text-neutral-400 group-hover:text-neutral-200">{EXPRESSION_LABELS[e]}</span>
              </button>
            ))}
          </div>
        </Section>
      )}
      {char && (
        <Section title="Pose">
          <div className="grid grid-cols-3 gap-1.5" data-testid="poses">
            {POSES.map((p) => (
              <button
                key={p}
                onClick={() => A.setPose(el.id, p, frame)}
                data-testid={`pose-${p}`}
                className={`flex flex-col items-center rounded-md p-1 ring-1 transition-colors ${
                  poseAt === p ? 'bg-amber-500/15 ring-amber-500/60' : 'bg-neutral-900 ring-white/5 hover:ring-white/25'
                }`}
              >
                <PoseThumb pose={p} assetId={el.assetId} />
                <span className="w-full truncate text-center text-[9px] text-neutral-400">{POSE_LABELS[p]}</span>
              </button>
            ))}
          </div>
        </Section>
      )}
      {!char && <PropInteraction el={el} />}
      <Section title="Animation presets" right={<span className="text-[10px] text-neutral-500">adds clip at playhead</span>}>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <Button key={p.id} onClick={() => A.addClip(el.id, p.id, frame)} title={p.description} data-testid={`preset-${p.id}`}>
              + {p.label}
            </Button>
          ))}
        </div>
        {el.clips.length > 0 && (
          <ul className="mt-2 space-y-1">
            {el.clips.map((c) => (
              <li key={c.id}>
                <button
                  className="flex w-full items-center justify-between rounded bg-neutral-900 px-2 py-1 text-left text-[11px] ring-1 ring-white/5 hover:ring-white/20"
                  onClick={() => useUi.getState().set({ selectedClip: { target: el.id, clipId: c.id }, selectedKey: null })}
                >
                  <span>{PRESETS_BY_ID[c.preset]?.label ?? c.preset}</span>
                  <span className="tabular-nums text-neutral-500">
                    f{c.startFrame}–{c.startFrame + c.durationFrames * c.repeat}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

function CameraInspector({ camera }: { camera: Camera }) {
  const frame = useUi((s) => s.frame);
  const c = evaluateCamera({ ...camera, shakeClips: [] }, frame);
  const toggle = (lane: LaneId) => (
    <KeyToggle state={keyState(camera, lane, frame)} onClick={() => A.toggleLaneKey('camera', lane, frame)} title={`Toggle camera ${LANE_LABELS[lane]} key`} testId={`key-${lane}`} />
  );
  return (
    <Section title="Camera">
      <div className="space-y-1.5">
        <NumberField label="X" value={c.x} onChange={(x) => A.setCamera({ x }, frame)} {...gesture} adornment={toggle('cam.position')} testId="cam-x" />
        <NumberField label="Y" value={c.y} onChange={(y) => A.setCamera({ y }, frame)} {...gesture} adornment={<span className="w-6" />} testId="cam-y" />
        <NumberField label="Zoom" value={c.zoom * 100} suffix="%" min={10} onChange={(z) => A.setCamera({ zoom: z / 100 }, frame)} {...gesture} adornment={toggle('cam.zoom')} testId="cam-zoom" />
        <div className="pt-1">
          <Button onClick={() => A.addShake(frame)} data-testid="add-shake">
            <Vibrate size={13} /> Add shake at playhead
          </Button>
        </div>
        <p className="pt-1 text-[11px] leading-relaxed text-neutral-500">Tip: switch the canvas to Free view to drag the camera frame directly.</p>
      </div>
    </Section>
  );
}

function KeyInspector({ scene }: { scene: Scene }) {
  const sel = useUi((s) => s.selectedKey)!;
  const owner = sel.target === 'camera' ? scene.camera : scene.elements.find((e) => e.id === sel.target);
  if (!owner) return null;
  const isState = sel.lane === 'expression' || sel.lane === 'pose';
  let easing: Easing | undefined;
  let transition: number | undefined;
  let label = '';
  if ('kind' in owner) {
    if (sel.lane === 'expression') {
      const k = owner.expressionKeys.find((x) => x.frame === sel.frame);
      transition = k?.transitionFrames;
      label = k ? EXPRESSION_LABELS[k.expression] : '';
    } else if (sel.lane === 'pose') {
      const k = owner.poseKeys.find((x) => x.frame === sel.frame);
      transition = k?.transitionFrames;
      easing = k?.easing;
      label = k ? POSE_LABELS[k.pose] : '';
    } else {
      const tracks = Object.values(owner.tracks).flat();
      easing = tracks.find((k) => k?.frame === sel.frame)?.easing;
    }
  } else {
    easing = Object.values(owner.tracks).flat().find((k) => k?.frame === sel.frame)?.easing;
  }
  const ownerName = 'kind' in owner ? owner.name : 'Camera';
  return (
    <Section title="Keyframe" right={<span className="text-[10px] text-neutral-500">{ownerName}</span>}>
      <div className="space-y-2" data-testid="key-inspector">
        <div className="text-xs text-neutral-300">
          {LANE_LABELS[sel.lane]} {label && <span className="text-amber-300">· {label}</span>}
        </div>
        <NumberField label="Frame" value={sel.frame} min={0} max={scene.durationInFrames - 1} onChange={(f) => A.moveLaneKey(sel, f)} {...gesture} />
        {isState && sel.lane === 'expression' && (
          <Select<ExpressionId>
            value={(('kind' in owner && owner.expressionKeys.find((k) => k.frame === sel.frame)?.expression) || 'neutral') as ExpressionId}
            options={EXPRESSIONS.map((e) => ({ value: e, label: EXPRESSION_LABELS[e] }))}
            onChange={(e) => A.setExpression(sel.target, e, sel.frame)}
          />
        )}
        {isState && sel.lane === 'pose' && (
          <Select<PoseId>
            value={(('kind' in owner && owner.poseKeys.find((k) => k.frame === sel.frame)?.pose) || 'neutral') as PoseId}
            options={POSES.map((p) => ({ value: p, label: POSE_LABELS[p] }))}
            onChange={(p) => A.setPose(sel.target, p, sel.frame)}
          />
        )}
        {sel.lane === 'pose' && 'kind' in owner && <HandOverrides target={sel.target} frame={sel.frame} el={owner} />}
        {transition !== undefined && (
          <NumberField label="Blend" value={transition} min={0} suffix="fr" onChange={(v) => A.setStateKeyTransition(sel, v)} {...gesture} />
        )}
        {easing && (
          <div className="flex items-center gap-1.5">
            <span className="w-14 shrink-0 text-[11px] text-neutral-400">Easing</span>
            <Select<Easing> value={easing} options={easingOptions} onChange={(e) => A.setLaneKeyEasing(sel, e)} testId="key-easing" />
          </div>
        )}
        {easing && <EasingPreview easing={easing} />}
        <div className="flex gap-1.5">
          <Button onClick={() => A.copyLaneKey(sel)} title="Copy (⌘C)">
            <Copy size={13} /> Copy
          </Button>
          <Button variant="danger" onClick={() => A.deleteLaneKey(sel)} data-testid="delete-key">
            <Trash2 size={13} /> Delete
          </Button>
        </div>
      </div>
    </Section>
  );
}

function ClipInspector({ scene }: { scene: Scene }) {
  const sel = useUi((s) => s.selectedClip)!;
  if (sel.target === 'camera') {
    const s = scene.camera.shakeClips.find((x) => x.id === sel.clipId);
    if (!s) return null;
    return (
      <Section title="Camera shake">
        <div className="space-y-1.5">
          <NumberField label="Start" value={s.startFrame} min={0} suffix="fr" onChange={(v) => A.updateShake(s.id, { startFrame: v })} {...gesture} />
          <NumberField label="Length" value={s.durationFrames} min={1} suffix="fr" onChange={(v) => A.updateShake(s.id, { durationFrames: v })} {...gesture} />
          <NumberField label="Intensity" value={s.intensity} precision={2} step={0.05} min={0} onChange={(v) => A.updateShake(s.id, { intensity: v })} {...gesture} />
          <Button variant="danger" onClick={() => A.removeShake(s.id)}>
            <Trash2 size={13} /> Remove
          </Button>
        </div>
      </Section>
    );
  }
  const el = scene.elements.find((e) => e.id === sel.target);
  const clip = el?.clips.find((c) => c.id === sel.clipId);
  if (!el || !clip) return null;
  const def = PRESETS_BY_ID[clip.preset];
  return (
    <Section title={`Preset · ${def?.label ?? clip.preset}`} right={<span className="text-[10px] text-neutral-500">{el.name}</span>}>
      <div className="space-y-1.5" data-testid="clip-inspector">
        <p className="text-[11px] leading-snug text-neutral-500">{def?.description}</p>
        <NumberField label="Start" value={clip.startFrame} min={0} suffix="fr" onChange={(v) => A.updateClip(el.id, clip.id, { startFrame: v })} {...gesture} />
        <NumberField label="Length" value={clip.durationFrames} min={1} suffix="fr" onChange={(v) => A.updateClip(el.id, clip.id, { durationFrames: v })} {...gesture} testId="clip-length" />
        <NumberField label="Repeat" value={clip.repeat} min={1} max={50} suffix="×" onChange={(v) => A.updateClip(el.id, clip.id, { repeat: v })} {...gesture} />
        {def?.paramSpecs.map((p) =>
          p.type === 'boolean' ? (
            <label key={p.key} className="flex items-center gap-2 text-xs text-neutral-300">
              <input
                type="checkbox"
                checked={Boolean(clip.params[p.key] ?? def.defaultParams[p.key])}
                onChange={(e) => A.updateClip(el.id, clip.id, { params: { [p.key]: e.target.checked } })}
              />
              {p.label}
            </label>
          ) : (
            <NumberField
              key={p.key}
              label={p.label}
              value={Number(clip.params[p.key] ?? def.defaultParams[p.key] ?? 0)}
              min={p.min}
              max={p.max}
              step={p.step ?? 1}
              precision={(p.step ?? 1) < 1 ? 2 : 0}
              onChange={(v) => A.updateClip(el.id, clip.id, { params: { [p.key]: v } })}
              {...gesture}
            />
          ),
        )}
        <Button variant="danger" onClick={() => A.removeClip(el.id, clip.id)} data-testid="delete-clip">
          <Trash2 size={13} /> Remove clip
        </Button>
      </div>
    </Section>
  );
}

function EasingPreview({ easing }: { easing: Easing }) {
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push(`${4 + t * 112},${52 - easingValue(easing, t) * 40}`);
  }
  return (
    <svg viewBox="0 0 120 60" className="h-14 w-full rounded bg-neutral-900 ring-1 ring-white/5">
      <line x1={4} y1={52} x2={116} y2={52} stroke="#404040" />
      <line x1={4} y1={12} x2={116} y2={12} stroke="#404040" strokeDasharray="2 3" />
      <polyline points={pts.join(' ')} fill="none" stroke="#fbbf24" strokeWidth={2} />
    </svg>
  );
}

const easingValue = (e: Easing, t: number) => (e === 'hold' ? (t < 1 ? 0 : 1) : ease(e, t));

const FaceThumb = memo(function FaceThumb({ expression, assetId }: { expression: ExpressionId; assetId: string }) {
  const def = characterDef(assetId);
  return (
    <svg viewBox={def.headView} className="h-12 w-12">
      {ASSETS_BY_ID[assetId]?.render({ rig: { body: def.poses.neutral, face: characterFaces(assetId)[expression] }, uid: `thumb-${assetId}-${expression}` })}
    </svg>
  );
});

const PoseThumb = memo(function PoseThumb({ pose, assetId }: { pose: PoseId; assetId: string }) {
  const def = characterDef(assetId);
  return (
    <svg viewBox={def.bodyView} className="h-14 w-10">
      {ASSETS_BY_ID[assetId]?.render({ rig: { body: def.poses[pose], face: EXPRESSION_FACES.neutral }, uid: `pose-${assetId}-${pose}` })}
    </svg>
  );
});

function PropInteraction({ el }: { el: SceneElement }) {
  const frame = useUi((s) => s.frame);
  const set = useUi((s) => s.set);
  const variants = ASSETS_BY_ID[el.assetId]?.variants ?? [];
  const current = A.variantAt(el, frame) ?? variants[0]?.id;
  return (
    <>
      {variants.length > 0 && (
        <Section title="Drawing" right={<span className="text-[10px] text-neutral-500">sets key at playhead</span>}>
          <div className="flex flex-wrap gap-1.5" data-testid="variants">
            {variants.map((v) => (
              <Button key={v.id} onClick={() => A.setVariant(el.id, v.id, frame)} className={current === v.id ? '!bg-violet-500/25 !ring-violet-400/60' : ''} data-testid={`variant-${v.id}`}>
                {v.label}
              </Button>
            ))}
          </div>
        </Section>
      )}
      <Section title="Interaction">
        <div className="space-y-1.5">
          <Button onClick={() => A.addAttachment(el.id, frame)} data-testid="add-attachment">
            + Attach to hand at playhead
          </Button>
          {el.attachments.map((a) => (
            <button
              key={a.id}
              className="flex w-full items-center justify-between rounded bg-neutral-900 px-2 py-1 text-left text-[11px] ring-1 ring-white/5 hover:ring-white/20"
              onClick={() => set({ selectedAttachment: { target: el.id, id: a.id }, selectedClip: null, selectedKey: null })}
            >
              <span>Held · {a.anchor}</span>
              <span className="tabular-nums text-neutral-500">
                f{a.startFrame}–{a.endFrame} → {a.release}
              </span>
            </button>
          ))}
        </div>
      </Section>
    </>
  );
}

const ANCHOR_OPTIONS: { value: AnchorId; label: string }[] = [
  { value: 'handR', label: 'Right hand' },
  { value: 'handL', label: 'Left hand' },
  { value: 'hands', label: 'Both hands' },
];
const RELEASE_OPTIONS: { value: ReleaseMode; label: string }[] = [
  { value: 'toss', label: 'Toss (keeps hand momentum, falls)' },
  { value: 'drop', label: 'Drop (falls from the hand)' },
  { value: 'stay', label: 'Stay where released' },
  { value: 'none', label: 'Return to own keyframes' },
];

function AttachmentInspector({ scene }: { scene: Scene }) {
  const sel = useUi((s) => s.selectedAttachment)!;
  const el = scene.elements.find((e) => e.id === sel.target);
  const a = el?.attachments.find((x) => x.id === sel.id);
  if (!el || !a) return null;
  const chars = scene.elements.filter((e) => e.kind === 'character');
  const up = (patch: Parameters<typeof A.updateAttachment>[2]) => A.updateAttachment(el.id, a.id, patch);
  return (
    <Section title="Hand attachment" right={<span className="text-[10px] text-neutral-500">{el.name}</span>}>
      <div className="space-y-1.5" data-testid="attachment-inspector">
        <p className="text-[11px] leading-snug text-neutral-500">The prop flies into the hand during Grab, rides the hand anchor until End, then follows the release mode.</p>
        <Select value={a.targetId} options={chars.map((c) => ({ value: c.id, label: c.name }))} onChange={(targetId) => up({ targetId })} />
        <Select<AnchorId> value={a.anchor} options={ANCHOR_OPTIONS} onChange={(anchor) => up({ anchor })} testId="attach-anchor" />
        <NumberField label="Grab" value={a.grabFrames} min={0} suffix="fr" onChange={(v) => up({ grabFrames: v })} {...gesture} />
        <NumberField label="Start" value={a.startFrame} min={0} suffix="fr" onChange={(v) => up({ startFrame: v })} {...gesture} testId="attach-start" />
        <NumberField label="End" value={a.endFrame} min={a.startFrame + 1} suffix="fr" onChange={(v) => up({ endFrame: v })} {...gesture} testId="attach-end" />
        <NumberField label="Offset X" value={a.offset.x} onChange={(x) => up({ offset: { ...a.offset, x } })} {...gesture} />
        <NumberField label="Offset Y" value={a.offset.y} onChange={(y) => up({ offset: { ...a.offset, y } })} {...gesture} />
        <NumberField label="Tilt" value={a.offset.rotation} precision={1} suffix="°" onChange={(rotation) => up({ offset: { ...a.offset, rotation } })} {...gesture} />
        <Select<'upright' | 'hand'>
          value={a.orient}
          options={[
            { value: 'upright', label: 'Stay upright' },
            { value: 'hand', label: 'Rotate with hand' },
          ]}
          onChange={(orient) => up({ orient })}
        />
        <Select<ReleaseMode> value={a.release} options={RELEASE_OPTIONS} onChange={(release) => up({ release })} testId="attach-release" />
        <Button variant="danger" onClick={() => A.removeAttachment(el.id, a.id)}>
          <Trash2 size={13} /> Remove attachment
        </Button>
      </div>
    </Section>
  );
}

const HAND_LABELS: Record<string, string> = {
  relaxed: 'Relaxed',
  fist: 'Fist',
  open: 'Open',
  point: 'Point',
  grip: 'Grip',
  holdPaper: 'Hold paper',
};
const HAND_OPTIONS = [{ value: 'auto', label: 'Auto (from pose)' }, ...Object.entries(HAND_LABELS).map(([value, label]) => ({ value, label }))];

/** Per-pose-key hand overrides: hand poses are interchangeable independently of the body pose. */
function HandOverrides({ target, frame, el }: { target: string; frame: number; el: SceneElement }) {
  const key = el.poseKeys.find((k) => k.frame === frame);
  if (!key) return null;
  return (
    <div className="space-y-1.5" data-testid="hand-overrides">
      {(['handL', 'handR'] as const).map((side) => (
        <div key={side} className="flex items-center gap-1.5">
          <span className="w-14 shrink-0 text-[11px] text-neutral-400">{side === 'handL' ? 'Left hand' : 'Right hand'}</span>
          <Select<string>
            value={key[side] ?? 'auto'}
            options={HAND_OPTIONS}
            onChange={(v) => A.setPoseKeyHand(target, frame, side, v === 'auto' ? undefined : (v as HandShapeId))}
            testId={`hand-${side}`}
          />
        </div>
      ))}
    </div>
  );
}
