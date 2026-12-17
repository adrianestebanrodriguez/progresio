'use client';

import { create } from 'zustand';
import { produce } from 'immer';
import type { Project } from '../types';

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

interface ProjectStore {
  project: Project | null;
  /** Se incrementa con cada edición; dispara el autoguardado. */
  rev: number;
  saveStatus: SaveStatus;
  saveError: string | null;
  lastSavedAt: number | null;
  loaded: boolean;
  load(project: Project | null): void;
  update(recipe: (draft: Project) => void): void;
  setSaveStatus(status: SaveStatus, error?: string | null): void;
  markSaved(at: number): void;
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: null,
  rev: 0,
  saveStatus: 'idle',
  saveError: null,
  lastSavedAt: null,
  loaded: false,

  load(project) {
    set({
      project,
      rev: 0,
      saveStatus: 'idle',
      saveError: null,
      lastSavedAt: project ? Date.now() : null,
      loaded: true,
    });
  },

  update(recipe) {
    const current = get().project;
    if (!current) return;
    const next = produce(current, (draft) => {
      recipe(draft);
      draft.updatedAt = new Date().toISOString();
    });
    if (next === current) return;
    set((state) => ({ project: next, rev: state.rev + 1 }));
  },

  setSaveStatus(status, error = null) {
    set({ saveStatus: status, saveError: error });
  },

  markSaved(at) {
    set({ lastSavedAt: at });
  },
}));

/** Proyecto actual. Solo debe usarse dentro de componentes montados tras cargar el proyecto. */
export function useCurrentProject(): Project {
  const project = useProjectStore((s) => s.project);
  if (!project) throw new Error('El proyecto aún no está cargado.');
  return project;
}
