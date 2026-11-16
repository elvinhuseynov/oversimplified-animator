/**
 * Editing overlay drawn over the Player. Geometry comes from the same pure
 * `evaluateScene` used for rendering, so outlines always match the pixels.
 */
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  cameraMatrix as camMatrixFor,
  evaluateCamera,
  evaluateScene,
  evaluateTransform,
  type EvaluatedCamera,
  type EvaluatedScene,
} from '@/animation/evaluate';
import { addElement, beginGesture, endGesture, setCamera, setTransform } from '@/editor/store/actions';
import { pause } from '@/editor/playback';
import { useUi } from '@/editor/store/uiStore';
import type { Scene, Transform } from '@/types/project';
import { apply, invert, multiply, type Vec } from '@/utils/matrix';
import { boundsOf, corners, hitTest, screenMatrix, screenToWorld } from './geometry';

interface Props {
  scene: Scene;
  width: number;
  height: number;
  stageWidth: number;
  cameraOverride: EvaluatedCamera | null;
}

type Drag =
  | { mode: 'move'; id: string; p0: Vec; ev: EvaluatedScene; t0: Transform }
  | { mode: 'scale'; id: string; p0: Vec; ev: EvaluatedScene; t0: Transform; origin: Vec }
  | { mode: 'rotate'; id: string; p0: Vec; ev: EvaluatedScene; t0: Transform; origin: Vec }
  | { mode: 'camera'; p0: Vec; ev: EvaluatedScene; cam0: EvaluatedCamera }
  | { mode: 'cameraZoom'; p0: Vec; ev: EvaluatedScene; cam0: EvaluatedCamera; origin: Vec };

const deg = (r: number) => (r * 180) / Math.PI;
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

