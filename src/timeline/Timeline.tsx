import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Flag,
  Lock,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Video,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react';
import { PRESETS_BY_ID } from '@/animation/presets/library';
import { EXPRESSION_LABELS } from '@/characters/expressions';
import { POSE_LABELS } from '@/characters/poses';
import { IconButton } from '@/components/ui';
import { pause, seek, step, togglePlay } from '@/editor/playback';
import * as A from '@/editor/store/actions';
import { useProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';
import type { Scene, SceneElement } from '@/types/project';
import { ASSETS_BY_ID } from '@/assets/registry';
import { CAMERA_LANES, keyStyleFor, LANE_LABELS, laneFrames, performanceLanesFor, TRANSFORM_LANES, type KeyStyle, type LaneId } from './lanes';

const HEADER_W = 200;
const ROW_H = 26;
const PAD_R = 40;

export const formatTime = (frame: number, fps: number) => {
  const s = Math.floor(frame / fps);
  const f = frame % fps;
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(f).padStart(2, '0')}`;
};

export function Timeline() {
  const project = useProject();
  const sceneId = useUi((s) => s.sceneId);
  const scene = project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0]!;
  const fps = project.settings.fps;
  const ppfSetting = useUi((s) => s.pxPerFrame);
  const expanded = useUi((s) => s.expanded);
  const set = useUi((s) => s.set);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [viewW, setViewW] = useState(1000);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setViewW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const dur = scene.durationInFrames;
  const fitPpf = Math.max(0.5, (viewW - HEADER_W - PAD_R) / dur);
  const ppf = ppfSetting ?? fitPpf;
  const contentW = dur * ppf + PAD_R;
  const selection = useUi((s) => s.selection);
  // Characters and props with hand interactions start expanded.
  const isOpen = (id: string) => expanded[id] ?? scene.elements.some((e) => e.id === id && (e.kind === 'character' || e.attachments.length > 0));
  const toggle = (id: string) => set({ expanded: { ...expanded, [id]: !isOpen(id) } });

  const elements = [...scene.elements].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <div className="flex h-full flex-col border-t border-white/5 bg-neutral-925" data-testid="timeline">
      <Transport scene={scene} fps={fps} ppf={ppf} fitPpf={fitPpf} />
      <div ref={scrollRef} className="relative flex-1 overflow-auto" data-testid="timeline-scroll">
        <div className="relative" style={{ width: HEADER_W + contentW, minWidth: '100%' }}>
          <Ruler dur={dur} fps={fps} ppf={ppf} />
          <MarkerRow scene={scene} ppf={ppf} />
          <GroupRow
            label="Camera"
            icon={<Video size={13} className="text-amber-400" />}
            open={isOpen('camera')}
            onToggle={() => toggle('camera')}
            onSelect={() => set({ selection: { type: 'camera' }, selectedKey: null, selectedClip: null })}
            selected={selection?.type === 'camera'}
            ppf={ppf}
            frames={[...laneFrames(scene.camera, 'cam.position'), ...laneFrames(scene.camera, 'cam.zoom')]}
          />
          {isOpen('camera') &&
            CAMERA_LANES.map((lane) => <LaneRow key={lane} target="camera" lane={lane} scene={scene} ppf={ppf} />)}
          {elements.map((el) => (
            <ElementRows key={el.id} el={el} scene={scene} ppf={ppf} open={isOpen(el.id)} onToggle={() => toggle(el.id)} />
          ))}
          <Playhead ppf={ppf} />
        </div>
      </div>
    </div>
  );
}

function Transport({ scene, fps, ppf, fitPpf }: { scene: Scene; fps: number; ppf: number; fitPpf: number }) {
  const frame = useUi((s) => s.frame);
  const playing = useUi((s) => s.playing);
  const loop = useUi((s) => s.loop);
  const set = useUi((s) => s.set);
  const dur = scene.durationInFrames;
  return (
    <div className="flex h-10 shrink-0 items-center gap-1 border-b border-white/5 px-2">
      <IconButton onClick={() => (pause(), seek(0))} title="Go to start (Home)">
        <SkipBack size={15} />
      </IconButton>
      <IconButton onClick={() => step(-1)} title="Previous frame (←)">
        <StepBack size={15} />
      </IconButton>
      <button
        onClick={togglePlay}
        className="mx-1 grid h-7 w-7 place-items-center rounded-full bg-amber-500 text-neutral-950 hover:bg-amber-400"
        title="Play / pause (Space)"
        data-testid="play"
      >
        {playing ? <Pause size={14} /> : <Play size={14} className="translate-x-px" />}
      </button>
      <IconButton onClick={() => step(1)} title="Next frame (→)">
        <StepForward size={15} />
      </IconButton>
      <IconButton onClick={() => (pause(), seek(dur - 1))} title="Go to end (End)">
        <SkipForward size={15} />
      </IconButton>
      <IconButton active={loop} onClick={() => set({ loop: !loop })} title="Loop">
        <Repeat size={14} />
      </IconButton>
      <div className="ml-2 font-mono text-xs tabular-nums text-neutral-200" data-testid="timecode">
        {formatTime(frame, fps)} <span className="text-neutral-500">/ {formatTime(dur, fps)}</span>
      </div>
      <div className="ml-2 rounded bg-neutral-900 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-amber-300 ring-1 ring-white/5" data-testid="frame-counter">
        f {frame}
      </div>
      <div className="flex-1" />
      <IconButton onClick={() => A.addMarker(frame, `Marker ${formatTime(frame, fps)}`)} title="Add narration marker at playhead (M)">
        <Flag size={13} /> Marker
      </IconButton>
      <div className="ml-2 flex items-center gap-2 text-[11px] text-neutral-500">
        Zoom
        <input
          type="range"
          min={0.5}
          max={24}
          step={0.1}
          value={ppf}
          onChange={(e) => set({ pxPerFrame: Number(e.target.value) })}
          className="w-28 accent-amber-500"
        />
        <button className="rounded px-1.5 py-0.5 hover:bg-white/10" onClick={() => set({ pxPerFrame: null })} disabled={Math.abs(ppf - fitPpf) < 0.01}>
          Fit
        </button>
      </div>
    </div>
  );
}

/** Convert a pointer x (client) to a frame, relative to the lane content origin. */
function useFrameFromPointer() {
  return (e: { clientX: number; currentTarget: Element } | { clientX: number }, contentEl: Element, ppf: number) => {
    const r = contentEl.getBoundingClientRect();
    return Math.round((e.clientX - r.left) / ppf);
  };
}

function Ruler({ dur, fps, ppf }: { dur: number; fps: number; ppf: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const toFrame = useFrameFromPointer();
  const scrubbing = useRef(false);
  const secondStep = ppf * fps < 40 ? (ppf * fps < 16 ? 5 : 2) : 1;
  const ticks: ReactNode[] = [];
  for (let s = 0; s * fps <= dur; s += secondStep) {
    ticks.push(
      <div key={`s${s}`} className="absolute top-0 h-full border-l border-white/15" style={{ left: s * fps * ppf }}>
        <span className="absolute left-1 top-0.5 text-[10px] tabular-nums text-neutral-500">{s}s</span>
      </div>,
    );
  }
  if (ppf >= 3) {
    for (let f = 0; f <= dur; f += 5) {
      if (f % fps === 0) continue;
      ticks.push(<div key={`f${f}`} className="absolute bottom-0 h-1.5 border-l border-white/10" style={{ left: f * ppf }} />);
    }
  }
  const onDown = (e: RPE<HTMLDivElement>) => {
    pause();
    scrubbing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seek(toFrame(e, ref.current!, ppf));
  };
  return (
    <div className="sticky top-0 z-20 flex h-6 border-b border-white/10 bg-neutral-900">
      <div className="sticky left-0 z-10 shrink-0 border-r border-white/5 bg-neutral-900" style={{ width: HEADER_W }} />
      <div
        ref={ref}
        className="relative h-full cursor-ew-resize"
        style={{ width: dur * ppf }}
        onPointerDown={onDown}
        onPointerMove={(e) => scrubbing.current && seek(toFrame(e, ref.current!, ppf))}
        onPointerUp={() => (scrubbing.current = false)}
        data-testid="ruler"
      >
        {ticks}
      </div>
    </div>
  );
}

function Playhead({ ppf }: { ppf: number }) {
  const frame = useUi((s) => s.frame);
  return (
    <div className="pointer-events-none absolute bottom-0 top-0 z-30" style={{ left: HEADER_W + frame * ppf }}>
      <div className="absolute -left-[5px] top-0 h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-amber-400" />
      <div className="absolute left-0 top-0 h-full w-px bg-amber-400/90" />
    </div>
  );
}

function RowShell({ header, children, height = ROW_H, highlight }: { header: ReactNode; children: ReactNode; height?: number; highlight?: boolean }) {
  return (
    <div className={`flex border-b border-white/[0.04] ${highlight ? 'bg-sky-500/[0.06]' : ''}`} style={{ height }}>
      <div className="sticky left-0 z-10 flex shrink-0 items-center border-r border-white/5 bg-neutral-925 text-xs" style={{ width: HEADER_W }}>
        {header}
      </div>
      <div className="relative flex-1">{children}</div>
    </div>
  );
}

function MarkerRow({ scene, ppf }: { scene: Scene; ppf: number }) {
  const selection = useUi((s) => s.selection);
  const set = useUi((s) => s.set);
  const toFrame = useFrameFromPointer();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  return (
    <RowShell
      header={
        <span className="flex items-center gap-1.5 pl-3 text-neutral-400">
          <Flag size={12} /> Narration markers
        </span>
      }
    >
      <div
        ref={ref}
        className="absolute inset-0"
        onDoubleClick={(e) => A.addMarker(toFrame(e, ref.current!, ppf), 'Marker')}
        title="Double-click to add a marker"
      >
        {scene.markers.map((m) => {
          const sel = selection?.type === 'marker' && selection.id === m.id;
          return (
            <div
              key={m.id}
              className={`absolute top-1 flex h-[18px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-r border-l-2 px-1 text-[10px] ${
                sel ? 'border-sky-300 bg-sky-500/30 text-white' : 'border-sky-500 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
              }`}
              style={{ left: m.frame * ppf }}
              title={`${m.label} (f${m.frame})`}
              onPointerDown={(e) => {
                e.stopPropagation();
                set({ selection: { type: 'marker', id: m.id }, selectedKey: null, selectedClip: null });
                drag.current = { id: m.id, moved: false };
                e.currentTarget.setPointerCapture(e.pointerId);
                A.beginGesture();
              }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                drag.current.moved = true;
                A.updateMarker(m.id, { frame: Math.max(0, Math.min(scene.durationInFrames - 1, toFrame(e, ref.current!, ppf))) });
              }}
              onPointerUp={() => {
                if (drag.current && !drag.current.moved) seek(m.frame);
                drag.current = null;
                A.endGesture();
              }}
            >
              {m.label}
            </div>
          );
        })}
      </div>
    </RowShell>
  );
}

function GroupRow({
  label,
  icon,
  open,
  onToggle,
  onSelect,
  selected,
  ppf,
  frames,
  right,
  summary,
}: {
  label: string;
  icon: ReactNode;
  open: boolean;
  onToggle: () => void;
  onSelect: () => void;
  selected: boolean;
  ppf: number;
  frames: number[];
  right?: ReactNode;
  summary?: ReactNode;
}) {
  return (
    <RowShell
      highlight={selected}
      header={
        <div className="flex w-full items-center gap-1 pl-1 pr-1">
          <button className="rounded p-0.5 text-neutral-500 hover:text-white" onClick={onToggle} aria-label={open ? 'Collapse' : 'Expand'}>
            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          {icon}
          <button className={`min-w-0 flex-1 truncate text-left ${selected ? 'text-sky-200' : 'text-neutral-200'}`} onClick={onSelect}>
            {label}
          </button>
          {right}
        </div>
      }
    >
      <div className="absolute inset-0 bg-white/[0.015]" onPointerDown={onSelect}>
        {[...new Set(frames)].map((f) => (
          <span key={f} className="absolute bottom-0.5 h-1.5 w-px bg-neutral-500/70" style={{ left: f * ppf }} />
        ))}
        {summary}
      </div>
    </RowShell>
  );
}

function ElementRows({ el, scene, ppf, open, onToggle }: { el: SceneElement; scene: Scene; ppf: number; open: boolean; onToggle: () => void }) {
  const selection = useUi((s) => s.selection);
  const expanded = useUi((s) => s.expanded);
  const set = useUi((s) => s.set);
  const selected = selection?.type === 'element' && selection.id === el.id;
  const hasVariants = (ASSETS_BY_ID[el.assetId]?.variants?.length ?? 0) > 0;
  const perf = performanceLanesFor(el, hasVariants);
  const txFrames = TRANSFORM_LANES.flatMap((l) => laneFrames(el, l));
  const txKey = `${el.id}:tx`;
  const txOpen = expanded[txKey] ?? txFrames.length > 0;
  // Summary: what the element does, as labelled spans.
  const spans: { start: number; end: number; label: string; cls: string }[] = [
    ...el.clips.map((c) => ({
      start: c.startFrame,
      end: c.startFrame + c.durationFrames * c.repeat,
      label: PRESETS_BY_ID[c.preset]?.label ?? c.preset,
      cls: c.preset === 'idle' ? 'bg-emerald-500/25 text-emerald-200' : 'bg-violet-500/35 text-violet-100',
    })),
    ...el.attachments.map((a) => ({
      start: a.startFrame - a.grabFrames,
      end: a.endFrame,
      label: `In hand · ${scene.elements.find((x) => x.id === a.targetId)?.name ?? '?'}`,
      cls: 'bg-sky-500/30 text-sky-100',
    })),
    ...scene.elements.flatMap((p) =>
      p.attachments
        .filter((a) => a.targetId === el.id)
        .map((a) => ({ start: a.startFrame - a.grabFrames, end: a.endFrame, label: `Holds ${p.name}`, cls: 'bg-sky-500/30 text-sky-100' })),
    ),
  ];
  const stacked = stackClips(spans.map((x, i) => ({ ...x, i })));
  const summary = (
    <>
      {stacked.map((b) => (
        <span
          key={b.i}
          className={`pointer-events-none absolute flex h-[9px] items-center overflow-hidden whitespace-nowrap rounded-sm px-1 text-[8px] leading-none ${b.cls}`}
          style={{ left: b.start * ppf, width: Math.max(4, (b.end - b.start) * ppf), top: 3 + Math.min(b.row, 1) * 10 }}
        >
          {b.label}
        </span>
      ))}
    </>
  );
  return (
    <>
      <GroupRow
        label={el.name}
        icon={<span className={`h-2 w-2 shrink-0 rounded-sm ${el.kind === 'character' ? 'bg-emerald-400' : 'bg-violet-400'}`} />}
        open={open}
        onToggle={onToggle}
        onSelect={() => set({ selection: { type: 'element', id: el.id }, selectedKey: null, selectedClip: null, selectedAttachment: null })}
        selected={selected}
        ppf={ppf}
        frames={[...perf, ...TRANSFORM_LANES].flatMap((l) => laneFrames(el, l))}
        summary={summary}
        right={
          <div className="flex text-neutral-500">
            <button className="rounded p-0.5 hover:text-white" onClick={() => A.updateElement(el.id, { hidden: !el.hidden })} title={el.hidden ? 'Show' : 'Hide'}>
              {el.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
            </button>
            {el.locked && <Lock size={12} className="m-0.5" />}
          </div>
        }
      />
      {open && perf.map((lane) => <LaneRow key={lane} target={el.id} lane={lane} scene={scene} ppf={ppf} el={el} />)}
      {open && (
        <RowShell
          height={20}
          header={
            <button
              className="flex w-full items-center gap-1 pl-7 text-left text-[10px] uppercase tracking-wider text-neutral-500 hover:text-neutral-300"
              onClick={() => set({ expanded: { ...expanded, [txKey]: !txOpen } })}
              data-testid={`tx-toggle-${el.id}`}
            >
              {txOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />} Transform keys {txFrames.length > 0 && <span className="normal-case tracking-normal text-neutral-600">({new Set(txFrames).size})</span>}
            </button>
          }
        >
          <div className="absolute inset-0">
            {[...new Set(txFrames)].map((f) => (
              <span key={f} className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-amber-500/60" style={{ left: f * ppf }} />
            ))}
          </div>
        </RowShell>
      )}
      {open && txOpen && TRANSFORM_LANES.map((lane) => <LaneRow key={lane} target={el.id} lane={lane} scene={scene} ppf={ppf} el={el} />)}
    </>
  );
}

const LABEL_CLS: Record<KeyStyle, string> = {
  transform: 'bg-amber-500/15 text-amber-200',
  expression: 'bg-rose-500/20 text-rose-100',
  pose: 'bg-teal-500/20 text-teal-100',
  variant: 'bg-violet-500/25 text-violet-100',
  camera: 'bg-orange-500/20 text-orange-100',
};

/**
 * Key glyphs by lane family: ◆ transform/camera, ● expression, ■ pose, ▲ drawing variant.
 * Shape + colour make lanes distinguishable at a glance (and for colour-blind users).
 */
function KeyGlyph({ style, selected }: { style: KeyStyle; selected: boolean }) {
  const ring = selected ? 'ring-2 ring-white' : 'ring-1 ring-black/50';
  switch (style) {
    case 'expression':
      return <span className={`block h-3 w-3 cursor-grab rounded-full ${selected ? 'bg-rose-200' : 'bg-rose-400 hover:bg-rose-300'} ${ring}`} />;
    case 'pose':
      return <span className={`block h-3 w-3 cursor-grab rounded-[2px] ${selected ? 'bg-teal-200' : 'bg-teal-400 hover:bg-teal-300'} ${ring}`} />;
    case 'variant':
      return <span className={`block h-0 w-0 cursor-grab border-x-[6px] border-b-[11px] border-x-transparent ${selected ? 'border-b-violet-200' : 'border-b-violet-400'}`} />;
    case 'camera':
      return <span className={`block h-3 w-3 cursor-grab rotate-45 ${selected ? 'bg-orange-200' : 'bg-orange-400 hover:bg-orange-300'} ${ring}`} />;
    default:
      return <span className={`block h-3 w-3 cursor-grab rotate-45 ${selected ? 'bg-amber-300' : 'bg-amber-500 hover:bg-amber-300'} ${ring}`} />;
  }
}

/** Greedy stacking of overlapping clips into sub-rows. */
function stackClips<T extends { start: number; end: number }>(items: T[]): (T & { row: number })[] {
  const rows: number[] = [];
  return [...items]
    .sort((a, b) => a.start - b.start)
    .map((it) => {
      let r = rows.findIndex((end) => end <= it.start);
      if (r === -1) {
        r = rows.length;
        rows.push(it.end);
      } else rows[r] = it.end;
      return { ...it, row: r };
    });
}

function LaneRow({ target, lane, scene, ppf, el }: { target: string; lane: LaneId; scene: Scene; ppf: number; el?: SceneElement }) {
  const selectedKey = useUi((s) => s.selectedKey);
  const selectedClip = useUi((s) => s.selectedClip);
  const selectedAttachment = useUi((s) => s.selectedAttachment);
  const set = useUi((s) => s.set);
  const toFrame = useFrameFromPointer();
  const ref = useRef<HTMLDivElement>(null);
  const keyDrag = useRef<{ frame: number; moved: boolean } | null>(null);
  const clipDrag = useRef<{ id: string; mode: 'move' | 'resize'; x0: number; start0: number; len0: number; repeat: number; moved: boolean } | null>(null);
  const owner = target === 'camera' ? scene.camera : el!;
  const frames = laneFrames(owner, lane);
  const maxF = scene.durationInFrames - 1;

  const selectOwner = () =>
    set(target === 'camera' ? { selection: { type: 'camera' } } : { selection: { type: 'element', id: target } });

  // Clips (actions lane) or camera shakes.
  type Bar = { id: string; start: number; end: number; label: string; repeat: number; len: number; color: string; grab?: number; readOnly?: boolean };
  let bars: Bar[] = [];
  if (lane === 'actions' && el)
    bars = el.clips.map((c) => ({
      id: c.id,
      start: c.startFrame,
      end: c.startFrame + c.durationFrames * c.repeat,
      label: `${PRESETS_BY_ID[c.preset]?.label ?? c.preset}${c.repeat > 1 ? ` ×${c.repeat}` : ''}`,
      repeat: c.repeat,
      len: c.durationFrames,
      color: c.preset === 'idle' ? 'bg-emerald-700/50 ring-emerald-400/40' : 'bg-violet-700/60 ring-violet-400/50',
    }));
  if (lane === 'interaction' && el) {
    if (el.kind === 'prop')
      bars = el.attachments.map((a) => ({
        id: a.id,
        start: a.startFrame - a.grabFrames,
        end: a.endFrame,
        label: `${{ handR: 'R hand', handL: 'L hand', hands: 'both hands' }[a.anchor]} · ${scene.elements.find((x) => x.id === a.targetId)?.name ?? '?'} → ${a.release}`,
        repeat: 1,
        len: a.endFrame - a.startFrame + a.grabFrames,
        color: 'bg-sky-700/60 ring-sky-400/50',
        grab: a.grabFrames,
      }));
    else
      bars = scene.elements.flatMap((p) =>
        p.attachments
          .filter((a) => a.targetId === el.id)
          .map((a) => ({
            id: `ro:${a.id}`,
            start: a.startFrame - a.grabFrames,
            end: a.endFrame,
            label: `Holds ${p.name}`,
            repeat: 1,
            len: a.endFrame - a.startFrame,
            color: 'bg-sky-900/50 ring-sky-500/30',
            readOnly: true,
          })),
      );
  }
  if (lane === 'cam.shake')
    bars = scene.camera.shakeClips.map((s) => ({
      id: s.id,
      start: s.startFrame,
      end: s.startFrame + s.durationFrames,
      label: `Shake ${s.intensity.toFixed(1)}`,
      repeat: 1,
      len: s.durationFrames,
      color: 'bg-orange-700/60 ring-orange-400/50',
    }));
  const stacked = stackClips(bars);
  const rowsN = Math.max(1, ...stacked.map((b) => b.row + 1));
  const isBarLane = lane === 'actions' || lane === 'cam.shake' || lane === 'interaction';
  const height = isBarLane ? Math.max(ROW_H, rowsN * 20 + 6) : ROW_H;

  const stateLabel = (f: number) => {
    if (!el) return null;
    if (lane === 'expression') {
      const k = el.expressionKeys.find((x) => x.frame === f);
      return k ? EXPRESSION_LABELS[k.expression] : null;
    }
    if (lane === 'pose') {
      const k = el.poseKeys.find((x) => x.frame === f);
      return k ? POSE_LABELS[k.pose] : null;
    }
    if (lane === 'variant') {
      const k = el.variantKeys.find((x) => x.frame === f);
      return k ? (ASSETS_BY_ID[el.assetId]?.variants?.find((v) => v.id === k.variant)?.label ?? k.variant) : null;
    }
    return null;
  };
  const transitionOf = (f: number) => {
    if (!el) return 0;
    if (lane === 'expression') return el.expressionKeys.find((x) => x.frame === f)?.transitionFrames ?? 0;
    if (lane === 'pose') return el.poseKeys.find((x) => x.frame === f)?.transitionFrames ?? 0;
    return 0;
  };

  return (
    <RowShell
      height={height}
      header={<span className="pl-9 text-[11px] text-neutral-400">{LANE_LABELS[lane]}</span>}
    >
      <div
        ref={ref}
        className="absolute inset-0"
        data-testid={`lane-${target}-${lane}`}
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget) return;
          selectOwner();
          set({ selectedKey: null, selectedClip: null });
          pause();
          seek(toFrame(e, ref.current!, ppf));
        }}
        onDoubleClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const f = Math.min(maxF, toFrame(e, ref.current!, ppf));
          if (lane === 'cam.shake') A.addShake(f);
          else if (lane === 'interaction' && el?.kind === 'prop') A.addAttachment(el.id, f);
          else if (!isBarLane) A.insertLaneKey(target, lane, f);
        }}
      >
        {/* Transition spans for state lanes */}
        {(lane === 'expression' || lane === 'pose') &&
          frames.map((f) => {
            const t = transitionOf(f);
            return t > 0 ? (
              <span key={`t${f}`} className={`pointer-events-none absolute bottom-[3px] h-[3px] rounded ${lane === 'expression' ? 'bg-rose-400/40' : 'bg-teal-400/40'}`} style={{ left: f * ppf, width: t * ppf }} title="Transition" />
            ) : null;
          })}
        {frames.map((f) => {
          const sel = selectedKey?.target === target && selectedKey.lane === lane && selectedKey.frame === f;
          const label = stateLabel(f);
          return (
            <div
              key={f}
              className="absolute top-1/2 z-10 flex -translate-y-1/2 items-center"
              style={{ left: f * ppf - 6 }}
              onPointerDown={(e) => {
                e.stopPropagation();
                pause();
                selectOwner();
                set({ selectedKey: { target, lane, frame: f }, selectedClip: null });
                keyDrag.current = { frame: f, moved: false };
                e.currentTarget.setPointerCapture(e.pointerId);
                A.beginGesture();
                seek(f);
              }}
              onPointerMove={(e) => {
                const d = keyDrag.current;
                if (!d) return;
                const nf = Math.max(0, Math.min(maxF, toFrame(e, ref.current!, ppf)));
                if (nf !== d.frame) {
                  A.moveLaneKey({ target, lane, frame: d.frame }, nf);
                  d.frame = nf;
                  d.moved = true;
                  seek(nf);
                }
              }}
              onPointerUp={() => {
                keyDrag.current = null;
                A.endGesture();
              }}
              data-testid={`key-${lane}-${f}`}
              title={`${LANE_LABELS[lane]} key @ f${f}${label ? ` — ${label}` : ''}`}
            >
              <KeyGlyph style={keyStyleFor(lane)} selected={sel} />
              {label && <span className={`ml-1 whitespace-nowrap rounded-sm px-1 text-[10px] leading-[14px] ${LABEL_CLS[keyStyleFor(lane)]}`}>{label}</span>}
            </div>
          );
        })}
        {stacked.map((b) => {
          const sel =
            lane === 'interaction'
              ? selectedAttachment?.target === target && selectedAttachment.id === b.id
              : selectedClip?.target === target && selectedClip.clipId === b.id;
          const startDrag = (mode: 'move' | 'resize') => (e: RPE) => {
            e.stopPropagation();
            if (b.readOnly) return;
            pause();
            selectOwner();
            if (lane === 'interaction') set({ selectedAttachment: { target, id: b.id }, selectedClip: null, selectedKey: null });
            else set({ selectedClip: { target, clipId: b.id }, selectedKey: null, selectedAttachment: null });
            clipDrag.current = { id: b.id, mode, x0: e.clientX, start0: b.start, len0: b.len, repeat: b.repeat, moved: false };
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            A.beginGesture();
          };
          const onMove = (e: RPE) => {
            const d = clipDrag.current;
            if (!d) return;
            const df = Math.round((e.clientX - d.x0) / ppf);
            if (df === 0 && !d.moved) return;
            d.moved = true;
            if (lane === 'interaction' && el) {
              const att = el.attachments.find((a) => a.id === d.id);
              if (!att) return;
              const s0 = d.start0 + att.grabFrames;
              const e0 = d.start0 + d.len0;
              if (d.mode === 'move') A.updateAttachment(el.id, d.id, { startFrame: Math.max(att.grabFrames, s0 + df), endFrame: Math.max(att.grabFrames + 1, e0 + df) });
              else A.updateAttachment(el.id, d.id, { endFrame: Math.max(att.startFrame + 1, e0 + df) });
            } else if (lane === 'cam.shake') {
              if (d.mode === 'move') A.updateShake(d.id, { startFrame: Math.max(0, d.start0 + df) });
              else A.updateShake(d.id, { durationFrames: Math.max(1, d.len0 + df) });
            } else if (el) {
              if (d.mode === 'move') A.updateClip(el.id, d.id, { startFrame: Math.max(0, d.start0 + df) });
              else A.updateClip(el.id, d.id, { durationFrames: Math.max(1, Math.round((d.len0 * d.repeat + df) / d.repeat)) });
            }
          };
          const onUp = () => {
            clipDrag.current = null;
            A.endGesture();
          };
          return (
            <div
              key={b.id}
              className={`absolute z-10 flex h-[16px] cursor-grab items-center overflow-hidden rounded-sm px-1.5 text-[10px] text-white/90 ring-1 ${b.color} ${sel ? '!ring-2 !ring-white' : ''}`}
              style={{ left: b.start * ppf, width: Math.max(6, (b.end - b.start) * ppf), top: 4 + b.row * 20 }}
              onPointerDown={startDrag('move')}
              onPointerMove={onMove}
              onPointerUp={onUp}
              title={`${b.label}: f${b.start}–f${b.end}`}
              data-testid={`clip-${b.id}`}
            >
              {b.grab ? (
                <span className="absolute left-0 top-0 h-full bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.25)_0_3px,transparent_3px_6px)]" style={{ width: b.grab * ppf }} title="Grab (flies into the hand)" />
              ) : null}
              {b.repeat > 1 &&
                Array.from({ length: b.repeat - 1 }, (_, i) => (
                  <span key={i} className="absolute top-0 h-full border-l border-dashed border-white/40" style={{ left: (i + 1) * b.len * ppf }} />
                ))}
              <span className="truncate">{b.label}</span>
              <span
                className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize bg-white/20 hover:bg-white/50"
                onPointerDown={startDrag('resize')}
                onPointerMove={onMove}
                onPointerUp={onUp}
              />
            </div>
          );
        })}
      </div>
    </RowShell>
  );
}
