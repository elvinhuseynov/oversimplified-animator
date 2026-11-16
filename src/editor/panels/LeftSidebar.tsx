import { ChevronDown, ChevronUp, CopyPlus, Film, Map as MapIcon, Music, Plus, Trash2 } from 'lucide-react';
import { memo } from 'react';
import { ASSETS, BACKGROUND_PRESETS, type AssetDefinition } from '@/assets/registry';
import { EXPRESSION_FACES } from '@/characters/expressions';
import { POSE_BODIES } from '@/characters/poses';
import { IconButton, TextField } from '@/components/ui';
import * as A from '@/editor/store/actions';
import { useProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';

export function LeftSidebar() {
  const tab = useUi((s) => s.leftTab);
  const set = useUi((s) => s.set);
  return (
    <aside className="flex w-[248px] shrink-0 flex-col border-r border-white/5 bg-neutral-925">
      <div className="flex border-b border-white/5 text-xs">
        {(['scenes', 'assets'] as const).map((t) => (
          <button
            key={t}
            onClick={() => set({ leftTab: t })}
            data-testid={`tab-${t}`}
            className={`flex-1 py-2 capitalize transition-colors ${tab === t ? 'border-b-2 border-amber-500 text-white' : 'text-neutral-500 hover:text-neutral-200'}`}
          >
            {t === 'assets' ? 'Library' : 'Scenes'}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto">{tab === 'scenes' ? <ScenesPanel /> : <AssetsPanel />}</div>
    </aside>
  );
}

function ScenesPanel() {
  const project = useProject();
  const sceneId = useUi((s) => s.sceneId);
  const fps = project.settings.fps;
  const total = project.scenes.reduce((s, x) => s + x.durationInFrames, 0);
  return (
    <div className="p-2" data-testid="scenes-panel">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">
          {project.scenes.length} scenes · {(total / fps).toFixed(1)}s
        </span>
        <IconButton onClick={A.addScene} title="New scene" data-testid="add-scene">
          <Plus size={14} />
        </IconButton>
      </div>
      <ol className="space-y-1">
        {project.scenes.map((s, i) => (
          <li
            key={s.id}
            className={`group rounded-md p-2 ring-1 transition-colors ${s.id === sceneId ? 'bg-amber-500/10 ring-amber-500/50' : 'bg-neutral-900 ring-white/5 hover:ring-white/20'}`}
            onClick={() => s.id !== sceneId && A.selectScene(s.id)}
            data-testid="scene-item"
          >
            <div className="flex items-center gap-2">
              <Film size={13} className="shrink-0 text-neutral-500" />
              <span className="text-[10px] tabular-nums text-neutral-500">{i + 1}</span>
              {s.id === sceneId ? (
                <TextField value={s.name} onCommit={(name) => A.updateScene(s.id, { name })} className="min-w-0 flex-1" />
              ) : (
                <span className="min-w-0 flex-1 truncate text-xs text-neutral-200">{s.name}</span>
              )}
            </div>
            <div className="mt-1 flex items-center justify-between pl-5">
              <span className="text-[10px] tabular-nums text-neutral-500">{(s.durationInFrames / fps).toFixed(1)}s · {s.elements.length} elements</span>
              <div className="flex opacity-0 transition-opacity group-hover:opacity-100">
                <IconButton title="Move up" onClick={(e) => (e.stopPropagation(), A.moveScene(s.id, -1))} className="!p-1">
                  <ChevronUp size={12} />
                </IconButton>
                <IconButton title="Move down" onClick={(e) => (e.stopPropagation(), A.moveScene(s.id, 1))} className="!p-1">
                  <ChevronDown size={12} />
                </IconButton>
                <IconButton title="Duplicate" onClick={(e) => (e.stopPropagation(), A.duplicateScene(s.id))} className="!p-1">
                  <CopyPlus size={12} />
                </IconButton>
                <IconButton
                  title="Delete"
                  disabled={project.scenes.length <= 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Delete scene "${s.name}"?`)) A.deleteScene(s.id);
                  }}
                  className="!p-1"
                >
                  <Trash2 size={12} />
                </IconButton>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function AssetsPanel() {
  const project = useProject();
  const sceneId = useUi((s) => s.sceneId);
  const scene = project.scenes.find((s) => s.id === sceneId) ?? project.scenes[0]!;
  const group = (cat: AssetDefinition['category']) => ASSETS.filter((a) => a.category === cat);
  return (
    <div className="space-y-4 p-2" data-testid="assets-panel">
      <AssetGroup title="Characters" assets={group('characters')} />
      <AssetGroup title="Props" assets={group('props')} />
      <div>
        <h4 className="mb-1.5 px-1 text-[10px] uppercase tracking-[0.12em] text-neutral-500">Backgrounds</h4>
        <div className="grid grid-cols-3 gap-1.5">
          {BACKGROUND_PRESETS.map((b) => (
            <button
              key={b.id}
              title={`${b.name} — ${b.license}`}
              onClick={() => A.updateScene(scene.id, { background: { ...scene.background, kind: b.kind, color: b.color } })}
              className={`h-12 rounded-md text-[9px] ring-1 ${scene.background.kind === b.kind && scene.background.color === b.color ? 'ring-amber-500' : 'ring-white/10 hover:ring-white/30'}`}
              style={{ background: b.color, color: b.kind === 'plain' && b.color < '#888' ? '#ddd' : '#2A211C' }}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5 px-1 text-[11px] text-neutral-600">
        <div className="flex items-center gap-2">
          <MapIcon size={13} /> Maps — planned (Phase 6)
        </div>
        <div className="flex items-center gap-2">
          <Music size={13} /> Sound effects — planned (Phase 6)
        </div>
      </div>
    </div>
  );
}

function AssetGroup({ title, assets }: { title: string; assets: AssetDefinition[] }) {
  return (
    <div>
      <h4 className="mb-1.5 px-1 text-[10px] uppercase tracking-[0.12em] text-neutral-500">{title}</h4>
      <div className="grid grid-cols-2 gap-1.5">
        {assets.map((a) => (
          <button
            key={a.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('application/x-ahs-asset', a.id)}
            onClick={() => A.addElement(a.id)}
            title={`${a.description}\nLicense: ${a.license}\nClick to add, or drag onto the canvas.`}
            data-testid={`asset-${a.id}`}
            className="group flex flex-col items-center rounded-md bg-neutral-900 p-1.5 ring-1 ring-white/5 transition-colors hover:ring-amber-500/50"
          >
            <AssetThumb asset={a} />
            <span className="mt-1 w-full truncate text-center text-[10px] text-neutral-300">{a.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const AssetThumb = memo(function AssetThumb({ asset }: { asset: AssetDefinition }) {
  const b = asset.bounds;
  const pad = 10;
  const rig = asset.kind === 'character' ? { body: POSE_BODIES.confident, face: EXPRESSION_FACES.happy } : null;
  return (
    <div className="grid h-20 w-full place-items-center rounded bg-[#d8c7a1]">
      <svg viewBox={`${b.x - pad} ${b.y - pad} ${b.width + pad * 2} ${b.height + pad * 2}`} className="h-[72px] w-full">
        {asset.render({ rig, uid: `asset-${asset.id}` })}
      </svg>
    </div>
  );
});
