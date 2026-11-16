/**
 * Browser persistence (IndexedDB via idb-keyval).
 *
 * - `ahs-projects` store: one JSON document per project + a small index.
 * - `ahs-media` store: imported media blobs keyed by mediaId. Projects only
 *   reference media by id (see docs/adr/0001-canvas-and-rendering.md).
 */
import { createStore, del, get, keys, set, type UseStore } from 'idb-keyval';
import type { Project } from '@/types/project';
import { migrateProject } from './migrations';

let projectsDb: UseStore | null = null;
let mediaDb: UseStore | null = null;
const projects = () => (projectsDb ??= createStore('ahs-projects', 'projects'));
const media = () => (mediaDb ??= createStore('ahs-media', 'media'));

const PROJECT_PREFIX = 'project:';
const LAST_KEY = 'meta:lastProjectId';

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  scenes: number;
}

export async function saveProject(p: Project): Promise<void> {
  await set(PROJECT_PREFIX + p.id, p, projects());
  await set(LAST_KEY, p.id, projects());
}

export async function loadProject(id: string): Promise<Project | null> {
  const raw = await get(PROJECT_PREFIX + id, projects());
  return raw ? migrateProject(raw) : null;
}

export async function deleteProject(id: string): Promise<void> {
  await del(PROJECT_PREFIX + id, projects());
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const all = (await keys(projects())).filter((k): k is string => typeof k === 'string' && k.startsWith(PROJECT_PREFIX));
  const out: ProjectSummary[] = [];
  for (const k of all) {
    const p = (await get(k, projects())) as Project | undefined;
    if (p) out.push({ id: p.id, name: p.name, updatedAt: p.updatedAt, scenes: p.scenes.length });
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function lastProjectId(): Promise<string | null> {
  return ((await get(LAST_KEY, projects())) as string | undefined) ?? null;
}

export interface StoredMedia {
  blob: Blob;
  fileName: string;
  mime: string;
}

export const putMedia = (id: string, m: StoredMedia) => set(id, m, media());
export const getMedia = (id: string) => get<StoredMedia>(id, media());
