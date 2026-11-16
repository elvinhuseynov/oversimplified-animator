/**
 * Detects use of legacy (superseded) assets in a project. Read-only: never
 * modifies the project — older user projects keep rendering exactly as saved.
 */
import { ASSETS_BY_ID } from '@/assets/registry';
import type { Project } from '@/types/project';

export interface LegacyUse {
  sceneId: string;
  sceneName: string;
  elementId: string;
  elementName: string;
  assetId: string;
  assetName: string;
}

export function legacyCharacterUse(project: Project): LegacyUse[] {
  const out: LegacyUse[] = [];
  for (const s of project.scenes)
    for (const e of s.elements) {
      const a = ASSETS_BY_ID[e.assetId];
      if (a?.legacy && a.kind === 'character')
        out.push({ sceneId: s.id, sceneName: s.name, elementId: e.id, elementName: e.name, assetId: a.id, assetName: a.name });
    }
  return out;
}