export function SelectionOverlay({ scene, width, height, stageWidth, cameraOverride }: Props) {
  const frame = useUi((s) => s.frame);
  const selection = useUi((s) => s.selection);
  const set = useUi((s) => s.set);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const k = width / Math.max(1, stageWidth); // viewBox units per screen pixel

  const ev = useMemo(
    () => evaluateScene(scene, frame, width, height, cameraOverride ?? undefined),
    [scene, frame, width, height, cameraOverride],
  );
  const sceneCam = useMemo(() => evaluateCamera(scene.camera, frame), [scene.camera, frame]);

  const toView = (e: { clientX: number; clientY: number }): Vec => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * width) / r.width, y: ((e.clientY - r.top) * height) / r.height };
  };

  const selectedId = selection?.type === 'element' ? selection.id : null;
  const selected = selectedId ? ev.elements.find((e) => e.element.id === selectedId) : undefined;

  const begin = (d: Drag, e: ReactPointerEvent) => {
    pause();
    drag.current = d;
    svgRef.current?.setPointerCapture(e.pointerId);
    beginGesture();
  };

  const startElementDrag = (mode: 'move' | 'scale' | 'rotate', id: string, e: ReactPointerEvent) => {
    e.stopPropagation();
    const el = scene.elements.find((x) => x.id === id);
    if (!el) return;
    const t0 = evaluateTransform(el, frame);
    const p0 = toView(e);
    const origin = apply(ev.cameraMatrix, { x: t0.x, y: t0.y });
    if (mode === 'move') begin({ mode, id, p0, ev, t0 }, e);
    else begin({ mode, id, p0, ev, t0, origin }, e);
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    const p = toView(e);
    const hit = hitTest(ev, p);
    if (hit) {
      set({ selection: { type: 'element', id: hit.element.id }, selectedClip: null });
      startElementDrag('move', hit.element.id, e);
    } else {
      set({ selection: null, selectedKey: null, selectedClip: null });
    }
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    const p = toView(e);
    if (!d) {
      setHover(hitTest(ev, p)?.element.id ?? null);
      return;
    }
    if (d.mode === 'move') {
      const w0 = screenToWorld(d.ev, d.p0);
      const w1 = screenToWorld(d.ev, p);
      let dx = w1.x - w0.x;
      let dy = w1.y - w0.y;
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      setTransform(d.id, { x: Math.round(d.t0.x + dx), y: Math.round(d.t0.y + dy) }, frame);
    } else if (d.mode === 'scale') {
      const r0 = Math.max(1, dist(d.p0, d.origin));
      if (e.shiftKey) {
        const rot = (-d.t0.rotation * Math.PI) / 180;
        const local = (v: Vec) => ({ x: v.x * Math.cos(rot) - v.y * Math.sin(rot), y: v.x * Math.sin(rot) + v.y * Math.cos(rot) });
        const a = local({ x: d.p0.x - d.origin.x, y: d.p0.y - d.origin.y });
        const b = local({ x: p.x - d.origin.x, y: p.y - d.origin.y });
        const rx = Math.abs(a.x) > 4 ? b.x / a.x : 1;
        const ry = Math.abs(a.y) > 4 ? b.y / a.y : 1;
        setTransform(d.id, { scaleX: round3(d.t0.scaleX * rx), scaleY: round3(d.t0.scaleY * ry) }, frame);
      } else {
        const ratio = dist(p, d.origin) / r0;
        setTransform(d.id, { scaleX: round3(d.t0.scaleX * ratio), scaleY: round3(d.t0.scaleY * ratio) }, frame);
      }
    } else if (d.mode === 'rotate') {
      const a0 = Math.atan2(d.p0.y - d.origin.y, d.p0.x - d.origin.x);
      const a1 = Math.atan2(p.y - d.origin.y, p.x - d.origin.x);
      let r = d.t0.rotation + deg(a1 - a0);
      if (e.shiftKey) r = Math.round(r / 15) * 15;
      setTransform(d.id, { rotation: Math.round(r * 10) / 10 }, frame);
    } else if (d.mode === 'camera') {
      const w0 = screenToWorld(d.ev, d.p0);
      const w1 = screenToWorld(d.ev, p);
      setCamera({ x: Math.round(d.cam0.x + w1.x - w0.x), y: Math.round(d.cam0.y + w1.y - w0.y) }, frame);
    } else if (d.mode === 'cameraZoom') {
      const ratio = dist(p, d.origin) / Math.max(1, dist(d.p0, d.origin));
      setCamera({ zoom: round3(Math.max(0.1, d.cam0.zoom / ratio)) }, frame);
    }
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    drag.current = null;
    svgRef.current?.releasePointerCapture(e.pointerId);
    endGesture();
  };

  const onDrop = (e: React.DragEvent) => {
    const assetId = e.dataTransfer.getData('application/x-ahs-asset');
    if (!assetId) return;
    e.preventDefault();
    const w = screenToWorld(ev, toView(e));
    addElement(assetId, { x: Math.round(w.x), y: Math.round(w.y) });
  };

  // ── Drawing ──
  const outline = (id: string) => {
    const e = ev.elements.find((x) => x.element.id === id);
    if (!e) return null;
    const m = screenMatrix(ev, e);
    return corners(boundsOf(e)).map((c) => apply(m, c));
  };

  const hoverPts = hover && hover !== selectedId ? outline(hover) : null;
  const selPts = selected ? outline(selected.element.id) : null;
  let rotHandle: { a: Vec; b: Vec } | null = null;
  if (selPts) {
    const top = { x: (selPts[0]!.x + selPts[1]!.x) / 2, y: (selPts[0]!.y + selPts[1]!.y) / 2 };
    const bottom = { x: (selPts[3]!.x + selPts[2]!.x) / 2, y: (selPts[3]!.y + selPts[2]!.y) / 2 };
    const len = Math.max(1, dist(top, bottom));
    const up = { x: (top.x - bottom.x) / len, y: (top.y - bottom.y) / len };
    rotHandle = { a: top, b: { x: top.x + up.x * 36 * k, y: top.y + up.y * 36 * k } };
  }

  // Camera frame (only meaningful in free view).
  let camPts: Vec[] | null = null;
  let camCenter: Vec | null = null;
  if (cameraOverride) {
    const toWorld = invert(camMatrixFor(sceneCam, width, height));
    const m = multiply(ev.cameraMatrix, toWorld);
    camPts = corners({ x: 0, y: 0, width, height }).map((c) => apply(m, c));
    camCenter = apply(ev.cameraMatrix, { x: sceneCam.x, y: sceneCam.y });
  }

  const poly = (pts: Vec[]) => pts.map((p) => `${p.x},${p.y}`).join(' ');
  const hs = 9 * k;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 h-full w-full"
      style={{ overflow: 'visible', touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => setHover(null)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      data-testid="overlay"
    >
      {camPts && camCenter && (
        <g>
          <polygon points={poly(camPts)} fill="none" stroke="#f59e0b" strokeWidth={2 * k} strokeDasharray={`${10 * k} ${6 * k}`} />
          <text x={camPts[0]!.x + 8 * k} y={camPts[0]!.y + 22 * k} fill="#f59e0b" fontSize={14 * k} fontFamily="system-ui">
            Camera
          </text>
          <g
            style={{ cursor: 'move' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              set({ selection: { type: 'camera' } });
              begin({ mode: 'camera', p0: toView(e), ev, cam0: sceneCam }, e);
            }}
            data-testid="camera-handle"
          >
            <circle cx={camCenter.x} cy={camCenter.y} r={14 * k} fill="#f59e0b33" stroke="#f59e0b" strokeWidth={2 * k} />
            <path
              d={`M ${camCenter.x - 22 * k} ${camCenter.y} H ${camCenter.x + 22 * k} M ${camCenter.x} ${camCenter.y - 22 * k} V ${camCenter.y + 22 * k}`}
              stroke="#f59e0b"
              strokeWidth={2 * k}
            />
          </g>
          {camPts.map((c, i) => (
            <rect
              key={i}
              x={c.x - hs / 2}
              y={c.y - hs / 2}
              width={hs}
              height={hs}
              fill="#f59e0b"
              style={{ cursor: 'nwse-resize' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                set({ selection: { type: 'camera' } });
                begin({ mode: 'cameraZoom', p0: toView(e), ev, cam0: sceneCam, origin: camCenter! }, e);
              }}
            />
          ))}
        </g>
      )}
      {hoverPts && <polygon points={poly(hoverPts)} fill="none" stroke="#60a5fa" strokeOpacity={0.7} strokeWidth={1.5 * k} pointerEvents="none" />}
      {selPts && selected && rotHandle && (
        <g data-testid="selection">
          <polygon points={poly(selPts)} fill="none" stroke="#38bdf8" strokeWidth={2 * k} pointerEvents="none" />
          <line x1={rotHandle.a.x} y1={rotHandle.a.y} x2={rotHandle.b.x} y2={rotHandle.b.y} stroke="#38bdf8" strokeWidth={2 * k} />
          <circle
            cx={rotHandle.b.x}
            cy={rotHandle.b.y}
            r={7 * k}
            fill="#0c4a6e"
            stroke="#38bdf8"
            strokeWidth={2 * k}
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => startElementDrag('rotate', selected.element.id, e)}
            data-testid="handle-rotate"
          />
          {selPts.map((c, i) => (
            <rect
              key={i}
              x={c.x - hs / 2}
              y={c.y - hs / 2}
              width={hs}
              height={hs}
              fill="#e0f2fe"
              stroke="#0369a1"
              strokeWidth={1.5 * k}
              style={{ cursor: i % 2 === 0 ? 'nwse-resize' : 'nesw-resize' }}
              onPointerDown={(e) => startElementDrag('scale', selected.element.id, e)}
              data-testid={`handle-scale-${i}`}
            />
          ))}
          <circle
            cx={apply(ev.cameraMatrix, { x: selected.transform.x, y: selected.transform.y }).x}
            cy={apply(ev.cameraMatrix, { x: selected.transform.x, y: selected.transform.y }).y}
            r={4 * k}
            fill="#38bdf8"
            pointerEvents="none"
          />
        </g>
      )}
    </svg>
  );
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;
