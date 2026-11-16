import { Player, type PlayerRef } from '@remotion/player';
import { Camera, Maximize, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { EvaluatedCamera } from '@/animation/evaluate';
import { SceneComposition, type SceneCompositionProps } from '@/rendering/remotion/compositions';
import { registerPlayer } from '@/editor/playback';
import { currentScene } from '@/editor/store/actions';
import { useProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';
import { SelectionOverlay } from './SelectionOverlay';

export const FREE_CAMERA_ZOOM = 0.62;

export function EditorCanvas() {
  const project = useProject();
  const sceneId = useUi((s) => s.sceneId);
  const zoom = useUi((s) => s.canvasZoom);
  const freeCamera = useUi((s) => s.freeCamera);
  const loop = useUi((s) => s.loop);
  const scene = useMemo(() => currentScene(project), [project, sceneId]);
  const { width, height, fps } = project.settings;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState({ w: 800, h: 450 });

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setAvail({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = Math.min((avail.w - 48) / width, (avail.h - 48) / height);
  const stageScale = Math.max(0.05, fit * zoom);
  const stageW = width * stageScale;
  const stageH = height * stageScale;

  const cameraOverride: EvaluatedCamera | null = freeCamera
    ? { x: width / 2, y: height / 2, zoom: FREE_CAMERA_ZOOM, rotation: 0 }
    : null;
  const inputProps: SceneCompositionProps = useMemo(
    () => ({ scene, width, height, cameraOverride }),
    [scene, width, height, freeCamera],
  );

  const playerRef = useRef<PlayerRef>(null);
  const setRef = useCallback((r: PlayerRef | null) => {
    (playerRef as { current: PlayerRef | null }).current = r;
    registerPlayer(r);
  }, []);
  useEffect(() => () => registerPlayer(null), []);

  // Keep the Player on the store frame when the scene changes.
  useEffect(() => {
    playerRef.current?.seekTo(useUi.getState().frame);
  }, [scene.id, scene.durationInFrames]);

  const set = useUi((s) => s.set);
  return (
    <div className="relative flex-1 min-h-0 bg-[#141414] overflow-hidden" ref={wrapRef}>
      <div className="absolute inset-0 overflow-auto flex items-center justify-center">
        <div
          className="relative shrink-0 shadow-[0_8px_40px_rgba(0,0,0,0.6)] ring-1 ring-white/10"
          style={{ width: stageW, height: stageH, margin: 24 }}
          data-testid="stage"
        >
          <Player
            ref={setRef}
            component={SceneComposition}
            inputProps={inputProps}
            durationInFrames={scene.durationInFrames}
            fps={fps}
            compositionWidth={width}
            compositionHeight={height}
            style={{ width: stageW, height: stageH }}
            controls={false}
            clickToPlay={false}
            doubleClickToFullscreen={false}
            spaceKeyToPlayOrPause={false}
            loop={loop}
            acknowledgeRemotionLicense
          />
          <SelectionOverlay scene={scene} width={width} height={height} stageWidth={stageW} cameraOverride={cameraOverride} />
        </div>
      </div>
      <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-md bg-neutral-900/90 p-1 ring-1 ring-white/10 text-neutral-300">
        <button
          className={`flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-white/10 ${freeCamera ? 'bg-amber-500/20 text-amber-300' : ''}`}
          onClick={() => set({ freeCamera: !freeCamera })}
          title="Toggle free view: see outside the camera frame and move the camera"
          data-testid="free-camera"
        >
          <Camera size={14} /> {freeCamera ? 'Free view' : 'Camera view'}
        </button>
        <div className="mx-1 h-4 w-px bg-white/10" />
        <button className="rounded p-1 hover:bg-white/10" onClick={() => set({ canvasZoom: Math.max(0.25, zoom / 1.25) })} title="Zoom out">
          <Minus size={14} />
        </button>
        <span className="w-12 text-center text-xs tabular-nums">{Math.round(stageScale * 100)}%</span>
        <button className="rounded p-1 hover:bg-white/10" onClick={() => set({ canvasZoom: Math.min(4, zoom * 1.25) })} title="Zoom in">
          <Plus size={14} />
        </button>
        <button className="rounded p-1 hover:bg-white/10" onClick={() => set({ canvasZoom: 1 })} title="Fit">
          <Maximize size={14} />
        </button>
      </div>
    </div>
  );
}
