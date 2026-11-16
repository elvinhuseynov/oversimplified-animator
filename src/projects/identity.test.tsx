import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ASSETS_BY_ID } from '@/assets/registry';
import { SceneRenderer } from '@/scenes/SceneRenderer';
import type { Project } from '@/types/project';
import { BUILTIN_DEMO_ID, createDemoProject, LEGACY_DEMO_ID } from './demoProject';
import { legacyCharacterUse } from './legacy';
import { migrateProject } from './migrations';

/** Markup of one frame; returns { elementId → rendered rig } for characters. */
function renderedRigs(p: Project, frame: number): Record<string, string> {
  const s = p.scenes[0]!;
  const html = renderToStaticMarkup(<SceneRenderer scene={s} frame={frame} width={1920} height={1080} />);
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/data-element-id="([^"]+)" data-asset-id="([^"]+)"[^>]*>\s*<g data-rig="([^"]+)"/g)) out[m[1]!] = `${m[2]}:${m[3]}`;
  return out;
}

/** The first-session demo as users have it saved: v1 schema, v1 Colonel. */
function legacyDemo(): unknown {
  const p = createDemoProject();
  return {
    ...p,
    schemaVersion: 1,
    id: LEGACY_DEMO_ID,
    name: 'Demo — The General Receives Bad News',
    scenes: p.scenes.map((s) => ({
      ...s,
      elements: s.elements.map(({ attachments: _a, variantKeys: _v, ...e }) => (e.id === 'el_officer' ? { ...e, assetId: 'char.officer' } : e)),
    })),
  };
}

describe('character identity', () => {
  it('the built-in demo declares only current (non-legacy) characters', () => {
    const p = createDemoProject();
    expect(p.id).toBe(BUILTIN_DEMO_ID);
    const chars = p.scenes.flatMap((s) => s.elements.filter((e) => e.kind === 'character'));
    expect(chars.map((c) => c.assetId)).toEqual(['char.colonel']);
    expect(chars.every((c) => !ASSETS_BY_ID[c.assetId]!.legacy)).toBe(true);
    expect(legacyCharacterUse(p)).toEqual([]);
  });

  it('the renderer emits the Field Sketch rig for the demo at every sampled time', () => {
    const p = createDemoProject();
    for (const f of [0, 90, 180, 255, 300]) expect(renderedRigs(p, f)).toEqual({ el_officer: 'char.colonel:field-sketch' });
  });

  it('a saved legacy demo keeps rendering v1 after migration (no silent swap)', () => {
    const p = migrateProject(legacyDemo());
    expect(p.id).toBe(LEGACY_DEMO_ID);
    expect(p.scenes[0]!.elements.find((e) => e.id === 'el_officer')!.assetId).toBe('char.officer');
    expect(renderedRigs(p, 0)).toEqual({ el_officer: 'char.officer:v1' });
    const uses = legacyCharacterUse(p);
    expect(uses.map((u) => u.elementId)).toEqual(['el_officer']);
  });

  it('legacy detection does not modify the project', () => {
    const p = migrateProject(legacyDemo());
    const before = JSON.stringify(p);
    legacyCharacterUse(p);
    expect(JSON.stringify(p)).toBe(before);
  });

  it('asset names make the two Colonels distinguishable', () => {
    expect(ASSETS_BY_ID['char.colonel']!.name).toMatch(/Field Sketch/);
    expect(ASSETS_BY_ID['char.officer']!.name).toMatch(/v1/);
    expect(ASSETS_BY_ID['char.officer']!.legacy).toBe(true);
  });
});
